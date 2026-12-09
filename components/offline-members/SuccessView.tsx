import React, { useEffect, useState } from 'react';
import { Animated, Easing, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EdgeInsets } from 'react-native-safe-area-context';
import { OfflineMemberItem } from '@/api/offlineMemberApi';
import { getInitials, PlanOption } from './types';

interface SuccessViewProps {
  insets: EdgeInsets;
  fullName: string;
  phone: string;
  invitedEmail: string;
  selectedPlan: PlanOption;
  endDateDisplay: string;
  inviteChannelText: string;
  createdMemberResponse: OfflineMemberItem | null;
  onBackToDashboard: () => void;
  onAddAnotherMember: () => void;
}

export const SuccessView: React.FC<SuccessViewProps> = ({
  insets,
  fullName,
  phone,
  invitedEmail,
  selectedPlan,
  endDateDisplay,
  inviteChannelText,
  createdMemberResponse,
  onBackToDashboard,
  onAddAnotherMember,
}) => {
  const [flipAnim] = useState(() => new Animated.Value(0));
  const [scaleAnim] = useState(() => new Animated.Value(0.3));
  const [opacityAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    flipAnim.setValue(0);
    scaleAnim.setValue(0.3);
    opacityAnim.setValue(0);

    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 45,
        useNativeDriver: true,
      }),
      Animated.timing(flipAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.back(1.4)),
        useNativeDriver: true,
      }),
    ]).start();
  }, [flipAnim, opacityAnim, scaleAnim]);

  const rotateY = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '0deg'],
  });

  const getSuccessDescription = () => {
    const firstName = fullName ? fullName.split(' ')[0] : 'Member';
    const ir = createdMemberResponse?.inviteResult;
    if (ir) {
      const sentChannels: string[] = [];
      if (ir.whatsappSent) sentChannels.push('WhatsApp');
      if (ir.smsSent) sentChannels.push('SMS');
      if (ir.emailSent) sentChannels.push('Email');
      if (sentChannels.length > 0) {
        return `The invite link has been sent to ${firstName} via ${sentChannels.join(', ')}.`;
      }
    }
    return `The invite link has been sent to ${firstName} via ${inviteChannelText}.`;
  };

  const displayEmail = createdMemberResponse?.invitedEmail || invitedEmail.trim();

  return (
    <View
      className="flex-1 bg-white justify-between px-6 pt-2"
      style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center', paddingTop: 16, paddingBottom: 16 }}>
        {/* 3D Member Added Success Badge */}
        <Animated.View
          style={{
            width: 190,
            height: 190,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 4,
            opacity: opacityAnim,
            transform: [
              { perspective: 1000 },
              { rotateY },
              { scale: scaleAnim },
            ],
          }}>
          <Image
            source={require('../../assets/images/member_added_3d_red.jpg')}
            style={{ width: 190, height: 190 }}
            resizeMode="contain"
          />
        </Animated.View>

        <Text className="text-2xl font-extrabold text-slate-900 text-center">Member Added!</Text>
        <Text className="mt-1.5 text-xs text-slate-500 text-center px-4 leading-5">
          {getSuccessDescription()}
        </Text>

        {/* Member Summary Card */}
        <View className="w-full mt-6 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <View className="flex-row items-center mb-3">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-rose-50 border border-rose-100 mr-3">
              <Text className="font-extrabold text-sm text-[#F6163C]">
                {getInitials(fullName)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="font-bold text-[15px] text-slate-900">{fullName}</Text>
              <Text className="text-xs text-slate-400 font-medium">+91 {phone}</Text>
              {displayEmail ? (
                <Text className="text-[11px] text-slate-400 font-medium" numberOfLines={1}>
                  {displayEmail}
                </Text>
              ) : null}
            </View>
          </View>

          <View className="h-[1px] w-full bg-slate-100 mb-3" />

          <View className="flex-row items-center justify-between mb-3 px-1">
            <View>
              <Text className="text-[11px] text-slate-400 font-medium">Plan</Text>
              <Text className="text-xs font-bold text-slate-800 mt-0.5">{selectedPlan.name}</Text>
            </View>
            <View className="items-end">
              <Text className="text-[11px] text-slate-400 font-medium">Valid till</Text>
              <Text className="text-xs font-bold text-slate-800 mt-0.5">{endDateDisplay}</Text>
            </View>
          </View>

          <View className="flex-row items-center justify-center rounded-full bg-amber-50 border border-amber-200/80 py-1.5 px-3">
            <Ionicons name="time-outline" size={13} color="#D97706" />
            <Text className="ml-1.5 text-xs font-bold text-amber-700">
              Waiting for member to claim
            </Text>
          </View>

          <Text className="mt-3 text-[11px] text-slate-400 text-center leading-4">
            {"You can edit or cancel this invite from the dashboard until it's claimed."}
          </Text>
        </View>
      </ScrollView>

      {/* Action Buttons: Back to Dashboard & Add Another */}
      <View>
        <TouchableOpacity
          onPress={onBackToDashboard}
          activeOpacity={0.85}
          className="h-12 w-full items-center justify-center rounded-2xl bg-[#F6163C] mb-2.5">
          <Text className="text-[15px] font-bold text-white">Back to Dashboard</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onAddAnotherMember}
          activeOpacity={0.7}
          className="h-12 w-full flex-row items-center justify-center rounded-2xl border border-[#F6163C] bg-white">
          <Ionicons name="add" size={18} color="#F6163C" />
          <Text className="ml-1 text-[14px] font-bold text-[#F6163C]">Add Another Member</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
