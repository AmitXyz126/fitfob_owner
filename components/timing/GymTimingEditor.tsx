import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomTimePickerModal } from '@/components/CustomTimePickerModal';
import { BottomSafeSpacer } from '@/components/BottomSafeSpacer';
import {
  DAYS_CONFIG,
  DayKey,
  DayTimingConfig,
  EverydayTimingConfig,
  GymTimingState,
  SHIFTS_CONFIG,
  ScheduleMode,
  ShiftKey,
  cloneScheduleTemplate,
  formatTime12h,
  getDaySummaryDisplay,
  normalizeTime24h,
  parseTimeToDate,
} from '@/utility/gymTiming';

interface GymTimingEditorProps {
  value: GymTimingState;
  onChange: (next: GymTimingState) => void;
  showSectionHeading?: boolean;
}

type ActivePickerState =
  | {
      scope: 'everyday' | DayKey;
      target: 'fullDay' | ShiftKey;
      field: 'openTime' | 'closeTime';
      useInlineOverlay?: boolean;
    }
  | null;

const ACCENT_RED = '#E23744';
const BLUSH_BG = '#FFF1F3';
const BLUSH_BORDER = '#FECDD3';

interface ScheduleControlsProps {
  template: EverydayTimingConfig;
  scope: 'everyday' | DayKey;
  useInlinePickerOverlay?: boolean;
  activePicker: ActivePickerState;
  onUpdateTemplate: (updater: (prev: EverydayTimingConfig) => EverydayTimingConfig) => void;
  onOpenPicker: (picker: NonNullable<ActivePickerState>) => void;
}

