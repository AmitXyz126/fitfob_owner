import React from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EdgeInsets } from 'react-native-safe-area-context';
import { getInitials, MemberItem, PendingApprovalItem } from './types';

interface DashboardViewProps {
  insets: EdgeInsets;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  selectedTab: 'active' | 'pending';
  onSelectTab: (tab: 'active' | 'pending') => void;
  sortMode: 'expiry' | 'name';
  onToggleSortMode: () => void;
  membersCount: number;
  filteredMembers: MemberItem[];
  pendingApprovals: PendingApprovalItem[];
  isLoadingOfflineMembers: boolean;
  isRefreshing: boolean;
  isLoadingPending: boolean;
  isRefreshingPending: boolean;
  onRefreshMembers: () => void;
  onRefreshPending: () => void;
  onBack: () => void;
  onPressNotifications: () => void;
  onPressAddMember: () => void;
  onPressReject: (item: PendingApprovalItem) => void;
  onPressApprove: (item: PendingApprovalItem) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  insets,
  searchQuery,
  onChangeSearchQuery,
  selectedTab,
  onSelectTab,
  sortMode,
  onToggleSortMode,
  membersCount,
  filteredMembers,
  pendingApprovals,
  isLoadingOfflineMembers,
  isRefreshing,
  isLoadingPending,
  isRefreshingPending,
  onRefreshMembers,
  onRefreshPending,
  onBack,
  onPressNotifications,
  onPressAddMember,
  onPressReject,
  onPressApprove,
}) => {
  return (
    <View className="flex-1 bg-white">
      {/* Top Bar Header */}
      <View className="flex-row items-center justify-between px-5 pt-3 pb-3 border-b border-slate-100">
        <TouchableOpacity
          onPress={onBack}
          activeOpacity={0.7}
          className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
          <Ionicons name="chevron-back" size={20} color="#0F172A" />
        </TouchableOpacity>

        <Text className="text-lg font-bold text-slate-900">Dashboard</Text>

        <TouchableOpacity
          onPress={onPressNotifications}
          activeOpacity={0.7}
          className="h-9 w-9 items-center justify-center relative">
          <Ionicons name="notifications" size={22} color="#F6163C" />
          {pendingApprovals.length > 0 && (
            <View className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[#F6163C]" />
          )}
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View className="px-5 pt-3.5 pb-2">
        <View className="flex-row items-center rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5">
          <Ionicons name="search" size={18} color="#94A3B8" />
          <TextInput
            value={searchQuery}
            onChangeText={onChangeSearchQuery}
            placeholder="Search by name or phone number"
            placeholderTextColor="#94A3B8"
            className="ml-2.5 flex-1 text-sm font-medium text-slate-900 p-0"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => onChangeSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Segmented Tabs: Active Members vs Pending Approvals */}
      <View className="px-5 pt-2 pb-3">
        <View className="flex-row rounded-2xl bg-slate-100 p-1">
          <TouchableOpacity
            onPress={() => onSelectTab('active')}
            activeOpacity={0.8}
            style={{
              backgroundColor: selectedTab === 'active' ? '#FFFFFF' : 'transparent',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: selectedTab === 'active' ? 0.08 : 0,
              shadowRadius: 2,
              elevation: selectedTab === 'active' ? 2 : 0,
            }}
            className="flex-1 py-2.5 rounded-xl items-center justify-center flex-row">
            <Text
              className={`text-xs font-bold ${
                selectedTab === 'active' ? 'text-slate-900' : 'text-slate-500'
              }`}>
              Active Members ({membersCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onSelectTab('pending')}
            activeOpacity={0.8}
            style={{
              backgroundColor: selectedTab === 'pending' ? '#FFFFFF' : 'transparent',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: selectedTab === 'pending' ? 0.08 : 0,
              shadowRadius: 2,
              elevation: selectedTab === 'pending' ? 2 : 0,
            }}
            className="flex-1 py-2.5 rounded-xl items-center justify-center flex-row">
            <Text
              className={`text-xs font-bold mr-1.5 ${
                selectedTab === 'pending' ? 'text-slate-900' : 'text-slate-500'
              }`}>
              Pending Approvals
            </Text>
            {pendingApprovals.length > 0 && (
              <View className="h-5 px-1.5 items-center justify-center rounded-full bg-[#F6163C]">
                <Text className="text-[10px] font-bold text-white">
                  {pendingApprovals.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* TAB 1: ACTIVE MEMBERS LIST */}
      {selectedTab === 'active' && (
        <View className="flex-1">
          {/* Filter Indicator & Sort Row */}
          <View className="flex-row items-center justify-between px-5 pb-2.5">
            <View className="flex-row items-center gap-x-4">
              <View className="flex-row items-center">
                <View className="h-2 w-2 rounded-full bg-emerald-500 mr-1.5" />
                <Text className="text-xs font-semibold text-slate-600">Active</Text>
              </View>
              <View className="flex-row items-center">
                <View className="h-2 w-2 rounded-full bg-[#F6163C] mr-1.5" />
                <Text className="text-xs font-semibold text-slate-600">Expiring soon</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onToggleSortMode}
              activeOpacity={0.7}
              className="flex-row items-center">
              <Text className="text-xs font-semibold text-[#F6163C]">
                Sort: {sortMode === 'expiry' ? 'Expiry' : 'Name'}
              </Text>
              <Ionicons name="swap-vertical" size={13} color="#F6163C" style={{ marginLeft: 3 }} />
            </TouchableOpacity>
          </View>

          {/* Members Scroll List */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={onRefreshMembers}
                colors={['#F6163C']}
                tintColor="#F6163C"
              />
            }
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}>
            {isLoadingOfflineMembers && membersCount === 0 ? (
              <View className="items-center py-12">
                <ActivityIndicator size="large" color="#F6163C" />
                <Text className="mt-3 text-xs font-semibold text-slate-500">
                  Loading offline members...
                </Text>
              </View>
            ) : filteredMembers.length === 0 ? (
              <View className="items-center py-10 px-6">
                <View className="mb-2 items-center justify-center">
                  <Image
                    source={require('../../assets/images/empty_members_3d.jpg')}
                    style={{ width: 180, height: 180 }}
                    resizeMode="contain"
                  />
                </View>
                <Text className="text-base font-bold text-slate-800 text-center">
                  No members found
                </Text>
                <Text className="mt-1 text-xs text-slate-400 text-center max-w-[250px] leading-4">
                  Try searching with another name or phone number.
                </Text>
              </View>
            ) : (
              filteredMembers.map((item) => {
                const isExpiringSoon = item.status === 'expiring_soon';
                const isInviteSent = item.status === 'invite_sent';

                return (
                  <View
                    key={item.id}
                    className="mb-2.5 flex-row items-center justify-between rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-sm">
                    <View className="flex-row items-center flex-1 mr-2">
                      <View
                        style={{ backgroundColor: item.avatarBg }}
                        className="h-11 w-11 items-center justify-center rounded-full mr-3">
                        <Text
                          style={{ color: item.avatarText }}
                          className="text-sm font-extrabold">
                          {item.initials}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-[14px] font-bold text-slate-900">
                          {item.name}
                        </Text>
                        <Text className="text-xs text-slate-400 font-medium mt-0.5">
                          {item.plan}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center">
                      {isInviteSent ? (
                        <View className="flex-row items-center rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-1">
                          <Ionicons name="time-outline" size={12} color="#D97706" />
                          <Text className="ml-1 text-[11px] font-bold text-amber-700">
                            {item.statusBadge || 'Invite Sent'}
                          </Text>
                        </View>
                      ) : isExpiringSoon ? (
                        <View className="flex-row items-center rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1">
                          <View className="h-1.5 w-1.5 rounded-full bg-[#F6163C] mr-1.5" />
                          <Text className="text-[11px] font-bold text-rose-600">
                            {item.expiryText}
                          </Text>
                        </View>
                      ) : (
                        <View className="flex-row items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1">
                          <View className="h-1.5 w-1.5 rounded-full bg-emerald-500 mr-1.5" />
                          <Text className="text-[11px] font-bold text-emerald-700">
                            {item.expiryText}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      )}

      {/* TAB 2: PENDING APPROVALS LIST */}
      {selectedTab === 'pending' && (
        <View className="flex-1">
          <View className="px-5 pb-3">
            <Text className="text-xs font-medium text-slate-500">
              {`${pendingApprovals.length} "Pay at Gym" requests waiting`}
            </Text>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshingPending}
                onRefresh={onRefreshPending}
                colors={['#F6163C']}
                tintColor="#F6163C"
              />
            }
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }}>
            {isLoadingPending && pendingApprovals.length === 0 ? (
              <View className="items-center py-16">
                <ActivityIndicator size="large" color="#F6163C" />
                <Text className="mt-3 text-xs font-semibold text-slate-500">
                  Loading pending approvals...
                </Text>
              </View>
            ) : pendingApprovals.length === 0 ? (
              <View className="items-center py-10 px-6">
                <View className="mb-2 items-center justify-center">
                  <Image
                    source={require('../../assets/images/pending_hourglass_3d.jpg')}
                    style={{ width: 180, height: 180 }}
                    resizeMode="contain"
                  />
                </View>
                <Text className="text-base font-bold text-slate-800 text-center">
                  No Pending Approvals
                </Text>
                <Text className="mt-1 text-xs text-slate-400 text-center max-w-[250px] leading-4">
                  All front-desk payment requests have been processed.
                </Text>
              </View>
            ) : (
              pendingApprovals.map((req) => (
                <View
                  key={req.id}
                  className="mb-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <View className="flex-row items-center justify-between mb-3.5">
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="h-10 w-10 items-center justify-center rounded-full bg-rose-50 border border-rose-100 mr-3">
                        <Text className="font-extrabold text-xs text-[#F6163C]">
                          {getInitials(req.name)}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <Text numberOfLines={1} className="font-bold text-[15px] text-slate-900">
                          {req.name}
                        </Text>
                        <Text className="text-xs text-slate-400 font-medium mt-0.5">
                          {req.phone}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center">
                      <Ionicons name="time-outline" size={13} color="#94A3B8" />
                      <Text className="ml-1 text-[11px] font-medium text-slate-400">
                        {req.timeAgo}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between pb-3.5 border-b border-slate-100 mb-3.5">
                    <View>
                      <Text className="text-[11px] font-medium text-slate-400">
                        Requested plan
                      </Text>
                      <Text className="font-bold text-xs text-slate-900 mt-0.5">
                        {req.plan}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-[11px] font-medium text-slate-400 text-right">
                        Amount due
                      </Text>
                      <Text className="font-extrabold text-[15px] text-[#F6163C] text-right mt-0.5">
                        {req.amount}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center" style={{ gap: 10 }}>
                    <TouchableOpacity
                      onPress={() => onPressReject(req)}
                      activeOpacity={0.7}
                      className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white items-center justify-center">
                      <Text className="text-xs font-semibold text-slate-700">Reject</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => onPressApprove(req)}
                      activeOpacity={0.85}
                      className="flex-1 py-2.5 rounded-xl bg-[#F6163C] items-center justify-center shadow-sm">
                      <Text className="text-xs font-bold text-white">Approve</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      )}

      {/* Fixed Bottom Button: + Add Offline Member */}
      {selectedTab === 'active' && (
        <View
          className="absolute bottom-0 left-0 right-0 bg-white/95 px-5 pt-3 border-t border-slate-100"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <TouchableOpacity
            onPress={onPressAddMember}
            activeOpacity={0.85}
            className="h-12 w-full flex-row items-center justify-center rounded-2xl bg-[#F6163C] shadow-sm">
            <Ionicons name="add" size={20} color="white" />
            <Text className="ml-1 text-[15px] font-bold text-white">Add Offline Member</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};
