import { useMemo, useCallback, useState, useRef, useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useQuery, useMutation, useQueryClient, UseQueryOptions } from '@tanstack/react-query';
import { trialApi, TrialSettingsResponse, UpdateTrialSettingsPayload } from '@/api/trialApi';
import Toast from 'react-native-toast-message';

const SLOT_UPDATE_DEBOUNCE_MS = 3000;

// Shared in-flight save promise so a subsequent GET waits for any pending PUT to finish on the server
let inFlightSavePromise: Promise<any> | null = null;

interface MutationInput extends UpdateTrialSettingsPayload {
  reqId: number;
}

export const getLocalDateString = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export type UseTrialSettingsOptions = Omit<
  UseQueryOptions<TrialSettingsResponse, Error>,
  'queryKey' | 'queryFn'
>;

export const useTrialSettings = (options?: UseTrialSettingsOptions) => {
  const queryClient = useQueryClient();

  const [draftEnabled, setDraftEnabled] = useState<boolean | null>(null);
  const [draftLimit, setDraftLimit] = useState<number | null>(null);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [isSavingMutation, setIsSavingMutation] = useState(false);

  const query = useQuery<TrialSettingsResponse>({
    queryKey: ['trial-settings'],
    queryFn: async () => {
      if (inFlightSavePromise) {
        try {
          await inFlightSavePromise;
        } catch {
          // Ignore save failure here; proceed to fetch latest server state
        }
      }
      return trialApi.getTrialSettings();
    },
    staleTime: 0,
    refetchOnMount: 'always',
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: 1,
    ...options,
    refetchInterval:
      hasPendingChanges || isSavingMutation
        ? false
        : (options?.refetchInterval ?? 10000),
  });

  const serverEnabled = query.data?.isTrialEnabled ?? false;
  const serverLimit = query.data?.dailyTrialLimit ?? 5;

  const isTrialEnabled = draftEnabled ?? serverEnabled;
  const dailyTrialLimit = draftLimit ?? serverLimit;

  const latestEnabledRef = useRef<boolean>(isTrialEnabled);
  const latestLimitRef = useRef<number>(dailyTrialLimit);
  const serverEnabledRef = useRef<boolean>(serverEnabled);
  const serverLimitRef = useRef<number>(serverLimit);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPayloadRef = useRef<UpdateTrialSettingsPayload | null>(null);
  const requestSeqRef = useRef<number>(0);

  useEffect(() => {
    serverEnabledRef.current = serverEnabled;
    serverLimitRef.current = serverLimit;
    if (!pendingPayloadRef.current && !debounceTimerRef.current) {
      latestEnabledRef.current = draftEnabled ?? serverEnabled;
      latestLimitRef.current = draftLimit ?? serverLimit;
    }
  }, [serverEnabled, serverLimit, draftEnabled, draftLimit]);

  // Categorize trials by date
  const todayStr = useMemo(() => getLocalDateString(new Date()), []);
  const tomorrowStr = useMemo(() => {
    const tm = new Date();
    tm.setDate(tm.getDate() + 1);
    return getLocalDateString(tm);
  }, []);

  const currentMonthPrefix = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, []);

  const { allTrials, todayTrials, tomorrowTrials, upcomingTrials, freeLeadsCount } = useMemo(() => {
    const trials =
      Array.isArray(query.data?.trials) && query.data.trials.length > 0
        ? query.data.trials
        : [
            ...(Array.isArray(query.data?.todayTrials) ? query.data.todayTrials : []),
            ...(Array.isArray(query.data?.tomorrowTrials) ? query.data.tomorrowTrials : []),
          ];

    const today = Array.isArray(query.data?.todayTrials)
      ? query.data.todayTrials
      : trials.filter((t) => {
          const d = (t.trialDate || '').split('T')[0];
          return d === todayStr;
        });

    const tomorrow = Array.isArray(query.data?.tomorrowTrials)
      ? query.data.tomorrowTrials
      : trials.filter((t) => {
          const d = (t.trialDate || '').split('T')[0];
          return d === tomorrowStr;
        });

    const upcoming = trials.filter((t) => {
      const d = (t.trialDate || '').split('T')[0];
      return d > tomorrowStr;
    });

    let leads = 0;
    if (typeof query.data?.monthlyLeads === 'number') {
      leads = query.data.monthlyLeads;
    } else if (typeof query.data?.freeLeadsThisMonth === 'number') {
      leads = query.data.freeLeadsThisMonth;
    } else {
      const thisMonth = trials.filter((t) => {
        const d = (t.trialDate || '').split('T')[0];
        return d.startsWith(currentMonthPrefix);
      });
      leads = thisMonth.length > 0 ? thisMonth.length : trials.length;
    }

    return {
      allTrials: trials,
      todayTrials: today,
      tomorrowTrials: tomorrow,
      upcomingTrials: upcoming,
      freeLeadsCount: leads,
    };
  }, [query.data, todayStr, tomorrowStr, currentMonthPrefix]);

  // Minimum allowed slots cannot be less than today's booked/filled trial count
  const minLimit = todayTrials.length;

  const updateMutation = useMutation({
    mutationFn: async ({ reqId: _reqId, ...payload }: MutationInput) => {
      const savePromise = trialApi.updateTrialSettings(payload);
      inFlightSavePromise = savePromise;
      try {
        return await savePromise;
      } finally {
        if (inFlightSavePromise === savePromise) {
          inFlightSavePromise = null;
        }
      }
    },
    onMutate: async (newPayload: MutationInput) => {
      setIsSavingMutation(true);
      // Cancel outgoing refetches to avoid overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: ['trial-settings'] });

      // Snapshot previous value for rollback
      const previousSettings = queryClient.getQueryData<TrialSettingsResponse>(['trial-settings']);

      // Optimistically update React Query cache immediately
      queryClient.setQueryData<TrialSettingsResponse>(['trial-settings'], (old) => {
        if (!old) return old;
        return {
          ...old,
          isTrialEnabled: newPayload.isTrialEnabled,
          dailyTrialLimit: newPayload.dailyTrialLimit,
        };
      });

      return { previousSettings };
    },
    onSuccess: (updatedData, variables) => {
      // Ignore stale responses if the user already tapped again
      if (
        variables.reqId !== requestSeqRef.current ||
        pendingPayloadRef.current ||
        debounceTimerRef.current
      ) {
        return;
      }

      setDraftEnabled(null);
      setDraftLimit(null);
      setIsSavingMutation(false);
      latestEnabledRef.current = updatedData.isTrialEnabled;
      latestLimitRef.current = updatedData.dailyTrialLimit;

      // Sync cache directly without triggering background refetch spinner
      queryClient.setQueryData<TrialSettingsResponse>(['trial-settings'], (old) => {
        if (!old) return updatedData;
        return {
          ...old,
          isTrialEnabled: updatedData.isTrialEnabled,
          dailyTrialLimit: updatedData.dailyTrialLimit,
          monthlyLeads: updatedData.monthlyLeads ?? old.monthlyLeads,
          freeLeadsThisMonth: updatedData.freeLeadsThisMonth ?? old.freeLeadsThisMonth,
          todayTrials: updatedData.todayTrials ?? old.todayTrials,
          tomorrowTrials: updatedData.tomorrowTrials ?? old.tomorrowTrials,
          trials:
            Array.isArray(updatedData.trials) && updatedData.trials.length > 0
              ? updatedData.trials
              : old.trials,
        };
      });

      Toast.show({
        type: 'success',
        text1: 'Settings Updated',
        text2: `Trials ${updatedData.isTrialEnabled ? 'enabled' : 'disabled'} with ${updatedData.dailyTrialLimit} slots/day`,
        visibilityTime: 2000,
      });
    },
    onError: (err: any, variables, context: any) => {
      if (
        variables.reqId !== requestSeqRef.current ||
        pendingPayloadRef.current ||
        debounceTimerRef.current
      ) {
        return;
      }

      // Rollback to snapshot on error
      if (context?.previousSettings) {
        queryClient.setQueryData(['trial-settings'], context.previousSettings);
      }
      setDraftEnabled(null);
      setDraftLimit(null);
      setIsSavingMutation(false);
      latestEnabledRef.current = serverEnabledRef.current;
      latestLimitRef.current = serverLimitRef.current;

      Toast.show({
        type: 'error',
        text1: 'Failed to update settings',
        text2: err?.response?.data?.message || err?.message || 'Please try again',
      });
    },
  });

  const commitUpdateNow = useCallback(
    (payload: UpdateTrialSettingsPayload) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      pendingPayloadRef.current = null;
      setHasPendingChanges(false);

      const reqId = ++requestSeqRef.current;
      updateMutation.mutate({
        ...payload,
        reqId,
      });
    },
    [updateMutation]
  );

  const scheduleDebouncedLimitUpdate = useCallback(
    (nextLimit: number) => {
      const nextEnabled = latestEnabledRef.current;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      // Skip API call if user tapped back to the exact server value
      if (
        nextLimit === serverLimitRef.current &&
        nextEnabled === serverEnabledRef.current
      ) {
        pendingPayloadRef.current = null;
        setHasPendingChanges(false);
        setDraftLimit(null);
        return;
      }

      const payload: UpdateTrialSettingsPayload = {
        isTrialEnabled: nextEnabled,
        dailyTrialLimit: nextLimit,
      };
      pendingPayloadRef.current = payload;
      setHasPendingChanges(true);

      debounceTimerRef.current = setTimeout(() => {
        const queued = pendingPayloadRef.current;
        debounceTimerRef.current = null;
        pendingPayloadRef.current = null;
        setHasPendingChanges(false);
        if (queued) {
          const reqId = ++requestSeqRef.current;
          updateMutation.mutate({
            ...queued,
            reqId,
          });
        }
      }, SLOT_UPDATE_DEBOUNCE_MS);
    },
    [updateMutation]
  );

  // Flush any unsaved debounced changes immediately (on Back, blur, unmount, or app background)
  const flushPendingUpdate = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const pending = pendingPayloadRef.current;
    if (!pending) return;

    pendingPayloadRef.current = null;
    setHasPendingChanges(false);

    // Update React Query cache immediately so re-entering the screen never flashes the old count
    queryClient.setQueryData<TrialSettingsResponse>(['trial-settings'], (old) => {
      if (!old) return old;
      return {
        ...old,
        isTrialEnabled: pending.isTrialEnabled,
        dailyTrialLimit: pending.dailyTrialLimit,
      };
    });

    const reqId = ++requestSeqRef.current;
    const savePromise = trialApi
      .updateTrialSettings(pending)
      .then((updatedData) => {
        queryClient.setQueryData<TrialSettingsResponse>(['trial-settings'], (old) => {
          if (!old) return updatedData;
          return {
            ...old,
            isTrialEnabled: updatedData.isTrialEnabled,
            dailyTrialLimit: updatedData.dailyTrialLimit,
            monthlyLeads: updatedData.monthlyLeads ?? old.monthlyLeads,
            freeLeadsThisMonth: updatedData.freeLeadsThisMonth ?? old.freeLeadsThisMonth,
            todayTrials: updatedData.todayTrials ?? old.todayTrials,
            tomorrowTrials: updatedData.tomorrowTrials ?? old.tomorrowTrials,
            trials:
              Array.isArray(updatedData.trials) && updatedData.trials.length > 0
                ? updatedData.trials
                : old.trials,
          };
        });
        if (reqId === requestSeqRef.current) {
          serverEnabledRef.current = updatedData.isTrialEnabled;
          serverLimitRef.current = updatedData.dailyTrialLimit;
          latestEnabledRef.current = updatedData.isTrialEnabled;
          latestLimitRef.current = updatedData.dailyTrialLimit;
        }
        return updatedData;
      })
      .catch((err: any) => {
        Toast.show({
          type: 'error',
          text1: 'Failed to update settings',
          text2: err?.response?.data?.message || err?.message || 'Please try again',
        });
      })
      .finally(() => {
        if (inFlightSavePromise === savePromise) {
          inFlightSavePromise = null;
        }
      });

    inFlightSavePromise = savePromise;
  }, [queryClient]);

  // Flush pending changes when app moves to background/inactive (user switches/closes app)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        flushPendingUpdate();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [flushPendingUpdate]);

  // Flush any unsaved debounced slot changes if the hook unmounts before 3s
  useEffect(() => {
    return () => {
      flushPendingUpdate();
    };
  }, [flushPendingUpdate]);

  const toggleTrialEnabled = useCallback(() => {
    const nextVal = !latestEnabledRef.current;
    latestEnabledRef.current = nextVal;
    setDraftEnabled(nextVal);
    commitUpdateNow({
      isTrialEnabled: nextVal,
      dailyTrialLimit: latestLimitRef.current,
    });
  }, [commitUpdateNow]);

  const incrementLimit = useCallback(() => {
    const nextLimit = latestLimitRef.current + 1;
    latestLimitRef.current = nextLimit;
    setDraftLimit(nextLimit);
    scheduleDebouncedLimitUpdate(nextLimit);
  }, [scheduleDebouncedLimitUpdate]);

  const decrementLimit = useCallback(() => {
    const current = latestLimitRef.current;
    if (current <= minLimit) {
      Toast.show({
        type: 'info',
        text1: 'Minimum Limit Reached',
        text2: `Cannot set slots lower than today's ${minLimit} booked trial${minLimit === 1 ? '' : 's'}.`,
        visibilityTime: 2500,
      });
      return;
    }
    const nextLimit = Math.max(minLimit, current - 1);
    latestLimitRef.current = nextLimit;
    setDraftLimit(nextLimit);
    scheduleDebouncedLimitUpdate(nextLimit);
  }, [minLimit, scheduleDebouncedLimitUpdate]);

  return {
    settings: query.data,
    trials: allTrials,
    todayTrials,
    tomorrowTrials,
    upcomingTrials,
    isTrialEnabled,
    dailyTrialLimit,
    minLimit,
    freeLeadsCount,
    toggleTrialEnabled,
    incrementLimit,
    decrementLimit,
    flushPendingUpdate,
    hasPendingChanges,
    isLoading: query.isLoading,
    isRefetching: query.isRefetching,
    isUpdating: updateMutation.isPending,
    refetch: query.refetch,
    error: query.error,
  };
};