const ScheduleModeAndShiftControls: React.FC<ScheduleControlsProps> = ({
  template,
  scope,
  useInlinePickerOverlay = false,
  activePicker,
  onUpdateTemplate,
  onOpenPicker,
}) => {
  const handleModeChange = (mode: ScheduleMode) => {
    onUpdateTemplate((prev) => ({
      ...prev,
      mode,
    }));
  };

  const handleToggleShift = (shiftKey: ShiftKey) => {
    const meta = SHIFTS_CONFIG.find((s) => s.key === shiftKey)!;
    onUpdateTemplate((prev) => {
      const current = prev.shifts[shiftKey];
      const nextEnabled = !current.enabled;
      return {
        ...prev,
        shifts: {
          ...prev.shifts,
          [shiftKey]: {
            enabled: nextEnabled,
            openTime: current.openTime || meta.defaultOpen,
            closeTime: current.closeTime || meta.defaultClose,
          },
        },
      };
    });
  };

  const isActive = (target: 'fullDay' | ShiftKey, field: 'openTime' | 'closeTime') =>
    activePicker?.scope === scope &&
    activePicker?.target === target &&
    activePicker?.field === field;

  return (
    <View className="mt-3">
      {/* 2-Option Segmented Toggle: Full Day vs Morning / Afternoon / Evening */}
      <View
        className="flex-row rounded-full border bg-white p-1"
        style={{ borderColor: BLUSH_BORDER }}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleModeChange('full_day')}
          className="flex-1 items-center justify-center rounded-full py-2 px-2"
          style={{
            backgroundColor: template.mode === 'full_day' ? ACCENT_RED : 'transparent',
          }}>
          <Text
            numberOfLines={1}
            className="text-[12px] font-bold"
            style={{
              color: template.mode === 'full_day' ? '#FFFFFF' : '#475569',
            }}>
            Full Day
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleModeChange('shifts')}
          className="flex-[1.5] items-center justify-center rounded-full py-2 px-2"
          style={{
            backgroundColor: template.mode === 'shifts' ? ACCENT_RED : 'transparent',
          }}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            className="text-[11.5px] font-bold"
            style={{
              color: template.mode === 'shifts' ? '#FFFFFF' : '#475569',
            }}>
            Morning / Afternoon / Evening
          </Text>
        </TouchableOpacity>
      </View>

      {template.mode === 'full_day' ? (
        /* Full Day Single Open -> Close Row */
        <View className="mt-3 rounded-2xl border border-rose-100 bg-white/90 p-3">
          <View className="mb-2 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Ionicons name="time" size={14} color={ACCENT_RED} style={{ marginRight: 5 }} />
              <Text className="text-[12px] font-bold text-slate-800">Full Day Timing</Text>
            </View>
            <Text className="text-[10px] font-semibold text-slate-400">Tap time to edit</Text>
          </View>

          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() =>
                onOpenPicker({
                  scope,
                  target: 'fullDay',
                  field: 'openTime',
                  useInlineOverlay: useInlinePickerOverlay,
                })
              }
              className="flex-1 flex-row items-center justify-between rounded-xl border px-3 py-2"
              style={{
                borderColor: isActive('fullDay', 'openTime') ? ACCENT_RED : '#E2E8F0',
                backgroundColor: isActive('fullDay', 'openTime') ? BLUSH_BG : '#FFFFFF',
              }}>
              <View>
                <Text className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  Open
                </Text>
                <Text className="mt-0.5 text-[13px] font-bold text-slate-900">
                  {formatTime12h(template.fullDay.openTime, '06:00')}
                </Text>
              </View>
              <Ionicons name="pencil" size={12} color={ACCENT_RED} />
            </TouchableOpacity>

            <View className="px-2">
              <Ionicons name="arrow-forward" size={14} color="#94A3B8" />
            </View>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() =>
                onOpenPicker({
                  scope,
                  target: 'fullDay',
                  field: 'closeTime',
                  useInlineOverlay: useInlinePickerOverlay,
                })
              }
              className="flex-1 flex-row items-center justify-between rounded-xl border px-3 py-2"
              style={{
                borderColor: isActive('fullDay', 'closeTime') ? ACCENT_RED : '#E2E8F0',
                backgroundColor: isActive('fullDay', 'closeTime') ? BLUSH_BG : '#FFFFFF',
              }}>
              <View>
                <Text className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  Close
                </Text>
                <Text className="mt-0.5 text-[13px] font-bold text-slate-900">
                  {formatTime12h(template.fullDay.closeTime, '22:00')}
                </Text>
              </View>
              <Ionicons name="pencil" size={12} color={ACCENT_RED} />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        /* 3 Compact Shift Rows: Morning, Afternoon, Evening */
        <View className="mt-3 gap-y-2.5">
          {SHIFTS_CONFIG.map(({ key, label, defaultOpen, defaultClose }) => {
            const shift = template.shifts[key];
            const openActive = isActive(key, 'openTime');
            const closeActive = isActive(key, 'closeTime');

            return (
              <View key={key} className="flex-row items-center justify-between gap-2">
                {/* Left: Switch + Shift Label */}
                <View className="flex-row items-center shrink-0" style={{ minWidth: 112 }}>
                  <Switch
                    value={shift.enabled}
                    onValueChange={() => handleToggleShift(key)}
                    trackColor={{ false: '#CBD5E1', true: ACCENT_RED }}
                    thumbColor="#FFFFFF"
                    ios_backgroundColor="#CBD5E1"
                    style={{
                      transform: [{ scaleX: 0.78 }, { scaleY: 0.78 }],
                      marginLeft: -4,
                    }}
                  />
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleToggleShift(key)}
                    className="ml-0.5">
                    <Text
                      className="text-[13px] font-bold"
                      style={{ color: shift.enabled ? '#0F172A' : '#94A3B8' }}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Right: Open -> Close Pills or Closed Afternoon Break Pill */}
                {shift.enabled ? (
                  <View className="flex-1 flex-row items-center justify-end gap-1.5">
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() =>
                        onOpenPicker({
                          scope,
                          target: key,
                          field: 'openTime',
                          useInlineOverlay: useInlinePickerOverlay,
                        })
                      }
                      className="flex-1 flex-row items-center justify-center rounded-xl border bg-white px-2 py-1.5"
                      style={{
                        borderColor: openActive ? ACCENT_RED : '#E2E8F0',
                        backgroundColor: openActive ? '#FFF5F6' : '#FFFFFF',
                      }}>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                        className="text-[11.5px] font-bold text-slate-900">
                        {formatTime12h(shift.openTime, defaultOpen)}
                      </Text>
                      <Ionicons
                        name="pencil"
                        size={10}
                        color={ACCENT_RED}
                        style={{ marginLeft: 4 }}
                      />
                    </TouchableOpacity>

                    <Ionicons name="arrow-forward" size={12} color="#94A3B8" />

                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() =>
                        onOpenPicker({
                          scope,
                          target: key,
                          field: 'closeTime',
                          useInlineOverlay: useInlinePickerOverlay,
                        })
                      }
                      className="flex-1 flex-row items-center justify-center rounded-xl border bg-white px-2 py-1.5"
                      style={{
                        borderColor: closeActive ? ACCENT_RED : '#E2E8F0',
                        backgroundColor: closeActive ? '#FFF5F6' : '#FFFFFF',
                      }}>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                        className="text-[11.5px] font-bold text-slate-900">
                        {formatTime12h(shift.closeTime, defaultClose)}
                      </Text>
                      <Ionicons
                        name="pencil"
                        size={10}
                        color={ACCENT_RED}
                        style={{ marginLeft: 4 }}
                      />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleToggleShift(key)}
                    className="rounded-xl border border-rose-200/70 bg-rose-100/45 px-3 py-1.5">
                    <Text className="text-[11.5px] font-semibold text-slate-500">
                      {key === 'afternoon' ? 'Closed (Afternoon Break)' : 'Closed'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

export const GymTimingEditor: React.FC<GymTimingEditorProps> = ({
  value,
  onChange,
  showSectionHeading = true,
}) => {
  const [editingDayKey, setEditingDayKey] = useState<DayKey | null>(null);
  const [activePicker, setActivePicker] = useState<ActivePickerState>(null);

  const toggleEverydayMode = (enabled: boolean) => {
    setActivePicker(null);
    if (enabled) {
      // Preserve any closed day toggles when re-enabling Everyday Schedule, syncing open days to everyday
      const nextDays = { ...value.days };
      DAYS_CONFIG.forEach(({ key }) => {
        const wasOpen = value.days[key]?.isOpen ?? true;
        nextDays[key] = {
          isOpen: wasOpen,
          ...cloneScheduleTemplate(value.everyday),
        };
      });
      onChange({
        ...value,
        isEverydayMode: true,
        days: nextDays,
      });
    } else {
      onChange({
        ...value,
        isEverydayMode: false,
      });
    }
  };

  const handleUpdateEveryday = (
    updater: (prev: EverydayTimingConfig) => EverydayTimingConfig
  ) => {
    const nextEveryday = updater(value.everyday);
    const nextDays = { ...value.days };
    DAYS_CONFIG.forEach(({ key }) => {
      const currentlyOpen = value.days[key]?.isOpen ?? true;
      nextDays[key] = {
        isOpen: currentlyOpen,
        ...cloneScheduleTemplate(nextEveryday),
      };
    });
    onChange({
      ...value,
      everyday: nextEveryday,
      days: nextDays,
    });
  };

  const handleToggleDayOpen = (dayKey: DayKey) => {
    const currentDay = value.days[dayKey];
    const nextOpen = !currentDay?.isOpen;
    const baseTemplate = value.isEverydayMode
      ? cloneScheduleTemplate(value.everyday)
      : cloneScheduleTemplate(currentDay);

    onChange({
      ...value,
      days: {
        ...value.days,
        [dayKey]: {
          isOpen: nextOpen,
          ...baseTemplate,
        },
      },
    });
  };

  const handleUpdateDay = (
    dayKey: DayKey,
    updater: (prev: DayTimingConfig) => DayTimingConfig
  ) => {
    const currentDay = value.days[dayKey];
    onChange({
      ...value,
      days: {
        ...value.days,
        [dayKey]: updater(currentDay),
      },
    });
  };

  const applySelectedTime = (selectedDate: Date) => {
    if (!activePicker) return;
    const formatted24 = normalizeTime24h(selectedDate);
    const { scope, target, field } = activePicker;

    const applyToTemplate = (prev: EverydayTimingConfig): EverydayTimingConfig => {
      if (target === 'fullDay') {
        return {
          ...prev,
          fullDay: {
            ...prev.fullDay,
            [field]: formatted24,
          },
        };
      }
      return {
        ...prev,
        shifts: {
          ...prev.shifts,
          [target]: {
            ...prev.shifts[target],
            [field]: formatted24,
          },
        },
      };
    };

    if (scope === 'everyday') {
      handleUpdateEveryday(applyToTemplate);
    } else {
      handleUpdateDay(scope, (prevDay) => ({
        isOpen: prevDay.isOpen,
        ...applyToTemplate(prevDay),
      }));
    }

    setActivePicker(null);
  };

  const getPickerInitialDate = (): Date => {
    if (!activePicker) return parseTimeToDate('06:00');
    const tpl: EverydayTimingConfig =
      activePicker.scope === 'everyday' ? value.everyday : value.days[activePicker.scope];

    if (activePicker.target === 'fullDay') {
      return parseTimeToDate(
        tpl.fullDay[activePicker.field],
        activePicker.field === 'openTime' ? '06:00' : '22:00'
      );
    }
    const meta = SHIFTS_CONFIG.find((s) => s.key === activePicker.target)!;
    return parseTimeToDate(
      tpl.shifts[activePicker.target][activePicker.field],
      activePicker.field === 'openTime' ? meta.defaultOpen : meta.defaultClose
    );
  };

  const getPickerTitle = (): string => {
    if (!activePicker) return 'Select Time';
    const dayLabel =
      activePicker.scope === 'everyday'
        ? 'Everyday'
        : DAYS_CONFIG.find((d) => d.key === activePicker.scope)?.short || '';
    const slotLabel =
      activePicker.target === 'fullDay'
        ? 'Full Day'
        : SHIFTS_CONFIG.find((s) => s.key === activePicker.target)?.label || '';
    const fieldLabel = activePicker.field === 'openTime' ? 'Opening Time' : 'Closing Time';
    return `${dayLabel} • ${slotLabel} ${fieldLabel}`;
  };

  const editingDayMeta = editingDayKey
    ? DAYS_CONFIG.find((d) => d.key === editingDayKey)
    : null;
  const editingDayData = editingDayKey ? value.days[editingDayKey] : null;

  return (
    <View>
      {showSectionHeading && (
        <View className="mb-3">
          <Text className="font-bold text-[19px] text-slate-900">Gym Timing</Text>
          <Text className="mt-0.5 text-xs text-slate-500">
            Set your club timing schedule
          </Text>
        </View>
      )}

      {/* --- EVERYDAY SCHEDULE BLUSH CARD --- */}
      <View
        className="mb-4 rounded-2xl border p-3.5"
        style={{
          borderColor: value.isEverydayMode ? BLUSH_BORDER : '#E2E8F0',
          backgroundColor: value.isEverydayMode ? BLUSH_BG : '#FFFFFF',
        }}>
        <View className="flex-row items-center">
          <Switch
            value={value.isEverydayMode}
            onValueChange={toggleEverydayMode}
            trackColor={{ false: '#CBD5E1', true: ACCENT_RED }}
            thumbColor="#FFFFFF"
            ios_backgroundColor="#CBD5E1"
            style={{
              transform: [{ scaleX: 0.88 }, { scaleY: 0.88 }],
              marginLeft: -4,
            }}
          />
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => toggleEverydayMode(!value.isEverydayMode)}
            className="ml-2 flex-1">
            <Text className="font-bold text-[15px] text-slate-900">
              Everyday Schedule
            </Text>
            <Text className="mt-0.5 text-[11px] font-medium text-slate-500">
              {value.isEverydayMode
                ? 'Applied to all open days'
                : 'Turn ON to sync all open days, or tap any day below to customize'}
            </Text>
          </TouchableOpacity>
        </View>

        {value.isEverydayMode && (
          <ScheduleModeAndShiftControls
            template={value.everyday}
            scope="everyday"
            activePicker={activePicker}
            onUpdateTemplate={handleUpdateEveryday}
            onOpenPicker={(p) => setActivePicker(p)}
          />
        )}
      </View>

      {/* --- DAY / OPERATING SCHEDULE LIST --- */}
      <View
        className="mb-2 flex-row items-center justify-between border-b px-1 pb-2"
        style={{ borderColor: '#E2E8F0' }}>
        <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Day
        </Text>
        <Text className="text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Operating Schedule
        </Text>
      </View>

      <View className="gap-y-2.5">
        {DAYS_CONFIG.map(({ key, short }) => {
          const dayData = value.days[key];
          const displayTemplate = value.isEverydayMode ? value.everyday : dayData;
          const summary = getDaySummaryDisplay(displayTemplate, dayData.isOpen);
          const canTapDay = !value.isEverydayMode;

          return (
            <View
              key={key}
              className="flex-row items-center justify-between rounded-2xl border px-3 py-2.5"
              style={{
                borderColor: dayData.isOpen ? '#E2E8F0' : '#F1F5F9',
                backgroundColor: dayData.isOpen ? '#FFFFFF' : '#F8FAFC',
              }}>
              {/* Left: Toggle + 3-letter Day Name */}
              <View className="flex-row items-center shrink-0 pr-2">
                <Switch
                  value={dayData.isOpen}
                  onValueChange={() => handleToggleDayOpen(key)}
                  trackColor={{ false: '#CBD5E1', true: ACCENT_RED }}
                  thumbColor="#FFFFFF"
                  ios_backgroundColor="#CBD5E1"
                  style={{
                    transform: [{ scaleX: 0.82 }, { scaleY: 0.82 }],
                    marginLeft: -4,
                  }}
                />
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() =>
                    canTapDay ? setEditingDayKey(key) : handleToggleDayOpen(key)
                  }
                  className="ml-1 min-w-[36px]">
                  <Text
                    numberOfLines={1}
                    className="text-[13.5px] font-bold"
                    style={{ color: dayData.isOpen ? '#0F172A' : '#94A3B8' }}>
                    {short}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Right: Summary Pill / Edit Trigger */}
              {summary.isClosed ? (
                <TouchableOpacity
                  activeOpacity={canTapDay ? 0.75 : 1}
                  disabled={!canTapDay}
                  onPress={() => canTapDay && setEditingDayKey(key)}
                  className="rounded-lg bg-slate-100 px-3 py-1">
                  <Text className="text-[11.5px] font-semibold text-slate-500">Closed</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  activeOpacity={canTapDay ? 0.75 : 1}
                  disabled={!canTapDay}
                  onPress={() => canTapDay && setEditingDayKey(key)}
                  className="flex-1 flex-row items-center justify-end gap-1.5">
                  {summary.isMultiShift ? (
                    <View
                      className="flex-shrink rounded-lg px-2.5 py-1.5"
                      style={{ backgroundColor: BLUSH_BG }}>
                      <Text
                        className="text-right text-[11px] font-semibold text-slate-800"
                        numberOfLines={2}>
                        {summary.text}
                      </Text>
                    </View>
                  ) : (
                    <View className="flex-row flex-wrap items-center justify-end gap-1.5">
                      <Text className="text-[11.5px] font-semibold text-slate-700">
                        {summary.text}
                      </Text>
                      {summary.badge && (
                        <View
                          className="rounded-lg px-2 py-1"
                          style={{ backgroundColor: BLUSH_BG }}>
                          <Text
                            className="text-[10.5px] font-bold"
                            style={{ color: ACCENT_RED }}>
                            {summary.badge}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {canTapDay && (
                    <Ionicons
                      name="chevron-forward"
                      size={14}
                      color="#94A3B8"
                      style={{ marginLeft: 2 }}
                    />
                  )}
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </View>

      {/* --- PER-DAY BOTTOM SHEET EDITOR (When Everyday Schedule is OFF) --- */}
      <Modal
        visible={editingDayKey !== null}
        transparent
        animationType="slide"
        presentationStyle="overFullScreen"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => {
          setActivePicker(null);
          setEditingDayKey(null);
        }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
          <Pressable
            style={{ flex: 1 }}
            onPress={() => {
              setActivePicker(null);
              setEditingDayKey(null);
            }}
          />

          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingHorizontal: 20,
              paddingTop: 12,
              maxHeight: '85%',
            }}>
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: '#CBD5E1',
                alignSelf: 'center',
                marginBottom: 14,
              }}
            />

            {editingDayKey && editingDayData && editingDayMeta && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View className="mb-3 flex-row items-center justify-between">
                  <View>
                    <Text className="text-lg font-bold text-slate-900">
                      {editingDayMeta.name} Timing
                    </Text>
                    <Text className="text-xs text-slate-500">
                      Customize shifts or full day hours for {editingDayMeta.short}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={() => {
                      setActivePicker(null);
                      setEditingDayKey(null);
                    }}
                    className="h-8 w-8 items-center justify-center rounded-full bg-slate-100">
                    <Ionicons name="close" size={18} color="#334155" />
                  </TouchableOpacity>
                </View>

                {/* Open / Closed toggle inside modal */}
                <View
                  className="mb-3 flex-row items-center justify-between rounded-2xl border p-3"
                  style={{
                    borderColor: editingDayData.isOpen ? BLUSH_BORDER : '#E2E8F0',
                    backgroundColor: editingDayData.isOpen ? BLUSH_BG : '#F8FAFC',
                  }}>
                  <View>
                    <Text className="text-sm font-bold text-slate-900">
                      {editingDayMeta.name} Status
                    </Text>
                    <Text className="text-[11px] text-slate-500">
                      {editingDayData.isOpen ? 'Club is open on this day' : 'Marked as closed'}
                    </Text>
                  </View>
                  <Switch
                    value={editingDayData.isOpen}
                    onValueChange={() => handleToggleDayOpen(editingDayKey)}
                    trackColor={{ false: '#CBD5E1', true: ACCENT_RED }}
                    thumbColor="#FFFFFF"
                    ios_backgroundColor="#CBD5E1"
                  />
                </View>

                {editingDayData.isOpen && (
                  <View
                    className="mb-4 rounded-2xl border p-3.5"
                    style={{ borderColor: BLUSH_BORDER, backgroundColor: BLUSH_BG }}>
                    <ScheduleModeAndShiftControls
                      template={editingDayData}
                      scope={editingDayKey}
                      useInlinePickerOverlay
                      activePicker={activePicker}
                      onUpdateTemplate={(updater) =>
                        handleUpdateDay(editingDayKey, (prev) => ({
                          isOpen: prev.isOpen,
                          ...updater(prev),
                        }))
                      }
                      onOpenPicker={(p) => setActivePicker(p)}
                    />
                  </View>
                )}

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    setActivePicker(null);
                    setEditingDayKey(null);
                  }}
                  style={{ backgroundColor: ACCENT_RED }}
                  className="mt-2 h-12 w-full items-center justify-center rounded-2xl">
                  <Text className="text-sm font-bold text-white">Done</Text>
                </TouchableOpacity>
                <BottomSafeSpacer extraBottom={20} />
              </ScrollView>
            )}

            {/* Inline overlay time picker inside the Day modal so modals never nest */}
            {activePicker?.useInlineOverlay && (
              <CustomTimePickerModal
                visible
                useModal={false}
                initialDate={getPickerInitialDate()}
                title={getPickerTitle()}
                onConfirm={applySelectedTime}
                onCancel={() => setActivePicker(null)}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* --- ROOT MODAL TIME PICKER (Everyday Schedule) --- */}
      <CustomTimePickerModal
        visible={Boolean(activePicker && !activePicker.useInlineOverlay)}
        useModal
        initialDate={getPickerInitialDate()}
        title={getPickerTitle()}
        onConfirm={applySelectedTime}
        onCancel={() => setActivePicker(null)}
      />
    </View>
  );
};
