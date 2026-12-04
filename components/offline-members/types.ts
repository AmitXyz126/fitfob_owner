export type OfflineMembersViewMode = 'dashboard' | 'add_member' | 'success';

export type PaymentMode = 'cash' | 'upi' | 'card' | 'pos' | 'bank_transfer';

export interface MemberItem {
  id: string;
  name: string;
  initials: string;
  avatarBg: string;
  avatarText: string;
  plan: string;
  expiryText: string;
  status: 'active' | 'expiring_soon' | 'invite_sent';
  phone: string;
  email?: string;
  claimStatus?: 'claimed' | 'unclaimed' | string;
  statusBadge?: string;
  statusColor?: string;
  startDate?: string;
  endDate?: string;
}

export interface PendingApprovalItem {
  id: string;
  documentId?: string;
  name: string;
  phone: string;
  plan: string;
  amount: string;
  timeAgo: string;
  raw?: any;
}

export interface PlanOption {
  id: string;
  name: string;
  price: string;
  months: number;
}

export const MEMBERSHIP_PLANS: PlanOption[] = [
  { id: 'monthly', name: '1-Month Basic', price: '₹2,000', months: 1 },
  { id: 'three_months', name: '3-Month Pro', price: '₹4,500', months: 3 },
  { id: 'six_months', name: '6-Month Gold', price: '₹8,000', months: 6 },
  { id: 'twelve_months', name: 'Annual Pro', price: '₹15,000', months: 12 },
];

export function formatTimeAgo(dateString?: string): string {
  if (!dateString) return 'Just now';
  try {
    const diffMs = Date.now() - new Date(dateString).getTime();
    if (isNaN(diffMs) || diffMs < 0) return 'Just now';
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin} min ago`;
    if (diffHour < 24) return `${diffHour} hr${diffHour > 1 ? 's' : ''} ago`;
    if (diffDay < 7) return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
    return new Date(dateString).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  } catch {
    return 'Recently';
  }
}

export function formatDateToYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateDisplay(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function computeEndDate(startDate: Date, months: number): Date {
  const end = new Date(startDate);
  end.setMonth(end.getMonth() + months);
  return end;
}

export function formatPlanTitle(duration?: string): string {
  switch (duration?.toLowerCase()) {
    case 'monthly':
    case '1_month':
      return '1-Month Basic';
    case 'three_months':
    case '3_months':
      return '3-Month Pro';
    case 'six_months':
    case '6_months':
      return '6-Month Gold';
    case 'twelve_months':
    case '12_months':
    case 'annual':
    case 'yearly':
      return 'Annual Pro';
    default:
      return duration ? duration.replace(/_/g, ' ') : 'Membership Plan';
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'MB';
}

export function isValidEmailAddress(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}
