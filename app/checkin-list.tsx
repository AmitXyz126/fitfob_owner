/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/purity */
/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  TextInput,
  Platform,
  Modal,
  StyleSheet,
  Pressable,
  ScrollView,
  useWindowDimensions,
  BackHandler,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Container } from '@/components/Container';
import { BottomSafeSpacer } from '@/components/BottomSafeSpacer';
import { useTodayCheckins, parseCheckinDate, FormattedCheckinItem } from '@/hooks/useTodayCheckins';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  interpolate,
  Extrapolation,
  withRepeat,
  withTiming,
  withSequence,
  runOnJS,
  Easing,
} from 'react-native-reanimated';

// Dynamic item sizing for check-in animated list
const ITEM_SIZE = 84;
const PAGE_SIZE = 10;

type CheckinListItem =
  | (FormattedCheckinItem & { isSkeleton?: false })
  | { id: string; isSkeleton: true };


const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEK_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const formatDateToYMD = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getItemDates = (item: any): string[] => {
  const dates = new Set<string>();
  if (!item) return [];

  const candidates = [
    typeof item === 'string' ? item : null,
    item.rawTime,
    item.checkinTime,
    item.createdAt,
    item.date,
    item.time,
    item.attributes?.checkinTime,
    item.attributes?.createdAt,
    item.attributes?.date,
  ];

  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const str = raw.trim();

    // 1. Direct YYYY-MM-DD match (e.g. 2026-10-16...)
    const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
      dates.add(`${ymdMatch[1]}-${ymdMatch[2]}-${ymdMatch[3]}`);
    }

    // 2. Direct DD-MM-YYYY or DD/MM/YYYY match
    const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      dates.add(`${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`);
    }

    // 3. Local date parsed from Date object
    try {
      const d = parseCheckinDate(str);
      if (!isNaN(d.getTime())) {
        dates.add(formatDateToYMD(d));
      }
    } catch { }
  }

  return Array.from(dates);
};

const formatShortDate = (ymdStr?: string | null): string => {
  if (!ymdStr) return '';
  const parts = ymdStr.split('-');
  if (parts.length !== 3) return ymdStr;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  return `${d} ${monthNames[m] || ''}`;
};

const formatDisplayDate = (ymdStr?: string | null): string => {
  if (!ymdStr) return '';
  const parts = ymdStr.split('-');
  if (parts.length !== 3) return ymdStr;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const y = parts[0];
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  return `${d} ${monthNames[m] || ''}, ${y}`;
};

const isTrialCheckin = (item: any): boolean => {
  const cType = (item?.checkinType || '').toLowerCase().trim();
  const sType = (item?.subscriptionType || '').toLowerCase().trim();
  const badgeType = (item?.type || '').toLowerCase().trim();
  return cType === 'trial' || sType.includes('trial') || badgeType === 'trial';
};

const SkeletonBox = ({ style, className }: { style?: any; className?: string }) => {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 750 }),
        withTiming(0.35, { duration: 750 })
      ),
      -1,
      true
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[style, animatedStyle]}
      className={`bg-slate-200 ${className || ''}`}
    />
  );
};

const CheckinItemSkeleton = () => (
  <View
    style={{ elevation: 1 }}
    className="mb-4 flex-row items-center rounded-2xl border border-[#E5E7EB] bg-white p-3.5">
    <SkeletonBox className="h-14 w-14 rounded-2xl" />
    <View className="ml-4 flex-1">
      <SkeletonBox className="h-4 w-32 rounded-md mb-2" />
      <SkeletonBox className="h-3 w-20 rounded-md" />
    </View>
    <SkeletonBox className="h-7 w-20 rounded-full" />
  </View>
);

