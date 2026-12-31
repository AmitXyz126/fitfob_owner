export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type ShiftKey = 'morning' | 'afternoon' | 'evening';

export type ScheduleMode = 'full_day' | 'shifts';

export interface ShiftTiming {
  enabled: boolean;
  openTime: string; // 24h "HH:MM"
  closeTime: string; // 24h "HH:MM"
}

export interface DayTimingConfig {
  isOpen: boolean;
  mode: ScheduleMode;
  fullDay: {
    openTime: string;
    closeTime: string;
  };
  shifts: Record<ShiftKey, ShiftTiming>;
}

export interface EverydayTimingConfig {
  mode: ScheduleMode;
  fullDay: {
    openTime: string;
    closeTime: string;
  };
  shifts: Record<ShiftKey, ShiftTiming>;
}

export interface GymTimingState {
  version: 2;
  isEverydayMode: boolean;
  everyday: EverydayTimingConfig;
  days: Record<DayKey, DayTimingConfig>;
}

export const DAYS_CONFIG: { key: DayKey; name: string; short: string }[] = [
  { key: 'monday', name: 'Monday', short: 'Mon' },
  { key: 'tuesday', name: 'Tuesday', short: 'Tue' },
  { key: 'wednesday', name: 'Wednesday', short: 'Wed' },
  { key: 'thursday', name: 'Thursday', short: 'Thu' },
  { key: 'friday', name: 'Friday', short: 'Fri' },
  { key: 'saturday', name: 'Saturday', short: 'Sat' },
  { key: 'sunday', name: 'Sunday', short: 'Sun' },
];

export const SHIFTS_CONFIG: {
  key: ShiftKey;
  label: string;
  onlyBadge: string;
  defaultOpen: string;
  defaultClose: string;
  defaultEnabled: boolean;
}[] = [
  {
    key: 'morning',
    label: 'Morning',
    onlyBadge: 'Morning Only',
    defaultOpen: '06:00',
    defaultClose: '11:00',
    defaultEnabled: true,
  },
  {
    key: 'afternoon',
    label: 'Afternoon',
    onlyBadge: 'Afternoon Only',
    defaultOpen: '12:00',
    defaultClose: '16:00',
    defaultEnabled: false,
  },
  {
    key: 'evening',
    label: 'Evening',
    onlyBadge: 'Evening Only',
    defaultOpen: '16:00',
    defaultClose: '22:00',
    defaultEnabled: true,
  },
];

export const createDefaultShifts = (): Record<ShiftKey, ShiftTiming> => ({
  morning: { enabled: true, openTime: '06:00', closeTime: '11:00' },
  afternoon: { enabled: false, openTime: '12:00', closeTime: '16:00' },
  evening: { enabled: true, openTime: '16:00', closeTime: '22:00' },
});

export const createDefaultScheduleTemplate = (): EverydayTimingConfig => ({
  mode: 'shifts',
  fullDay: { openTime: '06:00', closeTime: '22:00' },
  shifts: createDefaultShifts(),
});

export const cloneScheduleTemplate = (
  tpl: EverydayTimingConfig
): EverydayTimingConfig => ({
  mode: tpl.mode,
  fullDay: { ...tpl.fullDay },
  shifts: {
    morning: { ...tpl.shifts.morning },
    afternoon: { ...tpl.shifts.afternoon },
    evening: { ...tpl.shifts.evening },
  },
});

export const createDefaultDayConfig = (
  isOpen = true,
  template?: EverydayTimingConfig
): DayTimingConfig => {
  const base = cloneScheduleTemplate(template || createDefaultScheduleTemplate());
  return {
    isOpen,
    ...base,
  };
};

export const createDefaultGymTimingState = (): GymTimingState => {
  const everyday = createDefaultScheduleTemplate();
  const days = {} as Record<DayKey, DayTimingConfig>;
  DAYS_CONFIG.forEach(({ key }) => {
    days[key] = createDefaultDayConfig(true, everyday);
  });
  return {
    version: 2,
    isEverydayMode: true,
    everyday,
    days,
  };
};

