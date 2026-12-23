import { useMemo } from 'react';
import {
  useInfiniteQuery,
  useQuery,
  UseQueryOptions,
} from '@tanstack/react-query';
import {
  payoutApi,
  PayoutSummaryData,
  PayoutSummaryParams,
  PayoutTransactionItem,
  PayoutTransactionsParams,
  PayoutTransactionsResponse,
  formatDateYMD,
} from '@/api/payoutApi';
import { useAuthStore } from '@/store/useAuthStore';
import { useEnvStore } from '@/store/useEnvStore';

export type PayoutDatePreset = 'all' | '7d' | '30d' | 'month' | 'custom';

export const DEFAULT_PAYOUT_SUMMARY: PayoutSummaryData = {
  currency: 'INR',
  grossCollected: 0,
  commissionDeducted: 0,
  netEarned: 0,
  settledToBank: 0,
  pending: 0,
  transactionCount: 0,
  basis: 'payment_captured_at',
};

export const getCurrencySymbol = (currency?: string): string => {
  const code = String(currency || 'INR').trim().toUpperCase();
  switch (code) {
    case 'INR':
      return '₹';
    case 'USD':
      return '$';
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    default:
      return `${code} `;
  }
};

export const formatPayoutCurrency = (
  amount: number | string | undefined | null,
  currency = 'INR'
): string => {
  const symbol = getCurrencySymbol(currency);
  if (amount === undefined || amount === null || amount === '') {
    return `${symbol}0`;
  }

  const num =
    typeof amount === 'number'
      ? amount
      : parseFloat(String(amount).replace(/[^0-9.-]/g, ''));

  if (!Number.isFinite(num)) {
    return `${symbol}0`;
  }

  const isNegative = num < 0;
  const absVal = Math.abs(num);
  const locale = currency.toUpperCase() === 'INR' ? 'en-IN' : 'en-US';
  const formatted = absVal.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  return `${isNegative ? '-' : ''}${symbol}${formatted}`;
};