const CheckinItem = ({ item, index, scrollY, onSelect }: any) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const animatedStyle = useAnimatedStyle(() => {
    const inputRange = [
      (index - 1) * ITEM_SIZE,
      index * ITEM_SIZE,
      (index + 1) * ITEM_SIZE,
    ];

    const scale = interpolate(
      scrollY.value,
      inputRange,
      [1, 1, 0.92],
      Extrapolation.CLAMP
    );

    const opacity = interpolate(
      scrollY.value,
      inputRange,
      [1, 1, 0.65],
      Extrapolation.CLAMP
    );

    const translateY = interpolate(
      scrollY.value,
      inputRange,
      [0, 0, -12],
      Extrapolation.CLAMP
    );

    return {
      transform: [{ scale }, { translateY }],
      opacity,
    };
  });

  const hasValidImage = Boolean(item.image && !imageError);

  return (
    <Animated.View style={animatedStyle}>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => onSelect(item)}
        style={{ elevation: 1 }}
        className="mb-4 flex-row items-center rounded-2xl border border-[#E5E7EB] bg-white p-3.5">
        {/* User Avatar with Skeleton while loading */}
        <View className="relative h-14 w-14 overflow-hidden rounded-2xl bg-slate-100 items-center justify-center">
          {!imageLoaded && hasValidImage && (
            <SkeletonBox style={StyleSheet.absoluteFill} />
          )}
          <Image
            source={
              hasValidImage
                ? { uri: item.image }
                : require('../assets/images/fitfob_profile.png')
            }
            className="h-14 w-14 rounded-2xl"
            resizeMode="cover"
            onLoad={() => setImageLoaded(true)}
            onLoadEnd={() => setImageLoaded(true)}
            onError={() => {
              setImageError(true);
              setImageLoaded(true);
            }}
          />
        </View>

        {/* User Details */}
        <View className="ml-3 flex-1">
          <View className="flex-row items-center">
            <Text className="mr-1 font-bold text-[15px] text-slate-900">{item.name}</Text>
            {item.verified && (
              <Image className="h-4 w-4" source={require('../assets/images/tick.png')} />
            )}
          </View>
          <Text className="mt-0.5 font-medium text-xs text-slate-400">{item.time}</Text>
        </View>

        {/* Membership Badge with Image */}
        <View
          style={{
            backgroundColor: `${item.color}15`,
            borderColor: `${item.color}25`,
            minWidth: 'fit-content',
          }}
          className="flex-row items-center justify-center rounded-full border py-1 px-2">
          <Text style={{ color: item.color }} className="font-bold text-[11px] leading-4">
            {item.type}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const CheckinList = () => {
  const [search, setSearch] = useState('');
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [filterType, setFilterType] = useState<'all' | 'local' | 'outdoor'>('all');
  const [userTypeFilter, setUserTypeFilter] = useState<'all' | 'trial' | 'regular'>('all');
  const [dateFilter, setDateFilter] = useState<'today' | 'yesterday' | 'custom'>('today');
  const [customStartDate, setCustomStartDate] = useState<string | null>(null);
  const [customEndDate, setCustomEndDate] = useState<string | null>(null);

  // Filter & Custom Calendar Modal States
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [filterModalTab, setFilterModalTab] = useState<'type' | 'date'>('type');
  const [tempUserType, setTempUserType] = useState<'all' | 'trial' | 'regular'>('all');
  const [hasEditedDateInModal, setHasEditedDateInModal] = useState(false);
  const [calMonth, setCalMonth] = useState<number>(new Date().getMonth());
  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());
  const [tempStartDate, setTempStartDate] = useState<string | null>(null);
  const [tempEndDate, setTempEndDate] = useState<string | null>(null);
  const [activeDateStep, setActiveDateStep] = useState<'from' | 'to'>('from');

  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [currentPage, setCurrentPage] = useState(1);
  const [isPageLoading, setIsPageLoading] = useState(false);
  const [showPagination, setShowPagination] = useState(false);
  const paginationAnim = useSharedValue(0);
  const flatListRef = useRef<any>(null);

  const dateParams = useMemo(() => {
    if (dateFilter === 'today') {
      const todayStr = formatDateToYMD(new Date());
      return { date: todayStr, startDate: todayStr, endDate: todayStr };
    }
    if (dateFilter === 'yesterday') {
      const yestStr = formatDateToYMD(new Date(Date.now() - 86400000));
      return { date: yestStr, startDate: yestStr, endDate: yestStr };
    }
    if (dateFilter === 'custom' && customStartDate) {
      const end = customEndDate || customStartDate;
      return {
        startDate: customStartDate,
        endDate: end,
        from: customStartDate,
        to: end,
      };
    }
    return undefined;
  }, [dateFilter, customStartDate, customEndDate]);

  const { checkins: allCheckins, isLoading, refetch } = useTodayCheckins(true, dateParams);

  const scrollY = useSharedValue(0);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      // When scrolled past ~200px (around the 7th item), show pagination
      if (event.contentOffset.y > 200) {
        runOnJS(setShowPagination)(true);
      } else if (event.contentOffset.y < 60) {
        runOnJS(setShowPagination)(false);
      }
    },
  });

  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    // When the 7th item (index >= 6) enters viewport
    const hasReached7th = viewableItems.some((v: any) => v.index !== undefined && v.index >= 6);
    if (hasReached7th) {
      setShowPagination(true);
    }
  }, []);

  const viewabilityConfig = useMemo(() => ({
    itemVisiblePercentThreshold: 10,
  }), []);

  // Refresh check-ins on mount
  useEffect(() => {
    refetch();
  }, [refetch]);

  // Handle Android hardware back button when Filter sheet is open
  useEffect(() => {
    if (!showDatePicker) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowDatePicker(false);
      return true;
    });
    return () => sub.remove();
  }, [showDatePicker]);

  const matchesDate = useCallback(
    (item: any) => {
      const itemDates = getItemDates(item);
      const todayStr = formatDateToYMD(new Date());
      const yesterdayStr = formatDateToYMD(new Date(Date.now() - 86400000));

      if (dateFilter === 'today') {
        if (itemDates.length === 0) return true;
        return itemDates.includes(todayStr);
      }
      if (dateFilter === 'yesterday') {
        if (itemDates.length === 0) return false;
        return itemDates.includes(yesterdayStr);
      }
      if (dateFilter === 'custom') {
        if (!customStartDate) return true;
        const start = customStartDate;
        const end = customEndDate || customStartDate;
        if (itemDates.length === 0) return true;
        return itemDates.some((d) => d >= start && d <= end);
      }
      return true;
    },
    [dateFilter, customStartDate, customEndDate]
  );

  const matchesUserType = useCallback(
    (item: any) => {
      if (userTypeFilter === 'all') return true;
      const isTrial = isTrialCheckin(item);
      return userTypeFilter === 'trial' ? isTrial : !isTrial;
    },
    [userTypeFilter]
  );

  const userTypeCounts = useMemo(() => {
    const searchLower = search.toLowerCase().trim();
    const list = (allCheckins || []).filter((item) => {
      if (!matchesDate(item)) return false;
      if (!searchLower) return true;
      const name = (item.name || '').toLowerCase();
      return name.includes(searchLower);
    });

    const trial = list.filter(isTrialCheckin).length;
    const regular = list.length - trial;

    return {
      all: list.length,
      trial,
      regular,
    };
  }, [allCheckins, search, matchesDate]);

  const counts = useMemo(() => {
    const searchLower = search.toLowerCase().trim();
    const list = (allCheckins || []).filter((item) => {
      if (!matchesDate(item)) return false;
      if (!matchesUserType(item)) return false;
      if (!searchLower) return true;
      const name = (item.name || '').toLowerCase();
      return name.includes(searchLower);
    });

    const local = list.filter((i) =>
      (i.subscriptionType || i.type || '').toLowerCase().includes('local')
    ).length;
    const outdoor = list.filter((i) =>
      (i.subscriptionType || i.type || '').toLowerCase().includes('outdoor')
    ).length;

    return {
      all: list.length,
      local,
      outdoor,
    };
  }, [allCheckins, search, matchesDate, matchesUserType]);

  const filteredData = useMemo(() => {
    const searchLower = search.toLowerCase().trim();
    return (allCheckins || []).filter((item) => {
      if (!matchesDate(item)) return false;
      if (!matchesUserType(item)) return false;
      const name = (item.name || '').toLowerCase();
      const matchesSearch = !searchLower || name.includes(searchLower);

      const subType = (item.subscriptionType || item.type || '').toLowerCase();
      let matchesFilter = true;
      if (filterType === 'local') {
        matchesFilter = subType.includes('local');
      } else if (filterType === 'outdoor') {
        matchesFilter = subType.includes('outdoor');
      }

      return matchesSearch && matchesFilter;
    });
  }, [allCheckins, search, filterType, matchesDate, matchesUserType]);

  const totalPages = Math.max(1, Math.ceil(filteredData.length / PAGE_SIZE));

  const isPaginationVisible = totalPages > 1 && !isLoading && (showPagination || filteredData.length < 7);

  useEffect(() => {
    if (isPaginationVisible) {
      paginationAnim.value = withTiming(1, {
        duration: 320,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
    } else {
      paginationAnim.value = withTiming(0, {
        duration: 250,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
    }
  }, [isPaginationVisible]);

  const animatedPaginationStyle = useAnimatedStyle(() => {
    return {
      opacity: paginationAnim.value,
      transform: [
        {
          translateY: interpolate(
            paginationAnim.value,
            [0, 1],
            [70, 0],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  const paginatedData: CheckinListItem[] = useMemo(() => {
    if (isPageLoading) {
      return Array.from({ length: PAGE_SIZE }, (_, i) => ({
        id: `skeleton-page-${currentPage}-${i}`,
        isSkeleton: true as const,
      }));
    }
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredData.slice(start, start + PAGE_SIZE);
  }, [filteredData, currentPage, isPageLoading]);

  const goToPage = (pageNumber: number) => {
    if (pageNumber >= 1 && pageNumber <= totalPages && pageNumber !== currentPage && !isPageLoading) {
      setIsPageLoading(true);
      setCurrentPage(pageNumber);
      setShowPagination(false);
      flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      // Lazy-load page data on demand with a smooth quick transition
      setTimeout(() => {
        setIsPageLoading(false);
      }, 200);
    }
  };

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    if (totalPages <= maxButtons) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    // Keep first 5 pages [1, 2, 3, 4, 5] fixed initially when on pages 1, 2, or 3
    if (currentPage <= 3) {
      return [1, 2, 3, 4, 5];
    }
    // When near the end, show the last 5 pages
    if (currentPage >= totalPages - 2) {
      return Array.from({ length: maxButtons }, (_, i) => totalPages - 4 + i);
    }
    // Centered window around active page
    return [currentPage - 2, currentPage - 1, currentPage, currentPage + 1, currentPage + 2];
  }, [totalPages, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
    setIsPageLoading(false);
    setShowPagination(false);
  }, [search, filterType, userTypeFilter, dateFilter, customStartDate, customEndDate]);

  // Calendar Grid Days Calculation
  const calendarDays = useMemo(() => {
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const firstDayIndex = new Date(calYear, calMonth, 1).getDay();

    const days: (number | null)[] = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }
    for (let i = 1; i <= totalDays; i++) {
      days.push(i);
    }
    return days;
  }, [calMonth, calYear]);

  const isCurrentOrFutureMonth = useMemo(() => {
    const now = new Date();
    return calYear > now.getFullYear() || (calYear === now.getFullYear() && calMonth >= now.getMonth());
  }, [calMonth, calYear]);

  const handlePrevCalMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((prev) => prev - 1);
    } else {
      setCalMonth((prev) => prev - 1);
    }
  };

  const handleNextCalMonth = () => {
    if (isCurrentOrFutureMonth) return;
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((prev) => prev + 1);
    } else {
      setCalMonth((prev) => prev + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const mStr = String(calMonth + 1).padStart(2, '0');
    const dStr = String(day).padStart(2, '0');
    const cellDate = `${calYear}-${mStr}-${dStr}`;

    const todayStr = formatDateToYMD(new Date());
    if (cellDate > todayStr) return;

    if (activeDateStep === 'from') {
      setTempStartDate(cellDate);
      if (tempEndDate && tempEndDate < cellDate) {
        setTempEndDate(null);
      }
      // AUTOMATICALLY SWITCH TO TO-DATE STEP!
      setActiveDateStep('to');
    } else {
      // activeDateStep === 'to'
      if (tempStartDate && cellDate < tempStartDate) {
        // Tapped before start date: make it new start date and stay on to-date
        setTempStartDate(cellDate);
        setTempEndDate(null);
        setActiveDateStep('to');
      } else {
        setTempEndDate(cellDate);
      }
    }
    setHasEditedDateInModal(true);
  };

  const openFilterModal = (initialTab: 'type' | 'date' = 'type', initialStep: 'from' | 'to' = 'from') => {
    const today = new Date();
    setFilterModalTab(initialTab);
    setTempUserType(userTypeFilter);
    setHasEditedDateInModal(dateFilter === 'custom');
    setActiveDateStep(initialStep);
    if (customStartDate) {
      const targetDate = initialStep === 'to' && customEndDate ? customEndDate : customStartDate;
      const parts = targetDate.split('-');
      setCalYear(parseInt(parts[0], 10));
      setCalMonth(parseInt(parts[1], 10) - 1);
      setTempStartDate(customStartDate);
      setTempEndDate(customEndDate || null);
    } else {
      setCalYear(today.getFullYear());
      setCalMonth(today.getMonth());
      setTempStartDate(formatDateToYMD(today));
      setTempEndDate(null);
    }
    setShowDatePicker(true);
  };

  const applyFilterModal = () => {
    setUserTypeFilter(tempUserType);
    if ((hasEditedDateInModal || filterModalTab === 'date') && tempStartDate) {
      setCustomStartDate(tempStartDate);
      setCustomEndDate(tempEndDate || tempStartDate);
      setDateFilter('custom');
    }
    setCurrentPage(1);
    setShowDatePicker(false);
  };

  const selectQuickRange = (type: 'last7' | 'last14' | 'last30' | 'thisMonth') => {
    const today = new Date();
    const todayStr = formatDateToYMD(today);
    let startStr = todayStr;

    if (type === 'last7') {
      const d = new Date(Date.now() - 7 * 86400000);
      startStr = formatDateToYMD(d);
    } else if (type === 'last14') {
      const d = new Date(Date.now() - 14 * 86400000);
      startStr = formatDateToYMD(d);
    } else if (type === 'last30') {
      const d = new Date(Date.now() - 30 * 86400000);
      startStr = formatDateToYMD(d);
    } else if (type === 'thisMonth') {
      const d = new Date(today.getFullYear(), today.getMonth(), 1);
      startStr = formatDateToYMD(d);
    }

    setTempStartDate(startStr);
    setTempEndDate(todayStr);
    setCalYear(today.getFullYear());
    setCalMonth(today.getMonth());
    setHasEditedDateInModal(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <Container safeBottom={false}>
        {/* --- HEADER --- */}
        <View
          style={{ paddingTop: Platform.OS === 'ios' ? 10 : 20 }}
          className="mb-4 flex-row items-center justify-between">
          <TouchableOpacity onPress={() => router.back()} className="p-2">
            <Ionicons name="chevron-back" size={24} color="#1E293B" />
          </TouchableOpacity>

          <Text className="font-medium text-base leading-6 text-[#697281]"> Check-ins</Text>

          <TouchableOpacity className="p-2">
            <Ionicons name="notifications" size={24} color="#F6163C" />
          </TouchableOpacity>
        </View>

        {/* --- PREMIUM INTERACTIVE SEARCH BAR --- */}
        <View className="mb-3">
          {/* Search Input Bar */}
          <View className="flex-row items-center rounded-2xl border border-slate-200 bg-white px-4 py-1 shadow-sm shadow-slate-100">
            <Ionicons name="search" size={20} color="#F6163C" />
            <TextInput
              placeholder="Search members by name..."
              placeholderTextColor="#94A3B8"
              className="ml-3 h-11 flex-1 font-medium text-slate-800 text-sm"
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 ? (
              <TouchableOpacity
                onPress={() => setSearch('')}
                activeOpacity={0.7}
                className="rounded-full bg-slate-100 p-1.5">
                <Ionicons name="close" size={16} color="#64748B" />
              </TouchableOpacity>
            ) : (
              <View className="rounded-full border border-rose-100 bg-rose-50 px-2.5 py-1">
                <Text className="font-bold text-[11px] text-[#F6163C]">
                  {filteredData.length} {filteredData.length === 1 ? 'member' : 'members'}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* --- DATE FILTER BAR (Today & Yesterday on left, Filter on right) --- */}
        <View style={styles.dateFilterBar}>
          {/* Left: Quick Date Pills (Today & Yesterday) */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {/* TODAY */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                setDateFilter('today');
                setCustomStartDate(null);
                setCustomEndDate(null);
                setCurrentPage(1);
              }}
              style={[
                styles.datePillBtn,
                { marginRight: 10 },
                dateFilter === 'today' ? styles.datePillBtnActive : styles.datePillBtnInactive,
              ]}>
              <Ionicons
                name="today"
                size={13}
                color={dateFilter === 'today' ? '#F6163C' : '#64748B'}
              />
              <Text
                style={[
                  styles.datePillText,
                  dateFilter === 'today' ? styles.datePillTextActive : styles.datePillTextInactive,
                ]}>
                Today
              </Text>
            </TouchableOpacity>

            {/* YESTERDAY */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                setDateFilter('yesterday');
                setCustomStartDate(null);
                setCustomEndDate(null);
                setCurrentPage(1);
              }}
              style={[
                styles.datePillBtn,
                dateFilter === 'yesterday' ? styles.datePillBtnActive : styles.datePillBtnInactive,
              ]}>
              <Ionicons
                name="time"
                size={13}
                color={dateFilter === 'yesterday' ? '#F6163C' : '#64748B'}
              />
              <Text
                style={[
                  styles.datePillText,
                  dateFilter === 'yesterday' ? styles.datePillTextActive : styles.datePillTextInactive,
                ]}>
                Yesterday
              </Text>
            </TouchableOpacity>
          </View>

          {/* Right: Filter Button (User Type + Custom Date) */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => openFilterModal(dateFilter === 'custom' && userTypeFilter === 'all' ? 'date' : 'type', 'from')}
              style={[
                styles.filterTriggerBtn,
                dateFilter === 'custom' || userTypeFilter !== 'all'
                  ? styles.datePillBtnActive
                  : styles.datePillBtnInactive,
              ]}>
              <View pointerEvents="none" style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name={dateFilter === 'custom' || userTypeFilter !== 'all' ? 'funnel' : 'options-outline'}
                  size={14}
                  color={dateFilter === 'custom' || userTypeFilter !== 'all' ? '#F6163C' : '#64748B'}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.datePillText,
                    dateFilter === 'custom' || userTypeFilter !== 'all'
                      ? styles.datePillTextActive
                      : styles.datePillTextInactive,
                  ]}>
                  Filter
                </Text>
                {(dateFilter === 'custom' || userTypeFilter !== 'all') && (
                  <View style={styles.filterCountBadge}>
                    <Text style={styles.filterCountBadgeText}>
                      {(dateFilter === 'custom' ? 1 : 0) + (userTypeFilter !== 'all' ? 1 : 0)}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>

            {(dateFilter === 'custom' || userTypeFilter !== 'all') && (
              <TouchableOpacity
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
                onPress={() => {
                  setUserTypeFilter('all');
                  if (dateFilter === 'custom') {
                    setDateFilter('today');
                    setCustomStartDate(null);
                    setCustomEndDate(null);
                  }
                  setCurrentPage(1);
                }}
                style={styles.filterClearBtn}>
                <Ionicons name="close" size={14} color="#F6163C" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* --- ATTRACTIVE SEGMENTED SWITCH FILTER BAR --- */}
        <View className="mb-4">
          <View className="flex-row items-center rounded-2xl bg-slate-100/90 p-1 border border-slate-200/60 shadow-xs">
            {/* ALL OPTION */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setFilterType('all')}
              style={
                filterType === 'all'
                  ? {
                    backgroundColor: '#FFFFFF',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.08,
                    shadowRadius: 4,
                    elevation: 2,
                  }
                  : {}
              }
              className={`flex-1 flex-row items-center justify-center py-2 rounded-xl border ${filterType === 'all'
                ? 'border-slate-200/70'
                : 'border-transparent'
                }`}>
              <Ionicons
                name={filterType === 'all' ? 'grid' : 'grid-outline'}
                size={13}
                color={filterType === 'all' ? '#F6163C' : '#64748B'}
              />
              <Text
                className={`ml-1.5 text-xs ${filterType === 'all' ? 'font-bold text-slate-900' : 'font-medium text-slate-500'
                  }`}>
                All
              </Text>
              <View
                className={`ml-1.5 px-1.5 py-0.5 rounded-full ${filterType === 'all' ? 'bg-rose-50 border border-rose-100' : 'bg-slate-200/70'
                  }`}>
                <Text
                  className={`text-[10px] font-bold ${filterType === 'all' ? 'text-[#F6163C]' : 'text-slate-500'
                    }`}>
                  {counts.all}
                </Text>
              </View>
            </TouchableOpacity>

            {/* LOCAL OPTION */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setFilterType('local')}
              style={
                filterType === 'local'
                  ? {
                    backgroundColor: '#FFFFFF',
                    shadowColor: '#3B82F6',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.08,
                    shadowRadius: 4,
                    elevation: 2,
                  }
                  : {}
              }
              className={`flex-1 flex-row items-center justify-center py-2 rounded-xl border ${filterType === 'local'
                ? 'border-blue-100'
                : 'border-transparent'
                }`}>
              <Ionicons
                name={filterType === 'local' ? 'home' : 'home-outline'}
                size={13}
                color={filterType === 'local' ? '#3B82F6' : '#64748B'}
              />
              <Text
                className={`ml-1.5 text-xs ${filterType === 'local' ? 'font-bold text-slate-900' : 'font-medium text-slate-500'
                  }`}>
                Local
              </Text>
              <View
                className={`ml-1.5 px-1.5 py-0.5 rounded-full ${filterType === 'local' ? 'bg-blue-50 border border-blue-100' : 'bg-slate-200/70'
                  }`}>
                <Text
                  className={`text-[10px] font-bold ${filterType === 'local' ? 'text-[#3B82F6]' : 'text-slate-500'
                    }`}>
                  {counts.local}
                </Text>
              </View>
            </TouchableOpacity>

            {/* OUTDOOR OPTION */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setFilterType('outdoor')}
              style={
                filterType === 'outdoor'
                  ? {
                    backgroundColor: '#FFFFFF',
                    shadowColor: '#10B981',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.08,
                    shadowRadius: 4,
                    elevation: 2,
                  }
                  : {}
              }
              className={`flex-1 flex-row items-center justify-center py-2 rounded-xl border ${filterType === 'outdoor'
                ? 'border-emerald-100'
                : 'border-transparent'
                }`}>
              <Ionicons
                name={filterType === 'outdoor' ? 'compass' : 'compass-outline'}
                size={13}
                color={filterType === 'outdoor' ? '#10B981' : '#64748B'}
              />
              <Text
                className={`ml-1.5 text-xs ${filterType === 'outdoor' ? 'font-bold text-slate-900' : 'font-medium text-slate-500'
                  }`}>
                Outdoor
              </Text>
              <View
                className={`ml-1.5 px-1.5 py-0.5 rounded-full ${filterType === 'outdoor' ? 'bg-emerald-50 border border-emerald-100' : 'bg-slate-200/70'
                  }`}>
                <Text
                  className={`text-[10px] font-bold ${filterType === 'outdoor' ? 'text-[#10B981]' : 'text-slate-500'
                    }`}>
                  {counts.outdoor}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* --- ACTIVE DATE CONTEXT BANNER (Clear visibility for the owner) --- */}
        <View className="mb-3 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 mr-2">
              <Ionicons
                name={dateFilter === 'custom' ? 'calendar' : 'time-outline'}
                size={14}
                color="#F6163C"
              />
              <Text numberOfLines={1} className="ml-1.5 text-[11px] font-medium text-slate-600 flex-1">
                Showing:{' '}
                <Text className="font-bold text-slate-900">
                  {dateFilter === 'today'
                    ? `Today (${formatDisplayDate(formatDateToYMD(new Date()))})`
                    : dateFilter === 'yesterday'
                      ? `Yesterday (${formatDisplayDate(formatDateToYMD(new Date(Date.now() - 86400000)))})`
                      : customStartDate && customEndDate && customStartDate !== customEndDate
                        ? `${formatDisplayDate(customStartDate)} → ${formatDisplayDate(customEndDate)}`
                        : customStartDate
                          ? formatDisplayDate(customStartDate)
                          : 'Selected Date'}
                </Text>
              </Text>
            </View>
            <View className="rounded-md bg-white border border-slate-200 px-2 py-0.5">
              <Text className="text-[10px] font-bold text-slate-700">
                {counts[filterType]} check-in{counts[filterType] !== 1 ? 's' : ''}
              </Text>
            </View>
          </View>

          {(userTypeFilter !== 'all' || (dateFilter === 'custom' && customStartDate)) && (
            <View className="mt-2 flex-row flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70">
              {dateFilter === 'custom' && customStartDate && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => openFilterModal('date')}
                  className="flex-row items-center rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1">
                  <Ionicons name="calendar-outline" size={11} color="#F6163C" />
                  <Text className="ml-1 text-[10px] font-bold text-[#F6163C]">
                    {customEndDate && customEndDate !== customStartDate
                      ? `${formatShortDate(customStartDate)} - ${formatShortDate(customEndDate)}`
                      : formatShortDate(customStartDate)}
                  </Text>
                </TouchableOpacity>
              )}

              {userTypeFilter !== 'all' && (
                <View
                  className={`flex-row items-center rounded-lg border px-2.5 py-1 ${userTypeFilter === 'trial'
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-indigo-50 border-indigo-200'
                    }`}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => openFilterModal('type')}
                    className="flex-row items-center">
                    <Ionicons
                      name={userTypeFilter === 'trial' ? 'sparkles' : 'ribbon'}
                      size={11}
                      color={userTypeFilter === 'trial' ? '#B45309' : '#4338CA'}
                    />
                    <Text
                      className={`ml-1 text-[10px] font-bold ${userTypeFilter === 'trial' ? 'text-amber-700' : 'text-indigo-700'
                        }`}>
                      {userTypeFilter === 'trial' ? 'Trial Users' : 'Regular Users'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    onPress={() => {
                      setUserTypeFilter('all');
                      setCurrentPage(1);
                    }}
                    className="ml-1.5">
                    <Ionicons
                      name="close-circle"
                      size={13}
                      color={userTypeFilter === 'trial' ? '#B45309' : '#4338CA'}
                    />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </View>

        {/* --- RECENT CHECK-INS LIST / LOADING STATE --- */}
        {isLoading ? (
          <View className="flex-1 py-2">
            <CheckinItemSkeleton />
            <CheckinItemSkeleton />
            <CheckinItemSkeleton />
            <CheckinItemSkeleton />
          </View>
        ) : (
          <View className="flex-1">
            <Animated.FlatList
              ref={flatListRef}
              data={paginatedData}
              keyExtractor={(item, index) => item.id + index}
              onScroll={scrollHandler}
              scrollEventThrottle={16}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 110 }}
              ListEmptyComponent={
                <View className="items-center justify-center py-4">
                  <Image
                    source={require('../assets/images/view_all_empty.png')}
                    className="h-80 w-80"
                    resizeMode="contain"
                  />
                  <Text className="mt-1 text-center font-bold text-lg text-slate-900">
                    No Check-in History Found
                  </Text>
                  <Text className="mt-1 px-8 text-center text-[13px] leading-5 text-slate-500">
                    {search.length > 0
                      ? 'No check-ins match your search criteria.'
                      : filterType !== 'all' || userTypeFilter !== 'all'
                        ? `No ${userTypeFilter === 'trial' ? 'Trial ' : userTypeFilter === 'regular' ? 'Regular ' : ''}${filterType === 'local' ? 'Local ' : filterType === 'outdoor' ? 'Outdoor ' : ''
                        }check-ins found for ${dateFilter === 'today'
                          ? 'today'
                          : dateFilter === 'yesterday'
                            ? 'yesterday'
                            : customStartDate && customEndDate && customStartDate !== customEndDate
                              ? `${formatDisplayDate(customStartDate)} to ${formatDisplayDate(customEndDate)}`
                              : customStartDate
                                ? formatDisplayDate(customStartDate)
                                : 'this period'
                        }.`
                        : `No check-ins found for ${dateFilter === 'today'
                          ? 'today'
                          : dateFilter === 'yesterday'
                            ? 'yesterday'
                            : customStartDate && customEndDate && customStartDate !== customEndDate
                              ? `${formatDisplayDate(customStartDate)} to ${formatDisplayDate(customEndDate)}`
                              : customStartDate
                                ? formatDisplayDate(customStartDate)
                                : 'this period'
                        }.`}
                  </Text>
                  {(search.length > 0 || filterType !== 'all' || userTypeFilter !== 'all' || dateFilter !== 'today') && (
                    <TouchableOpacity
                      onPress={() => {
                        setSearch('');
                        setFilterType('all');
                        setUserTypeFilter('all');
                        setDateFilter('today');
                        setCustomStartDate(null);
                        setCustomEndDate(null);
                        setCurrentPage(1);
                      }}
                      className="mt-4 rounded-full bg-[#F6163C] px-5 py-2.5 shadow-sm">
                      <Text className="font-semibold text-sm text-white">Reset Filters</Text>
                    </TouchableOpacity>
                  )}
                </View>
              }
              renderItem={({ item, index }: { item: CheckinListItem; index: number }) => {
                if (item.isSkeleton) {
                  return <CheckinItemSkeleton key={item.id} />;
                }
                return (
                  <CheckinItem
                    item={item}
                    index={index}
                    scrollY={scrollY}
                    onSelect={(selected: any) => setSelectedMember({ ...selected, verified: true })}
                  />
                );
              }}
            />
          </View>
        )}

        {/* --- FIXED BOTTOM PAGINATION BAR (Visible when scrolled to item 7 or page has < 7 items) --- */}
        {totalPages > 1 && !isLoading && (
          <Animated.View
            pointerEvents={isPaginationVisible ? 'auto' : 'none'}
            style={[
              styles.fixedPaginationContainer,
              {
                paddingBottom: Math.max(insets.bottom + 10, Platform.OS === 'android' ? 24 : 14),
              },
              animatedPaginationStyle,
            ]}>
            {/* Numbered Pagination Row: [ < ] [ 1 ] [ 2 ] [ 3 ] [ > ] */}
            <View style={styles.paginationRow}>
              {/* Prev Button (<) */}
              <TouchableOpacity
                disabled={currentPage === 1 || isPageLoading}
                onPress={() => goToPage(currentPage - 1)}
                activeOpacity={0.7}
                style={[
                  styles.navPageBtn,
                  (currentPage === 1 || isPageLoading) && styles.navPageBtnDisabled,
                ]}>
                <Ionicons name="chevron-back" size={15} color="#475569" />
              </TouchableOpacity>

              {/* Page Numbers: [ 1 ] [ 2 ] [ 3 ] ... */}
              {pageNumbers.map((num) => {
                const isActive = num === currentPage;
                return (
                  <TouchableOpacity
                    key={num}
                    disabled={isPageLoading}
                    onPress={() => goToPage(num)}
                    activeOpacity={0.8}
                    style={[
                      styles.pageNumberBtn,
                      isActive && styles.pageNumberBtnActive,
                    ]}>
                    <Text
                      style={[
                        styles.pageNumberText,
                        isActive && styles.pageNumberTextActive,
                      ]}>
                      {num}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {/* Next Button (>) */}
              <TouchableOpacity
                disabled={currentPage === totalPages || isPageLoading}
                onPress={() => goToPage(currentPage + 1)}
                activeOpacity={0.7}
                style={[
                  styles.navPageBtn,
                  (currentPage === totalPages || isPageLoading) && styles.navPageBtnDisabled,
                ]}>
                <Ionicons name="chevron-forward" size={15} color="#475569" />
              </TouchableOpacity>
            </View>

            {/* Subtitle Info */}
            <Text style={styles.paginationInfoText}>
              Page {currentPage} of {totalPages} • Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filteredData.length)} of {filteredData.length} check-ins
            </Text>
          </Animated.View>
        )}

        {/* --- MEMBER DETAIL BOTTOM SHEET --- */}
        {Boolean(selectedMember) && (
          <Modal
            visible={true}
            transparent
            animationType="slide"
            presentationStyle="overFullScreen"
            statusBarTranslucent
            navigationBarTranslucent
            onRequestClose={() => setSelectedMember(null)}>
            <View style={styles.modalOverlay}>
              <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedMember(null)} />
              <View style={[styles.bottomSheet, { paddingBottom: 0 }]}>
                {/* Drag handle */}
                <View style={styles.dragHandle} />

                {/* Header with Close */}
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>Member Profile</Text>
                  <TouchableOpacity onPress={() => setSelectedMember(null)} style={styles.closeBtn}>
                    <Ionicons name="close" size={20} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <View style={styles.sheetContent}>
                  {/* Top row: Avatar & basic info */}
                  <View style={styles.profileHeader}>
                    <Image
                      source={
                        selectedMember?.image
                          ? { uri: selectedMember.image }
                          : require('../assets/images/fitfob_profile.png')
                      }
                      style={styles.largeAvatar}
                    />
                    <View style={styles.profileMeta}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={styles.profileName}>{selectedMember?.name || 'Member'}</Text>
                        {selectedMember?.verified && (
                          <Image
                            style={styles.checkIcon}
                            source={require('../assets/images/tick.png')}
                          />
                        )}
                      </View>
                      <Text style={styles.profileTime}>Checked in: {selectedMember?.time}</Text>

                      {/* Badge */}
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: `${selectedMember?.color || '#F6163C'}15`,
                            borderColor: `${selectedMember?.color || '#F6163C'}25`,
                          },
                        ]}>
                        <Image
                          source={
                            selectedMember?.type === 'Luxury'
                              ? require('../assets/images/luxury.png')
                              : selectedMember?.type === 'Premium'
                                ? require('../assets/images/premium.png')
                                : require('../assets/images/standardicon.png')
                          }
                          style={{ width: 12, height: 12 }}
                          resizeMode="contain"
                        />
                        <Text
                          style={[
                            styles.badgeText,
                            { color: selectedMember?.color || '#F6163C' },
                          ]}>
                          {selectedMember?.type} Member
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.divider} />

                  {/* Detailed Parameters - Real Check-in Details */}
                  <View style={styles.detailsList}>
                    <View style={styles.detailRow}>
                      <View style={styles.detailLeft}>
                        <Ionicons name="time-outline" size={18} color="#64748B" />
                        <Text style={styles.detailLabel}>Check-in Time</Text>
                      </View>
                      <Text style={styles.detailValue}>
                        {selectedMember?.time || 'Today'}
                      </Text>
                    </View>


                    {Boolean(selectedMember?.checkinType) && (
                      <View style={styles.detailRow}>
                        <View style={styles.detailLeft}>
                          <Ionicons name="fitness-outline" size={18} color="#64748B" />
                          <Text style={styles.detailLabel}>Check-in Type</Text>
                        </View>
                        <Text style={[styles.detailValue, { textTransform: 'capitalize' }]}>
                          {selectedMember.checkinType}
                        </Text>
                      </View>
                    )}

                    <View style={styles.detailRow}>
                      <View style={styles.detailLeft}>
                        <Ionicons name="checkmark-circle-outline" size={18} color="#10B981" />
                        <Text style={[styles.detailLabel, { color: '#10B981', fontWeight: 'bold' }]}>
                          Status
                        </Text>
                      </View>
                      <View style={styles.statusBadge}>
                        <Text style={styles.statusText}>Checked In</Text>
                      </View>
                    </View>
                  </View>

                  {/* Bottom button */}
                  <View style={styles.footerBtns}>
                    <TouchableOpacity
                      onPress={() => setSelectedMember(null)}
                      style={styles.primaryBtn}
                      activeOpacity={0.8}>
                      <Text style={styles.primaryBtnText}>Done</Text>
                    </TouchableOpacity>
                  </View>
                  <BottomSafeSpacer extraBottom={24} />
                </View>
              </View>
            </View>
          </Modal>
        )}
      </Container>

      {/* FILTER BOTTOM SHEET OVERLAY (Pure StyleSheet for 100% iOS + Android reliability) */}
      {showDatePicker && (
        <View style={styles.fullScreenOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowDatePicker(false)} />
          <View
            style={[
              styles.bottomSheet,
              {
                maxHeight: windowHeight * 0.88,
                paddingBottom: 0,
              },
            ]}>
            {/* Drag Handle */}
            <View style={styles.dragHandle} />

            {/* Modal Header */}
            <View style={[styles.sheetHeader, { marginBottom: 14 }]}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={styles.sheetTitle}>Filter Check-ins</Text>
                <Text style={styles.filterSubTitle}>
                  View Trial vs Regular users or filter by custom date
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setShowDatePicker(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Modal Segmented Tabs: User Type | Custom Date */}
            <View style={styles.filterTabsContainer}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setFilterModalTab('type')}
                style={[
                  styles.filterTabBtn,
                  filterModalTab === 'type' ? styles.filterTabBtnActive : null,
                ]}>
                <Ionicons
                  name={filterModalTab === 'type' ? 'people' : 'people-outline'}
                  size={15}
                  color={filterModalTab === 'type' ? '#F6163C' : '#64748B'}
                />
                <Text
                  style={[
                    styles.filterTabText,
                    filterModalTab === 'type' ? styles.filterTabTextActive : styles.filterTabTextInactive,
                  ]}>
                  User Type
                </Text>
                {tempUserType !== 'all' && (
                  <View style={styles.filterTabBadge}>
                    <Text style={styles.filterTabBadgeText}>
                      {tempUserType === 'trial' ? 'Trial' : 'Regular'}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setFilterModalTab('date')}
                style={[
                  styles.filterTabBtn,
                  filterModalTab === 'date' ? styles.filterTabBtnActive : null,
                ]}>
                <Ionicons
                  name={filterModalTab === 'date' ? 'calendar' : 'calendar-outline'}
                  size={15}
                  color={filterModalTab === 'date' ? '#F6163C' : '#64748B'}
                />
                <Text
                  style={[
                    styles.filterTabText,
                    filterModalTab === 'date' ? styles.filterTabTextActive : styles.filterTabTextInactive,
                  ]}>
                  Custom Date
                </Text>
                {(hasEditedDateInModal || dateFilter === 'custom') && tempStartDate && (
                  <View style={styles.filterActiveDot} />
                )}
              </TouchableOpacity>
            </View>

            {filterModalTab === 'type' ? (
              <View style={{ paddingBottom: 6 }}>
                {/* Visual Breakdown Summary Card for Owner Clarity */}
                <View style={styles.breakdownCard}>
                  <View style={styles.breakdownHeaderRow}>
                    <Text style={styles.breakdownTitle}>
                      Check-in Breakdown (
                      {dateFilter === 'today'
                        ? 'Today'
                        : dateFilter === 'yesterday'
                          ? 'Yesterday'
                          : 'Custom'}
                      )
                    </Text>
                    <View style={styles.breakdownTotalPill}>
                      <Text style={styles.breakdownTotalText}>
                        {userTypeCounts.all} Total
                      </Text>
                    </View>
                  </View>

                  {/* Split Progress Bar */}
                  <View style={styles.splitProgressTrack}>
                    {userTypeCounts.all > 0 ? (
                      <>
                        {userTypeCounts.trial > 0 && (
                          <View
                            style={{ flex: userTypeCounts.trial, backgroundColor: '#F59E0B' }}
                          />
                        )}
                        {userTypeCounts.regular > 0 && (
                          <View
                            style={{ flex: userTypeCounts.regular, backgroundColor: '#4F46E5' }}
                          />
                        )}
                      </>
                    ) : null}
                  </View>

                  {/* Trial vs Regular Clear Stat Tiles */}
                  <View style={styles.statTilesRow}>
                    <View style={[styles.statTile, styles.statTileTrial, { marginRight: 10 }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.statDot, { backgroundColor: '#F59E0B' }]} />
                        <Text style={[styles.statTileLabel, { color: '#78350F' }]}>Trial</Text>
                      </View>
                      <Text style={[styles.statTileValue, { color: '#B45309' }]}>
                        {userTypeCounts.trial}
                      </Text>
                    </View>

                    <View style={[styles.statTile, styles.statTileRegular]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[styles.statDot, { backgroundColor: '#4F46E5' }]} />
                        <Text style={[styles.statTileLabel, { color: '#312E81' }]}>Regular</Text>
                      </View>
                      <Text style={[styles.statTileValue, { color: '#4338CA' }]}>
                        {userTypeCounts.regular}
                      </Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.categorySectionLabel}>Select Category</Text>

                {[
                  {
                    key: 'all' as const,
                    title: 'All Users',
                    subtitle: 'Show both trial & regular members',
                    count: userTypeCounts.all,
                    icon: 'layers' as const,
                    accentColor: '#F6163C',
                    softBg: '#FFF1F2',
                    borderColor: '#FECDD3',
                  },
                  {
                    key: 'trial' as const,
                    title: 'Trial Users',
                    subtitle: 'First-time & free trial check-ins',
                    count: userTypeCounts.trial,
                    icon: 'sparkles' as const,
                    accentColor: '#D97706',
                    softBg: '#FFFBEB',
                    borderColor: '#FDE68A',
                  },
                  {
                    key: 'regular' as const,
                    title: 'Regular Users',
                    subtitle: 'Active paid membership check-ins',
                    count: userTypeCounts.regular,
                    icon: 'ribbon' as const,
                    accentColor: '#4F46E5',
                    softBg: '#EEF2FF',
                    borderColor: '#C7D2FE',
                  },
                ].map((option) => {
                  const isSelected = tempUserType === option.key;
                  return (
                    <TouchableOpacity
                      key={option.key}
                      activeOpacity={0.8}
                      onPress={() => setTempUserType(option.key)}
                      style={[
                        styles.categoryOptionCard,
                        {
                          borderColor: isSelected ? option.accentColor : '#E2E8F0',
                          backgroundColor: isSelected ? option.softBg : '#FFFFFF',
                          borderWidth: isSelected ? 1.5 : 1,
                        },
                      ]}>
                      <View style={styles.categoryOptionLeft}>
                        <View
                          style={[
                            styles.categoryIconBox,
                            {
                              backgroundColor: isSelected ? '#FFFFFF' : option.softBg,
                              borderColor: option.borderColor,
                            },
                          ]}>
                          <Ionicons name={option.icon} size={18} color={option.accentColor} />
                        </View>
                        <View style={{ marginLeft: 12, flex: 1 }}>
                          <Text style={styles.categoryOptionTitle}>{option.title}</Text>
                          <Text style={styles.categoryOptionSub}>{option.subtitle}</Text>
                        </View>
                      </View>

                      <View style={styles.categoryOptionRight}>
                        <View
                          style={[
                            styles.categoryCountPill,
                            { backgroundColor: isSelected ? option.accentColor : '#F1F5F9' },
                          ]}>
                          <Text
                            style={[
                              styles.categoryCountText,
                              { color: isSelected ? '#FFFFFF' : '#334155' },
                            ]}>
                            {option.count}
                          </Text>
                        </View>
                        <Ionicons
                          name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                          size={20}
                          color={isSelected ? option.accentColor : '#CBD5E1'}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                style={{ maxHeight: windowHeight * 0.56 }}
                contentContainerStyle={{ paddingBottom: 6 }}>
                {/* Interactive Step-by-Step Selection Header Box */}
                <View style={styles.stepBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    {/* 1. FROM DATE TAB */}
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setActiveDateStep('from')}
                      style={{
                        flex: 1,
                        borderRadius: 12,
                        padding: 8,
                        borderWidth: activeDateStep === 'from' ? 2 : 1,
                        borderColor: activeDateStep === 'from' ? '#F6163C' : '#E2E8F0',
                        backgroundColor: activeDateStep === 'from' ? '#FFF1F2' : '#FFFFFF',
                      }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text
                          style={{
                            fontSize: 9,
                            fontWeight: 'bold',
                            letterSpacing: 0.5,
                            textTransform: 'uppercase',
                            color: activeDateStep === 'from' ? '#F6163C' : '#64748B',
                          }}>
                          1. From Date
                        </Text>
                        {activeDateStep === 'from' ? (
                          <View style={styles.activeStepBadge}>
                            <Text style={styles.activeStepBadgeText}>Active</Text>
                          </View>
                        ) : tempStartDate ? (
                          <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                        ) : null}
                      </View>
                      <Text numberOfLines={1} style={styles.stepDateText}>
                        {tempStartDate ? formatDisplayDate(tempStartDate) : 'Tap date below'}
                      </Text>
                    </TouchableOpacity>

                    {/* ARROW */}
                    <View style={{ alignItems: 'center', justifyContent: 'center', marginHorizontal: 6 }}>
                      <Ionicons name="arrow-forward" size={16} color="#94A3B8" />
                    </View>

                    {/* 2. TO DATE TAB */}
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setActiveDateStep('to')}
                      style={{
                        flex: 1,
                        borderRadius: 12,
                        padding: 8,
                        borderWidth: activeDateStep === 'to' ? 2 : 1,
                        borderColor: activeDateStep === 'to' ? '#F6163C' : '#E2E8F0',
                        backgroundColor: activeDateStep === 'to' ? '#FFF1F2' : '#FFFFFF',
                      }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text
                          style={{
                            fontSize: 9,
                            fontWeight: 'bold',
                            letterSpacing: 0.5,
                            textTransform: 'uppercase',
                            color: activeDateStep === 'to' ? '#F6163C' : '#64748B',
                          }}>
                          2. To Date
                        </Text>
                        {activeDateStep === 'to' ? (
                          <View style={styles.activeStepBadge}>
                            <Text style={styles.activeStepBadgeText}>Active</Text>
                          </View>
                        ) : tempEndDate ? (
                          <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                        ) : null}
                      </View>
                      <Text numberOfLines={1} style={styles.stepDateText}>
                        {tempEndDate
                          ? formatDisplayDate(tempEndDate)
                          : tempStartDate
                            ? '(Select end date)'
                            : '—'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Dynamic Guidance Banner */}
                  <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: '#334155', flex: 1, marginRight: 8 }}>
                      {activeDateStep === 'from'
                        ? ' Step 1: Select "From Date" on the calendar'
                        : ' Step 2: Now select "To Date" (End Date)'}
                    </Text>
                    {activeDateStep === 'to' && tempStartDate && !tempEndDate && (
                      <TouchableOpacity
                        onPress={() => {
                          setTempEndDate(tempStartDate);
                          setHasEditedDateInModal(true);
                        }}
                        style={styles.sameDayBtn}>
                        <Text style={styles.sameDayBtnText}>Same Day</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Quick Presets */}
                <View style={styles.quickPresetsRow}>
                  {[
                    { key: 'last7' as const, label: 'Last 7D' },
                    { key: 'last14' as const, label: 'Last 14D' },
                    { key: 'last30' as const, label: 'Last 30D' },
                    { key: 'thisMonth' as const, label: 'This Month' },
                  ].map((preset, idx) => (
                    <TouchableOpacity
                      key={preset.key}
                      onPress={() => selectQuickRange(preset.key)}
                      style={[styles.presetBtn, idx < 3 ? { marginRight: 6 } : null]}>
                      <Text style={styles.presetBtnText}>{preset.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Inline Custom Calendar Card */}
                <View style={styles.calendarCard}>
                  {/* Month Navigator Header */}
                  <View style={styles.calendarHeader}>
                    <TouchableOpacity onPress={handlePrevCalMonth} style={styles.calNavBtn}>
                      <Ionicons name="chevron-back" size={16} color="#1E293B" />
                    </TouchableOpacity>

                    <Text style={styles.calMonthTitle}>
                      {MONTH_NAMES[calMonth]} {calYear}
                    </Text>

                    <TouchableOpacity
                      onPress={handleNextCalMonth}
                      disabled={isCurrentOrFutureMonth}
                      style={[styles.calNavBtn, { opacity: isCurrentOrFutureMonth ? 0.35 : 1 }]}>
                      <Ionicons name="chevron-forward" size={16} color="#1E293B" />
                    </TouchableOpacity>
                  </View>

                  {/* Weekday Names */}
                  <View style={styles.weekdaysRow}>
                    {WEEK_DAYS.map((wd, i) => (
                      <View key={i} style={{ width: 36, alignItems: 'center' }}>
                        <Text
                          style={{
                            color: i === 0 ? '#F6163C' : '#94A3B8',
                            fontWeight: '600',
                            fontSize: 11,
                          }}>
                          {wd}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {/* Day Grid */}
                  <View style={styles.daysGrid}>
                    {calendarDays.map((day, idx) => {
                      if (day === null) {
                        return <View key={`empty-${idx}`} style={{ width: 36, height: 34, marginVertical: 2 }} />;
                      }

                      const mStr = String(calMonth + 1).padStart(2, '0');
                      const dStr = String(day).padStart(2, '0');
                      const cellDate = `${calYear}-${mStr}-${dStr}`;

                      const todayStr = formatDateToYMD(new Date());
                      const isFuture = cellDate > todayStr;
                      const isStart = cellDate === tempStartDate;
                      const isEnd = cellDate === tempEndDate;
                      const inRange = Boolean(
                        tempStartDate && tempEndDate && cellDate > tempStartDate && cellDate < tempEndDate
                      );
                      const isSelected = isStart || isEnd;
                      const isToday = cellDate === todayStr;
                      const isBeforeStartInToMode = Boolean(
                        activeDateStep === 'to' && tempStartDate && cellDate < tempStartDate
                      );

                      return (
                        <TouchableOpacity
                          key={`d-${day}`}
                          disabled={isFuture}
                          activeOpacity={isFuture ? 1 : 0.7}
                          onPress={() => !isFuture && handleSelectDay(day)}
                          style={{
                            width: 36,
                            height: 34,
                            borderRadius: isSelected ? 17 : inRange ? 6 : 17,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginVertical: 2,
                            backgroundColor: isSelected
                              ? '#F6163C'
                              : inRange
                                ? '#FFE4E6'
                                : isToday
                                  ? '#F1F5F9'
                                  : 'transparent',
                            borderWidth: isToday && !isSelected ? 1 : 0,
                            borderColor: '#CBD5E1',
                            opacity: isFuture ? 0.3 : isBeforeStartInToMode ? 0.45 : 1,
                          }}>
                          <Text
                            style={{
                              color: isSelected
                                ? '#FFFFFF'
                                : inRange
                                  ? '#BE123C'
                                  : isFuture
                                    ? '#94A3B8'
                                    : '#1E293B',
                              fontWeight: isSelected || inRange ? '700' : '500',
                              fontSize: 12,
                            }}>
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Selected Date Range Pill */}
                  <View style={styles.selectedRangePill}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 }}>
                      <Ionicons name="calendar" size={14} color="#F6163C" />
                      <Text numberOfLines={1} style={styles.selectedRangeText}>
                        {tempStartDate && tempEndDate && tempStartDate !== tempEndDate
                          ? `${formatDisplayDate(tempStartDate)}  →  ${formatDisplayDate(tempEndDate)}`
                          : tempStartDate
                            ? formatDisplayDate(tempStartDate)
                            : 'Please select a date'}
                      </Text>
                    </View>
                    <View style={styles.rangeTagBox}>
                      <Text style={styles.rangeTagText}>
                        {tempStartDate && tempEndDate && tempStartDate !== tempEndDate
                          ? 'Range'
                          : tempStartDate
                            ? 'Single Day'
                            : 'Select'}
                      </Text>
                    </View>
                  </View>
                </View>
              </ScrollView>
            )}

            {/* Bottom Actions */}
            <View style={styles.sheetActionsRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setTempUserType('all');
                  setUserTypeFilter('all');
                  setTempStartDate(null);
                  setTempEndDate(null);
                  setHasEditedDateInModal(false);
                  setDateFilter('today');
                  setCustomStartDate(null);
                  setCustomEndDate(null);
                  setCurrentPage(1);
                  setShowDatePicker(false);
                }}
                style={[styles.resetSheetBtn, { marginRight: 8 }]}>
                <Text style={styles.resetSheetBtnText}>Reset All</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={applyFilterModal}
                disabled={filterModalTab === 'date' && !tempStartDate}
                style={[
                  styles.applySheetBtn,
                  { opacity: filterModalTab === 'date' && !tempStartDate ? 0.5 : 1 },
                ]}>
                  <Text style={styles.applySheetBtnText}>
                  {(hasEditedDateInModal || filterModalTab === 'date') && tempStartDate
                    ? tempEndDate && tempEndDate !== tempStartDate
                      ? `Apply (${formatShortDate(tempStartDate)} - ${formatShortDate(tempEndDate)})`
                      : `Apply (${formatShortDate(tempStartDate)})`
                    : tempUserType !== 'all'
                      ? `Apply (${tempUserType === 'trial' ? 'Trial' : 'Regular'})`
                      : 'Apply Filter'}
                </Text>
              </TouchableOpacity>
            </View>
            <BottomSafeSpacer extraBottom={28} />
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'flex-end',
  },
  fullScreenOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
    zIndex: 9999,
    elevation: 999,
  },
  dateFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    zIndex: 30,
  },
  datePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  filterTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    minWidth: 78,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  filterCountBadge: {
    marginLeft: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#F6163C',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterCountBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  datePillBtnActive: {
    borderColor: '#F6163C',
    backgroundColor: '#FFF1F2',
  },
  datePillBtnInactive: {
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  datePillText: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '600',
  },
  datePillTextActive: {
    color: '#F6163C',
  },
  datePillTextInactive: {
    color: '#475569',
  },
  filterClearBtn: {
    marginLeft: 6,
    height: 32,
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
  },
  filterSubTitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  filterTabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    padding: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  filterTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 10,
  },
  filterTabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  filterTabText: {
    marginLeft: 6,
    fontSize: 12,
  },
  filterTabTextActive: {
    fontWeight: '700',
    color: '#0F172A',
  },
  filterTabTextInactive: {
    fontWeight: '600',
    color: '#64748B',
  },
  filterTabBadge: {
    marginLeft: 6,
    borderRadius: 999,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  filterTabBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#F6163C',
  },
  filterActiveDot: {
    marginLeft: 6,
    height: 7,
    width: 7,
    borderRadius: 4,
    backgroundColor: '#F6163C',
  },
  breakdownCard: {
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 14,
  },
  breakdownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  breakdownTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  breakdownTotalPill: {
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  breakdownTotalText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E293B',
  },
  splitProgressTrack: {
    height: 10,
    width: '100%',
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    marginBottom: 12,
  },
  statTilesRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statTileTrial: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  statTileRegular: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  statDot: {
    height: 10,
    width: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statTileLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statTileValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  categorySectionLabel: {
    marginBottom: 8,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: '#94A3B8',
  },
  categoryOptionCard: {
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    padding: 12,
  },
  categoryOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  categoryIconBox: {
    height: 40,
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
  categoryOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryOptionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  categoryOptionRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryCountPill: {
    minWidth: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 10,
  },
  categoryCountText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepBox: {
    marginBottom: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 10,
  },
  activeStepBadge: {
    borderRadius: 999,
    backgroundColor: '#F6163C',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  activeStepBadgeText: {
    fontSize: 8,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  stepDateText: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  sameDayBtn: {
    borderRadius: 6,
    backgroundColor: '#FFE4E6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  sameDayBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F6163C',
  },
  quickPresetsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  presetBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  calendarCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
    marginBottom: 10,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  calNavBtn: {
    height: 32,
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  calMonthTitle: {
    fontWeight: '700',
    fontSize: 14,
    color: '#0F172A',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 4,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
  selectedRangePill: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  selectedRangeText: {
    fontWeight: '700',
    fontSize: 12,
    color: '#4C0519',
    marginLeft: 8,
  },
  rangeTagBox: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  rangeTagText: {
    fontWeight: '700',
    fontSize: 10,
    color: '#F6163C',
  },
  sheetActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 10,
  },
  resetSheetBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  resetSheetBtnText: {
    fontWeight: '600',
    fontSize: 12,
    color: '#475569',
  },
  applySheetBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#F6163C',
    alignItems: 'center',
  },
  applySheetBtnText: {
    fontWeight: '700',
    fontSize: 12,
    color: '#FFFFFF',
  },
  centerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  datePickerContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20,
  },
  jumpModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    marginHorizontal: 28,
    alignSelf: 'center',
    width: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 15,
    paddingHorizontal: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 25,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 20,
  },
  dragHandle: {
    width: 40,
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 2.5,
    alignSelf: 'center',
    marginBottom: 15,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  closeBtn: {
    padding: 4,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  sheetContent: {
    marginTop: 5,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  largeAvatar: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
  },
  profileMeta: {
    marginLeft: 16,
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  checkIcon: {
    width: 18,
    height: 18,
    marginLeft: 6,
  },
  profileTime: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 20,
  },
  detailsList: {
    gap: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  detailLabel: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '600',
  },
  statusBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: 'bold',
  },
  footerBtns: {
    marginTop: 24,
  },
  primaryBtn: {
    backgroundColor: '#F6163C',
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  fixedPaginationContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 8,
    zIndex: 99,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  navPageBtn: {
    height: 34,
    width: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  navPageBtnDisabled: {
    borderColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    opacity: 0.35,
  },
  pageNumberBtn: {
    height: 34,
    minWidth: 34,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  pageNumberBtnActive: {
    borderColor: '#F6163C',
    backgroundColor: '#F6163C',
  },
  pageNumberText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  pageNumberTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  paginationInfoText: {
    marginTop: 5,
    fontSize: 11,
    fontWeight: '500',
    color: '#94A3B8',
  },
});

export default CheckinList;
