/* eslint-disable no-unused-expressions */
import { useState, forwardRef, useImperativeHandle, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Modal, Alert, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ClubCategoryInfoModal from '@/components/ClubCategoryInfoModal';
import LineGradient from '../lineGradient/LineGradient';
import { useUserDetail } from '@/hooks/useUserDetail';
import { useAuthStore } from '@/store/useAuthStore';
import { userDetailsApi } from '@/api/userdetailsApi';
import { useQuery } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BottomSafeSpacer } from '@/components/BottomSafeSpacer';
import { GymTimingEditor } from '@/components/timing/GymTimingEditor';
import {
  GymTimingState,
  DAYS_CONFIG,
  createDefaultGymTimingState,
  hydrateGymTimingState,
  validateGymTimingState,
  buildWeekdaySchedulingPayload,
  getScheduleBounds24h,
} from '@/utility/gymTiming';

// Props interface for TypeScript safety
interface OnBoarding3Props {
  initialData?: any;
  onNext?: () => void;
}

const OnBoarding3 = forwardRef((props: OnBoarding3Props, ref) => {
  const { initialData } = props;
  const { submitStep4, profileStatus: userData } = useUserDetail();
  const { user } = useAuthStore();
  const userId = userData?.id || userData?.pendingClubOwnerId;
  const STORAGE_KEY = `@onboarding_step3_data_${userId || user?.id || user?.email || 'guest'}`;

  // --- CLUB CATEGORY ---
  const [clubCategory, setClubCategory] = useState('Basic');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showCategoryInfoModal, setShowCategoryInfoModal] = useState(true);
  const categoryOptions = ['Basic', 'Premium', 'Luxury'];

  const [fitnessTypes, setFitnessTypes] = useState(['Gym']);
  const [amenities, setAmenities] = useState(['Parking', 'Wi-Fi']);

  // Fetch dynamic club services & facilities from API
  const { data: servicesData, isLoading: isServicesLoading } = useQuery<string[]>({
    queryKey: ['club-services-list'],
    queryFn: userDetailsApi.getClubServices,
    staleTime: 10 * 60 * 1000,
  });

  const { data: facilitiesData, isLoading: isFacilitiesLoading } = useQuery<string[]>({
    queryKey: ['club-facilities-list'],
    queryFn: userDetailsApi.getClubFacilities,
    staleTime: 10 * 60 * 1000,
  });

  const availableServices = Array.isArray(servicesData) ? servicesData : [];
  const availableFacilities = Array.isArray(facilitiesData) ? facilitiesData : [];

  // Skeleton pulse animation
  const skeletonOpacity = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(skeletonOpacity, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(skeletonOpacity, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [skeletonOpacity]);

  // --- GYM TIMING STATE (MULTI-SHIFT & FULL DAY) ---
  const [timingState, setTimingState] = useState<GymTimingState>(createDefaultGymTimingState);

  const [isInitialized, setIsInitialized] = useState(false);

  // 1. Initial Load from Local Storage (Priority 1) or initialData (Fallback)
  useEffect(() => {
    const initData = async () => {
      if (isInitialized) return;

      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      const data = initialData || userData;

      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.clubCategory) setClubCategory(parsed.clubCategory);
          if (parsed.fitnessTypes) setFitnessTypes(parsed.fitnessTypes);
          if (parsed.amenities) setAmenities(parsed.amenities);

          if (parsed.timingState?.version === 2) {
            setTimingState(parsed.timingState);
          } else {
            const backendScheduling = data?.weekdayScheduling || data?.scheduling;
            const localScheduling =
              parsed.weekdayScheduling && Object.keys(parsed.weekdayScheduling).length > 0
                ? parsed.weekdayScheduling
                : null;
            setTimingState(
              hydrateGymTimingState(
                localScheduling || backendScheduling,
                parsed.everydayOpenTime || parsed.openingTime || data?.openingTime,
                parsed.everydayCloseTime || parsed.closingTime || data?.closingTime
              )
            );
          }
        } catch (e) {
          console.error('Error parsing saved onboarding step 3 state:', e);
        }
      } else if (data) {
        const extractNames = (arr: any) => {
          if (!arr || !Array.isArray(arr)) return [];
          return arr.map((item: any) => (typeof item === 'string' ? item : item.name || item.title || item.label || ''));
        };

        const resolvedCategory = data.clubCategory || data.category || 'Basic';
        const resolvedServices = extractNames(data.services || data.clubServices || data.fitnessTypes || []);
        const resolvedFacilities = extractNames(data.facilities || data.clubFacilities || data.amenities || []);

        setClubCategory(resolvedCategory);
        if (resolvedServices.length > 0) setFitnessTypes(resolvedServices);
        if (resolvedFacilities.length > 0) setAmenities(resolvedFacilities);

        const scheduling = data.weekdayScheduling || data.scheduling;
        if (scheduling || data.openingTime || data.closingTime) {
          setTimingState(
            hydrateGymTimingState(scheduling, data.openingTime, data.closingTime)
          );
        }
      }
      setIsInitialized(true);
    };
    initData();
  }, [initialData, userData, isInitialized, STORAGE_KEY]);

  // 2. Draft backup
  useEffect(() => {
    if (isInitialized) {
      const weekdayScheduling = buildWeekdaySchedulingPayload(timingState);
      const firstOpenDay = DAYS_CONFIG.find(({ key }) => timingState.days[key]?.isOpen);
      const activeTemplate = timingState.isEverydayMode
        ? timingState.everyday
        : firstOpenDay
          ? timingState.days[firstOpenDay.key]
          : timingState.everyday;
      const { openingTime, closingTime } = getScheduleBounds24h(activeTemplate);

      const draft = {
        clubCategory,
        fitnessTypes,
        amenities,
        timingState,
        weekdayScheduling,
        openingTime,
        closingTime,
      };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    }
  }, [
    clubCategory,
    fitnessTypes,
    amenities,
    timingState,
    isInitialized,
    STORAGE_KEY,
  ]);

  useImperativeHandle(ref, () => ({
    getFormData: () => ({
      clubCategory,
      fitnessTypes,
      amenities,
      timingState,
      weekdayScheduling: buildWeekdaySchedulingPayload(timingState),
    }),
    handleSave: async () => {
      if (!fitnessTypes || fitnessTypes.length === 0) {
        return Alert.alert('Required', 'Please select at least one fitness service (e.g. Gym or Yoga).');
      }

      if (!amenities || amenities.length === 0) {
        return Alert.alert('Required', 'Please select at least one amenity (e.g. Parking or Wi-Fi).');
      }

      const timingError = validateGymTimingState(timingState);
      if (timingError) {
        return Alert.alert('Invalid Gym Timing', timingError);
      }

      const weekdayScheduling = buildWeekdaySchedulingPayload(timingState);
      const firstOpenDay = DAYS_CONFIG.find(({ key }) => timingState.days[key]?.isOpen);
      const bounds = getScheduleBounds24h(
        timingState.isEverydayMode
          ? timingState.everyday
          : firstOpenDay
            ? timingState.days[firstOpenDay.key]
            : timingState.everyday
      );

      const payload = {
        services: fitnessTypes,
        facilities: amenities,
        weekdayScheduling,
        clubCategory,
        openingTime: bounds.openingTime,
        closingTime: bounds.closingTime,
      };

      try {
        await submitStep4.mutateAsync(payload);

        try {
          const savedClub = await AsyncStorage.getItem('club_profile');
          const parsedClub = savedClub ? JSON.parse(savedClub) : {};
          const updatedClub = {
            ...parsedClub,
            services: fitnessTypes,
            facilities: amenities,
            amenities,
            clubCategory,
            timingState,
            weekdayScheduling,
            openingTime: bounds.openingTime,
            closingTime: bounds.closingTime,
            isEverydayMode: timingState.isEverydayMode,
            everydayOpenTime: bounds.openingTime,
            everydayCloseTime: bounds.closingTime,
          };
          await AsyncStorage.setItem('club_profile', JSON.stringify(updatedClub));
        } catch (storageErr) {
          console.error('Failed to sync club_profile from OnBoarding3:', storageErr);
        }

        if (props.onNext) props.onNext();
      } catch (err: any) {
        console.error('Error submitting step 4:', err);
        const errData = err?.response?.data;
        Alert.alert(
          'Error',
          errData?.error?.message || errData?.message || err?.message || 'Failed to save club details.'
        );
      }
    },
  }));

  const isSelected = (list: string[], item: string) => {
    if (!Array.isArray(list)) return false;
    const normalized = item.toLowerCase().trim();
    return list.some((i) => typeof i === 'string' && i.toLowerCase().trim() === normalized);
  };

  const toggleSelection = (item: string, state: string[], setState: any) => {
    const normalized = item.toLowerCase().trim();
    const exists = state.some((i: string) => typeof i === 'string' && i.toLowerCase().trim() === normalized);
    if (exists) {
      setState(state.filter((i: string) => typeof i === 'string' && i.toLowerCase().trim() !== normalized));
    } else {
      setState([...state, item]);
    }
  };

  const CheckboxItem = ({ label, isSelected, onPress }: any) => (
    <View>
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} className="flex-row items-center py-4">
        <View
          className="mr-3 h-5 w-5 items-center justify-center rounded border"
          style={{
            borderColor: isSelected ? '#F6163C' : '#CBD5E1',
            backgroundColor: isSelected ? '#F6163C' : '#FFFFFF',
          }}>
          {isSelected && <Ionicons name="checkmark" size={14} color="white" />}
        </View>
        <Text
          className="text-[15px]"
          style={{
            fontWeight: isSelected ? '600' : '400',
            color: isSelected ? '#0F172A' : '#64748B',
          }}>
          {label}
        </Text>
      </TouchableOpacity>
      <LineGradient />
    </View>
  );

  const CheckboxSkeleton = ({ width = 120 }: { width?: number }) => (
    <View>
      <View className="flex-row items-center py-4">
        <Animated.View
          className="mr-3 h-5 w-5 rounded bg-slate-200"
          style={{ opacity: skeletonOpacity }}
        />
        <Animated.View
          className="h-4 rounded bg-slate-200"
          style={{ width, opacity: skeletonOpacity }}
        />
      </View>
      <LineGradient />
    </View>
  );

  return (
    <View className="flex-1 bg-white">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="px-1 pt-4" showsVerticalScrollIndicator={false}>
        <Text className="mb-6 font-bold text-[24px] leading-8 text-[#1C1C1C]">Configure your club</Text>

        {/* --- CLUB CATEGORY DROPDOWN --- */}
        <View className="mb-6">
          <View className="mb-2 ml-1 flex-row items-center justify-between">
            <Text className="font-sans text-sm font-normal text-[#697281]">Club Category</Text>
            <TouchableOpacity
              onPress={() => setShowCategoryInfoModal(true)}
              activeOpacity={0.7}
              className="flex-row items-center px-2 py-0.5 rounded-full bg-rose-50 border border-rose-100">
              <Ionicons name="information-circle" size={14} color="#F6163C" />
              <Text className="text-[12px] font-semibold text-[#F6163C] ml-1">Info</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            onPress={() => setShowCategoryModal(true)}
            activeOpacity={0.7}
            className="h-14 flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white px-5">
            <Text className="font-medium text-slate-900">{clubCategory}</Text>
            <Ionicons name="chevron-down" size={20} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        {/* --- TYPE OF FITNESS CLUB --- */}
        <View className="mb-6">
          <Text className="mb-2 ml-1 font-sans text-sm font-normal text-[#697281]">Type of Fitness club</Text>
          {isServicesLoading ? (
            <>
              <CheckboxSkeleton width={110} />
              <CheckboxSkeleton width={80} />
              <CheckboxSkeleton width={140} />
              <CheckboxSkeleton width={100} />
              <CheckboxSkeleton width={125} />
              <CheckboxSkeleton width={90} />
            </>
          ) : (
            availableServices.map((item) => (
              <CheckboxItem
                key={item}
                label={item}
                isSelected={isSelected(fitnessTypes, item)}
                onPress={() => toggleSelection(item, fitnessTypes, setFitnessTypes)}
              />
            ))
          )}
        </View>

        {/* --- AMENITIES --- */}
        <View className="mb-6">
          <Text className="mb-2 ml-1 font-sans text-sm font-normal text-[#697281]">Amenities</Text>
          {isFacilitiesLoading ? (
            <>
              <CheckboxSkeleton width={70} />
              <CheckboxSkeleton width={130} />
              <CheckboxSkeleton width={95} />
            </>
          ) : (
            availableFacilities.map((item) => (
              <CheckboxItem
                key={item}
                label={item}
                isSelected={isSelected(amenities, item)}
                onPress={() => toggleSelection(item, amenities, setAmenities)}
              />
            ))
          )}
        </View>

        {/* --- OPERATING DAYS & HOURS SECTION --- */}
        <View className="mb-10">
          <GymTimingEditor value={timingState} onChange={setTimingState} />
        </View>
      </ScrollView>

      {/* --- CLUB CATEGORY MODAL --- */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        presentationStyle="overFullScreen"
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
        onRequestClose={() => setShowCategoryModal(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            justifyContent: 'flex-end',
          }}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setShowCategoryModal(false)}
          />
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              borderBottomLeftRadius: 0,
              borderBottomRightRadius: 0,
              paddingHorizontal: 24,
              paddingTop: 20,
              paddingBottom: 0,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.15,
              shadowRadius: 10,
              elevation: 10,
            }}>
            <View className="mb-6 h-1.5 w-12 self-center rounded-full bg-slate-200" />
            <Text className="mb-6 text-center font-bold text-xl text-slate-900">Select Category</Text>

            {categoryOptions.map((option) => (
              <TouchableOpacity
                key={option}
                onPress={() => {
                  setClubCategory(option);
                  setShowCategoryModal(false);
                }}
                className="flex-row items-center justify-between border-b border-slate-50 py-4">
                <Text
                  className="text-[16px]"
                  style={{
                    fontWeight: clubCategory === option ? '700' : '400',
                    color: clubCategory === option ? '#F6163C' : '#334155',
                  }}>
                  {option}
                </Text>
                {clubCategory === option && <Ionicons name="checkmark-circle" size={24} color="#F6163C" />}
              </TouchableOpacity>
            ))}

            {/* View Guidelines Link */}
            <TouchableOpacity
              onPress={() => {
                setShowCategoryModal(false);
                setTimeout(() => setShowCategoryInfoModal(true), 250);
              }}
              activeOpacity={0.7}
              className="mt-4 flex-row items-center justify-center rounded-2xl border border-rose-100 bg-rose-50/50 py-3">
              <Ionicons name="information-circle" size={16} color="#F6163C" />
              <Text className="ml-1.5 text-xs font-semibold text-[#F6163C]">
                Need help? View Club Category criteria
              </Text>
            </TouchableOpacity>
            <BottomSafeSpacer extraBottom={24} />
          </View>
        </View>
      </Modal>

      {/* --- CLUB CATEGORY INFO BOTTOM SHEET MODAL --- */}
      <ClubCategoryInfoModal
        visible={showCategoryInfoModal}
        selectedCategory={clubCategory}
        onSelectCategory={(cat) => setClubCategory(cat)}
        onClose={() => setShowCategoryInfoModal(false)}
      />
    </View>
  );
});

export default OnBoarding3;
