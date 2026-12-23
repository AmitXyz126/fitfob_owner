import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TouchableWithoutFeedback,
  StyleSheet,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSafeSpacer } from '@/components/BottomSafeSpacer';
import { PayoutSummaryData, PayoutTransactionItem, formatDateYMD } from '@/api/payoutApi';
import {
  PayoutDatePreset,
  formatPayoutBasis,
  formatPayoutCurrency,
  formatTransactionDate,
  formatYmdDisplay,
} from '@/hooks/usePayouts';

const PRESET_OPTIONS: { key: PayoutDatePreset; label: string }[] = [
  { key: 'all', label: 'All Time' },
  { key: 'month', label: 'This Month' },
  { key: '30d', label: '30 Days' },
  { key: '7d', label: '7 Days' },
  { key: 'custom', label: 'Custom' },
];

interface PayoutDatePresetBarProps {
  selectedPreset: PayoutDatePreset;
  rangeLabel: string;
  onSelectPreset: (preset: PayoutDatePreset) => void;
  onOpenCustomPicker: () => void;
}

export const PayoutDatePresetBar: React.FC<PayoutDatePresetBarProps> = ({
  selectedPreset,
  rangeLabel,
  onSelectPreset,
  onOpenCustomPicker,
}) => {
  return (
    <View style={{ marginBottom: 14 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
        {PRESET_OPTIONS.map((opt) => {
          const isActive = selectedPreset === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              activeOpacity={0.75}
              onPress={() => {
                if (opt.key === 'custom') {
                  onOpenCustomPicker();
                } else {
                  onSelectPreset(opt.key);
                }
              }}
              style={isActive ? styles.presetActive : styles.presetInactive}
              className="flex-row items-center rounded-full border px-3.5 py-2">
              {opt.key === 'custom' && (
                <Ionicons
                  name="calendar-outline"
                  size={13}
                  color={isActive ? '#FFFFFF' : '#475569'}
                  style={{ marginRight: 5 }}
                />
              )}
              <Text
                style={isActive ? styles.presetTextActive : styles.presetTextInactive}
                className="font-bold text-xs">
                {opt.key === 'custom' && selectedPreset === 'custom' ? rangeLabel : opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

interface PayoutTotalsBreakdownCardProps {
  summary: PayoutSummaryData;
  isLoading?: boolean;
  periodLabel?: string;
}

export const PayoutTotalsBreakdownCard: React.FC<PayoutTotalsBreakdownCardProps> = ({
  summary,
  isLoading,
  periodLabel = 'All Time',
}) => {
  const { currency } = summary;

  const metricTiles = [
    {
      key: 'gross',
      label: 'Gross Collected',
      value: formatPayoutCurrency(summary.grossCollected, currency),
      icon: 'cash-outline' as const,
      iconColor: '#2563EB',
      bgTint: '#EFF6FF',
      valueColor: '#0F172A',
    },
    {
      key: 'commission',
      label: 'Commission',
      value: formatPayoutCurrency(summary.commissionDeducted, currency),
      icon: 'remove-circle-outline' as const,
      iconColor: '#EA580C',
      bgTint: '#FFF7ED',
      valueColor: '#C2410C',
    },
    {
      key: 'net',
      label: 'Net Earned',
      value: formatPayoutCurrency(summary.netEarned, currency),
      icon: 'trending-up-outline' as const,
      iconColor: '#F6163C',
      bgTint: '#FFF1F2',
      valueColor: '#E11D48',
    },
    {
      key: 'settled',
      label: 'Settled to Bank',
      value: formatPayoutCurrency(summary.settledToBank, currency),
      icon: 'checkmark-done-circle-outline' as const,
      iconColor: '#059669',
      bgTint: '#ECFDF5',
      valueColor: '#047857',
    },
    {
      key: 'pending',
      label: 'Pending Settlement',
      value: formatPayoutCurrency(summary.pending, currency),
      icon: 'time-outline' as const,
      iconColor: '#D97706',
      bgTint: '#FFFBEB',
      valueColor: '#B45309',
    },
    {
      key: 'count',
      label: 'Transactions',
      value: String(summary.transactionCount ?? 0),
      icon: 'receipt-outline' as const,
      iconColor: '#7C3AED',
      bgTint: '#F5F3FF',
      valueColor: '#0F172A',
    },
  ];

  return (
    <View
      style={{ marginBottom: 18 }}
      className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <View className="mb-3 flex-row items-center justify-between">
        <View>
          <Text className="font-bold text-[15px] text-slate-900">Totals Summary</Text>
          <Text className="mt-0.5 text-[11px] font-medium text-slate-400">
            {periodLabel} • Currency: {currency}
          </Text>
        </View>
        <View className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
          <Text className="font-semibold text-[10px] text-slate-600">
            {formatPayoutBasis(summary.basis)}
          </Text>
        </View>
      </View>

      <View className="flex-row flex-wrap justify-between">
        {metricTiles.map((tile) => (
          <View
            key={tile.key}
            style={{ width: '48.6%', marginBottom: 10 }}
            className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
            <View className="flex-row items-center">
              <View
                style={{ backgroundColor: tile.bgTint }}
                className="mr-2 h-7 w-7 items-center justify-center rounded-xl">
                <Ionicons name={tile.icon} size={15} color={tile.iconColor} />
              </View>
              <Text className="flex-1 text-[11px] font-semibold text-slate-500" numberOfLines={1}>
                {tile.label}
              </Text>
            </View>
            <Text
              style={{ color: tile.valueColor, opacity: isLoading ? 0.45 : 1 }}
              className="mt-2 font-extrabold text-[17px]"
              numberOfLines={1}>
              {tile.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

interface PayoutTransactionRowProps {
  item: PayoutTransactionItem;
  onPress: (item: PayoutTransactionItem) => void;
}

const getStatusColors = (category: PayoutTransactionItem['statusCategory']) => {
  switch (category) {
    case 'settled':
      return {
        bg: '#ECFDF5',
        border: '#A7F3D0',
        text: '#047857',
        icon: 'checkmark-circle' as const,
      };
    case 'processing':
      return {
        bg: '#FFFBEB',
        border: '#FDE68A',
        text: '#B45309',
        icon: 'sync-circle' as const,
      };
    case 'failed':
      return {
        bg: '#FEF2F2',
        border: '#FECACA',
        text: '#DC2626',
        icon: 'close-circle' as const,
      };
    case 'pending':
    default:
      return {
        bg: '#F1F5F9',
        border: '#E2E8F0',
        text: '#475569',
        icon: 'time' as const,
      };
  }
};

export const PayoutTransactionRow: React.FC<PayoutTransactionRowProps> = ({ item, onPress }) => {
  const [imgError, setImgError] = useState(false);
  const badgeStyle = getStatusColors(item.statusCategory);
  const hasValidAvatar = Boolean(item.clientAvatar && !imgError);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => onPress(item)}
      className="mb-3 flex-row items-center rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm shadow-slate-100">
      <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-rose-50 border border-rose-100">
        {hasValidAvatar ? (
          <Image
            source={{ uri: item.clientAvatar }}
            className="h-12 w-12 rounded-xl"
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <Ionicons name="wallet-outline" size={22} color="#F6163C" />
        )}
      </View>

      <View className="ml-3 flex-1 pr-2">
        <Text className="font-bold text-[14.5px] text-slate-900" numberOfLines={1}>
          {item.clientName}
        </Text>
        <Text className="mt-0.5 text-xs font-medium text-slate-500" numberOfLines={1}>
          {item.planName}
        </Text>
        <Text className="mt-0.5 text-[11px] text-slate-400" numberOfLines={1}>
          {formatTransactionDate(item.capturedAt)}
        </Text>
      </View>

      <View className="items-end">
        <Text className="font-extrabold text-[15px] text-slate-900">
          {formatPayoutCurrency(item.netAmount, item.currency)}
        </Text>
        {item.commissionDeducted > 0 && (
          <Text className="mt-0.5 text-[10px] font-medium text-slate-400">
            Gross {formatPayoutCurrency(item.grossAmount, item.currency)}
          </Text>
        )}
        <View
          style={{
            backgroundColor: badgeStyle.bg,
            borderColor: badgeStyle.border,
          }}
          className="mt-1 flex-row items-center rounded-full border px-2 py-0.5">
          <Ionicons name={badgeStyle.icon} size={11} color={badgeStyle.text} />
          <Text style={{ color: badgeStyle.text }} className="ml-1 font-bold text-[10px]">
            {item.statusLabel}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

interface PayoutCustomRangeModalProps {
  visible: boolean;
  initialFrom?: string | null;
  initialTo?: string | null;
  onClose: () => void;
  onApply: (fromYmd: string, toYmd: string) => void;
}

const WEEK_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const getInitialViewMonth = (initialFrom?: string | null): Date => {
  if (initialFrom) {
    const match = initialFrom.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return new Date(parseInt(match[1], 10), parseInt(match[2], 10) - 1, 1);
    }
  }
  return new Date();
};

const PayoutCustomRangeSheet: React.FC<
  Omit<PayoutCustomRangeModalProps, 'visible'>
> = ({ initialFrom, initialTo, onClose, onApply }) => {
  const [viewMonth, setViewMonth] = useState<Date>(() => getInitialViewMonth(initialFrom));
  const [fromDate, setFromDate] = useState<string | null>(initialFrom || null);
  const [toDate, setToDate] = useState<string | null>(initialTo || null);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: { day?: number; ymd?: string }[] = [];

    for (let i = 0; i < firstDay; i++) cells.push({});
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        day: d,
        ymd: formatDateYMD(new Date(year, month, d)),
      });
    }
    return cells;
  }, [viewMonth]);

  const handleDayPress = (ymd: string) => {
    if (!fromDate || (fromDate && toDate)) {
      setFromDate(ymd);
      setToDate(null);
      return;
    }
    if (ymd < fromDate) {
      setToDate(fromDate);
      setFromDate(ymd);
    } else {
      setToDate(ymd);
    }
  };

  const monthTitle = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const canApply = Boolean(fromDate);

  return (
    <View style={[styles.modalSheet, { paddingBottom: 0 }]}>
      <View style={styles.pullHandle} />

      <View className="mb-4 flex-row items-center justify-between">
        <View>
          <Text className="font-bold text-lg text-slate-900">Select Date Range</Text>
          <Text className="text-xs text-slate-500">Tap start date, then end date</Text>
        </View>
        <TouchableOpacity
          onPress={onClose}
          className="h-8 w-8 items-center justify-center rounded-full bg-slate-100">
          <Ionicons name="close" size={18} color="#334155" />
        </TouchableOpacity>
      </View>

      {/* Selected range pills */}
      <View className="mb-4 flex-row items-center gap-2">
        <View className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <Text className="text-[10px] font-bold uppercase text-slate-400">From</Text>
          <Text className="mt-0.5 font-bold text-xs text-slate-900">
            {fromDate ? formatYmdDisplay(fromDate) : 'Select date'}
          </Text>
        </View>
        <Ionicons name="arrow-forward" size={16} color="#94A3B8" />
        <View className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <Text className="text-[10px] font-bold uppercase text-slate-400">To</Text>
          <Text className="mt-0.5 font-bold text-xs text-slate-900">
            {toDate
              ? formatYmdDisplay(toDate)
              : fromDate
                ? formatYmdDisplay(fromDate)
                : 'Select date'}
          </Text>
        </View>
      </View>

      {/* Month navigator */}
      <View className="mb-3 flex-row items-center justify-between">
        <TouchableOpacity
          onPress={() => setViewMonth((p) => new Date(p.getFullYear(), p.getMonth() - 1, 1))}
          className="h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
          <Ionicons name="chevron-back" size={18} color="#0F172A" />
        </TouchableOpacity>
        <Text className="font-bold text-sm text-slate-900">{monthTitle}</Text>
        <TouchableOpacity
          onPress={() => setViewMonth((p) => new Date(p.getFullYear(), p.getMonth() + 1, 1))}
          className="h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
          <Ionicons name="chevron-forward" size={18} color="#0F172A" />
        </TouchableOpacity>
      </View>

      {/* Day headers */}
      <View className="mb-1 flex-row">
        {WEEK_DAYS.map((wd) => (
          <Text
            key={wd}
            style={{ width: `${100 / 7}%` }}
            className="text-center text-[11px] font-bold text-slate-400">
            {wd}
          </Text>
        ))}
      </View>

      {/* Calendar grid */}
      <View className="mb-4 flex-row flex-wrap">
        {calendarDays.map((cell, i) => {
          if (!cell.day || !cell.ymd) {
            return <View key={`empty-${i}`} style={{ width: `${100 / 7}%`, height: 40 }} />;
          }
          const effectiveTo = toDate || fromDate;
          const isEdge = cell.ymd === fromDate || cell.ymd === effectiveTo;
          const isInRange =
            Boolean(fromDate && effectiveTo) &&
            cell.ymd > (fromDate as string) &&
            cell.ymd < (effectiveTo as string);

          return (
            <TouchableOpacity
              key={cell.ymd}
              activeOpacity={0.75}
              onPress={() => handleDayPress(cell.ymd!)}
              style={{
                width: `${100 / 7}%`,
                height: 40,
                backgroundColor: isEdge ? '#F6163C' : isInRange ? '#FFE4E8' : 'transparent',
                borderRadius: isEdge ? 20 : 0,
              }}
              className="items-center justify-center">
              <Text
                style={{
                  color: isEdge ? '#FFFFFF' : isInRange ? '#BE123C' : '#0F172A',
                }}
                className="font-bold text-xs">
                {cell.day}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        disabled={!canApply}
        activeOpacity={0.85}
        onPress={() => {
          if (fromDate) {
            onApply(fromDate, toDate || fromDate);
            onClose();
          }
        }}
        style={{ opacity: canApply ? 1 : 0.5 }}
        className="h-13 w-full items-center justify-center rounded-2xl bg-[#F6163C] py-3.5">
        <Text className="font-bold text-sm text-white">Apply Date Range</Text>
      </TouchableOpacity>

      <BottomSafeSpacer extraBottom={24} />
    </View>
  );
};

export const PayoutCustomRangeModal: React.FC<PayoutCustomRangeModalProps> = ({
  visible,
  initialFrom,
  initialTo,
  onClose,
  onApply,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback>
            {visible ? (
              <PayoutCustomRangeSheet
                initialFrom={initialFrom}
                initialTo={initialTo}
                onClose={onClose}
                onApply={onApply}
              />
            ) : (
              <View />
            )}
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

export type PayoutStatusFilter = 'All' | 'settled' | 'pending' | 'processing' | 'failed';
export type PayoutSortOrder = 'Newest' | 'Oldest' | 'HighAmount' | 'LowAmount';

interface PayoutFilterSheetModalProps {
  visible: boolean;
  selectedStatus: PayoutStatusFilter;
  selectedSort: PayoutSortOrder;
  onClose: () => void;
  onApply: (status: PayoutStatusFilter, sort: PayoutSortOrder) => void;
}

const PayoutFilterSheetContent: React.FC<
  Omit<PayoutFilterSheetModalProps, 'visible'>
> = ({ selectedStatus, selectedSort, onClose, onApply }) => {
  const [tempStatus, setTempStatus] = useState<PayoutStatusFilter>(selectedStatus);
  const [tempSort, setTempSort] = useState<PayoutSortOrder>(selectedSort);

  const statusOptions: { label: string; value: PayoutStatusFilter }[] = [
    { label: 'All Statuses', value: 'All' },
    { label: 'Settled', value: 'settled' },
    { label: 'Processing', value: 'processing' },
    { label: 'Pending', value: 'pending' },
    { label: 'Failed', value: 'failed' },
  ];

  const sortOptions: { label: string; value: PayoutSortOrder }[] = [
    { label: 'Newest First', value: 'Newest' },
    { label: 'Oldest First', value: 'Oldest' },
    { label: 'Highest Net', value: 'HighAmount' },
    { label: 'Lowest Net', value: 'LowAmount' },
  ];

  return (
    <View style={[styles.modalSheet, { paddingBottom: 0 }]}>
      <View style={styles.pullHandle} />

      <View className="mb-5 flex-row items-center justify-between">
        <Text className="font-bold text-xl text-slate-900">Filter Transactions</Text>
        <TouchableOpacity
          onPress={() => {
            setTempStatus('All');
            setTempSort('Newest');
          }}
          activeOpacity={0.7}>
          <Text className="font-bold text-sm text-[#F6163C]">Reset</Text>
        </TouchableOpacity>
      </View>

      <View className="mb-5">
        <Text className="mb-2.5 font-bold text-xs uppercase tracking-wider text-slate-400">
          Transaction Status
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {statusOptions.map((opt) => {
            const active = tempStatus === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => setTempStatus(opt.value)}
                style={active ? styles.pillActive : styles.pillInactive}
                className="rounded-full border px-4 py-2">
                <Text
                  style={active ? styles.pillTextActive : styles.pillTextInactive}
                  className="font-bold text-xs">
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View className="mb-6">
        <Text className="mb-2.5 font-bold text-xs uppercase tracking-wider text-slate-400">
          Sort By
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {sortOptions.map((opt) => {
            const active = tempSort === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => setTempSort(opt.value)}
                style={active ? styles.pillActive : styles.pillInactive}
                className="rounded-full border px-4 py-2">
                <Text
                  style={active ? styles.pillTextActive : styles.pillTextInactive}
                  className="font-bold text-xs">
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          onApply(tempStatus, tempSort);
          onClose();
        }}
        className="h-14 w-full items-center justify-center rounded-2xl bg-[#F6163C]">
        <Text className="font-bold text-base text-white">Apply Filters</Text>
      </TouchableOpacity>

      <BottomSafeSpacer extraBottom={24} />
    </View>
  );
};

export const PayoutFilterSheetModal: React.FC<PayoutFilterSheetModalProps> = ({
  visible,
  selectedStatus,
  selectedSort,
  onClose,
  onApply,
}) => {
  return (
    <Modal
      animationType="slide"
      transparent
      presentationStyle="overFullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      visible={visible}
      onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback>
            {visible ? (
              <PayoutFilterSheetContent
                selectedStatus={selectedStatus}
                selectedSort={selectedSort}
                onClose={onClose}
                onApply={onApply}
              />
            ) : (
              <View />
            )}
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  presetActive: {
    backgroundColor: '#F6163C',
    borderColor: '#F6163C',
  },
  presetInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  presetTextActive: {
    color: '#FFFFFF',
  },
  presetTextInactive: {
    color: '#475569',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 12,
  },
  pullHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 16,
  },
  pillActive: {
    backgroundColor: 'rgba(246, 22, 60, 0.08)',
    borderColor: '#F6163C',
  },
  pillInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  pillTextActive: {
    color: '#F6163C',
  },
  pillTextInactive: {
    color: '#64748B',
  },
});
