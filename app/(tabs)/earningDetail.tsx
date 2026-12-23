import React, { useState } from 'react';
import { Text, View, TouchableOpacity, Image, ScrollView } from 'react-native';
import { Container } from '@/components/Container';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import LineGradient from '@/components/lineGradient/LineGradient';
import { Button } from '@/components/Button';

const DetailRow = ({
  label,
  value,
  highlightColor,
  bold = false,
}: {
  label: string;
  value: string;
  highlightColor?: string;
  bold?: boolean;
}) => (
  <View className="flex-row items-center justify-between py-3.5">
    <Text className="text-[13.5px] font-medium text-slate-500">{label}</Text>
    <Text
      style={highlightColor ? { color: highlightColor } : undefined}
      className={`text-[14px] ${bold ? 'font-extrabold' : 'font-bold'} text-slate-900`}
      numberOfLines={1}>
      {value}
    </Text>
  </View>
);

const EarningDetail = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [imgError, setImgError] = useState(false);

  const clientName = String(params.name || 'Gym Member');
  const planName = String(params.plan || 'Membership Pass');
  const capturedDate = String(params.date || '--');
  const netAmount = String(params.netAmount || params.price || '₹0');
  const grossAmount = String(params.grossAmount || netAmount);
  const commissionDeducted = String(params.commissionDeducted || '₹0');
  const status = String(params.status || 'Pending');
  const statusCategory = String(params.statusCategory || 'pending');
  const referenceId = params.referenceId ? String(params.referenceId) : '';
  const paymentMethod = params.paymentMethod ? String(params.paymentMethod) : '';
  const settledAt = params.settledAt ? String(params.settledAt) : '';
  const imageUri = params.image && !imgError ? String(params.image) : '';

  const statusBadgeColors =
    statusCategory === 'settled'
      ? { bg: '#ECFDF5', text: '#047857' }
      : statusCategory === 'processing'
        ? { bg: '#FFFBEB', text: '#B45309' }
        : statusCategory === 'failed'
          ? { bg: '#FEF2F2', text: '#DC2626' }
          : { bg: '#F1F5F9', text: '#475569' };

  return (
    <Container safeBottom={false}>
      {/* Custom Header */}
      <View className="flex-row items-center justify-between py-4">
        <TouchableOpacity onPress={() => router.back()} className="p-1">
          <Ionicons name="chevron-back" size={24} color="black" />
        </TouchableOpacity>
        <Text className="font-semibold text-base leading-6 text-[#697281]">
          Transaction Details
        </Text>
        <TouchableOpacity
          onPress={() => router.push('/notification')}
          className="relative p-1">
          <Ionicons name="notifications" size={22} color="#F6163C" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Detail Card */}
        <View className="mt-2 rounded-[24px] border border-[#E5E7EB] bg-white p-5">
          {/* User Profile Info */}
          <View className="mb-5 flex-row items-center justify-between">
            <View className="flex-1 flex-row items-center pr-2">
              <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-rose-100 bg-rose-50">
                {imageUri ? (
                  <Image
                    source={{ uri: imageUri }}
                    className="h-14 w-14 rounded-2xl"
                    resizeMode="cover"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <Image
                    source={require('../../assets/images/fitfob_profile.png')}
                    className="h-12 w-12"
                    resizeMode="contain"
                  />
                )}
              </View>
              <View className="ml-3.5 flex-1">
                <Text className="font-bold text-lg text-slate-900" numberOfLines={1}>
                  {clientName}
                </Text>
                <View className="mt-1 self-start rounded-full bg-red-50 px-2.5 py-0.5">
                  <Text className="font-semibold text-[11px] text-[#F6163C]" numberOfLines={1}>
                    {planName}
                  </Text>
                </View>
              </View>
            </View>

            <View
              style={{ backgroundColor: statusBadgeColors.bg }}
              className="rounded-full px-3 py-1">
              <Text style={{ color: statusBadgeColors.text }} className="font-bold text-[11px]">
                {status}
              </Text>
            </View>
          </View>

          <LineGradient />

          {/* Date & Time Row */}
          <View className="flex-row items-center py-3">
            <View className="rounded-lg bg-red-50 p-2">
              <Ionicons name="calendar" size={18} color="#F6163C" />
            </View>
            <View className="ml-3 flex-1">
              <Text className="text-[11px] font-medium text-slate-400">Payment Captured</Text>
              <Text className="font-semibold text-[14px] text-slate-800">{capturedDate}</Text>
            </View>
          </View>

          <LineGradient />

          {/* Breakdown Rows */}
          <View className="mt-2">
            <DetailRow label="Gross Collected" value={grossAmount} />
            <DetailRow label="Commission Deducted" value={commissionDeducted} highlightColor="#EA580C" />
            {referenceId ? <DetailRow label="Reference ID" value={referenceId} /> : null}
            {paymentMethod ? <DetailRow label="Payment Method" value={paymentMethod} /> : null}
            {settledAt ? <DetailRow label="Settled On" value={settledAt} highlightColor="#047857" /> : null}
          </View>

          <LineGradient />

          {/* Net Credited Row */}
          <View className="flex-row items-center justify-between py-5">
            <Text className="text-[15px] font-bold text-slate-900">Net Earned</Text>
            <Text className="font-extrabold text-[19px] text-[#F6163C]">{netAmount}</Text>
          </View>

          <Button title="Back to Transactions" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </Container>
  );
};

export default EarningDetail;
