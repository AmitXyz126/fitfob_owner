import React from 'react';
import { View, Text, TouchableOpacity, StatusBar, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '@/components/Button';
import {
  formatPayoutBasis,
  formatPayoutCurrency,
  usePayoutSummary,
  usePayoutTransactions,
} from '@/hooks/usePayouts';
import Toast from 'react-native-toast-message';

const DownloadScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();

  const from = params.from ? String(params.from) : undefined;
  const to = params.to ? String(params.to) : undefined;
  const periodLabel = params.label ? String(params.label) : 'All Time';

  const { summary } = usePayoutSummary(from && to ? { from, to } : undefined);
  const { transactions } = usePayoutTransactions({ pageSize: 50, from, to });

  const handleShareStatement = async () => {
    try {
      const lines = [
        `FitFob Payout Summary (${periodLabel})`,
        `Currency: ${summary.currency}`,
        `Basis: ${formatPayoutBasis(summary.basis)}`,
        `Gross Collected: ${formatPayoutCurrency(summary.grossCollected, summary.currency)}`,
        `Commission Deducted: ${formatPayoutCurrency(summary.commissionDeducted, summary.currency)}`,
        `Net Earned: ${formatPayoutCurrency(summary.netEarned, summary.currency)}`,
        `Settled to Bank: ${formatPayoutCurrency(summary.settledToBank, summary.currency)}`,
        `Pending Settlement: ${formatPayoutCurrency(summary.pending, summary.currency)}`,
        `Transactions: ${summary.transactionCount}`,
      ];
      await Share.share({
        title: `FitFob Payout Statement - ${periodLabel}`,
        message: lines.join('\n'),
      });
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Share Failed',
        text2: error?.message || 'Unable to export summary right now.',
      });
    }
  };

  const handleShareCsv = async () => {
    try {
      const header = 'ID,Member,Plan,Captured At,Gross,Commission,Net,Status,Reference';
      const rows = transactions.map((t) =>
        [
          `"${t.id}"`,
          `"${t.clientName.replace(/"/g, '""')}"`,
          `"${t.planName.replace(/"/g, '""')}"`,
          `"${t.capturedAt}"`,
          t.grossAmount,
          t.commissionDeducted,
          t.netAmount,
          `"${t.statusLabel}"`,
          `"${t.referenceId || ''}"`,
        ].join(',')
      );
      const summaryFooter = `\nSummary (${periodLabel}),Gross=${summary.grossCollected},Commission=${summary.commissionDeducted},Net=${summary.netEarned},Settled=${summary.settledToBank},Pending=${summary.pending},Count=${summary.transactionCount}`;
      const csvContent = `${header}\n${rows.join('\n')}${summaryFooter}`;

      await Share.share({
        title: `fitfob-payouts-${periodLabel.toLowerCase().replace(/\s+/g, '-')}.csv`,
        message: csvContent,
      });
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Export Failed',
        text2: error?.message || 'Unable to export CSV right now.',
      });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />

      {/* HEADER */}
      <View className="flex-row items-center justify-between px-6 py-4">
        <TouchableOpacity onPress={() => router.back()} className="p-1">
          <Ionicons name="chevron-back" size={24} color="#334155" />
        </TouchableOpacity>

        <Text className="text-lg font-medium text-[#697281]">Payout Statement</Text>

        <TouchableOpacity onPress={() => router.push('/notification')} className="relative p-1">
          <Ionicons name="notifications" size={22} color="#F6163C" />
        </TouchableOpacity>
      </View>

      {/* CARD CONTAINER */}
      <View className="mt-4 px-5">
        <View className="rounded-[24px] border border-[#E5E7EB] bg-white p-6">
          <Text className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Period: {periodLabel}
          </Text>

          {/* EARNINGS INFO */}
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="font-medium text-base text-[#1C1C1C]">Net Earned:</Text>
            <Text className="font-bold text-lg text-[#F6163C]">
              {formatPayoutCurrency(summary.netEarned, summary.currency)}
            </Text>
          </View>

          <View className="mb-6 rounded-2xl bg-slate-50 p-3.5 gap-y-2">
            <View className="flex-row justify-between">
              <Text className="text-xs text-slate-500">Gross Collected</Text>
              <Text className="font-bold text-xs text-slate-800">
                {formatPayoutCurrency(summary.grossCollected, summary.currency)}
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-xs text-slate-500">Commission Deducted</Text>
              <Text className="font-bold text-xs text-orange-600">
                {formatPayoutCurrency(summary.commissionDeducted, summary.currency)}
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-xs text-slate-500">Settled to Bank</Text>
              <Text className="font-bold text-xs text-emerald-600">
                {formatPayoutCurrency(summary.settledToBank, summary.currency)}
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-xs text-slate-500">Pending Settlement</Text>
              <Text className="font-bold text-xs text-amber-600">
                {formatPayoutCurrency(summary.pending, summary.currency)}
              </Text>
            </View>
          </View>

          {/* SHARE STATEMENT BUTTON */}
          <View className="mb-4">
            <Button
              title="Share Summary Statement"
              icon={<MaterialCommunityIcons name="file-document-outline" size={22} color="white" />}
              onPress={handleShareStatement}
            />
          </View>

          {/* EXPORT CSV BUTTON */}
          <View>
            <Button
              title="Export CSV Data"
              variant="secondary"
              className="border-0 bg-[#E2E8F0]"
              icon={<FontAwesome5 name="file-csv" size={18} color="#475569" />}
              onPress={handleShareCsv}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default DownloadScreen;
