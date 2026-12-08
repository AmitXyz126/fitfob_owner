export interface OwnerNotificationRouteTarget {
  pathname: string;
  params?: Record<string, string>;
  dedupeKey?: string;
}

let pendingTarget: OwnerNotificationRouteTarget | null = null;
const handledKeys = new Set<string>();
const subscribers = new Set<() => void>();

function notifySubscribers() {
  subscribers.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

function recordHandledKey(key?: string): boolean {
  if (!key) return true;
  if (handledKeys.has(key)) return false;
  handledKeys.add(key);
  if (handledKeys.size > 50) {
    const first = handledKeys.values().next().value;
    if (first) handledKeys.delete(first);
  }
  return true;
}

export function extractOwnerNotificationData(payload: any): Record<string, any> {
  if (!payload) return {};
  if (payload?.notification?.request?.content?.data) {
    return payload.notification.request.content.data;
  }
  if (payload?.request?.content?.data) {
    return payload.request.content.data;
  }
  if (payload?.data && typeof payload.data === 'object') {
    return payload.data;
  }
  return typeof payload === 'object' ? payload : {};
}

export function extractOwnerNotificationIdentifier(payload: any): string {
  return String(
    payload?.messageId ||
      payload?.notification?.request?.identifier ||
      payload?.request?.identifier ||
      ''
  ).trim();
}

export function resolveOwnerNotificationTarget(
  payload: any
): OwnerNotificationRouteTarget | null {
  const data = extractOwnerNotificationData(payload);
  const msgId = extractOwnerNotificationIdentifier(payload);

  const type = String(data?.type || '').trim().toUpperCase();
  const screen = String(data?.screen || '').trim();
  const route = String(data?.route || '').trim();

  if (
    type === 'QR_CHECKIN_SUCCESS' ||
    screen === 'CheckinListScreen' ||
    route === '/checkin-list'
  ) {
    const uniqueSuffix = String(data?.checkinId || data?.checkinTime || msgId || '').trim();
    return {
      pathname: '/checkin-list',
      dedupeKey: uniqueSuffix ? `owner-checkin:${uniqueSuffix}` : undefined,
    };
  }

  if (
    screen === 'TrialManagerScreen' ||
    type === 'GYM_TRIAL_BOOKED' ||
    type === 'GYM_TRIAL_CANCELLED' ||
    type === 'GYM_TRIAL_RESCHEDULED'
  ) {
    return {
      pathname: '/TrialManagerScreen',
      dedupeKey: msgId ? `owner-trial:${msgId}` : undefined,
    };
  }

  if (screen === 'TrialGuestsScreen') {
    return {
      pathname: '/TrialGuestsScreen',
      dedupeKey: msgId ? `owner-trial-guests:${msgId}` : undefined,
    };
  }

  if (screen === 'PendingApprovalsScreen' || type === 'MEMBERSHIP_PAY_AT_GYM') {
    return {
      pathname: '/offline-members',
      params: { tab: String(data?.tab || 'pending') },
      dedupeKey: msgId ? `owner-pay-at-gym:${msgId}` : undefined,
    };
  }

  if (route.startsWith('/')) {
    const params: Record<string, string> = {};
    if (data?.tab) params.tab = String(data.tab);
    return {
      pathname: route,
      params: Object.keys(params).length > 0 ? params : undefined,
      dedupeKey: msgId ? `owner-route:${route}:${msgId}` : undefined,
    };
  }

  return {
    pathname: '/notification',
    dedupeKey: msgId ? `owner-notif:${msgId}` : undefined,
  };
}

export function queueOwnerNotificationTarget(
  target: OwnerNotificationRouteTarget | null
): boolean {
  if (!target) return false;
  if (!recordHandledKey(target.dedupeKey)) return false;
  pendingTarget = target;
  notifySubscribers();
  return true;
}

export function consumePendingOwnerNotificationTarget(): OwnerNotificationRouteTarget | null {
  const current = pendingTarget;
  pendingTarget = null;
  return current;
}

export function subscribePendingOwnerNotificationTarget(
  listener: () => void
): () => void {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}
