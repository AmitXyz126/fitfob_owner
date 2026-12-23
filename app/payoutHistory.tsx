import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Platform,
  Image,
  StyleSheet,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import {
  ChevronLeft,
  Bell,
  Download,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Container } from '@/components/Container';
import { Button } from '@/components/Button';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  interpolate,
  Extrapolation,
  SharedValue,
} from 'react-native-reanimated';
import {
  PayoutDatePreset,
  buildTransactionDetailParams,
  filterAndSortPayoutTransactions,
  formatPayoutCurrency,
  getPresetDateRange,
  usePayoutSummary,
  usePayoutTransactions,
} from '@/hooks/usePayouts';
import {
  PayoutCustomRangeModal,
  PayoutDatePresetBar,
  PayoutFilterSheetModal,
  PayoutSortOrder,
  PayoutStatusFilter,
  PayoutTotalsBreakdownCard,
  PayoutTransactionRow,
} from '@/components/payouts/PayoutSummaryCards';
import { PayoutTransactionItem } from '@/api/payoutApi';

const ITEM_SIZE = 92;

const AnimatedTransactionWrapper = ({
  item,
  index,
  scrollY,
  onPress,
}: {
  item: PayoutTransactionItem;
  index: number;
  scrollY: SharedValue<number>;
  onPress: (item: PayoutTransactionItem) => void;
}) => {
  const animatedStyle = useAnimatedStyle(() => {
    const inputRange = [
      (index - 1) * ITEM_SIZE,
      index * ITEM_SIZE,
      (index + 1) * ITEM_SIZE,
    ];

    const scale = interpolate(scrollY.value, inputRange, [1, 1, 0.96], Extrapolation.CLAMP);
    const opacity = interpolate(scrollY.value, inputRange, [1, 1, 0.85], Extrapolation.CLAMP);

    return {
      transform: [{ scale }],
      opacity,
    };
  });

  return (
    <Animated.View style={animatedStyle}>
      <PayoutTransactionRow item={item} onPress={onPress} />
    </Animated.View>
  );
};