export const parseTimeToDate = (val: any, defaultTime24 = '06:00'): Date => {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return new Date(val.getTime());
  }

  const fallbackParts = defaultTime24.split(':');
  const fallbackHour = parseInt(fallbackParts[0] || '6', 10) || 6;
  const fallbackMin = parseInt(fallbackParts[1] || '0', 10) || 0;

  if (typeof val === 'number') {
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d;
  }

  if (typeof val === 'string') {
    const clean = val.trim();
    if (clean) {
      // 1. 12-hour format ("06:00 AM", "4:30 PM", "10:00:00 PM")
      const ampmMatch = clean.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)/i);
      if (ampmMatch) {
        let hours = parseInt(ampmMatch[1], 10);
        const minutes = parseInt(ampmMatch[2], 10);
        const ampm = ampmMatch[3].toUpperCase();
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
        const d = new Date();
        d.setHours(hours, minutes, 0, 0);
        return d;
      }

      // 2. ISO date-time string
      if (clean.includes('T')) {
        const parsedIso = new Date(clean);
        if (!isNaN(parsedIso.getTime())) {
          const d = new Date();
          d.setHours(parsedIso.getHours(), parsedIso.getMinutes(), 0, 0);
          return d;
        }
        const isoTimeMatch = clean.match(/T(\d{1,2}):(\d{2})/);
        if (isoTimeMatch) {
          const d = new Date();
          d.setHours(
            parseInt(isoTimeMatch[1], 10),
            parseInt(isoTimeMatch[2], 10),
            0,
            0
          );
          return d;
        }
      }

      // 3. 24-hour format ("06:00", "16:30", "22:00:00")
      const time24Match = clean.match(/^(\d{1,2}):(\d{2})/);
      if (time24Match) {
        const hours = parseInt(time24Match[1], 10);
        const minutes = parseInt(time24Match[2], 10);
        if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
          const d = new Date();
          d.setHours(hours, minutes, 0, 0);
          return d;
        }
      }
    }
  }

  const fallback = new Date();
  fallback.setHours(fallbackHour, fallbackMin, 0, 0);
  return fallback;
};

export const normalizeTime24h = (val: any, defaultTime24 = '06:00'): string => {
  const d = parseTimeToDate(val, defaultTime24);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
};

export const formatTime12h = (val: any, defaultTime24 = '06:00'): string => {
  const d = parseTimeToDate(val, defaultTime24);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
};

export const time24ToMinutes = (time24: string): number => {
  const normalized = normalizeTime24h(time24);
  const [h, m] = normalized.split(':').map((n) => parseInt(n, 10));
  return h * 60 + m;
};

const hydrateTemplateFromApiEntry = (entry: any): EverydayTimingConfig => {
  const base = createDefaultScheduleTemplate();
  if (!entry || typeof entry !== 'object') return base;

  if (Array.isArray(entry.slots) && entry.slots.length > 0) {
    const shifts = createDefaultShifts();
    // Reset all shifts disabled first so only returned slots stay enabled
    SHIFTS_CONFIG.forEach(({ key }) => {
      shifts[key].enabled = false;
    });

    entry.slots.forEach((slot: any) => {
      const shiftRaw = String(slot?.shift || '').toLowerCase().trim() as ShiftKey;
      if (shiftRaw === 'morning' || shiftRaw === 'afternoon' || shiftRaw === 'evening') {
        const meta = SHIFTS_CONFIG.find((s) => s.key === shiftRaw)!;
        shifts[shiftRaw] = {
          enabled: true,
          openTime: normalizeTime24h(slot?.openingTime || slot?.openTime, meta.defaultOpen),
          closeTime: normalizeTime24h(slot?.closingTime || slot?.closeTime, meta.defaultClose),
        };
      }
    });

    return {
      mode: 'shifts',
      fullDay: {
        openTime: normalizeTime24h(entry.openingTime, '06:00'),
        closeTime: normalizeTime24h(entry.closingTime, '22:00'),
      },
      shifts,
    };
  }

  if (entry.openingTime && entry.closingTime) {
    return {
      mode: 'full_day',
      fullDay: {
        openTime: normalizeTime24h(entry.openingTime, '06:00'),
        closeTime: normalizeTime24h(entry.closingTime, '22:00'),
      },
      shifts: createDefaultShifts(),
    };
  }

  return base;
};