export const formatPayoutBasis = (basis?: string): string => {
  const raw = String(basis || '').trim();
  if (!raw) return 'Payment captured date';
  if (raw === 'payment_captured_at') return 'Payment captured date';
  return raw
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

export const formatYmdDisplay = (ymd?: string | null): string => {
  if (!ymd) return '';
  const match = String(ymd).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = parseInt(match[1], 10);
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const localDate = new Date(year, monthIdx, day);
    return localDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return String(ymd);
};

export const formatTransactionDate = (dateStr?: string): string => {
  if (!dateStr) return '--';
  try {
    let normalized = String(dateStr).trim();
    if (
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalized) &&
      !normalized.includes('Z') &&
      !/[+-]\d{2}:\d{2}$/.test(normalized)
    ) {
      normalized += 'Z';
    }
    const d = new Date(normalized);
    if (isNaN(d.getTime())) return String(dateStr);

    const datePart = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} • ${timePart}`;
  } catch {
    return String(dateStr);
  }
};

export const getPresetDateRange = (
  preset: PayoutDatePreset,
  customFrom?: string | null,
  customTo?: string | null
): { from?: string; to?: string; label: string } => {
  const now = new Date();
  const todayYmd = formatDateYMD(now);

  switch (preset) {
    case '7d': {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      const from = formatDateYMD(start);
      return { from, to: todayYmd, label: 'Last 7 Days' };
    }
    case '30d': {
      const start = new Date(now);
      start.setDate(now.getDate() - 29);
      const from = formatDateYMD(start);
      return { from, to: todayYmd, label: 'Last 30 Days' };
    }
    case 'month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const from = formatDateYMD(start);
      return { from, to: todayYmd, label: 'This Month' };
    }
    case 'custom': {
      if (customFrom) {
        const end = customTo || customFrom;
        const fromStr = formatYmdDisplay(customFrom);
        const toStr = formatYmdDisplay(end);
        return {
          from: customFrom,
          to: end,
          label: customFrom === end ? fromStr : `${fromStr} – ${toStr}`,
        };
      }
      return { label: 'Custom Range' };
    }
    case 'all':
    default:
      return { label: 'All Time' };
  }
};

export type UsePayoutSummaryOptions = Omit<
  UseQueryOptions<PayoutSummaryData, Error>,
  'queryKey' | 'queryFn'
>;

export const usePayoutSummary = (
  params?: PayoutSummaryParams,
  options?: UsePayoutSummaryOptions
) => {
  const user = useAuthStore((s) => s.user);
  const environment = useEnvStore((s) => s.environment);
  const userKey = user?.id || user?.email || 'guest';
  const hasAuthToken = Boolean(user && (user.token || user.jwt));

  const fromParam = params?.from;
  const toParam = params?.to;

  const queryParams = useMemo<PayoutSummaryParams | undefined>(() => {
    if (fromParam && toParam) {
      return { from: fromParam, to: toParam };
    }
    return undefined;
  }, [fromParam, toParam]);

  const query = useQuery<PayoutSummaryData, Error>({
    queryKey: [
      'payout-summary',
      userKey,
      environment,
      queryParams?.from || 'all',
      queryParams?.to || 'all',
    ],
    queryFn: () => payoutApi.getSummary(queryParams),
    enabled: hasAuthToken && (options?.enabled ?? true),
    staleTime: 60 * 1000,
    retry: 1,
    ...options,
  });

  const summary = query.data ?? DEFAULT_PAYOUT_SUMMARY;

  const settledPercentage = useMemo(() => {
    if (summary.netEarned <= 0) return 0;
    const pct = Math.round((summary.settledToBank / summary.netEarned) * 100);
    return Math.max(0, Math.min(100, pct));
  }, [summary.netEarned, summary.settledToBank]);

  return {
    summary,
    settledPercentage,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isRefetching: query.isRefetching,
    error: query.error,
    refetch: query.refetch,
  };
};

export interface UsePayoutTransactionsOptions {
  pageSize?: number;
  from?: string;
  to?: string;
  enabled?: boolean;
}

export const usePayoutTransactions = (options?: UsePayoutTransactionsOptions) => {
  const user = useAuthStore((s) => s.user);
  const environment = useEnvStore((s) => s.environment);
  const userKey = user?.id || user?.email || 'guest';
  const hasAuthToken = Boolean(user && (user.token || user.jwt));

  const pageSize = options?.pageSize ?? 20;
  const from = options?.from;
  const to = options?.to;

  const query = useInfiniteQuery<PayoutTransactionsResponse, Error>({
    queryKey: [
      'payout-transactions',
      userKey,
      environment,
      pageSize,
      from || 'all',
      to || 'all',
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => {
      const params: PayoutTransactionsParams = {
        page: typeof pageParam === 'number' ? pageParam : 1,
        pageSize,
        ...(from && to ? { from, to } : {}),
      };
      return payoutApi.getTransactions(params);
    },
    getNextPageParam: (lastPage) => {
      const { page, pageCount, total, pageSize: size } = lastPage.pagination;
      const effectivePageCount =
        pageCount > 0 ? pageCount : total > 0 ? Math.ceil(total / (size || pageSize)) : 0;
      return page < effectivePageCount ? page + 1 : undefined;
    },
    enabled: hasAuthToken && (options?.enabled ?? true),
    staleTime: 60 * 1000,
    retry: 1,
  });

  const pages = query.data?.pages;

  const transactions = useMemo<PayoutTransactionItem[]>(() => {
    if (!pages) return [];
    const seen = new Set<string>();
    const combined: PayoutTransactionItem[] = [];
    for (const page of pages) {
      for (const item of page.results) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          combined.push(item);
        }
      }
    }
    return combined;
  }, [pages]);

  const latestPagination = useMemo(() => {
    if (!pages || pages.length === 0) {
      return { page: 1, pageSize, total: 0, pageCount: 0 };
    }
    return pages[pages.length - 1].pagination;
  }, [pages, pageSize]);

  return {
    transactions,
    pagination: latestPagination,
    totalCount: latestPagination.total || transactions.length,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isRefetching: query.isRefetching,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: Boolean(query.hasNextPage),
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
    error: query.error,
  };
};

export const filterAndSortPayoutTransactions = (
  items: PayoutTransactionItem[],
  options: {
    searchQuery?: string;
    statusFilter?: string;
    sortOrder?: 'Newest' | 'Oldest' | 'HighAmount' | 'LowAmount' | string;
  }
): PayoutTransactionItem[] => {
  const { searchQuery = '', statusFilter = 'All', sortOrder = 'Newest' } = options;
  let result = [...items];

  if (statusFilter !== 'All') {
    result = result.filter((item) => item.statusCategory === statusFilter);
  }

  const trimmedSearch = searchQuery.trim().toLowerCase();
  if (trimmedSearch.length > 0) {
    result = result.filter(
      (item) =>
        item.clientName.toLowerCase().includes(trimmedSearch) ||
        item.planName.toLowerCase().includes(trimmedSearch) ||
        (item.referenceId && item.referenceId.toLowerCase().includes(trimmedSearch)) ||
        item.statusLabel.toLowerCase().includes(trimmedSearch)
    );
  }

  if (sortOrder === 'Newest') {
    result.sort((a, b) => (b.capturedAt || '').localeCompare(a.capturedAt || ''));
  } else if (sortOrder === 'Oldest') {
    result.sort((a, b) => (a.capturedAt || '').localeCompare(b.capturedAt || ''));
  } else if (sortOrder === 'HighAmount') {
    result.sort((a, b) => b.netAmount - a.netAmount);
  } else if (sortOrder === 'LowAmount') {
    result.sort((a, b) => a.netAmount - b.netAmount);
  }

  return result;
};

export const buildTransactionDetailParams = (item: PayoutTransactionItem) => ({
  id: item.id,
  name: item.clientName,
  plan: item.planName,
  image: item.clientAvatar || '',
  date: formatTransactionDate(item.capturedAt),
  price: formatPayoutCurrency(item.netAmount, item.currency),
  grossAmount: formatPayoutCurrency(item.grossAmount, item.currency),
  commissionDeducted: formatPayoutCurrency(item.commissionDeducted, item.currency),
  netAmount: formatPayoutCurrency(item.netAmount, item.currency),
  currency: item.currency,
  status: item.statusLabel,
  statusCategory: item.statusCategory,
  referenceId: item.referenceId || '',
  paymentMethod: item.paymentMethod || '',
  settledAt: item.settledAt ? formatTransactionDate(item.settledAt) : '',
});

