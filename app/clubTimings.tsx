/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Container } from '@/components/Container';
import { Button } from '@/components/Button';
import GymLoader from '@/components/GymLoader';
import { Live3DWatch } from '@/components/Live3DWatch';
import { useUserDetail, useClubOwnerMe } from '@/hooks/useUserDetail';
import { useAuthStore } from '@/store/useAuthStore';
import { useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';
import { GymTimingEditor } from '@/components/timing/GymTimingEditor';
import {
  GymTimingState,
  DAYS_CONFIG,
  createDefaultGymTimingState,
  hydrateGymTimingState,
  validateGymTimingState,
  buildWeekdaySchedulingPayload,
  getScheduleBounds24h,
} from '@/utility/gymTiming';

export default function ClubTimingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const userKey = user?.id || user?.email || 'guest';
  const { profileStatus, updateClubOwner } = useUserDetail();
  const { data: myOwnerData } = useClubOwnerMe();
  const hasLoadedRef = useRef(false);

  // --- TIMING STATES ---
  const [timingState, setTimingState] = useState<GymTimingState>(createDefaultGymTimingState);

  const [isSaving, setIsSaving] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // --- LOAD INITIAL DATA ---
  useEffect(() => {
    if (hasLoadedRef.current) return;

    const loadData = async () => {
      let savedClubProfile: any = null;
      let savedStep3: any = null;
      let savedStep4: any = null;
      try {
        const json1 = await AsyncStorage.getItem('club_profile');
        if (json1) savedClubProfile = JSON.parse(json1);

        const keys = await AsyncStorage.getAllKeys();
        const pId = profileStatus?.id || profileStatus?.pendingClubOwnerId || user?.id || user?.email;
        const userSpecificStep3Key = pId ? `@onboarding_step3_data_${pId}` : null;

        let foundStep3Key = null;
        if (userSpecificStep3Key && keys.includes(userSpecificStep3Key)) {
          foundStep3Key = userSpecificStep3Key;
        } else {
          const step3Keys = keys.filter((k) => k.includes('onboarding_step3_data'));
          if (step3Keys.length > 0) {
            foundStep3Key = step3Keys[step3Keys.length - 1];
          }
        }

        if (foundStep3Key) {
          const json3 = await AsyncStorage.getItem(foundStep3Key);
          if (json3) savedStep3 = JSON.parse(json3);
        }

        const step4Key = keys.find((k) => k.includes('onboarding_step4_data'));
        if (step4Key) {
          const json4 = await AsyncStorage.getItem(step4Key);
          if (json4) savedStep4 = JSON.parse(json4);
        }
      } catch (e) {
        console.log('Error reading storage in clubTimings:', e);
      }

      const pData = profileStatus?.data || profileStatus || {};

      // Prefer backend GET /api/club-owner/me or v2 local state
      const backendScheduling =
        myOwnerData?.weekdayScheduling ||
        myOwnerData?.weekday_scheduling ||
        pData?.weekdayScheduling ||
        pData?.weekday_scheduling ||
        pData?.scheduling ||
        pData?.pendingClubOwner?.weekdayScheduling ||
        pData?.clubOwnerDetail?.weekdayScheduling;

      if (savedClubProfile?.timingState?.version === 2) {
        setTimingState(savedClubProfile.timingState);
        hasLoadedRef.current = true;
        setIsLoaded(true);
        return;
      }

      if (savedStep3?.timingState?.version === 2 && !backendScheduling) {
        setTimingState(savedStep3.timingState);
        hasLoadedRef.current = true;
        setIsLoaded(true);
        return;
      }

      let scheduling: any =
        backendScheduling ||
        savedClubProfile?.weekdayScheduling ||
        savedStep3?.weekdayScheduling ||
        savedStep4?.weekdayScheduling;

      if (typeof scheduling === 'string') {
        try {
          scheduling = JSON.parse(scheduling);
        } catch {
          // ignore
        }
      }

      const rawOpen =
        myOwnerData?.openingTime ||
        myOwnerData?.opening_time ||
        pData?.openingTime ||
        pData?.opening_time ||
        pData?.pendingClubOwner?.openingTime ||
        pData?.clubOwnerDetail?.openingTime ||
        savedClubProfile?.everydayOpenTime ||
        savedClubProfile?.openingTime ||
        savedStep3?.everydayOpenTime ||
        savedStep3?.openingTime ||
        savedStep4?.openingTime;

      const rawClose =
        myOwnerData?.closingTime ||
        myOwnerData?.closing_time ||
        pData?.closingTime ||
        pData?.closing_time ||
        pData?.pendingClubOwner?.closingTime ||
        pData?.clubOwnerDetail?.closingTime ||
        savedClubProfile?.everydayCloseTime ||
        savedClubProfile?.closingTime ||
        savedStep3?.everydayCloseTime ||
        savedStep3?.closingTime ||
        savedStep4?.closingTime;

      if (scheduling || rawOpen || rawClose) {
        setTimingState(hydrateGymTimingState(scheduling, rawOpen, rawClose));
      }

      hasLoadedRef.current = true;
      setIsLoaded(true);
    };

    loadData();
  }, [profileStatus, myOwnerData, user]);

  // Auto-persist timing changes immediately to local storage
  useEffect(() => {
    if (!isLoaded) return;
    const autoSaveDraft = async () => {
      try {
        const weekdaySchedulingPayload = buildWeekdaySchedulingPayload(timingState);
        const firstOpenDay = DAYS_CONFIG.find(({ key }) => timingState.days[key]?.isOpen);
        const activeTemplate = timingState.isEverydayMode
          ? timingState.everyday
          : firstOpenDay
            ? timingState.days[firstOpenDay.key]
            : timingState.everyday;
        const { openingTime: openTimeStr, closingTime: closeTimeStr } =
          getScheduleBounds24h(activeTemplate);

        const existing = await AsyncStorage.getItem('club_profile');
        const parsed = existing ? JSON.parse(existing) : {};
        const updated = {
          ...parsed,
          timingState,
          weekdayScheduling: weekdaySchedulingPayload,
          isEverydayMode: timingState.isEverydayMode,
          everydayOpenTime: openTimeStr,
          everydayCloseTime: closeTimeStr,
          openingTime: openTimeStr,
          closingTime: closeTimeStr,
        };
        await AsyncStorage.setItem('club_profile', JSON.stringify(updated));

        const keys = await AsyncStorage.getAllKeys();
        const pId = profileStatus?.id || profileStatus?.pendingClubOwnerId || user?.id || user?.email;
        const userSpecificStep3Key = pId ? `@onboarding_step3_data_${pId}` : null;
        const step3Keys = keys.filter((k) => k.includes('onboarding_step3_data'));
        const targetKeys = new Set<string>();
        if (userSpecificStep3Key) targetKeys.add(userSpecificStep3Key);
        step3Keys.forEach((k) => targetKeys.add(k));

        for (const key of targetKeys) {
          try {
            const raw3 = await AsyncStorage.getItem(key);
            const p3 = raw3 ? JSON.parse(raw3) : {};
            await AsyncStorage.setItem(
              key,
              JSON.stringify({
                ...p3,
                timingState,
                weekdayScheduling: weekdaySchedulingPayload,
                isEverydayMode: timingState.isEverydayMode,
                everydayOpenTime: openTimeStr,
                everydayCloseTime: closeTimeStr,
                openingTime: openTimeStr,
                closingTime: closeTimeStr,
              })
            );
          } catch { }
        }
      } catch (e) {
        console.log('Error auto-saving timing draft:', e);
      }
    };

    autoSaveDraft();
  }, [timingState, isLoaded]);

  // --- SAVE TIMINGS ---
  const handleSaveTimings = async () => {
    const timingError = validateGymTimingState(timingState);
    if (timingError) {
      Alert.alert('Invalid Gym Timing', timingError);
      return;
    }

    const weekdaySchedulingPayload = buildWeekdaySchedulingPayload(timingState);
    const firstOpenDay = DAYS_CONFIG.find(({ key }) => timingState.days[key]?.isOpen);
    const activeTemplate = timingState.isEverydayMode
      ? timingState.everyday
      : firstOpenDay
        ? timingState.days[firstOpenDay.key]
        : timingState.everyday;
    const { openingTime: openTimeStr, closingTime: closeTimeStr } =
      getScheduleBounds24h(activeTemplate);

    const payload: any = {
      weekdayScheduling: weekdaySchedulingPayload,
    };

    setIsSaving(true);
    console.log('Sending timing payload from clubTimings:', payload);

    updateClubOwner.mutate(payload, {
      onSuccess: async () => {
        setIsSaving(false);
        try {
          // Update AsyncStorage club_profile
          const existing = await AsyncStorage.getItem('club_profile');
          const parsed = existing ? JSON.parse(existing) : {};
          const updated = {
            ...parsed,
            timingState,
            weekdayScheduling: weekdaySchedulingPayload,
            isEverydayMode: timingState.isEverydayMode,
            everydayOpenTime: openTimeStr,
            everydayCloseTime: closeTimeStr,
            openingTime: openTimeStr,
            closingTime: closeTimeStr,
          };
          await AsyncStorage.setItem('club_profile', JSON.stringify(updated));

          // Also update cached club_owner_me in AsyncStorage
          const cachedOwnerMeStr = await AsyncStorage.getItem('club_owner_me');
          if (cachedOwnerMeStr) {
            try {
              const parsedOwnerMe = JSON.parse(cachedOwnerMeStr);
              await AsyncStorage.setItem(
                'club_owner_me',
                JSON.stringify({
                  ...parsedOwnerMe,
                  weekdayScheduling: weekdaySchedulingPayload,
                  openingTime: openTimeStr,
                  closingTime: closeTimeStr,
                })
              );
            } catch { }
          }

          // Immediately update React Query cache so previous screen (clubProfile) reflects new data synchronously
          queryClient.setQueryData(['my-club-owner-me', userKey], (old: any) => {
            if (!old) return old;
            return {
              ...old,
              weekdayScheduling: weekdaySchedulingPayload,
              openingTime: openTimeStr,
              closingTime: closeTimeStr,
            };
          });
          queryClient.setQueryData(['club-owner-me', userKey], (old: any) => {
            if (!old) return old;
            return {
              ...old,
              weekdayScheduling: weekdaySchedulingPayload,
              openingTime: openTimeStr,
              closingTime: closeTimeStr,
            };
          });

          // Invalidate queries in background
          queryClient.invalidateQueries({ queryKey: ['club-owner-me'] });
          queryClient.invalidateQueries({ queryKey: ['my-club-owner-me'] });

          // Also update draft steps if present
          const keys = await AsyncStorage.getAllKeys();
          const pId = profileStatus?.id || profileStatus?.pendingClubOwnerId || user?.id || user?.email;
          const userSpecificStep3Key = pId ? `@onboarding_step3_data_${pId}` : null;
          const step3Keys = keys.filter((k) => k.includes('onboarding_step3_data'));
          const targetKeys = new Set<string>();
          if (userSpecificStep3Key) targetKeys.add(userSpecificStep3Key);
          step3Keys.forEach((k) => targetKeys.add(k));

          for (const key of targetKeys) {
            try {
              const raw3 = await AsyncStorage.getItem(key);
              const p3 = raw3 ? JSON.parse(raw3) : {};
              await AsyncStorage.setItem(
                key,
                JSON.stringify({
                  ...p3,
                  timingState,
                  weekdayScheduling: weekdaySchedulingPayload,
                  isEverydayMode: timingState.isEverydayMode,
                  everydayOpenTime: openTimeStr,
                  everydayCloseTime: closeTimeStr,
                  openingTime: openTimeStr,
                  closingTime: closeTimeStr,
                })
              );
            } catch {
              // ignore per-key error
            }
          }
        } catch (e) {
          console.log('Error updating local storage in clubTimings:', e);
        }
        Toast.show({
          type: 'success',
          text1: 'Timings Updated! ⏰',
          text2: 'Club operating hours saved successfully.',
        });
        router.back();
      },
      onError: (err: any) => {
        setIsSaving(false);
        console.error('Error saving timings:', err);
        const errData = err?.response?.data;
        const msg =
          errData?.error?.message ||
          errData?.message ||
          err?.message ||
          'Please provide valid gym timing for at least one open day.';
        Alert.alert('Unable to Save Timings', msg);
      },
    });
  };

  return (
    <Container safeBottom={false} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <GymLoader visible={isSaving || updateClubOwner.isPending} />

      {/* HEADER */}
      <View className="flex-row items-center justify-between py-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full active:bg-gray-100">
          <Ionicons name="chevron-back" size={24} color="#1C1C1C" />
        </TouchableOpacity>

        <Text className="font-sans font-bold text-[18px] text-[#1C1C1C] text-center flex-1 mr-10">
          Club Timings
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1 px-1"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 100, 120) }}>
        {/* 3D WATCH HERO ILLUSTRATION WITH LIVE REAL-TIME HANDS */}
        <View className="items-center mt-1 mb-4">
          <View className="mb-1">
            <Live3DWatch size={148} />
          </View>

          <Text className="font-sans font-extrabold text-[20px] text-[#1C1C1C] text-center">
            Working Hours & Schedule
          </Text>
          <Text className="mt-1 text-center font-sans text-[12px] font-normal leading-[18px] text-slate-400 max-w-[90%]">
            Configure your club operating hours and open days for members.
          </Text>
        </View>

        {/* --- MULTI-SHIFT / FULL DAY TIMING EDITOR --- */}
        <View className="mt-1">
          <GymTimingEditor
            value={timingState}
            onChange={setTimingState}
            showSectionHeading={false}
          />
        </View>
      </ScrollView>

      {/* --- FIXED BOTTOM ACTION BUTTONS --- */}
      <View
        style={{
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom + 12, Platform.OS === 'android' ? 24 : 18),
        }}
        className="absolute bottom-0 left-0 right-0 border-t border-slate-100 bg-white px-5">
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              title={isSaving || updateClubOwner.isPending ? 'Saving...' : 'Save Timings'}
              onPress={handleSaveTimings}
              disabled={isSaving || updateClubOwner.isPending}
              loading={isSaving || updateClubOwner.isPending}
            />
          </View>
          <View className="flex-1">
            <Button
              variant="secondary"
              title="Cancel"
              onPress={() => router.back()}
              disabled={isSaving || updateClubOwner.isPending}
            />
          </View>
        </View>
      </View>

    </Container>
  );
}
