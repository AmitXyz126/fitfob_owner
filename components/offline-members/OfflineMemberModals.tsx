import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EdgeInsets } from 'react-native-safe-area-context';
import { BottomSafeSpacer } from '@/components/BottomSafeSpacer';
import { PaymentMode, PendingApprovalItem, PlanOption } from './types';

interface DoubleCheckModalProps {
  visible: boolean;
  insets: EdgeInsets;
  fullName: string;
  phone: string;
  invitedEmail: string;
  selectedPlan: PlanOption;
  startDateDisplay: string;
  endDateDisplay: string;
  inviteChannelText: string;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const DoubleCheckModal: React.FC<DoubleCheckModalProps> = ({
  visible,
  fullName,
  phone,
  invitedEmail,
  selectedPlan,
  startDateDisplay,
  endDateDisplay,
  inviteChannelText,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  if (!visible) return null;

  return (
    <Modal
      visible={true}
      transparent={true}
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent={true}
      navigationBarTranslucent={true}
      className="bg-transparent"
      onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/15">
        <Pressable className="flex-1" onPress={onClose} />

        <View
          className="rounded-t-[32px] bg-white px-6 pt-3"
          style={{ paddingBottom: 0 }}>
          <View className="h-1 w-12 rounded-full bg-slate-300 self-center mb-4" />

          <View className="h-12 w-12 items-center justify-center rounded-full bg-rose-50 border border-rose-100 self-center mb-2.5">
            <Ionicons name="person-outline" size={24} color="#F6163C" />
          </View>

          <Text className="text-center font-bold text-lg text-slate-900">
            Double-check details
          </Text>
          <Text className="text-center text-xs text-slate-400 mt-1 mb-5">
            Make sure everything is correct before we send the invite.
          </Text>

          <View className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 mb-5">
            <View className="flex-row items-center justify-between py-2 border-b border-slate-200/60">
              <Text className="text-xs font-medium text-slate-500">Name</Text>
              <Text className="text-xs font-bold text-slate-900">{fullName}</Text>
            </View>

            <View className="flex-row items-center justify-between py-2 border-b border-slate-200/60">
              <Text className="text-xs font-medium text-slate-500">Phone</Text>
              <Text className="text-xs font-bold text-slate-900">+91 {phone}</Text>
            </View>

            <View className="flex-row items-center justify-between py-2 border-b border-slate-200/60">
              <Text className="text-xs font-medium text-slate-500">Email</Text>
              <Text className="text-xs font-bold text-slate-900" numberOfLines={1}>
                {invitedEmail.trim()}
              </Text>
            </View>

            <View className="flex-row items-center justify-between py-2 border-b border-slate-200/60">
              <Text className="text-xs font-medium text-slate-500">Plan</Text>
              <Text className="text-xs font-bold text-slate-900">{selectedPlan.name}</Text>
            </View>

            <View className="flex-row items-center justify-between py-2 border-b border-slate-200/60">
              <Text className="text-xs font-medium text-slate-500">Start Date</Text>
              <Text className="text-xs font-bold text-slate-900">{startDateDisplay}</Text>
            </View>

            <View className="flex-row items-center justify-between py-2 border-b border-slate-200/60">
              <Text className="text-xs font-medium text-slate-500">Expiry Date</Text>
              <Text className="text-xs font-bold text-slate-900">{endDateDisplay}</Text>
            </View>

            <View className="flex-row items-center justify-between pt-2">
              <Text className="text-xs font-medium text-slate-500">Invite via</Text>
              <Text className="text-xs font-bold text-[#F6163C]">{inviteChannelText}</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={onConfirm}
            disabled={isSubmitting}
            activeOpacity={0.85}
            className={`h-12 w-full flex-row items-center justify-center rounded-2xl bg-[#F6163C] mb-2.5 ${
              isSubmitting ? 'opacity-70' : ''
            }`}>
            {isSubmitting ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text className="text-sm font-bold text-white">Adding Member...</Text>
              </>
            ) : (
              <Text className="text-sm font-bold text-white">Confirm & Add Member</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onClose}
            disabled={isSubmitting}
            activeOpacity={0.7}
            className="h-11 w-full flex-row items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Ionicons name="create-outline" size={15} color="#475569" />
            <Text className="ml-1.5 text-xs font-bold text-slate-700">Edit Details</Text>
          </TouchableOpacity>
          <BottomSafeSpacer extraBottom={24} />
        </View>
      </View>
    </Modal>
  );
};

interface PlanPickerModalProps {
  visible: boolean;
  plansList: PlanOption[];
  selectedPlan: PlanOption;
  onSelectPlan: (plan: PlanOption) => void;
  onClose: () => void;
}

export const PlanPickerModal: React.FC<PlanPickerModalProps> = ({
  visible,
  plansList,
  selectedPlan,
  onSelectPlan,
  onClose,
}) => {
  if (!visible) return null;

  return (
    <Modal
      visible={true}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onClose}>
      <Pressable className="flex-1 justify-center bg-black/60 px-6" onPress={onClose}>
        <View className="rounded-3xl bg-white p-5 shadow-xl">
          <View className="flex-row items-center justify-between pb-3 border-b border-slate-100">
            <Text className="font-bold text-base text-slate-900">Select Membership Plan</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <View className="mt-3 gap-2">
            {plansList.map((plan) => {
              const isSelected = selectedPlan.id === plan.id;
              return (
                <TouchableOpacity
                  key={plan.id}
                  onPress={() => onSelectPlan(plan)}
                  activeOpacity={0.7}
                  className={`flex-row items-center justify-between p-3.5 rounded-2xl border ${
                    isSelected
                      ? 'bg-rose-50 border-[#F6163C]'
                      : 'bg-slate-50 border-slate-200/80'
                  }`}>
                  <View>
                    <Text
                      className={`text-sm font-bold ${
                        isSelected ? 'text-[#F6163C]' : 'text-slate-800'
                      }`}>
                      {plan.name}
                    </Text>
                    <Text className="text-xs text-slate-400 mt-0.5">
                      {plan.months} Months Duration
                    </Text>
                  </View>
                  <View className="flex-row items-center">
                    <Text
                      className={`text-sm font-bold mr-2 ${
                        isSelected ? 'text-[#F6163C]' : 'text-slate-700'
                      }`}>
                      {plan.price}
                    </Text>
                    {isSelected && <Ionicons name="checkmark-circle" size={18} color="#F6163C" />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Pressable>
    </Modal>
  );
};

interface ConfirmApprovalModalProps {
  item: PendingApprovalItem | null;
  insets: EdgeInsets;
  paymentMode: PaymentMode;
  onChangePaymentMode: (mode: PaymentMode) => void;
  isProcessing: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

const PAYMENT_MODES: { id: PaymentMode; label: string; icon: string }[] = [
  { id: 'cash', label: 'Cash', icon: 'cash-outline' },
  { id: 'upi', label: 'UPI', icon: 'flash-outline' },
  { id: 'card', label: 'Card', icon: 'card-outline' },
  { id: 'pos', label: 'POS Machine', icon: 'hardware-chip-outline' },
  { id: 'bank_transfer', label: 'Bank Transfer', icon: 'business-outline' },
];

export const ConfirmApprovalModal: React.FC<ConfirmApprovalModalProps> = ({
  item,
  paymentMode,
  onChangePaymentMode,
  isProcessing,
  onConfirm,
  onClose,
}) => {
  if (!item) return null;

  return (
    <Modal
      visible={true}
      transparent={true}
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent={true}
      navigationBarTranslucent={true}
      onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <Pressable className="flex-1" onPress={onClose} />

        <View
          className="rounded-t-[32px] bg-white px-6 pt-3"
          style={{ paddingBottom: 0 }}>
          <View className="h-1 w-12 rounded-full bg-slate-200 self-center mb-3.5" />

          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-100 mb-3">
            <Ionicons name="cash-outline" size={22} color="#10B981" />
          </View>

          <Text className="font-bold text-[18px] text-slate-900 leading-snug">
            Did you collect {item.amount} from {item.name}?
          </Text>

          <Text className="text-xs text-slate-400 leading-5 mt-1.5 mb-4">
            {`${item.plan || ''} · The membership activates and ${
              item.name ? item.name.split(' ')[0] : 'member'
            }'s entry QR unlocks immediately.`}
          </Text>

          <Text className="text-xs font-bold text-slate-700 mb-2.5">
            Payment mode (Cash, UPI, Card, POS, Bank Transfer)
          </Text>

          <View className="flex-row flex-wrap mb-3.5">
            {PAYMENT_MODES.map((mode) => {
              const isSelected = paymentMode === mode.id;
              return (
                <TouchableOpacity
                  key={mode.id}
                  onPress={() => onChangePaymentMode(mode.id)}
                  activeOpacity={0.7}
                  className={`py-2 px-3 rounded-xl border flex-row items-center mr-2 mb-2 ${
                    isSelected ? 'bg-rose-50 border-[#F6163C]' : 'bg-white border-slate-200'
                  }`}>
                  <Ionicons
                    name={mode.icon as any}
                    size={15}
                    color={isSelected ? '#F6163C' : '#64748B'}
                  />
                  <Text
                    className={`text-xs font-bold ml-1.5 ${
                      isSelected ? 'text-[#F6163C]' : 'text-slate-700'
                    }`}>
                    {mode.label}
                  </Text>
                  {isSelected && (
                    <View className="ml-1.5 h-3.5 w-3.5 rounded-full bg-[#F6163C] items-center justify-center">
                      <Ionicons name="checkmark" size={9} color="white" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <View className="rounded-xl bg-slate-50 border border-slate-200/60 p-2.5 flex-row items-center mb-5">
            <Ionicons name="notifications-outline" size={14} color="#94A3B8" />
            <Text className="ml-2 text-[11px] font-medium text-slate-500">
              {item.name ? item.name.split(' ')[0] : 'Member'} will get a confirmation notification.
            </Text>
          </View>

          <TouchableOpacity
            onPress={onConfirm}
            disabled={isProcessing}
            activeOpacity={0.85}
            className="h-12 w-full flex-row items-center justify-center rounded-2xl bg-[#F6163C] mb-3 shadow-sm">
            {isProcessing ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <>
                <Ionicons name="checkmark" size={16} color="white" style={{ marginRight: 6 }} />
                <Text className="text-sm font-bold text-white">Yes, Activate Membership</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onClose}
            disabled={isProcessing}
            activeOpacity={0.7}
            className="py-1.5 items-center justify-center">
            <Text className="text-xs font-semibold text-slate-500">Not yet</Text>
          </TouchableOpacity>
          <BottomSafeSpacer extraBottom={22} />
        </View>
      </View>
    </Modal>
  );
};

interface RejectRequestModalProps {
  item: PendingApprovalItem | null;
  insets: EdgeInsets;
  declineReason: string;
  onChangeDeclineReason: (val: string) => void;
  isProcessing: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const RejectRequestModal: React.FC<RejectRequestModalProps> = ({
  item,
  declineReason,
  onChangeDeclineReason,
  isProcessing,
  onConfirm,
  onClose,
}) => {
  if (!item) return null;

  return (
    <Modal
      visible={true}
      transparent={true}
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent={true}
      navigationBarTranslucent={true}
      onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <Pressable className="flex-1" onPress={onClose} />

        <View
          className="rounded-t-[32px] bg-white px-6 pt-3"
          style={{ paddingBottom: 0 }}>
          <View className="h-1 w-12 rounded-full bg-slate-200 self-center mb-3.5" />

          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 border border-rose-100 mb-3">
            <Ionicons name="close" size={22} color="#F6163C" />
          </View>

          <Text className="font-bold text-[18px] text-slate-900 leading-snug">
            {`Reject ${item.name || 'Member'}'s request?`}
          </Text>

          <Text className="text-xs text-slate-400 leading-5 mt-1.5 mb-4">
            {"Only reject if you didn't receive the payment. The request will be declined and "}
            {item.name ? item.name.split(' ')[0] : 'member'}
            {' will be notified so he can try again or pay online.'}
          </Text>

          <View className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 flex-row items-center justify-between mb-5">
            <View>
              <Text className="font-bold text-xs text-slate-800">{item.plan}</Text>
              <Text className="text-[11px] text-slate-400 mt-0.5">
                Requested {item.timeAgo}
              </Text>
            </View>
            <Text className="font-bold text-sm text-slate-900">{item.amount}</Text>
          </View>

          <View className="mb-4">
            <Text className="text-[11px] font-bold text-slate-700 mb-1.5">Decline Reason</Text>
            <View className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <TextInput
                value={declineReason}
                onChangeText={onChangeDeclineReason}
                placeholder="Reason for declining"
                placeholderTextColor="#94A3B8"
                className="text-xs font-semibold text-slate-800 p-0"
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={onConfirm}
            disabled={isProcessing}
            activeOpacity={0.85}
            className="h-12 w-full items-center justify-center rounded-2xl bg-[#F6163C] mb-3 shadow-sm">
            {isProcessing ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text className="text-sm font-bold text-white">Yes, Reject Request</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.7}
            className="h-11 w-full items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Text className="text-xs font-bold text-slate-700">Go Back</Text>
          </TouchableOpacity>
          <BottomSafeSpacer extraBottom={22} />
        </View>
      </View>
    </Modal>
  );
};
