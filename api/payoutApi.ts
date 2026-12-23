import api from './apiInstance';
import { ENDPOINTS } from './endpoint';
import { resolveMediaUrl } from '@/store/useEnvStore';

export interface PayoutSummaryData {
  currency: string;
  grossCollected: number;
  commissionDeducted: number;
  netEarned: number;
  settledToBank: number;
  pending: number;
  transactionCount: number;
  basis: string;
}

export interface PayoutSummaryParams {
  from?: string;
  to?: string;
}

export type PayoutTransactionCategory = 'settled' | 'processing' | 'pending' | 'failed';

export interface PayoutTransactionItem {
  id: string;
  documentId?: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAvatar?: string;
  planName: string;
  currency: string;
  grossAmount: number;
  commissionDeducted: number;
  netAmount: number;
  statusRaw: string;
  statusLabel: string;
  statusCategory: PayoutTransactionCategory;
  capturedAt: string;
  settledAt?: string;
  referenceId?: string;
  paymentMethod?: string;
  raw?: any;
}

export interface PayoutTransactionsPagination {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
}

export interface PayoutTransactionsResponse {
  results: PayoutTransactionItem[];
  pagination: PayoutTransactionsPagination;
}

export interface PayoutTransactionsParams {
  page?: number;
  pageSize?: number;
  from?: string;
  to?: string;
}

const MONTH_SHORT_LOWER = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];

const toSafeNumber = (val: unknown, fallback = 0): number => {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : fallback;
  }
  if (typeof val === 'string' && val.trim().length > 0) {
    const cleaned = val.replace(/[^0-9.-]/g, '');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
};

/**
 * Formats a YYYY-MM-DD or Date into "dd-mmm" (e.g. "25-nov") for backends
 * that expect short day-month query params.
 */
export const formatToShortDayMonth = (value: string | Date): string => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{1,2}-[a-zA-Z]{3}$/.test(trimmed)) {
      return trimmed.toLowerCase();
    }
    const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
      const monthIdx = parseInt(ymdMatch[2], 10) - 1;
      const day = parseInt(ymdMatch[3], 10);
      const monthName = MONTH_SHORT_LOWER[monthIdx] || 'jan';
      return `${day}-${monthName}`;
    }
  }

  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return `${d.getDate()}-${MONTH_SHORT_LOWER[d.getMonth()]}`;
};

