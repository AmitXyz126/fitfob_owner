import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EdgeInsets, SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { isValidEmailAddress, PlanOption } from './types';

interface AddMemberViewProps {
  insets: EdgeInsets;
  phone: string;
  onChangePhone: (val: string) => void;
  fullName: string;
  onChangeFullName: (val: string) => void;
  invitedEmail: string;
  onChangeInvitedEmail: (val: string) => void;
  emailError: string;
  onChangeEmailError: (err: string) => void;
  selectedPlan: PlanOption;
  onOpenPlanPicker: () => void;
  startDateObj: Date;
  startDateDisplay: string;
  endDateDisplay: string;
  showDatePicker: boolean;
  onSetShowDatePicker: (show: boolean) => void;
  onStartDateChange: (event: DateTimePickerEvent, selectedDate?: Date) => void;
  sendWhatsApp: boolean;
  onToggleWhatsApp: (val: boolean) => void;
  sendSms: boolean;
  onToggleSms: (val: boolean) => void;
  sendEmail: boolean;
  onToggleEmail: (val: boolean) => void;
  isSmsWhatsappDisabled?: boolean;
  envShortLabel?: string;
  onBack: () => void;
  onPressNotifications: () => void;
  onReviewAndSend: () => void;
}

export const AddMemberView: React.FC<AddMemberViewProps> = ({
  insets,
  phone,
  onChangePhone,
  fullName,
  onChangeFullName,
  invitedEmail,
  onChangeInvitedEmail,
  emailError,
  onChangeEmailError,
  selectedPlan,
  onOpenPlanPicker,
  startDateObj,
  startDateDisplay,
  endDateDisplay,
  showDatePicker,
  onSetShowDatePicker,
  onStartDateChange,
  sendWhatsApp,
  onToggleWhatsApp,
  sendSms,
  onToggleSms,
  sendEmail,
  onToggleEmail,
  isSmsWhatsappDisabled = false,
  envShortLabel = 'Dev/Test',
  onBack,
  onPressNotifications,
  onReviewAndSend,
}) => {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
      className="flex-1 bg-white">
      <SafeAreaView style={{
        flex: 1,
        display: "flex"
      }}>
        {/* Top Bar Header */}
        <View className="flex-row items-center justify-between px-4 pt-0 pb-3 border-b border-slate-100">
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
            <Ionicons name="chevron-back" size={20} color="#0F172A" />
          </TouchableOpacity>

          <Text className="text-lg font-bold text-slate-900">Add Offline Member</Text>

          <TouchableOpacity
            onPress={onPressNotifications}
            activeOpacity={0.7}
            className="h-9 w-9 items-center justify-center">
            <Ionicons name="notifications" size={22} color="#F6163C" />
          </TouchableOpacity>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: Math.max(insets.bottom, 24) + 40,
          }}>
          {/* Top Info Banner */}
          <View className="mb-5 flex-row items-start rounded-2xl bg-rose-50/70 border border-rose-100 p-3.5">
            <Ionicons
              name="information-circle-outline"
              size={18}
              color="#F6163C"
              style={{ marginTop: 1 }}
            />
            <Text className="ml-2.5 text-xs text-rose-700 leading-5 flex-1">
              {"For members who already paid at your gym. They'll get an invite to claim their pass."}
            </Text>
          </View>

          {/* Field 1: Mobile Number */}
          <View className="mb-4">
            <Text className="text-xs font-bold text-slate-700 mb-1.5">Mobile Number</Text>
            <View className="flex-row items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
              <View className="w-14 items-center justify-center bg-slate-50 border-r border-slate-200 py-3">
                <Text className="text-sm font-bold text-slate-700">+91</Text>
              </View>
              <TextInput
                value={phone}
                onChangeText={onChangePhone}
                placeholder="Enter 10-digit number"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                maxLength={10}
                className="flex-1 px-3.5 py-3 text-sm font-semibold text-slate-900"
              />
            </View>
          </View>

          {/* Field 2: Full Name */}
          <View className="mb-4">
            <Text className="text-xs font-bold text-slate-700 mb-1.5">Full Name</Text>
            <TextInput
              value={fullName}
              onChangeText={onChangeFullName}
              placeholder="Enter member's full name"
              placeholderTextColor="#94A3B8"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold text-slate-900"
            />
          </View>

          {/* Field 2B: Email Address */}
          <View className="mb-4">
            <Text className="text-xs font-bold text-slate-700 mb-1.5">Email Address</Text>
            <View
              className={`flex-row items-center rounded-xl border bg-white px-3.5 ${emailError ? 'border-rose-500 bg-rose-50/20' : 'border-slate-200'
                }`}>
              <Ionicons
                name="mail-outline"
                size={17}
                color={emailError ? '#F43F5E' : '#94A3B8'}
                style={{ marginRight: 8 }}
              />
              <TextInput
                value={invitedEmail}
                onChangeText={(val) => {
                  onChangeInvitedEmail(val);
                  const trimmed = val.trim();
                  if (!trimmed) {
                    onChangeEmailError('Email address is required.');
                  } else if (!isValidEmailAddress(trimmed)) {
                    onChangeEmailError(
                      'Please enter a valid email address (e.g. rahul@example.com).'
                    );
                  } else {
                    onChangeEmailError('');
                  }
                }}
                placeholder="Enter member's email address"
                placeholderTextColor="#94A3B8"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                className="flex-1 py-3 text-sm font-semibold text-slate-900"
              />
            </View>
            {emailError ? (
              <Text className="mt-1 text-[11px] font-medium text-rose-600">{emailError}</Text>
            ) : null}
          </View>

          {/* Field 3: Membership Plan Dropdown */}
          <View className="mb-4">
            <Text className="text-xs font-bold text-slate-700 mb-1.5">Membership Plan</Text>
            <TouchableOpacity
              onPress={onOpenPlanPicker}
              activeOpacity={0.7}
              className="flex-row items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <Text className="text-sm font-semibold text-slate-900">{selectedPlan.name}</Text>
              <View className="flex-row items-center">
                <Text className="text-sm font-bold text-slate-500 mr-2">{selectedPlan.price}</Text>
                <Ionicons name="chevron-down" size={16} color="#64748B" />
              </View>
            </TouchableOpacity>
          </View>

          {/* Field 4: Start Date & Expiry Date (2 Columns) */}
          <View className="mb-5 flex-row gap-3">
            <View className="flex-1">
              <Text className="text-xs font-bold text-slate-700 mb-1.5">Start Date</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => onSetShowDatePicker(true)}
                className="flex-row items-center justify-between rounded-xl border border-rose-200 bg-rose-50/30 px-3 py-3">
                <Text className="text-xs font-bold text-slate-900">{startDateDisplay}</Text>
                <Ionicons name="calendar" size={16} color="#F6163C" />
              </TouchableOpacity>
              <Text className="mt-1 text-[10px] text-slate-400">Tap to select start date</Text>
            </View>

            <View className="flex-1">
              <Text className="text-xs font-bold text-slate-700 mb-1.5">Expiry Date</Text>
              <View className="flex-row items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                <Text className="text-xs font-bold text-slate-900">{endDateDisplay}</Text>
                <Ionicons name="lock-closed" size={14} color="#94A3B8" />
              </View>
              <Text className="mt-1 text-[10px] text-emerald-600 font-semibold">
                Auto-calculated ({selectedPlan.months} mo)
              </Text>
            </View>
          </View>

          {/* Field 5: Send Invite Via (WhatsApp, SMS & Email Toggles) */}
          <View className="mb-5">
            <Text className="text-xs font-bold text-slate-700 mb-2.5">Send Invite Via</Text>

            {/* WhatsApp Toggle */}
            <View
              className={`mb-2.5 flex-row items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 ${isSmsWhatsappDisabled ? 'opacity-50' : ''
                }`}>
              <View className="flex-row items-center flex-1 mr-2">
                <View
                  className={`h-9 w-9 items-center justify-center rounded-xl mr-3 ${isSmsWhatsappDisabled ? 'bg-slate-400' : 'bg-emerald-500'
                    }`}>
                  <Ionicons name="logo-whatsapp" size={18} color="white" />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-slate-900">WhatsApp</Text>
                  <Text className="text-[11px] text-slate-400">
                    {isSmsWhatsappDisabled
                      ? `Disabled in ${envShortLabel} mode`
                      : 'Invite link via WhatsApp message'}
                  </Text>
                </View>
              </View>
              <Switch
                value={isSmsWhatsappDisabled ? false : sendWhatsApp}
                onValueChange={onToggleWhatsApp}
                disabled={isSmsWhatsappDisabled}
                trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* SMS Toggle */}
            <View
              className={`mb-2.5 flex-row items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 ${isSmsWhatsappDisabled ? 'opacity-50' : ''
                }`}>
              <View className="flex-row items-center flex-1 mr-2">
                <View
                  className={`h-9 w-9 items-center justify-center rounded-xl mr-3 ${isSmsWhatsappDisabled ? 'bg-slate-400' : 'bg-slate-700'
                    }`}>
                  <Ionicons name="chatbox-ellipses" size={18} color="white" />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-slate-900">SMS</Text>
                  <Text className="text-[11px] text-slate-400">
                    {isSmsWhatsappDisabled
                      ? `Disabled in ${envShortLabel} mode`
                      : 'Invite link via text message'}
                  </Text>
                </View>
              </View>
              <Switch
                value={isSmsWhatsappDisabled ? false : sendSms}
                onValueChange={onToggleSms}
                disabled={isSmsWhatsappDisabled}
                trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Email Toggle */}
            <View className="flex-row items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-blue-600 mr-3">
                  <Ionicons name="mail" size={18} color="white" />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-slate-900">Email</Text>
                  <Text className="text-[11px] text-slate-400">Invite link via email address</Text>
                </View>
              </View>
              <Switch
                value={sendEmail}
                onValueChange={onToggleEmail}
                trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </ScrollView>

        {/* Action Button: Review & Send Invite */}
        <View className="pt-2 px-4 mb-5">
          <TouchableOpacity
            onPress={onReviewAndSend}
            activeOpacity={0.85}
            className="h-12 w-full items-center justify-center rounded-2xl bg-[#F6163C] shadow-sm">
            <Text className="text-[15px] font-bold text-white">Review & Send Invite</Text>
          </TouchableOpacity>
        </View>

        {/* Manual Start Date Picker */}
        {showDatePicker &&
          (Platform.OS === 'ios' ? (
            <Modal transparent animationType="fade" visible={showDatePicker}>
              <Pressable
                className="flex-1 bg-black/40 justify-end"
                onPress={() => onSetShowDatePicker(false)}>
                <View className="bg-white rounded-t-3xl p-5 pb-8">
                  <View className="flex-row items-center justify-between pb-3 border-b border-slate-100 mb-3">
                    <Text className="font-bold text-base text-slate-800">Select Start Date</Text>
                    <TouchableOpacity onPress={() => onSetShowDatePicker(false)}>
                      <Text className="font-bold text-sm text-[#F6163C]">Done</Text>
                    </TouchableOpacity>
                  </View>
                  <DateTimePicker
                    value={startDateObj}
                    mode="date"
                    display="spinner"
                    onChange={onStartDateChange}
                    themeVariant="light"
                  />
                </View>
              </Pressable>
            </Modal>
          ) : (
            <DateTimePicker
              value={startDateObj}
              mode="date"
              display="default"
              onChange={onStartDateChange}
            />
          ))}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
};