const EmptyPayoutIllustration = ({
  hasFilter,
  onReset,
}: {
  hasFilter: boolean;
  onReset: () => void;
}) => {
  const floatAnim = useSharedValue(0);

  useEffect(() => {
    floatAnim.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [floatAnim]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatAnim.value }],
  }));

  return (
    <View className="items-center justify-center px-4 py-4">
      <Animated.View style={animatedStyle} className="items-center justify-center">
        <Image
          source={require('../assets/images/payout_empty.png')}
          style={{ width: 260, height: 210 }}
          resizeMode="contain"
        />
      </Animated.View>
      <Text className="mt-2 text-center font-bold text-lg text-slate-900">
        {hasFilter ? 'No Matching Transactions' : 'No Payout History Yet'}
      </Text>
      <Text className="mt-1 px-6 text-center text-xs leading-5 text-slate-500">
        {hasFilter
          ? 'No payout transactions match your current search or filter criteria.'
          : 'Your earnings, bank settlements, and member pass transactions will appear here once captured.'}
      </Text>
      {hasFilter && (
        <TouchableOpacity
          onPress={onReset}
          activeOpacity={0.8}
          className="mt-4 rounded-full bg-[#F6163C] px-5 py-2.5">
          <Text className="font-bold text-xs text-white">Reset Filters</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const PayoutHistory = () => {
  const scrollY = useSharedValue(0);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  // Date Range States
  const [datePreset, setDatePreset] = useState<PayoutDatePreset>('all');
  const [customFrom, setCustomFrom] = useState<string | null>(null);
  const [customTo, setCustomTo] = useState<string | null>(null);
  const [showCustomModal, setShowCustomModal] = useState(false);

  const activeRange = useMemo(
    () => getPresetDateRange(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo]
  );

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<PayoutStatusFilter>('All');
  const [selectedSort, setSelectedSort] = useState<PayoutSortOrder>('Newest');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [manualRefreshing, setManualRefreshing] = useState(false);

  // Live API Data
  const {
    summary,
    settledPercentage,
    isLoading: isSummaryLoading,
    isFetching: isSummaryFetching,
    error: summaryError,
    refetch: refetchSummary,
  } = usePayoutSummary(
    activeRange.from && activeRange.to
      ? { from: activeRange.from, to: activeRange.to }
      : undefined
  );

  const {
    transactions,
    totalCount,
    isLoading: isTxLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    error: txError,
    refetch: refetchTransactions,
  } = usePayoutTransactions({
    pageSize: 20,
    from: activeRange.from,
    to: activeRange.to,
  });

  const filteredTransactions = useMemo(
    () =>
      filterAndSortPayoutTransactions(transactions, {
        searchQuery,
        statusFilter: selectedStatus,
        sortOrder: selectedSort,
      }),
    [transactions, searchQuery, selectedStatus, selectedSort]
  );

  const handleRefresh = useCallback(async () => {
    setManualRefreshing(true);
    try {
      await Promise.all([refetchSummary(), refetchTransactions()]);
    } finally {
      setManualRefreshing(false);
    }
  }, [refetchSummary, refetchTransactions]);

  const handleOpenDetail = useCallback((item: PayoutTransactionItem) => {
    router.push({
      pathname: '/(tabs)/earningDetail',
      params: buildTransactionDetailParams(item),
    });
  }, []);

  const isFilterActive =
    selectedStatus !== 'All' || selectedSort !== 'Newest' || searchQuery.trim().length > 0;

  const clearTransactionFilters = () => {
    setSearchQuery('');
    setSelectedStatus('All');
    setSelectedSort('Newest');
  };

  // Hero Card Ambient Background Animations
  const orb1TranslateX = useSharedValue(0);
  const orb1TranslateY = useSharedValue(0);
  const orb2TranslateX = useSharedValue(0);
  const orb2TranslateY = useSharedValue(0);
  const progressBarWidth = useSharedValue(0);
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    orb1TranslateX.value = withRepeat(
      withSequence(
        withTiming(25, { duration: 3200, easing: Easing.inOut(Easing.ease) }),
        withTiming(-20, { duration: 3600, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    orb1TranslateY.value = withRepeat(
      withSequence(
        withTiming(-18, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        withTiming(18, { duration: 3400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    orb2TranslateX.value = withRepeat(
      withSequence(
        withTiming(-25, { duration: 3800, easing: Easing.inOut(Easing.ease) }),
        withTiming(20, { duration: 3500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    orb2TranslateY.value = withRepeat(
      withSequence(
        withTiming(20, { duration: 3200, easing: Easing.inOut(Easing.ease) }),
        withTiming(-15, { duration: 3000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.4, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [orb1TranslateX, orb1TranslateY, orb2TranslateX, orb2TranslateY, pulseScale]);

  useEffect(() => {
    const targetFraction = Math.max(0.04, Math.min(1, settledPercentage / 100));
    progressBarWidth.value = withTiming(settledPercentage > 0 ? targetFraction : 0, {
      duration: 900,
      easing: Easing.out(Easing.quad),
    });
  }, [settledPercentage, progressBarWidth]);

  const orb1AnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: orb1TranslateX.value }, { translateY: orb1TranslateY.value }],
  }));

  const orb2AnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: orb2TranslateX.value }, { translateY: orb2TranslateY.value }],
  }));

  const progressAnimStyle = useAnimatedStyle(() => ({
    width: `${progressBarWidth.value * 100}%`,
  }));

  const thumbAnimStyle = useAnimatedStyle(() => ({
    left: `${Math.max(0, Math.min(95, progressBarWidth.value * 100 - 2))}%`,
  }));

  const pulseAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const combinedError = summaryError || txError;

  const ListHeader = (
    <View className="pt-1">
      {/* Date Range Presets */}
      <PayoutDatePresetBar
        selectedPreset={datePreset}
        rangeLabel={activeRange.label}
        onSelectPreset={setDatePreset}
        onOpenCustomPicker={() => setShowCustomModal(true)}
      />

      {/* Error Banner if API fails */}
      {combinedError && (
        <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
          <View className="flex-1 pr-3">
            <Text className="font-bold text-xs text-rose-800">Unable to load latest payout data</Text>
            <Text className="mt-0.5 text-[11px] text-rose-600" numberOfLines={2}>
              {combinedError instanceof Error ? combinedError.message : 'Please check your connection'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleRefresh}
            activeOpacity={0.8}
            className="rounded-xl bg-[#F6163C] px-3 py-1.5">
            <Text className="font-bold text-xs text-white">Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Hero Payout Card with Ambient Animations & Live Settlement Progress */}
      <View className="relative mb-4 overflow-hidden rounded-3xl border border-rose-200/80 bg-white p-5 shadow-lg shadow-rose-100/50">
        <LinearGradient
          colors={['#FFFFFF', '#FFF1F2', '#FEF2F2', '#FFFFFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        <Animated.View
          style={[
            {
              position: 'absolute',
              top: -30,
              right: -30,
              width: 170,
              height: 170,
              borderRadius: 85,
              backgroundColor: '#FECDD3',
              opacity: 0.6,
            },
            orb1AnimStyle,
          ]}
        />
        <Animated.View
          style={[
            {
              position: 'absolute',
              bottom: -40,
              left: -20,
              width: 190,
              height: 190,
              borderRadius: 95,
              backgroundColor: '#FFE4E6',
              opacity: 0.7,
            },
            orb2AnimStyle,
          ]}
        />

        <View className="relative z-10">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View className="mr-2 h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
              <Text className="font-semibold text-sm tracking-wide text-gray-700">
                Net Earned ({activeRange.label})
              </Text>
            </View>
            <View className="flex-row items-center">
              <View className="flex-row items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1">
                <Sparkles size={12} color="#059669" />
                <Text className="ml-1 font-bold text-[11px] text-emerald-700">
                  {settledPercentage}% Settled
                </Text>
              </View>
              <TouchableOpacity
                onPress={() =>
                  router.push({
                    pathname: '/DownloadScreen',
                    params: {
                      from: activeRange.from || '',
                      to: activeRange.to || '',
                      label: activeRange.label,
                    },
                  })
                }
                activeOpacity={0.7}
                className="ml-2 rounded-full border border-gray-200 bg-white p-2 shadow-sm">
                <Download size={17} color="#475569" />
              </TouchableOpacity>
            </View>
          </View>

          <View className="my-3 flex-row items-baseline justify-between">
            <Text className="font-extrabold text-4xl tracking-tight text-gray-900">
              {formatPayoutCurrency(summary.netEarned, summary.currency)}
            </Text>
            <Text className="font-semibold text-xs text-gray-500">
              {summary.transactionCount} {summary.transactionCount === 1 ? 'Txn' : 'Txns'}
            </Text>
          </View>

          {/* Animated Settlement Progress Bar */}
          <View className="relative my-3">
            <View className="h-3.5 w-full overflow-hidden rounded-full border border-rose-200/60 bg-rose-50/80">
              <Animated.View style={[{ height: '100%', borderRadius: 9999 }, progressAnimStyle]}>
                <LinearGradient
                  colors={['#EF4444', '#F43F5E', '#FB7185']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ width: '100%', height: '100%' }}
                />
              </Animated.View>
            </View>

            {settledPercentage > 0 && (
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    top: -3,
                    width: 20,
                    height: 20,
                    justifyContent: 'center',
                    alignItems: 'center',
                  },
                  thumbAnimStyle,
                ]}>
                <Animated.View
                  style={[
                    {
                      position: 'absolute',
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: '#EF4444',
                      opacity: 0.35,
                    },
                    pulseAnimStyle,
                  ]}
                />
                <View className="h-4 w-4 rounded-full border-2 border-white bg-[#EF4444] shadow-md" />
              </Animated.View>
            )}
          </View>

          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Text className="text-xs font-semibold text-gray-500">Settled: </Text>
              <Text className="text-xs font-bold text-emerald-600">
                {formatPayoutCurrency(summary.settledToBank, summary.currency)}
              </Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-xs font-semibold text-gray-500">Pending: </Text>
              <Text className="text-xs font-bold text-amber-600">
                {formatPayoutCurrency(summary.pending, summary.currency)}
              </Text>
            </View>
          </View>

          <Button
            className="mt-4 bg-[#EF4444]"
            title="Manage Bank & Withdrawals"
            onPress={() => router.push('/ManageBankScreen')}
          />
        </View>
      </View>

      {/* Complete 6-metric Totals Breakdown Card */}
      <PayoutTotalsBreakdownCard
        summary={summary}
        isLoading={isSummaryLoading || isSummaryFetching}
        periodLabel={activeRange.label}
      />

      {/* Transactions Section Header */}
      <View className="mb-3 mt-2 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Text className="font-bold text-base text-[#1C1C1C]">Transactions</Text>
          <View className="rounded-full bg-slate-100 px-2.5 py-0.5">
            <Text className="font-bold text-xs text-slate-600">
              {isFilterActive ? filteredTransactions.length : totalCount}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => setShowFilterModal(true)}
          activeOpacity={0.7}
          className={`flex-row items-center rounded-full border px-3.5 py-2 ${
            selectedStatus !== 'All' || selectedSort !== 'Newest'
              ? 'border-[#EF4444] bg-red-50'
              : 'border-gray-200 bg-white'
          }`}>
          <SlidersHorizontal
            size={15}
            color={selectedStatus !== 'All' || selectedSort !== 'Newest' ? '#EF4444' : '#1C1C1C'}
          />
          <Text
            className={`ml-1.5 font-semibold text-xs ${
              selectedStatus !== 'All' || selectedSort !== 'Newest'
                ? 'text-[#EF4444]'
                : 'text-[#1C1C1C]'
            }`}>
            Filter
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View className="mb-4 flex-row items-center rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 h-11">
        <Ionicons name="search-outline" size={17} color="#64748B" />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search member, plan, or reference ID..."
          placeholderTextColor="#94A3B8"
          className="ml-2.5 flex-1 text-xs font-semibold text-slate-800"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={17} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <Container>
      {/* Top Nav */}
      <View className="flex-row items-center justify-between py-2">
        <TouchableOpacity onPress={() => router.back()} className="p-1">
          <ChevronLeft color="black" size={24} />
        </TouchableOpacity>
        <Text className="font-sans font-semibold text-base text-[#697281]">Payout Status</Text>
        <TouchableOpacity onPress={() => router.push('/notification')} className="p-1">
          <Bell color="#EF4444" size={22} fill="#EF4444" />
        </TouchableOpacity>
      </View>

      <Animated.FlatList
        className="flex-1"
        data={filteredTransactions}
        keyExtractor={(item) => item.id}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={ListHeader}
        refreshControl={
          <RefreshControl
            refreshing={manualRefreshing}
            onRefresh={handleRefresh}
            colors={['#F6163C']}
            tintColor="#F6163C"
          />
        }
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.35}
        contentContainerStyle={{
          paddingBottom: Platform.OS === 'ios' ? 32 : 24,
        }}
        ListEmptyComponent={
          isTxLoading ? (
            <View className="items-center justify-center py-12">
              <ActivityIndicator size="large" color="#F6163C" />
              <Text className="mt-3 text-xs font-medium text-slate-500">
                Loading transactions...
              </Text>
            </View>
          ) : (
            <EmptyPayoutIllustration
              hasFilter={isFilterActive}
              onReset={clearTransactionFilters}
            />
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View className="items-center py-4">
              <ActivityIndicator size="small" color="#F6163C" />
            </View>
          ) : hasNextPage ? (
            <TouchableOpacity
              onPress={() => fetchNextPage()}
              className="my-2 items-center rounded-xl border border-slate-200 bg-slate-50 py-2.5">
              <Text className="font-bold text-xs text-slate-700">Load More Transactions</Text>
            </TouchableOpacity>
          ) : filteredTransactions.length > 0 ? (
            <Text className="py-3 text-center text-[11px] font-medium text-slate-400">
              Showing {filteredTransactions.length} of {totalCount} transactions
            </Text>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <AnimatedTransactionWrapper
            item={item}
            index={index}
            scrollY={scrollY}
            onPress={handleOpenDetail}
          />
        )}
      />

      {/* Custom Date Range Calendar Modal */}
      <PayoutCustomRangeModal
        visible={showCustomModal}
        initialFrom={customFrom}
        initialTo={customTo}
        onClose={() => setShowCustomModal(false)}
        onApply={(fromYmd, toYmd) => {
          setCustomFrom(fromYmd);
          setCustomTo(toYmd);
          setDatePreset('custom');
        }}
      />

      {/* Filter & Sort Modal */}
      <PayoutFilterSheetModal
        visible={showFilterModal}
        selectedStatus={selectedStatus}
        selectedSort={selectedSort}
        onClose={() => setShowFilterModal(false)}
        onApply={(status, sort) => {
          setSelectedStatus(status);
          setSelectedSort(sort);
        }}
      />
    </Container>
  );
};

export default PayoutHistory;