const areTemplatesEqual = (a: EverydayTimingConfig, b: EverydayTimingConfig): boolean => {
  if (a.mode !== b.mode) return false;
  if (a.mode === 'full_day') {
    return a.fullDay.openTime === b.fullDay.openTime && a.fullDay.closeTime === b.fullDay.closeTime;
  }
  return SHIFTS_CONFIG.every(({ key }) => {
    const sa = a.shifts[key];
    const sb = b.shifts[key];
    if (sa.enabled !== sb.enabled) return false;
    if (!sa.enabled) return true;
    return sa.openTime === sb.openTime && sa.closeTime === sb.closeTime;
  });
};

export const hydrateGymTimingState = (
  schedulingRaw: any,
  fallbackOpen?: any,
  fallbackClose?: any
): GymTimingState => {
  let scheduling = schedulingRaw;
  if (typeof scheduling === 'string') {
    try {
      scheduling = JSON.parse(scheduling);
    } catch {
      scheduling = null;
    }
  }

  if (!scheduling || typeof scheduling !== 'object') {
    if (fallbackOpen || fallbackClose) {
      const fullDayTemplate: EverydayTimingConfig = {
        mode: 'full_day',
        fullDay: {
          openTime: normalizeTime24h(fallbackOpen, '06:00'),
          closeTime: normalizeTime24h(fallbackClose, '22:00'),
        },
        shifts: createDefaultShifts(),
      };
      const days = {} as Record<DayKey, DayTimingConfig>;
      DAYS_CONFIG.forEach(({ key }) => {
        days[key] = createDefaultDayConfig(true, fullDayTemplate);
      });
      return {
        version: 2,
        isEverydayMode: true,
        everyday: fullDayTemplate,
        days,
      };
    }
    return createDefaultGymTimingState();
  }

  // Case 1: `scheduling.everyday` is explicitly present
  if (scheduling.everyday && typeof scheduling.everyday === 'object') {
    const everyday = hydrateTemplateFromApiEntry(scheduling.everyday);
    const days = {} as Record<DayKey, DayTimingConfig>;
    DAYS_CONFIG.forEach(({ key }) => {
      const dayEntry = scheduling[key];
      if (dayEntry === 'closed') {
        days[key] = createDefaultDayConfig(false, everyday);
      } else if (dayEntry && typeof dayEntry === 'object') {
        days[key] = { isOpen: true, ...hydrateTemplateFromApiEntry(dayEntry) };
      } else {
        days[key] = createDefaultDayConfig(true, everyday);
      }
    });

    return {
      version: 2,
      isEverydayMode: true,
      everyday,
      days,
    };
  }

  // Case 2: Per-day map (`monday`..`sunday`)
  const days = {} as Record<DayKey, DayTimingConfig>;
  const openTemplates: EverydayTimingConfig[] = [];

  DAYS_CONFIG.forEach(({ key }) => {
    const dayEntry = scheduling[key];
    if (!dayEntry || dayEntry === 'closed') {
      days[key] = createDefaultDayConfig(false);
    } else if (typeof dayEntry === 'object') {
      const hasSlots = Array.isArray(dayEntry.slots) && dayEntry.slots.length > 0;
      const hasRange = Boolean(dayEntry.openingTime && dayEntry.closingTime);
      if (hasSlots || hasRange) {
        const tpl = hydrateTemplateFromApiEntry(dayEntry);
        days[key] = { isOpen: true, ...tpl };
        openTemplates.push(tpl);
      } else {
        days[key] = createDefaultDayConfig(false);
      }
    } else {
      days[key] = createDefaultDayConfig(false);
    }
  });

  const allSameTemplate =
    openTemplates.length > 0 &&
    openTemplates.every((tpl) => areTemplatesEqual(tpl, openTemplates[0]));

  const everyday = openTemplates.length > 0
    ? cloneScheduleTemplate(openTemplates[0])
    : createDefaultScheduleTemplate();

  // Fill closed days' internal template with everyday so toggling them ON starts cleanly
  DAYS_CONFIG.forEach(({ key }) => {
    if (!days[key].isOpen) {
      days[key] = createDefaultDayConfig(false, everyday);
    }
  });

  return {
    version: 2,
    isEverydayMode: allSameTemplate,
    everyday,
    days,
  };
};

