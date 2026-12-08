import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { View, Platform } from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Toast from 'react-native-toast-message';
import offlineMemberApi, {
  CreateOfflineMemberPayload,
  OfflineMemberItem,
} from '@/api/offlineMemberApi';
import { gymContractApi } from '@/api/gymContractApi';
import { ENV_CONFIG, useEnvStore } from '@/store/useEnvStore';
import { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import {
  computeEndDate,
  formatDateDisplay,
  formatDateToYMD,
  formatPlanTitle,
  formatTimeAgo,
  getInitials,
  isValidEmailAddress,
  MemberItem,
  MEMBERSHIP_PLANS,
  OfflineMembersViewMode,
  PaymentMode,
  PendingApprovalItem,
  PlanOption,
} from '@/components/offline-members/types';
import { DashboardView } from '@/components/offline-members/DashboardView';
import { AddMemberView } from '@/components/offline-members/AddMemberView';
import { SuccessView } from '@/components/offline-members/SuccessView';
import {
  ConfirmApprovalModal,
  DoubleCheckModal,
  PlanPickerModal,
  RejectRequestModal,
} from '@/components/offline-members/OfflineMemberModals';

export default function OfflineMembersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const environment = useEnvStore((state) => state.environment);
  const isNonProdEnv = environment === 'development' || environment === 'test';
  const envShortLabel = ENV_CONFIG[environment]?.shortLabel || 'DEV';

  // Navigation flow state: 'dashboard' | 'add_member' | 'success'
  const [viewMode, setViewMode] = useState<OfflineMembersViewMode>('dashboard');

  // Modal 03: Double-check details
  const [isDoubleCheckVisible, setIsDoubleCheckVisible] = useState(false);

  // Dashboard state
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalItem[]>([]);
  const [isLoadingPending, setIsLoadingPending] = useState(false);
  const [isRefreshingPending, setIsRefreshingPending] = useState(false);
  const [selectedTab, setSelectedTab] = useState<'active' | 'pending'>(
    params.tab === 'pending' ? 'pending' : 'active'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<'expiry' | 'name'>('expiry');

  // Plans list state (loaded from gym contract or defaults)
  const [plansList, setPlansList] = useState<PlanOption[]>(MEMBERSHIP_PLANS);
  const [selectedPlan, setSelectedPlan] = useState<PlanOption>(MEMBERSHIP_PLANS[0]);

  // Date objects for Start Date & End Date (YYYY-MM-DD)
  const [startDateObj, setStartDateObj] = useState<Date>(() => new Date());
  const [endDateObj, setEndDateObj] = useState<Date>(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d;
  });

  const startDateDisplay = formatDateDisplay(startDateObj);
  const endDateDisplay = formatDateDisplay(endDateObj);
  const startDateYMD = formatDateToYMD(startDateObj);
  const endDateYMD = formatDateToYMD(endDateObj);

  const [showDatePicker, setShowDatePicker] = useState(false);

  const onStartDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (selectedDate && (event.type === 'set' || Platform.OS === 'ios')) {
      setStartDateObj(selectedDate);
      setEndDateObj(computeEndDate(selectedDate, selectedPlan.months));
    }
  };

  // Add Member Form state
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [invitedEmail, setInvitedEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [sendSms, setSendSms] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);
  const [createdMemberResponse, setCreatedMemberResponse] = useState<OfflineMemberItem | null>(null);

  // Loading & Submitting states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingOfflineMembers, setIsLoadingOfflineMembers] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const effectiveSendWhatsApp = isNonProdEnv ? false : sendWhatsApp;
  const effectiveSendSms = isNonProdEnv ? false : sendSms;
  const effectiveSendEmail = sendEmail;

  const channelPayload: 'both' | 'whatsapp' | 'sms' | 'email' | string = useMemo(() => {
    if (effectiveSendWhatsApp && effectiveSendSms && effectiveSendEmail) return 'all';
    if (effectiveSendWhatsApp && effectiveSendSms) return 'both';
    if (effectiveSendWhatsApp && effectiveSendEmail) return 'whatsapp,email';
    if (effectiveSendSms && effectiveSendEmail) return 'sms,email';
    if (effectiveSendWhatsApp) return 'whatsapp';
    if (effectiveSendSms) return 'sms';
    if (effectiveSendEmail) return 'email';
    return isNonProdEnv ? 'email' : 'both';
  }, [effectiveSendWhatsApp, effectiveSendSms, effectiveSendEmail, isNonProdEnv]);

  const inviteChannelText = useMemo(() => {
    const selected: string[] = [];
    if (effectiveSendWhatsApp) selected.push('WhatsApp');
    if (effectiveSendSms) selected.push('SMS');
    if (effectiveSendEmail) selected.push('Email');
    if (selected.length === 0) return 'Direct Link';
    if (selected.length === 1) return selected[0];
    if (selected.length === 2) return `${selected[0]} & ${selected[1]}`;
    return `${selected.slice(0, -1).join(', ')} & ${selected[selected.length - 1]}`;
  }, [effectiveSendWhatsApp, effectiveSendSms, effectiveSendEmail]);

  const resetAddMemberForm = useCallback(() => {
    setPhone('');
    setFullName('');
    setInvitedEmail('');
    setEmailError('');
    setSendWhatsApp(!isNonProdEnv);
    setSendSms(!isNonProdEnv);
    setSendEmail(true);
    setCreatedMemberResponse(null);
  }, [isNonProdEnv]);

  // Fetch offline members list from backend GET /api/club-owner/offline-members
  const fetchMembersList = useCallback(async (isPullRefresh = false, isSilent = false) => {
    try {
      if (isPullRefresh) setIsRefreshing(true);
      else if (!isSilent) setIsLoadingOfflineMembers(true);

      const remote = await offlineMemberApi.getOfflineMembers();
      // console.log(
      //   '📥 [fetchMembersList] Fetched remote members count:',
      //   Array.isArray(remote) ? remote.length : 0
      // );

      if (Array.isArray(remote)) {
        if (remote.length === 0) {
          setMembers([]);
          return;
        }

        const avatarBgColors = ['#FCE7F3', '#FFE4E6', '#FEF3C7', '#E0F2FE', '#EDE9FE'];
        const avatarTextColors = ['#BE185D', '#E11D48', '#B45309', '#0369A1', '#6D28D9'];

        const mapped: MemberItem[] = remote.map((rm: any, idx: number) => {
          const name = rm.name || rm.fullName || 'Member';
          const cleanP = rm.phoneNumber || rm.phone || '';
          const phoneFormatted = cleanP ? (cleanP.startsWith('+91') ? cleanP : `+91 ${cleanP}`) : '';
          const planTitle = rm.planName || rm.plan || formatPlanTitle(rm.planId) || 'Monthly';

          const isUnclaimed =
            rm.claimStatus?.toLowerCase() === 'unclaimed' ||
            rm.isUnclaimed === true ||
            rm.statusBadge?.toLowerCase() === 'invite sent' ||
            rm.status?.toLowerCase() === 'invite_sent' ||
            rm.status?.toLowerCase() === 'unclaimed';

          let status: 'active' | 'expiring_soon' | 'invite_sent' = 'active';
          let statusBadge = rm.statusBadge || 'Active';

          if (isUnclaimed) {
            status = 'invite_sent';
            statusBadge = 'Invite Sent';
          } else if (rm.isExpiringSoon || rm.status === 'expiring_soon') {
            status = 'expiring_soon';
            statusBadge = 'Expiring Soon';
          } else if (rm.isExpired) {
            status = 'expiring_soon';
            statusBadge = 'Expired';
          } else {
            status = 'active';
            statusBadge = 'Active';
          }

          let expiryText = 'Active';
          if (isUnclaimed) {
            expiryText = 'Invite Sent';
          } else if (rm.endDate) {
            try {
              expiryText = `Exp ${formatDateDisplay(new Date(rm.endDate))}`;
            } catch {
              expiryText = `Exp ${rm.endDate}`;
            }
          }

          const colorIdx = idx % avatarBgColors.length;

          return {
            id: String(rm.id || rm.documentId || rm._id || idx),
            name,
            initials: getInitials(name),
            avatarBg: avatarBgColors[colorIdx],
            avatarText: avatarTextColors[colorIdx],
            plan: planTitle,
            expiryText,
            status,
            phone: phoneFormatted,
            email: rm.invitedEmail || rm.email,
            claimStatus: rm.claimStatus || (isUnclaimed ? 'unclaimed' : 'claimed'),
            statusBadge,
            statusColor: rm.statusColor || (isUnclaimed ? 'yellow' : 'green'),
            startDate: rm.startDate,
            endDate: rm.endDate,
          };
        });
        setMembers(mapped);
      }
    } catch (err: any) {
      console.error(
        'Note: Error fetching remote offline members list:',
        err?.response?.data || err?.message
      );
    } finally {
      if (!isSilent) setIsLoadingOfflineMembers(false);
      if (isPullRefresh) setIsRefreshing(false);
    }
  }, []);

  // Fetch pending approvals from backend GET /api/club-owner/pending-approvals
  const fetchPendingList = useCallback(async (isPullRefresh = false, isSilent = false) => {
    try {
      if (isPullRefresh) setIsRefreshingPending(true);
      else if (!isSilent) setIsLoadingPending(true);

      const remote = await offlineMemberApi.getPendingApprovals();
      // console.log(
      //   '📥 [fetchPendingList] Fetched pending approvals count:',
      //   Array.isArray(remote) ? remote.length : 0
      // );

      if (Array.isArray(remote)) {
        if (remote.length === 0) {
          setPendingApprovals([]);
          return;
        }

        const mapped: PendingApprovalItem[] = remote.map((item: any, idx: number) => {
          const name =
            item.customerName ||
            item.clientName ||
            item.userName ||
            item.user?.name ||
            item.client?.name ||
            item.fullName ||
            'Member';
          const cleanP =
            item.phoneNumber ||
            item.phone ||
            item.user?.phoneNumber ||
            item.client?.phoneNumber ||
            '';
          const phoneFormatted = cleanP
            ? cleanP.startsWith('+91')
              ? cleanP
              : `+91 ${cleanP}`
            : '';
          const plan =
            item.planName ||
            item.plan ||
            item.planTitle ||
            item.membershipPlan?.name ||
            item.duration ||
            'Membership';

          let amount = '₹0';
          if (item.amountDue !== undefined && item.amountDue !== null) {
            amount = String(item.amountDue).startsWith('₹')
              ? String(item.amountDue)
              : `₹${typeof item.amountDue === 'number'
                ? item.amountDue.toLocaleString('en-IN')
                : item.amount
              }`;
          } else if (item.price !== undefined && item.price !== null) {
            amount = String(item.price).startsWith('₹')
              ? String(item.price)
              : `₹${typeof item.price === 'number' ? item.price.toLocaleString('en-IN') : item.price
              }`;
          }

          const timeAgo =
            item.timeAgo ||
            formatTimeAgo(item.createdAt || item.requestedAt || item.date || item.updatedAt);

          return {
            id: String(item.documentId || item._id || idx),
            documentId: item.documentId ? String(item.documentId) : undefined,
            name,
            phone: phoneFormatted,
            plan,
            amount,
            timeAgo,
            raw: item,
          };
        });

        setPendingApprovals(mapped);
      }
    } catch (err: any) {
      console.error(
        'Note: Error fetching pending approvals list:',
        err?.response?.data || err?.message
      );
    } finally {
      if (!isSilent) setIsLoadingPending(false);
      if (isPullRefresh) setIsRefreshingPending(false);
    }
  }, []);

  useEffect(() => {
    if (params.tab === 'pending') {
      setSelectedTab('pending');
      fetchPendingList(false);
    }
  }, [params.tab, fetchPendingList]);

  // Fetch contract plans & existing offline members & pending approvals on mount
  useEffect(() => {
    let isCancelled = false;

    const loadInitialData = async () => {
      // Yield one microtask so loading state updates happen asynchronously outside the effect body
      await Promise.resolve();
      if (isCancelled) return;

      fetchMembersList(false);
      fetchPendingList(false);

      try {
        const contract = await gymContractApi.getMyContract();
        if (isCancelled) return;
        if (contract?.plans && contract.plans.length > 0) {
          const mapped: PlanOption[] = contract.plans.map((p) => {
            let months = 1;
            if (p.duration === 'three_months') months = 3;
            else if (p.duration === 'six_months') months = 6;
            else if (p.duration === 'twelve_months') months = 12;

            return {
              id: p.duration,
              name: formatPlanTitle(p.duration),
              price: `₹${p.customerPrice?.toLocaleString('en-IN') || 0}`,
              months,
            };
          });
          setPlansList(mapped);
          setSelectedPlan(mapped[0]);
          setEndDateObj(computeEndDate(new Date(), mapped[0].months));
        }
      } catch {
        console.log('Using default membership plans');
      }
    };

    loadInitialData();

    return () => {
      isCancelled = true;
    };
  }, [fetchMembersList, fetchPendingList]);

  // Modal states
  const [isPlanPickerVisible, setIsPlanPickerVisible] = useState(false);
  const [confirmingItem, setConfirmingItem] = useState<PendingApprovalItem | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [rejectingItem, setRejectingItem] = useState<PendingApprovalItem | null>(null);
  const [declineReason, setDeclineReason] = useState('Payment not received at reception');
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // Auto-refetch members and pending approvals every 10 seconds while screen is active
  const isSubmittingRef = useRef(isSubmitting);
  const isProcessingActionRef = useRef(isProcessingAction);

  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
    isProcessingActionRef.current = isProcessingAction;
  }, [isSubmitting, isProcessingAction]);

  const isInitialFocusRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isInitialFocusRef.current) {
        isInitialFocusRef.current = false;
      } else {
        fetchMembersList(false, true);
        fetchPendingList(false, true);
      }

      const interval = setInterval(() => {
        if (isSubmittingRef.current || isProcessingActionRef.current) return;
        fetchMembersList(false, true);
        fetchPendingList(false, true);
      }, 10000);

      return () => clearInterval(interval);
    }, [fetchMembersList, fetchPendingList])
  );

  // Filtered members based on search & sort
  const filteredMembers = useMemo(() => {
    let list = [...members];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.phone.includes(q) ||
          m.plan.toLowerCase().includes(q)
      );
    }
    if (sortMode === 'expiry') {
      return list;
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [members, searchQuery, sortMode]);

  const handleSelectPlan = (plan: PlanOption) => {
    setSelectedPlan(plan);
    setEndDateObj(computeEndDate(startDateObj, plan.months));
    setIsPlanPickerVisible(false);
  };

  const validateAddMemberForm = (): { cleanPhone: string; cleanEmail: string } | null => {
    const cleanPhone = phone.trim().replace(/^\+91/, '').replace(/\s+/g, '');
    const cleanEmail = invitedEmail.trim();

    if (!cleanPhone || cleanPhone.length < 10) {
      Toast.show({
        type: 'error',
        text1: 'Valid Mobile Number Required',
        text2: 'Please enter a 10-digit mobile number.',
      });
      return null;
    }
    if (!fullName.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Full Name Required',
        text2: 'Please enter the member name.',
      });
      return null;
    }
    if (!cleanEmail) {
      const msg = "Please enter the member's email address.";
      setEmailError(msg);
      Toast.show({
        type: 'error',
        text1: 'Email Address Required',
        text2: msg,
      });
      return null;
    }
    if (!isValidEmailAddress(cleanEmail)) {
      const msg = 'Please enter a valid email address (e.g. rahul@example.com).';
      setEmailError(msg);
      Toast.show({
        type: 'error',
        text1: 'Invalid Email Address',
        text2: msg,
      });
      return null;
    }
    setEmailError('');

    if (!effectiveSendWhatsApp && !effectiveSendSms && !effectiveSendEmail) {
      Toast.show({
        type: 'info',
        text1: 'Select Invite Channel',
        text2: isNonProdEnv
          ? 'Please enable Email to send the invite.'
          : 'Please enable WhatsApp, SMS, or Email to send the invite.',
      });
      return null;
    }

    return { cleanPhone, cleanEmail };
  };

  const handleReviewAndSend = () => {
    if (!validateAddMemberForm()) return;
    setIsDoubleCheckVisible(true);
  };

  const handleConfirmAddMember = async () => {
    const validated = validateAddMemberForm();
    if (!validated) return;
    const { cleanPhone, cleanEmail } = validated;

    setIsSubmitting(true);
    try {
      const payload: CreateOfflineMemberPayload = {
        name: fullName.trim(),
        phoneNumber: cleanPhone,
        planId: selectedPlan.id,
        startDate: startDateYMD,
        endDate: endDateYMD,
        invitedEmail: cleanEmail,
        channel: channelPayload,
      };

      console.log('📤 Submitting to /api/club-owner/offline-members:', payload);
      const res = await offlineMemberApi.createOfflineMember(payload);
      console.log('✅ Offline member created successfully:', res);

      const createdData = res?.data || null;
      setCreatedMemberResponse(createdData);
      setIsDoubleCheckVisible(false);

      const newMember: MemberItem = {
        id: createdData?.id ? String(createdData.id) : Date.now().toString(),
        name: createdData?.name || fullName.trim(),
        initials: getInitials(createdData?.name || fullName),
        avatarBg: '#FFE4E6',
        avatarText: '#F6163C',
        plan: createdData?.planName || selectedPlan.name,
        expiryText: 'Invite sent',
        status: 'invite_sent',
        phone: createdData?.phoneNumber || `+91 ${cleanPhone}`,
        email: createdData?.invitedEmail || createdData?.email || cleanEmail || undefined,
        claimStatus: createdData?.claimStatus || 'unclaimed',
        startDate: createdData?.startDate || startDateYMD,
        endDate: createdData?.endDate || endDateYMD,
      };

      setMembers((prev) => [newMember, ...prev]);
      fetchMembersList(false).catch(() => { });
      setViewMode('success');

      Toast.show({
        type: 'success',
        text1: 'Member Added Successfully! 🎉',
        text2: res?.message || `Invite link sent to ${fullName.trim()} via ${inviteChannelText}.`,
      });
    } catch (error: any) {
      const errMsg =
        error?.response?.data?.message ||
        error?.response?.data?.error?.message ||
        error?.message ||
        'Failed to add offline member. Please try again.';

      Toast.show({
        type: 'error',
        text1: 'Failed to Add Member',
        text2: String(errMsg),
        visibilityTime: 4000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmApproval = async () => {
    if (!confirmingItem) return;
    const targetId = confirmingItem.documentId || confirmingItem.raw?.id || confirmingItem.id;

    try {
      setIsProcessingAction(true);
      const res = await offlineMemberApi.approvePendingApproval(targetId, paymentMode);
      const serverData = res?.data;

      const newActive: MemberItem = {
        id: String(serverData?.id || serverData?.documentId || targetId),
        name: confirmingItem.name,
        initials: getInitials(confirmingItem.name),
        avatarBg: '#D1FAE5',
        avatarText: '#047857',
        plan: confirmingItem.plan,
        expiryText: serverData?.endDate
          ? `Exp ${formatDateDisplay(new Date(serverData.endDate))}`
          : 'Active',
        status: 'active',
        phone: confirmingItem.phone,
      };

      setMembers((prev) => [newActive, ...prev.filter((m) => m.id !== String(targetId))]);
      setPendingApprovals((prev) => prev.filter((p) => p.id !== confirmingItem.id));
      setConfirmingItem(null);

      Toast.show({
        type: 'success',
        text1: 'Membership Activated! 🎉',
        text2: res?.message || 'Membership activated successfully and Customer Entry QR unlocked!',
      });

      fetchPendingList(false).catch(() => { });
      fetchMembersList(false).catch(() => { });
    } catch (err: any) {
      console.error('Approve failed:', err?.response?.data || err?.message);
      Toast.show({
        type: 'error',
        text1: 'Approval Failed',
        text2: err?.response?.data?.message || err?.message || 'Could not approve request.',
      });
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectingItem) return;
    const targetId = rejectingItem.raw?.id || rejectingItem.id || rejectingItem.documentId;

    try {
      setIsProcessingAction(true);
      const res = await offlineMemberApi.declinePendingApproval(targetId, declineReason);

      setPendingApprovals((prev) => prev.filter((p) => p.id !== rejectingItem.id));
      setRejectingItem(null);

      Toast.show({
        type: 'info',
        text1: 'Request Declined',
        text2: res?.message || 'Request declined and customer notified',
      });

      fetchPendingList(false).catch(() => { });
    } catch (err: any) {
      console.error('Decline failed:', err?.response?.data || err?.message);
      Toast.show({
        type: 'error',
        text1: 'Decline Failed',
        text2: err?.response?.data?.message || err?.message || 'Could not decline request.',
      });
    } finally {
      setIsProcessingAction(false);
    }
  };

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {viewMode === 'dashboard' && (
        <DashboardView
          insets={insets}
          searchQuery={searchQuery}
          onChangeSearchQuery={setSearchQuery}
          selectedTab={selectedTab}
          onSelectTab={(tab) => {
            setSelectedTab(tab);
            if (tab === 'active') fetchMembersList(false);
            else fetchPendingList(false);
          }}
          sortMode={sortMode}
          onToggleSortMode={() => setSortMode((prev) => (prev === 'expiry' ? 'name' : 'expiry'))}
          membersCount={members.length}
          filteredMembers={filteredMembers}
          pendingApprovals={pendingApprovals}
          isLoadingOfflineMembers={isLoadingOfflineMembers}
          isRefreshing={isRefreshing}
          isLoadingPending={isLoadingPending}
          isRefreshingPending={isRefreshingPending}
          onRefreshMembers={() => fetchMembersList(true)}
          onRefreshPending={() => fetchPendingList(true)}
          onBack={() => router.back()}
          onPressNotifications={() => router.push('/notification')}
          onPressAddMember={() => {
            resetAddMemberForm();
            setViewMode('add_member');
          }}
          onPressReject={setRejectingItem}
          onPressApprove={setConfirmingItem}
        />
      )}

      {viewMode === 'add_member' && (
        <AddMemberView
          insets={insets}
          phone={phone}
          onChangePhone={setPhone}
          fullName={fullName}
          onChangeFullName={setFullName}
          invitedEmail={invitedEmail}
          onChangeInvitedEmail={setInvitedEmail}
          emailError={emailError}
          onChangeEmailError={setEmailError}
          selectedPlan={selectedPlan}
          onOpenPlanPicker={() => setIsPlanPickerVisible(true)}
          startDateObj={startDateObj}
          startDateDisplay={startDateDisplay}
          endDateDisplay={endDateDisplay}
          showDatePicker={showDatePicker}
          onSetShowDatePicker={setShowDatePicker}
          onStartDateChange={onStartDateChange}
          sendWhatsApp={effectiveSendWhatsApp}
          onToggleWhatsApp={setSendWhatsApp}
          sendSms={effectiveSendSms}
          onToggleSms={setSendSms}
          sendEmail={effectiveSendEmail}
          onToggleEmail={setSendEmail}
          isSmsWhatsappDisabled={isNonProdEnv}
          envShortLabel={envShortLabel}
          onBack={() => setViewMode('dashboard')}
          onPressNotifications={() => router.push('/notification')}
          onReviewAndSend={handleReviewAndSend}
        />
      )}

      {viewMode === 'success' && (
        <SuccessView
          insets={insets}
          fullName={fullName}
          phone={phone}
          invitedEmail={invitedEmail}
          selectedPlan={selectedPlan}
          endDateDisplay={endDateDisplay}
          inviteChannelText={inviteChannelText}
          createdMemberResponse={createdMemberResponse}
          onBackToDashboard={() => setViewMode('dashboard')}
          onAddAnotherMember={() => {
            resetAddMemberForm();
            setViewMode('add_member');
          }}
        />
      )}

      <DoubleCheckModal
        visible={isDoubleCheckVisible}
        insets={insets}
        fullName={fullName}
        phone={phone}
        invitedEmail={invitedEmail}
        selectedPlan={selectedPlan}
        startDateDisplay={startDateDisplay}
        endDateDisplay={endDateDisplay}
        inviteChannelText={inviteChannelText}
        isSubmitting={isSubmitting}
        onClose={() => setIsDoubleCheckVisible(false)}
        onConfirm={handleConfirmAddMember}
      />

      <PlanPickerModal
        visible={isPlanPickerVisible}
        plansList={plansList}
        selectedPlan={selectedPlan}
        onSelectPlan={handleSelectPlan}
        onClose={() => setIsPlanPickerVisible(false)}
      />

      <ConfirmApprovalModal
        item={confirmingItem}
        insets={insets}
        paymentMode={paymentMode}
        onChangePaymentMode={setPaymentMode}
        isProcessing={isProcessingAction}
        onConfirm={handleConfirmApproval}
        onClose={() => setConfirmingItem(null)}
      />

      <RejectRequestModal
        item={rejectingItem}
        insets={insets}
        declineReason={declineReason}
        onChangeDeclineReason={setDeclineReason}
        isProcessing={isProcessingAction}
        onConfirm={handleConfirmReject}
        onClose={() => setRejectingItem(null)}
      />
    </View>
  );
}
