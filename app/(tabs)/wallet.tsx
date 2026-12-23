import React, { useState, useMemo, useCallback } from 'react';
import {
  Text,
  View,
  TouchableOpacity,
  Image,
  FlatList,
  TextInput,
  StyleSheet,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Container } from '@/components/Container';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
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

const Wallet = () => {
  const [datePreset, setDatePreset] = useState<PayoutDatePreset>('all');
  const [customFrom, setCustomFrom] = useState<string | null>(null);
  const [customTo, setCustomTo] = useState<string | null>(null);
  const [showCustomModal, setShowCustomModal] = useState(false);

  // Filter & Search states
  const [showFilters, setShowFilters] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<PayoutStatusFilter>('All');
  const [selectedSort, setSelectedSort] = useState<PayoutSortOrder>('Newest');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const activeRange = useMemo(
    () => getPresetDateRange(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo]
  );

  // Live API queries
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

  const filteredData = useMemo(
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

  const clearAllFilters = () => {
    setSelectedStatus('All');
    setSelectedSort('Newest');
    setSearchQuery('');
  };

  const isAnyFilterActive =
    selectedStatus !== 'All' || selectedSort !== 'Newest' || searchQuery.trim().length > 0;

  const handleOpenTransaction = useCallback((item: PayoutTransactionItem) => {
    router.push({
      pathname: '/(tabs)/earningDetail',
      params: buildTransactionDetailParams(item),
    });
  }, []);

  const combinedError = summaryError || txError;

  const ListHeader = (
    <View>
      {/* Date Range Presets */}
      <PayoutDatePresetBar
        selectedPreset={datePreset}
        rangeLabel={activeRange.label}
        onSelectPreset={setDatePreset}
        onOpenCustomPicker={() => setShowCustomModal(true)}
      />

      {/* API Error Alert */}
      {combinedError && (
        <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
          <View className="flex-1 pr-3">
            <Text className="font-bold text-xs text-rose-800">Failed to load payouts</Text>
            <Text className="mt-0.5 text-[11px] text-rose-600" numberOfLines={2}>
              {combinedError instanceof Error ? combinedError.message : 'Please try again'}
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

      {/* Hero Earnings Gradient Card */}
      <LinearGradient
        colors={['#F6163C', '#FF5F7A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 20,
          overflow: 'hidden',
          marginTop: 4,
          marginBottom: 18,
          shadowColor: '#F6163C',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.2,
          shadowRadius: 8,
          elevation: 4,
        }}
        className="relative">
        <Image
          source={require('../../assets/images/bgLayer.png')}
          className="absolute right-0 top-0 h-full w-1/2"
          resizeMode="cover"
        />
        <View className="relative z-10 px-4 py-5">
          <View className="flex-row items-center justify-between">
            <Text className="font-semibold text-xs text-white/90">
              Net Earned • {activeRange.label}
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/payoutHistory')}
              activeOpacity={0.8}
              style={{ backgroundColor: 'rgba(0, 0, 0, 0.16)' }}
              className="flex-row items-center rounded-full px-3 py-1">
              <Text className="font-bold text-[10px] text-white">Payout Status</Text>
              <Ionicons name="chevron-forward" size={12} color="#FFFFFF" style={{ marginLeft: 2 }} />
            </TouchableOpacity>
          </View>

          <View className="mt-2 flex-row items-center justify-between">
            <Text className="font-extrabold text-4xl leading-10 text-white">
              {formatPayoutCurrency(summary.netEarned, summary.currency)}
            </Text>
            <View
              className="rounded-full px-3 py-1.5"
              style={{ backgroundColor: 'rgba(0, 0, 0, 0.14)' }}>
              <Text className="font-bold text-[11px] text-white">
                {summary.transactionCount} {summary.transactionCount === 1 ? 'Txn' : 'Txns'} • {settledPercentage}% Settled
              </Text>
            </View>
          </View>

          <View className="mt-4 flex-row items-center justify-between border-t border-white/20 pt-3">
            <View>
              <Text className="text-[10px] font-medium text-white/75">Settled to Bank</Text>
              <Text className="font-bold text-sm text-white">
                {formatPayoutCurrency(summary.settledToBank, summary.currency)}
              </Text>
            </View>
            <View>
              <Text className="text-[10px] font-medium text-white/75">Pending</Text>
              <Text className="font-bold text-sm text-white">
                {formatPayoutCurrency(summary.pending, summary.currency)}
              </Text>
            </View>
            <View>
              <Text className="text-[10px] font-medium text-white/75">Commission</Text>
              <Text className="font-bold text-sm text-white">
                {formatPayoutCurrency(summary.commissionDeducted, summary.currency)}
              </Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Complete Totals Breakdown Grid */}
      <PayoutTotalsBreakdownCard
        summary={summary}
        isLoading={isSummaryLoading || isSummaryFetching}
        periodLabel={activeRange.label}
      />

      {/* Transactions Section Header & Search */}
      <View className="mb-3 mt-1">
        <View className="mb-3 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Text className="font-bold text-lg text-slate-800">Payout Transactions</Text>
            <View className="rounded-full bg-slate-100 px-2.5 py-0.5">
              <Text className="font-bold text-xs text-slate-600">
                {isAnyFilterActive ? filteredData.length : totalCount}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => router.push('/payoutHistory')}
            activeOpacity={0.75}
            className="flex-row items-center">
            <Text className="font-bold text-xs text-[#F6163C]">Full View</Text>
            <Ionicons name="arrow-forward" size={13} color="#F6163C" style={{ marginLeft: 3 }} />
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center gap-3">
          <View className="flex-1 flex-row items-center rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 h-12">
            <Ionicons name="search-outline" size={18} color="#64748B" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search member, plan or ref ID..."
              placeholderTextColor="#94A3B8"
              className="flex-1 ml-3 h-full text-slate-850 text-sm font-semibold"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#CBD5E1" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={() => setShowFilters(true)}
            style={selectedStatus !== 'All' || selectedSort !== 'Newest' ? styles.activeFilterBtn : styles.filterBtn}
            activeOpacity={0.7}
            className="h-12 w-12 items-center justify-center rounded-2xl border">
            <Ionicons
              name={selectedStatus !== 'All' || selectedSort !== 'Newest' ? 'funnel' : 'options-outline'}
              size={20}
              color={selectedStatus !== 'All' || selectedSort !== 'Newest' ? 'white' : '#F6163C'}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <Container safeBottom={false} style={{ flex: 1 }}>
      {/* Fixed Top Bar */}
      <View className="flex-row items-center justify-between pb-3 pt-2">
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.navigate('/(tabs)');
            }
          }}
          className="h-10 w-10 items-center justify-center rounded-full border border-slate-200/60 bg-white/80">
          <Ionicons name="chevron-back" size={20} color="#1C1C1C" />
        </TouchableOpacity>
        <Text className="font-bold text-lg text-slate-800">Earnings Overview</Text>
        <TouchableOpacity
          onPress={() => router.push('/payoutHistory')}
          className="h-10 w-10 items-center justify-center rounded-full border border-slate-200/60 bg-white/80">
          <Ionicons name="stats-chart-outline" size={18} color="#F6163C" />
        </TouchableOpacity>
      </View>

      {/* Scrollable Body */}
      <FlatList
        data={filteredData}
        renderItem={({ item }) => (
          <PayoutTransactionRow item={item} onPress={handleOpenTransaction} />
        )}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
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
        contentContainerStyle={{ paddingBottom: Platform.OS === 'ios' ? 120 : 115 }}
        ListEmptyComponent={
          isTxLoading ? (
            <View className="items-center justify-center py-10">
              <ActivityIndicator size="large" color="#F6163C" />
              <Text className="mt-3 text-xs font-medium text-slate-500">
                Loading payout transactions...
              </Text>
            </View>
          ) : (
            <View className="items-center justify-center py-2">
              <Image
                source={require('../../assets/images/wallet_empty.png')}
                className="h-60 w-60"
                resizeMode="contain"
              />
              <Text className="mt-1 text-center font-bold text-lg text-slate-900">
                {isAnyFilterActive ? 'No Matching Transactions' : 'No Transactions Yet'}
              </Text>
              <Text className="mt-1 px-8 text-center text-xs leading-5 text-slate-500">
                {isAnyFilterActive
                  ? 'No payout transactions match your search or filters.'
                  : 'All your member pass earnings and payouts will appear right here.'}
              </Text>
              {isAnyFilterActive && (
                <TouchableOpacity
                  onPress={clearAllFilters}
                  className="mt-4 rounded-full bg-[#F6163C] px-5 py-2.5 shadow-sm">
                  <Text className="font-semibold text-xs text-white">Clear Filters</Text>
                </TouchableOpacity>
              )}
            </View>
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
          ) : filteredData.length > 0 ? (
            <Text className="py-3 text-center text-[11px] font-medium text-slate-400">
              Showing {filteredData.length} of {totalCount} transactions
            </Text>
          ) : undefined
        }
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
        visible={showFilters}
        selectedStatus={selectedStatus}
        selectedSort={selectedSort}
        onClose={() => setShowFilters(false)}
        onApply={(status, sort) => {
          setSelectedStatus(status);
          setSelectedSort(sort);
        }}
      />
    </Container>
  );
};

const styles = StyleSheet.create({
  filterBtn: {
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  activeFilterBtn: {
    backgroundColor: '#F6163C',
    borderColor: '#F6163C',
  },
});

export default Wallet;