export const serializeDayScheduleEntry = (
  tpl: EverydayTimingConfig
):
  | { openingTime: string; closingTime: string }
  | { slots: { shift: ShiftKey; openingTime: string; closingTime: string }[] }
  | null => {
  if (tpl.mode === 'full_day') {
    return {
      openingTime: normalizeTime24h(tpl.fullDay.openTime, '06:00'),
      closingTime: normalizeTime24h(tpl.fullDay.closeTime, '22:00'),
    };
  }

  const slots = SHIFTS_CONFIG.filter(({ key }) => tpl.shifts[key]?.enabled).map(
    ({ key, defaultOpen, defaultClose }) => ({
      shift: key,
      openingTime: normalizeTime24h(tpl.shifts[key].openTime, defaultOpen),
      closingTime: normalizeTime24h(tpl.shifts[key].closeTime, defaultClose),
    })
  );

  if (slots.length === 0) return null;
  return { slots };
};

export const getScheduleBounds24h = (
  tpl: EverydayTimingConfig
): { openingTime: string; closingTime: string } => {
  if (tpl.mode === 'full_day') {
    return {
      openingTime: normalizeTime24h(tpl.fullDay.openTime, '06:00'),
      closingTime: normalizeTime24h(tpl.fullDay.closeTime, '22:00'),
    };
  }

  const enabled = SHIFTS_CONFIG.filter(({ key }) => tpl.shifts[key]?.enabled).map(
    ({ key, defaultOpen, defaultClose }) => ({
      openTime: normalizeTime24h(tpl.shifts[key].openTime, defaultOpen),
      closeTime: normalizeTime24h(tpl.shifts[key].closeTime, defaultClose),
    })
  );

  if (enabled.length === 0) {
    return { openingTime: '06:00', closingTime: '22:00' };
  }

  let earliest = enabled[0].openTime;
  let latest = enabled[0].closeTime;
  enabled.forEach((s) => {
    if (time24ToMinutes(s.openTime) < time24ToMinutes(earliest)) earliest = s.openTime;
    if (time24ToMinutes(s.closeTime) > time24ToMinutes(latest)) latest = s.closeTime;
  });
  return { openingTime: earliest, closingTime: latest };
};

export const validateGymTimingState = (state: GymTimingState): string | null => {
  const openDays = DAYS_CONFIG.filter(({ key }) => state.days[key]?.isOpen);
  if (openDays.length === 0) {
    return 'Please keep at least one open day with valid gym timing.';
  }

  const validateTemplate = (tpl: EverydayTimingConfig, label: string): string | null => {
    if (tpl.mode === 'full_day') {
      const openMin = time24ToMinutes(tpl.fullDay.openTime);
      const closeMin = time24ToMinutes(tpl.fullDay.closeTime);
      if (openMin >= closeMin) {
        return `${label}: Closing time must be later than opening time.`;
      }
      return null;
    }

    const enabledShifts = SHIFTS_CONFIG.filter(({ key }) => tpl.shifts[key]?.enabled);
    if (enabledShifts.length === 0) {
      return `${label}: Please enable at least one shift (Morning, Afternoon, or Evening).`;
    }

    for (const { key, label: shiftLabel } of enabledShifts) {
      const shift = tpl.shifts[key];
      if (time24ToMinutes(shift.openTime) >= time24ToMinutes(shift.closeTime)) {
        return `${label} (${shiftLabel}): Closing time must be later than opening time.`;
      }
    }

    return null;
  };

  if (state.isEverydayMode) {
    return validateTemplate(state.everyday, 'Everyday Schedule');
  }

  for (const { key, name } of openDays) {
    const err = validateTemplate(state.days[key], name);
    if (err) return err;
  }

  return null;
};