export const formatDateYMD = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const classifyStatus = (
  rawStatus?: string
): { label: string; category: PayoutTransactionCategory } => {
  const normalized = String(rawStatus || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

  if (
    normalized === 'settled' ||
    normalized === 'paid' ||
    normalized === 'paid_out' ||
    normalized === 'completed' ||
    normalized === 'captured' ||
    normalized === 'success' ||
    normalized === 'transferred'
  ) {
    const labelMap: Record<string, string> = {
      settled: 'Settled',
      paid: 'Paid',
      paid_out: 'Paid Out',
      completed: 'Settled',
      captured: 'Captured',
      success: 'Settled',
      transferred: 'Transferred',
    };
    return { label: labelMap[normalized] || 'Settled', category: 'settled' };
  }

  if (
    normalized === 'processing' ||
    normalized === 'in_progress' ||
    normalized === 'initiated' ||
    normalized === 'queued'
  ) {
    return { label: 'Processing', category: 'processing' };
  }

  if (
    normalized === 'failed' ||
    normalized === 'refunded' ||
    normalized === 'reversed' ||
    normalized === 'cancelled' ||
    normalized === 'rejected'
  ) {
    return {
      label: normalized.charAt(0).toUpperCase() + normalized.slice(1),
      category: 'failed',
    };
  }

  return { label: 'Pending', category: 'pending' };
};

export const normalizePayoutSummary = (rawResponse: any): PayoutSummaryData => {
  const root = rawResponse?.data && !Array.isArray(rawResponse.data)
    ? rawResponse.data
    : rawResponse || {};
  const attrs = root?.attributes || root;

  return {
    currency: String(attrs?.currency || 'INR').toUpperCase(),
    grossCollected: toSafeNumber(attrs?.grossCollected ?? attrs?.gross_collected, 0),
    commissionDeducted: toSafeNumber(attrs?.commissionDeducted ?? attrs?.commission_deducted, 0),
    netEarned: toSafeNumber(attrs?.netEarned ?? attrs?.net_earned, 0),
    settledToBank: toSafeNumber(attrs?.settledToBank ?? attrs?.settled_to_bank, 0),
    pending: toSafeNumber(attrs?.pending ?? attrs?.pendingAmount ?? attrs?.pending_amount, 0),
    transactionCount: toSafeNumber(
      attrs?.transactionCount ?? attrs?.transaction_count ?? attrs?.totalTransactions,
      0
    ),
    basis: String(attrs?.basis || 'payment_captured_at'),
  };
};

export const normalizePayoutTransaction = (item: any, index: number): PayoutTransactionItem => {
  const attrs = item?.attributes || item || {};
  const clientObj = attrs?.client || attrs?.member || attrs?.user || {};
  const planObj = attrs?.membershipPlan || attrs?.planDetails || attrs?.membership || {};

  const grossAmount = toSafeNumber(
    attrs?.grossAmount ??
      attrs?.grossCollected ??
      attrs?.gross_amount ??
      attrs?.totalAmount ??
      attrs?.amountPaid ??
      attrs?.paidAmount ??
      attrs?.amount ??
      attrs?.price,
    0
  );

  const commissionDeducted = toSafeNumber(
    attrs?.commissionDeducted ??
      attrs?.commission_deducted ??
      attrs?.commission ??
      attrs?.platformFee ??
      attrs?.fee,
    0
  );

  const explicitNet =
    attrs?.netEarned ??
    attrs?.net_earned ??
    attrs?.netAmount ??
    attrs?.net_amount ??
    attrs?.ownerPayout ??
    attrs?.payoutAmount ??
    attrs?.settledAmount;

  const netAmount =
    explicitNet !== undefined && explicitNet !== null
      ? toSafeNumber(explicitNet, 0)
      : Math.max(0, grossAmount - commissionDeducted);

  const statusRaw = String(
    attrs?.payoutStatus ||
      attrs?.settlementStatus ||
      attrs?.status ||
      attrs?.paymentStatus ||
      'pending'
  );
  const { label: statusLabel, category: statusCategory } = classifyStatus(statusRaw);

  const avatarRaw =
    attrs?.selfieUrl ||
    attrs?.avatar ||
    attrs?.image ||
    clientObj?.selfieUrl ||
    clientObj?.selfieUploadUrl ||
    clientObj?.avatar ||
    clientObj?.profileImage ||
    '';

  const planRaw =
    attrs?.planName ||
    (typeof attrs?.plan === 'string' ? attrs.plan : attrs?.plan?.name || attrs?.plan?.title) ||
    planObj?.name ||
    planObj?.title ||
    planObj?.plan ||
    attrs?.membershipType ||
    attrs?.description ||
    'Membership Pass';

  const idValue =
    item?.id ||
    item?.documentId ||
    attrs?.id ||
    attrs?.documentId ||
    attrs?.transactionId ||
    attrs?.paymentId ||
    `txn-${index}`;

  return {
    id: String(idValue),
    documentId:
      item?.documentId || attrs?.documentId ? String(item?.documentId || attrs?.documentId) : undefined,
    clientName: String(
      attrs?.clientName ||
        attrs?.memberName ||
        attrs?.customerName ||
        attrs?.userName ||
        clientObj?.name ||
        clientObj?.fullName ||
        clientObj?.username ||
        attrs?.title ||
        'Gym Member'
    ),
    clientEmail: String(attrs?.clientEmail || clientObj?.email || ''),
    clientPhone: String(attrs?.clientPhone || attrs?.phoneNumber || clientObj?.phoneNumber || ''),
    clientAvatar: avatarRaw ? resolveMediaUrl(String(avatarRaw)) : '',
    planName: String(planRaw),
    currency: String(attrs?.currency || 'INR').toUpperCase(),
    grossAmount,
    commissionDeducted,
    netAmount,
    statusRaw,
    statusLabel,
    statusCategory,
    capturedAt: String(
      attrs?.paymentCapturedAt ||
        attrs?.payment_captured_at ||
        attrs?.capturedAt ||
        attrs?.settledAt ||
        attrs?.paidAt ||
        attrs?.createdAt ||
        attrs?.date ||
        ''
    ),
    settledAt: String(attrs?.settledAt || attrs?.paidAt || ''),
    referenceId: String(
      attrs?.utr ||
        attrs?.utrNumber ||
        attrs?.payoutId ||
        attrs?.transferId ||
        attrs?.razorpayPaymentId ||
        attrs?.razorpayOrderId ||
        attrs?.referenceId ||
        attrs?.transactionId ||
        attrs?.paymentId ||
        ''
    ),
    paymentMethod: String(attrs?.paymentMethod || attrs?.method || attrs?.paymentMode || ''),
    raw: item,
  };
};

export const normalizePayoutTransactionsResponse = (
  rawResponse: any,
  requestedPage = 1,
  requestedPageSize = 20
): PayoutTransactionsResponse => {
  const root = rawResponse || {};
  const listRaw = Array.isArray(root?.results)
    ? root.results
    : Array.isArray(root?.data)
      ? root.data
      : Array.isArray(root?.transactions)
        ? root.transactions
        : Array.isArray(root)
          ? root
          : [];

  const paginationRaw = root?.pagination || root?.meta?.pagination || {};
  const total = toSafeNumber(paginationRaw?.total, listRaw.length);
  const pageSize = toSafeNumber(paginationRaw?.pageSize, requestedPageSize) || requestedPageSize;
  const page = toSafeNumber(paginationRaw?.page, requestedPage) || requestedPage;
  const computedPageCount = total > 0 ? Math.ceil(total / pageSize) : 0;
  const pageCount = toSafeNumber(paginationRaw?.pageCount, computedPageCount);

  return {
    results: listRaw.map((item: any, idx: number) =>
      normalizePayoutTransaction(item, (page - 1) * pageSize + idx)
    ),
    pagination: {
      page,
      pageSize,
      total,
      pageCount,
    },
  };
};

const isBadDateRangeStatus = (err: any): boolean => {
  const status = err?.response?.status;
  return status === 400 || status === 422;
};

export const payoutApi = {
  /**
   * Fetch gym owner payouts & earnings summary
   * GET /api/club-owner/payouts/summary?from=...&to=...
   */
  getSummary: async (params?: PayoutSummaryParams): Promise<PayoutSummaryData> => {
    const cleanParams: Record<string, string> = {};
    if (params?.from) cleanParams.from = params.from;
    if (params?.to) cleanParams.to = params.to;
    const hasDates = Object.keys(cleanParams).length > 0;

    try {
      const response = await api.get(
        ENDPOINTS.PAYOUTS_SUMMARY,
        hasDates ? { params: cleanParams } : undefined
      );
      return normalizePayoutSummary(response.data);
    } catch (err: any) {
      // Fallback 1: If YYYY-MM-DD was rejected with 400/422, retry using dd-mmm (e.g. 25-nov)
      if (hasDates && isBadDateRangeStatus(err)) {
        const shortParams: Record<string, string> = {};
        if (params?.from) shortParams.from = formatToShortDayMonth(params.from);
        if (params?.to) shortParams.to = formatToShortDayMonth(params.to);

        const changed =
          shortParams.from !== cleanParams.from || shortParams.to !== cleanParams.to;
        if (changed) {
          const retryRes = await api.get(ENDPOINTS.PAYOUTS_SUMMARY, { params: shortParams });
          return normalizePayoutSummary(retryRes.data);
        }
      }

      // Fallback 2: If omitting from/to returned 400/422 (backend requires explicit range), query YTD
      if (!hasDates && isBadDateRangeStatus(err)) {
        const now = new Date();
        const yearStart = new Date(now.getFullYear(), 0, 1);
        const ytdParams = {
          from: formatDateYMD(yearStart),
          to: formatDateYMD(now),
        };
        try {
          const ytdRes = await api.get(ENDPOINTS.PAYOUTS_SUMMARY, { params: ytdParams });
          return normalizePayoutSummary(ytdRes.data);
        } catch (ytdErr: any) {
          if (isBadDateRangeStatus(ytdErr)) {
            const shortYtdRes = await api.get(ENDPOINTS.PAYOUTS_SUMMARY, {
              params: {
                from: formatToShortDayMonth(yearStart),
                to: formatToShortDayMonth(now),
              },
            });
            return normalizePayoutSummary(shortYtdRes.data);
          }
          throw ytdErr;
        }
      }

      throw err;
    }
  },

  /**
   * Fetch paginated gym owner payout transactions
   * GET /api/club-owner/payouts/transactions?page=1&pageSize=20
   */
  getTransactions: async (
    params?: PayoutTransactionsParams
  ): Promise<PayoutTransactionsResponse> => {
    const page = params?.page ?? 1;
    const pageSize = params?.pageSize ?? 20;

    const queryParams: Record<string, string | number> = { page, pageSize };
    if (params?.from) queryParams.from = params.from;
    if (params?.to) queryParams.to = params.to;

    try {
      const response = await api.get(ENDPOINTS.PAYOUTS_TRANSACTIONS, { params: queryParams });
      return normalizePayoutTransactionsResponse(response.data, page, pageSize);
    } catch (err: any) {
      // If optional date params caused a 400/422 on transactions endpoint, retry with short format or base pagination
      if ((params?.from || params?.to) && isBadDateRangeStatus(err)) {
        try {
          const shortParams: Record<string, string | number> = { page, pageSize };
          if (params?.from) shortParams.from = formatToShortDayMonth(params.from);
          if (params?.to) shortParams.to = formatToShortDayMonth(params.to);
          const retryShort = await api.get(ENDPOINTS.PAYOUTS_TRANSACTIONS, { params: shortParams });
          return normalizePayoutTransactionsResponse(retryShort.data, page, pageSize);
        } catch {
          const fallbackRes = await api.get(ENDPOINTS.PAYOUTS_TRANSACTIONS, {
            params: { page, pageSize },
          });
          return normalizePayoutTransactionsResponse(fallbackRes.data, page, pageSize);
        }
      }
      throw err;
    }
  },
};