export const buildWeekdaySchedulingPayload = (state: GymTimingState): Record<string, any> => {
  if (state.isEverydayMode) {
    const everyEntry = serializeDayScheduleEntry(state.everyday);
    const hasClosedDay = DAYS_CONFIG.some(({ key }) => !state.days[key]?.isOpen);

    if (!hasClosedDay && everyEntry) {
      return { everyday: everyEntry };
    }

    const perDayPayload: Record<string, any> = {};
    DAYS_CONFIG.forEach(({ key }) => {
      if (state.days[key]?.isOpen && everyEntry) {
        perDayPayload[key] = everyEntry;
      } else {
        perDayPayload[key] = 'closed';
      }
    });
    return perDayPayload;
  }

  const perDayPayload: Record<string, any> = {};
  DAYS_CONFIG.forEach(({ key }) => {
    const dayCfg = state.days[key];
    if (!dayCfg?.isOpen) {
      perDayPayload[key] = 'closed';
      return;
    }
    const serialized = serializeDayScheduleEntry(dayCfg);
    perDayPayload[key] = serialized || 'closed';
  });
  return perDayPayload;
};

export interface DaySummaryDisplay {
  isClosed: boolean;
  text: string;
  badge: string | null;
  isMultiShift: boolean;
}

export const getDaySummaryDisplay = (
  tpl: EverydayTimingConfig,
  isOpen: boolean
): DaySummaryDisplay => {
  if (!isOpen) {
    return {
      isClosed: true,
      text: 'Closed',
      badge: null,
      isMultiShift: false,
    };
  }

  if (tpl.mode === 'full_day') {
    return {
      isClosed: false,
      text: `${formatTime12h(tpl.fullDay.openTime, '06:00')} - ${formatTime12h(
        tpl.fullDay.closeTime,
        '22:00'
      )}`,
      badge: 'Full Day',
      isMultiShift: false,
    };
  }

  const enabled = SHIFTS_CONFIG.filter(({ key }) => tpl.shifts[key]?.enabled);
  if (enabled.length === 0) {
    return {
      isClosed: true,
      text: 'Closed',
      badge: null,
      isMultiShift: false,
    };
  }

  if (enabled.length === 1) {
    const only = enabled[0];
    const s = tpl.shifts[only.key];
    return {
      isClosed: false,
      text: `${formatTime12h(s.openTime, only.defaultOpen)} - ${formatTime12h(
        s.closeTime,
        only.defaultClose
      )}`,
      badge: only.onlyBadge,
      isMultiShift: false,
    };
  }

  const ranges = enabled.map(({ key, defaultOpen, defaultClose }) => {
    const s = tpl.shifts[key];
    return `${formatTime12h(s.openTime, defaultOpen)} - ${formatTime12h(
      s.closeTime,
      defaultClose
    )}`;
  });

  return {
    isClosed: false,
    text: ranges.join(', '),
    badge: null,
    isMultiShift: true,
  };
};

export const formatTimingSummaryFromApi = (
  schedulingRaw: any,
  fallbackOpen?: any,
  fallbackClose?: any
): string => {
  const hydrated = hydrateGymTimingState(schedulingRaw, fallbackOpen, fallbackClose);
  if (hydrated.isEverydayMode) {
    const summary = getDaySummaryDisplay(hydrated.everyday, true);
    return summary.text;
  }
  const firstOpen = DAYS_CONFIG.find(({ key }) => hydrated.days[key]?.isOpen);
  if (firstOpen) {
    const summary = getDaySummaryDisplay(hydrated.days[firstOpen.key], true);
    return summary.text;
  }
  return '06:00 AM - 10:00 PM';
};
