import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Container } from '@/components/Container';
import { BottomSafeSpacer } from '@/components/BottomSafeSpacer';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import Toast from 'react-native-toast-message';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useUserDetail } from '@/hooks/useUserDetail';
import { useAuthStore } from '@/store/useAuthStore';
import { getApiBaseUrl } from '@/store/useEnvStore';

import {
  analyzeGymImage,
  GYM_AREA_CATEGORIES,
  GymAreaAnalysisResult,
} from '@/services/gymAreaAiService';

const MAX_PHOTOS = 20;
const INITIAL_SLOTS_COUNT = 5;

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  'Cardio Area': 'speedometer-outline',
  'Free Weights Area': 'barbell-outline',
  'Weight Training Area': 'fitness-outline',
  'CrossFit / Functional Zone': 'flash-outline',
  'Yoga & Aerobics Studio': 'body-outline',
  'Personal Training Area': 'people-outline',
  'Stretching Area': 'walk-outline',
  'Boxing / Combat Zone': 'shield-outline',
  'Reception & Waiting': 'business-outline',
  'Gym Exterior / Entrance': 'storefront-outline',
  'Swimming Pool': 'water-outline',
  'Steam & Sauna': 'flame-outline',
  'Locker Room': 'lock-closed-outline',
  'Shower & Washroom': 'water-outline',
  'Cafeteria / Juice Bar': 'cafe-outline',
  'Parking Area': 'car-outline',
  'Office': 'briefcase-outline',
  'Other': 'grid-outline',
};

const TOP_CATEGORIES = [
  'Cardio Area',
  'Free Weights Area',
  'Weight Training Area',
  'CrossFit / Functional Zone',
  'Yoga & Aerobics Studio',
  'Personal Training Area',
  'Stretching Area',
  'Boxing / Combat Zone',
];

const ClubPhotosScreen = () => {
  const router = useRouter();
  const { user } = useAuthStore();
  const userKey = user?.id || user?.email || 'guest';
  const CACHE_KEY = `@club_photos_cache_${userKey}`;
  const ONBOARDING_KEY = `@onboarding_photos_cache_${userKey}`;

  const {
    // Approved Owner club-photos hooks
    myClubPhotos,
    isMyClubPhotosLoading,
    refetchMyClubPhotos,
    uploadMyClubPhoto,
    deleteMyClubPhoto,
    // Onboarding / Pending club-photos hooks (from OnBoarding5)
    clubPhotos,
    isClubPhotosLoading: isPendingPhotosLoading,
    refetchClubPhotos,
    uploadSingleClubPhoto,
    deleteClubPhoto,
    // Legacy pending hooks
    profileStatus,
  } = useUserDetail({ fetchPhotos: true });


  // Unified list of photos (server + instant optimistic local photos)
  const [localPhotos, setLocalPhotos] = useState<any[]>([]);
  // Expand / Collapse state (3 initially, up to 10 on Show More)
  const [showMore, setShowMore] = useState(false);

  // Modal State for Uploading a Single Photo with Description
  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [pickedPhoto, setPickedPhoto] = useState<{ uri: string; name: string; type: string } | null>(
    null
  );
  const [photoCaption, setPhotoCaption] = useState('');
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiResult, setAiResult] = useState<GymAreaAnalysisResult | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);

  const displayedCategories = React.useMemo(() => {
    if (showAllCategories) {
      return GYM_AREA_CATEGORIES;
    }
    const list = [...TOP_CATEGORIES];
    const candidate =
      photoCaption && (GYM_AREA_CATEGORIES as readonly string[]).includes(photoCaption)
        ? photoCaption
        : aiResult?.area && (GYM_AREA_CATEGORIES as readonly string[]).includes(aiResult.area)
        ? aiResult.area
        : null;

    if (candidate && !list.includes(candidate)) {
      list.unshift(candidate);
      if (list.length % 2 !== 0) list.pop();
    }
    return list;
  }, [showAllCategories, aiResult, photoCaption]);

  // Automatically classify gym area using Gemini Vision
  const runAiAnalysis = async (uri: string) => {
    setIsAnalyzingAi(true);
    setAiResult(null);
    try {
      const res = await analyzeGymImage(uri);
      setAiResult(res);
      if (res?.area && res.area !== 'Other') {
        setPhotoCaption(res.area);
      } else if (res) {
        Toast.show({
          type: 'info',
          text1: 'Select Area Caption 🏷️',
          text2: 'Could not auto-detect zone. Please pick a category below.',
          visibilityTime: 3000,
        });
      }
    } catch (e: any) {
      console.warn('AI Area Analysis error:', e?.message || e);
      Toast.show({
        type: 'info',
        text1: 'AI Scan Skipped',
        text2: 'Please select a quick category below or enter caption.',
        visibilityTime: 3000,
      });
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  // Normalize image URL robustly across all Strapi/Express/Cloudinary payload formats
  const normalizeUrl = (item: any): string => {
    if (!item) return '';

    const formatStringUrl = (str: string): string => {
      let clean = str.trim().replace(/\\/g, '/');
      if (!clean) return '';

      // Fix http -> https for backend domain to avoid cleartext HTTP block on Android
      if (clean.startsWith('http://backend.fitfob.com')) {
        clean = clean.replace('http://backend.fitfob.com', 'https://backend.fitfob.com');
      }

      if (
        !clean.startsWith('http://') &&
        !clean.startsWith('https://') &&
        !clean.startsWith('file://') &&
        !clean.startsWith('content://') &&
        !clean.startsWith('data:')
      ) {
        const apiBase = getApiBaseUrl();
        return `${apiBase.replace(/\/+$/, '')}/${clean.replace(/^\/+/, '')}`;
      }
      return clean;
    };

    if (typeof item === 'string') {
      return formatStringUrl(item);
    }

    const rawUrl =
      item?.url ||
      item?.fileUrl ||
      item?.uri ||
      item?.path ||
      item?.src ||
      item?.photoUrl ||
      item?.imageUrl ||
      item?.image_url ||
      item?.file_url ||
      item?.raw?.url ||
      item?.raw?.fileUrl ||
      item?.image?.url ||
      item?.image?.fileUrl ||
      (Array.isArray(item?.image) ? item.image[0]?.url || item.image[0]?.fileUrl : '') ||
      item?.photo?.url ||
      item?.photo?.fileUrl ||
      (Array.isArray(item?.photo) ? item.photo[0]?.url || item.photo[0]?.fileUrl : '') ||
      item?.file?.url ||
      item?.file?.fileUrl ||
      item?.images?.[0]?.url ||
      item?.images?.[0]?.fileUrl ||
      item?.attributes?.url ||
      item?.attributes?.fileUrl ||
      item?.attributes?.image?.data?.attributes?.url ||
      item?.attributes?.image?.data?.[0]?.attributes?.url ||
      item?.image?.data?.attributes?.url ||
      item?.image?.data?.[0]?.attributes?.url ||
      item?.formats?.medium?.url ||
      item?.formats?.small?.url ||
      item?.formats?.thumbnail?.url ||
      item?.image?.formats?.medium?.url ||
      item?.image?.formats?.small?.url ||
      item?.image?.formats?.thumbnail?.url ||
      (typeof item?.image === 'string' ? item.image : '') ||
      (typeof item?.photo === 'string' ? item.photo : '') ||
      '';

    if (!rawUrl || typeof rawUrl !== 'string') return '';
    return formatStringUrl(rawUrl);
  };

  // 1. Instant Cache Initialization from AsyncStorage on mount
  useEffect(() => {
    const loadCache = async () => {
      try {
        const saved = (await AsyncStorage.getItem(CACHE_KEY)) || (await AsyncStorage.getItem(ONBOARDING_KEY));
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const normalizedCached = parsed.map((item: any, idx: number) => {
              const cleanUrl = normalizeUrl(item?.url || item?.fileUrl || item?.raw || item);
              const caption =
                item?.imageInfo ||
                item?.description ||
                item?.caption ||
                item?.title ||
                item?.name ||
                '';
              return {
                ...item,
                id: item?.id || idx,
                documentId: String(item?.documentId || item?.id || idx),
                imageInfo: caption,
                url: cleanUrl || item?.url || item?.fileUrl || '',
                fileUrl: cleanUrl || item?.fileUrl || item?.url || '',
              };
            });
            setLocalPhotos((prev) => (prev.length === 0 ? normalizedCached : prev));
            if (normalizedCached.length > INITIAL_SLOTS_COUNT) {
              setShowMore(true);
            }
          }
        }
      } catch (e) { }
    };

    loadCache();
    refetchMyClubPhotos();
    refetchClubPhotos();
  }, [userKey]);

  // 2. Sync server photos whenever myClubPhotos or clubPhotos (onboarding) query changes
  useEffect(() => {
    const rawMy: any[] = Array.isArray(myClubPhotos) ? myClubPhotos : [];
    const rawPending: any[] = Array.isArray(clubPhotos?.photos)
      ? clubPhotos.photos
      : Array.isArray(clubPhotos?.data?.photos)
      ? clubPhotos.data.photos
      : Array.isArray(clubPhotos?.data)
      ? clubPhotos.data
      : Array.isArray(clubPhotos)
      ? clubPhotos
      : [];

    // Use approved club photos if present; fallback to onboarding/pending photos
    const raw: any[] = rawMy.length > 0 ? rawMy : rawPending;

    if (raw.length > 0) {
      const serverList = raw
        .map((item: any, idx: number) => {
          const docId = String(item?.documentId || item?.id || idx);
          const caption =
            item?.imageInfo ||
            item?.description ||
            item?.caption ||
            item?.title ||
            item?.name ||
            item?.attributes?.imageInfo ||
            item?.attributes?.caption ||
            '';
          const rawUrl = normalizeUrl(item);

          return {
            id: item?.id || idx,
            documentId: docId,
            imageInfo: caption,
            url: rawUrl,
            fileUrl: rawUrl,
            isUploading: false,
            raw: item,
          };
        })
        .filter((p: any) => !!p.url);

      if (serverList.length > 0) {
        setLocalPhotos((prev) => {
          const inFlight = prev.filter((p) => p.isUploading);
          const nonDuplicates = inFlight.filter(
            (u) => !serverList.some((s) => s.documentId === u.documentId)
          );
          // Sort by ascending id so first uploaded photo stays in slot #1
          const sortedServer = [...serverList].sort((a, b) => {
            const aId = typeof a.id === 'number' ? a.id : parseInt(a.id, 10) || 0;
            const bId = typeof b.id === 'number' ? b.id : parseInt(b.id, 10) || 0;
            return aId - bId;
          });
          // In-flight uploads stay at the end
          const combined = [...sortedServer, ...nonDuplicates];
          AsyncStorage.setItem(CACHE_KEY, JSON.stringify(combined)).catch(console.log);
          AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(combined)).catch(console.log);
          return combined;
        });

        // Auto-expand if user already has more than 3 photos saved
        if (serverList.length > INITIAL_SLOTS_COUNT) {
          setShowMore(true);
        }
      }
    }
  }, [myClubPhotos, clubPhotos, userKey]);

  // Pick Image from Gallery
  const pickFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Gallery permission is required to select photos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      setPickedPhoto({
        uri: asset.uri,
        name: asset.fileName || `club_photo_${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      });
      setPhotoCaption('');
      setAiResult(null);
      setUploadModalVisible(true);
      runAiAnalysis(asset.uri);
    }
  };

  // Capture Image with Camera
  const pickFromCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Camera permission is required to take photos.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      setPickedPhoto({
        uri: asset.uri,
        name: `club_photo_${Date.now()}.jpg`,
        type: 'image/jpeg',
      });
      setPhotoCaption('');
      setAiResult(null);
      setUploadModalVisible(true);
      runAiAnalysis(asset.uri);
    }
  };

  // Open Source Picker
  const handleSelectSource = () => {
    if (isUploading) {
      Toast.show({
        type: 'info',
        text1: 'Upload in progress ⏳',
        text2: 'Please wait for the current photo to finish uploading.',
        visibilityTime: 3000,
      });
      return;
    }

    if (localPhotos.length >= MAX_PHOTOS) {
      Alert.alert('Limit Reached', `You can upload up to ${MAX_PHOTOS} club photos.`);
      return;
    }

    Alert.alert('Upload Club Photo', 'Choose photo source:', [
      { text: 'Take Photo (Camera)', onPress: pickFromCamera },
      { text: 'Choose from Gallery', onPress: pickFromGallery },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Upload Single Photo with Instant Optimistic UI (0ms delay!)
  const handleUploadSinglePhoto = async () => {
    if (!pickedPhoto) {
      Alert.alert('Required', 'Please select a photo first.');
      return;
    }

    const trimmedCaption = photoCaption.trim();
    if (!trimmedCaption) {
      Alert.alert(
        'Description Required',
        'Please enter a description for this photo (e.g. Cardio Zone, Free Weights).'
      );
      return;
    }

    // 1. INSTANT OPTIMISTIC DISPLAY: Show photo in grid immediately!
    const tempId = `temp_${Date.now()}`;
    const photoToUpload = pickedPhoto;
    const tempItem = {
      id: tempId,
      documentId: tempId,
      imageInfo: trimmedCaption,
      url: photoToUpload.uri,
      isUploading: true,
    };

    setLocalPhotos((prev) => {
      const updated = [...prev, tempItem];
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(updated)).catch(console.log);
      AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(updated)).catch(console.log);
      return updated;
    });

    setUploadModalVisible(false);
    setPickedPhoto(null);
    setPhotoCaption('');
    setAiResult(null);
    setIsAnalyzingAi(false);

    // 2. RUN NETWORK UPLOAD IN BACKGROUND
    try {
      let res: any = null;
      try {
        res = await uploadMyClubPhoto.mutateAsync({
          file: photoToUpload,
          imageInfo: trimmedCaption,
        });
      } catch (uploadErr) {
        // Fallback to pending/onboarding upload endpoint if not yet approved
        res = await uploadSingleClubPhoto.mutateAsync({
          file: photoToUpload,
          imageInfo: trimmedCaption,
        });
      }

      // Response: { message, data: { id, documentId, imageInfo, fileUrl } }
      const serverPhoto = res?.data || res?.photo || res;
      const realDocId = String(serverPhoto?.documentId || serverPhoto?.id || tempId);
      const realUrl = normalizeUrl(serverPhoto) || photoToUpload.uri;

      // Smoothly update with real server data
      setLocalPhotos((prev) => {
        const updated = prev.map((item) =>
          item.documentId === tempId
            ? {
              id: serverPhoto?.id || item.id,
              documentId: realDocId,
              imageInfo: serverPhoto?.imageInfo || trimmedCaption,
              url: realUrl,
              fileUrl: realUrl,
              isUploading: false,
              raw: serverPhoto,
            }
            : item
        );
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify(updated)).catch(console.log);
        AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(updated)).catch(console.log);
        return updated;
      });

      refetchMyClubPhotos();
      refetchClubPhotos();
    } catch (e: any) {
      // If upload failed, remove temporary item and notify user
      setLocalPhotos((prev) => {
        const updated = prev.filter((item) => item.documentId !== tempId);
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify(updated)).catch(console.log);
        AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(updated)).catch(console.log);
        return updated;
      });
      Alert.alert(
        'Upload Failed',
        e?.response?.data?.message || 'Could not upload this photo. Please try again.'
      );
    }
  };

  // Delete an Uploaded Photo
  const handleDeletePhoto = (photo: any) => {
    Alert.alert(
      'Delete Club Photo',
      `Are you sure you want to delete "${photo.imageInfo || 'this photo'}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const targetDocId = String(photo.documentId || photo.id);
            setDeletingDocId(targetDocId);

            try {
              if (!targetDocId.startsWith('temp_')) {
                try {
                  // Delete by documentId via DELETE /api/club-photos/:documentId
                  await deleteMyClubPhoto.mutateAsync(targetDocId);
                } catch (delErr) {
                  // Fallback to onboarding / pending endpoint
                  await deleteClubPhoto.mutateAsync(targetDocId);
                }
              }
              // Remove from local state after server deletion completes
              setLocalPhotos((prev) => {
                const updated = prev.filter(
                  (p) => String(p.documentId) !== targetDocId && String(p.id) !== targetDocId
                );
                AsyncStorage.setItem(CACHE_KEY, JSON.stringify(updated)).catch(console.log);
                AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(updated)).catch(console.log);
                return updated;
              });
              refetchMyClubPhotos();
              refetchClubPhotos();
            } catch (e: any) {
              Alert.alert(
                'Delete Failed',
                e?.response?.data?.message || 'Could not delete this photo. Please try again.'
              );
            } finally {
              setDeletingDocId(null);
            }
          },
        },
      ]
    );
  };

  const isUploading = uploadMyClubPhoto.isPending || uploadSingleClubPhoto.isPending;
  const isClubPhotosLoading = isMyClubPhotosLoading || isPendingPhotosLoading;

  // Compute visible slots: 3 initially, expands to 10 on showMore
  const visibleSlotsCount = showMore ? MAX_PHOTOS : INITIAL_SLOTS_COUNT;
  const slots = Array.from({ length: visibleSlotsCount }, (_, idx) => localPhotos[idx] || null);

  return (
    <Container>
      {/* Top Navigation Header */}
      <View className="flex-row items-center justify-between gap-2 py-3 border-b border-slate-100 mb-2">
        <TouchableOpacity
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full bg-slate-100/80 shrink-0"
          activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={22} color="#1E293B" />
        </TouchableOpacity>
        <Text className="flex-1 text-center font-bold text-[18px] text-slate-800" numberOfLines={1}>
          Club Photos
        </Text>
        <View className="flex-row items-center rounded-full bg-rose-50 px-3 py-1 border border-rose-100 shrink-0">
          <Ionicons name="images" size={13} color="#F6163C" />
          <Text className="ml-1 text-xs font-bold text-[#F6163C]">
            {localPhotos.length} / {MAX_PHOTOS}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 2 }}>
        {/* Title & Description */}
        <View className="mt-2 mb-5">
          <Text className="font-bold text-[24px] text-slate-900">Facility & Gym Photos</Text>
          <Text className="mt-1 text-sm text-slate-500 font-medium">
            Upload clear photos with captions so members know what equipment and facilities to expect.
          </Text>
        </View>

        {/* Initial Loading Indicator */}
        {isClubPhotosLoading && localPhotos.length === 0 && (
          <View className="items-center py-8">
            <ActivityIndicator size="small" color="#F6163C" />
            <Text className="mt-2 text-xs font-medium text-slate-400">
              Loading club photos...
            </Text>
          </View>
        )}

        {/* 3 Boxes Initially (Expands to 10 on Show More) */}
        <View className="flex-row flex-wrap justify-between">
          {slots.map((photo, index) => {
            const isHero = index === 0;
            const isDeletingThis =
              photo &&
              (deletingDocId === String(photo.documentId) || deletingDocId === String(photo.id));

            if (photo) {
              // Filled Photo Card
              const imageUri = normalizeUrl(photo.url || photo.fileUrl || photo.raw || photo);

              return (
                <View
                  key={photo.documentId || index}
                  style={{
                    shadowColor: '#0F172A',
                    shadowOpacity: 0.06,
                    shadowOffset: { width: 0, height: 3 },
                    shadowRadius: 8,
                    elevation: 2,
                  }}
                  className={`mb-3.5 ${
                    isHero ? 'w-full rounded-3xl' : 'w-[48.2%] rounded-2xl'
                  } overflow-hidden border border-slate-200/90 bg-white`}>
                  {/* Image Box */}
                  <View
                    className={`${
                      isHero ? 'h-48' : 'h-32'
                    } w-full overflow-hidden bg-slate-100 relative`}>
                    {imageUri ? (
                      <Image
                        source={{ uri: imageUri }}
                        style={{ width: '100%', height: '100%' }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="flex-1 items-center justify-center bg-slate-100">
                        <Ionicons name="image-outline" size={30} color="#94A3B8" />
                      </View>
                    )}

                    {/* Top Left Slot Badge */}
                    <View
                      style={{ maxWidth: '72%' }}
                      className="absolute left-2.5 top-2.5 flex-row items-center rounded-full bg-slate-900/75 px-2.5 py-1">
                      {isHero && (
                        <Ionicons
                          name="star"
                          size={10}
                          color="#FBBF24"
                          style={{ marginRight: 4 }}
                        />
                      )}
                      <Text numberOfLines={1} className="text-[10px] font-bold text-white">
                        {isHero ? 'Cover Photo' : `Photo #${index + 1}`}
                      </Text>
                    </View>

                    {/* Top Right Status / Crisp White Delete Button */}
                    {photo.isUploading ? (
                      <View className="absolute right-2.5 top-2.5 flex-row items-center rounded-full bg-slate-900/80 px-2.5 py-1">
                        <ActivityIndicator
                          size="small"
                          color="#FFF"
                          style={{ transform: [{ scale: 0.65 }] }}
                        />
                        <Text className="text-[10px] font-bold text-white ml-1">Saving</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        onPress={() => handleDeletePhoto(photo)}
                        disabled={isDeletingThis}
                        activeOpacity={0.8}
                        style={{
                          shadowColor: '#000',
                          shadowOpacity: 0.15,
                          shadowOffset: { width: 0, height: 2 },
                          shadowRadius: 4,
                          elevation: 3,
                        }}
                        className="absolute right-2.5 top-2.5 h-8 w-8 items-center justify-center rounded-full bg-white/95">
                        {isDeletingThis ? (
                          <ActivityIndicator size="small" color="#F6163C" />
                        ) : (
                          <Ionicons name="trash-outline" size={15} color="#F6163C" />
                        )}
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Caption Display Bar */}
                  <View className="flex-row items-center justify-between border-t border-slate-100 bg-white px-3 py-2.5">
                    <View className="flex-row items-center flex-1 mr-1.5">
                      <View className="h-6 w-6 items-center justify-center rounded-lg bg-rose-50 mr-2 shrink-0">
                        <Ionicons name="location-outline" size={13} color="#F6163C" />
                      </View>
                      <Text
                        className="flex-1 text-xs font-bold text-slate-800"
                        numberOfLines={1}>
                        {photo.imageInfo || 'Gym Facility'}
                      </Text>
                    </View>
                    <Ionicons name="checkmark-circle" size={15} color="#10B981" />
                  </View>
                </View>
              );
            }

            // Empty Slot Card (Hero Cover vs Compact 2-Column Grid)
            if (isHero) {
              return (
                <TouchableOpacity
                  key={`empty_slot_${index}`}
                  onPress={handleSelectSource}
                  activeOpacity={0.75}
                  className="mb-3.5 w-full overflow-hidden rounded-3xl border-2 border-dashed border-rose-300">
                  <LinearGradient
                    colors={['#FFF5F7', '#FFFFFF']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    className="h-44 items-center justify-center px-4">
                    <View className="mb-2.5 h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 border border-rose-200">
                      <Ionicons name="camera" size={24} color="#F6163C" />
                    </View>
                    <Text className="font-bold text-[15px] text-slate-900">
                      Add Cover Photo
                    </Text>
                    <Text className="mt-0.5 text-xs text-slate-500 font-medium text-center">
                      Tap to upload your gym&apos;s main photo
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              );
            }

            return (
              <TouchableOpacity
                key={`empty_slot_${index}`}
                onPress={handleSelectSource}
                activeOpacity={0.75}
                className="mb-3.5 w-[48.2%] h-36 justify-between rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-[11px] font-bold text-slate-400">#{index + 1}</Text>
                  <View className="rounded-full bg-rose-50 px-2 py-0.5">
                    <Text className="text-[9.5px] font-bold text-[#F6163C]">Photo</Text>
                  </View>
                </View>

                <View className="items-center justify-center my-auto">
                  <View className="h-10 w-10 items-center justify-center rounded-xl mb-1.5 bg-white border border-slate-200/80">
                    <Ionicons name="add" size={22} color="#F6163C" />
                  </View>
                  <Text className="font-bold text-xs text-center text-slate-800">Add Photo</Text>
                  <Text className="mt-0.5 text-[10px] text-slate-400 text-center">
                    With area caption
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Show More / Show Less Toggle Button */}
        {!showMore ? (
          <TouchableOpacity
            onPress={() => setShowMore(true)}
            activeOpacity={0.85}
            style={{
              marginTop: 6,
              marginBottom: 16,
              borderRadius: 20,
              borderWidth: 1.5,
              borderColor: '#FECDD3',
              backgroundColor: '#FFF5F6',
              shadowColor: '#F6163C',
              shadowOpacity: 0.08,
              shadowOffset: { width: 0, height: 3 },
              shadowRadius: 6,
              elevation: 2,
              overflow: 'hidden',
            }}>
            <LinearGradient
              colors={['#FFF5F6', '#FFE8EC']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 16,
                paddingVertical: 14,
                minHeight: 68,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    backgroundColor: '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: '#FECDD3',
                    shadowColor: '#000',
                    shadowOpacity: 0.05,
                    shadowOffset: { width: 0, height: 2 },
                    shadowRadius: 4,
                    elevation: 1,
                  }}>
                  <Ionicons name="images" size={22} color="#F6163C" />
                </View>
                <View style={{ marginLeft: 12, flex: 1, justifyContent: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#1E293B' }}>
                      Show More Photo Slots
                    </Text>
                    <View
                      style={{
                        borderRadius: 999,
                        backgroundColor: '#F6163C',
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 }}>
                        +{MAX_PHOTOS - INITIAL_SLOTS_COUNT} SLOTS
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 11, color: '#64748B', marginTop: 3 }}>
                    Expand to upload up to {MAX_PHOTOS} facility photos
                  </Text>
                </View>
              </View>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: '#FECDD3',
                }}>
                <Ionicons name="chevron-down" size={16} color="#F6163C" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => setShowMore(false)}
            activeOpacity={0.8}
            style={{
              marginTop: 4,
              marginBottom: 16,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#E2E8F0',
              backgroundColor: '#F8FAFC',
              paddingVertical: 12,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="chevron-up-circle-outline" size={18} color="#64748B" />
            <Text style={{ marginLeft: 8, fontSize: 12, fontWeight: '700', color: '#475569' }}>
              Collapse Extra Slots (Show First {INITIAL_SLOTS_COUNT})
            </Text>
          </TouchableOpacity>
        )}

        {/* Photography Tips */}
        <View className="mt-4 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-4">
          <View className="flex-row items-center mb-2.5">
            <Ionicons name="bulb-outline" size={18} color="#F59E0B" />
            <Text className="ml-1.5 font-bold text-sm text-slate-800">Tips for Great Photos</Text>
          </View>
          <View className="gap-y-1.5">
            <View className="flex-row items-start">
              <Text className="mr-2 text-slate-400">•</Text>
              <Text className="flex-1 text-xs text-slate-500">
                Upload up to 10 photos showcasing your gym facilities, machines, and zones.
              </Text>
            </View>
            <View className="flex-row items-start">
              <Text className="mr-2 text-slate-400">•</Text>
              <Text className="flex-1 text-xs text-slate-500">
                Add descriptive captions like "Cardio Zone", "Free Weights", "Steam Room".
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* UPLOAD MODAL (Single Photo + Caption) */}
      <Modal
        visible={uploadModalVisible}
        transparent={true}
        animationType="slide"
        presentationStyle="overFullScreen"
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
        onRequestClose={() => {
          if (!isUploading) setUploadModalVisible(false);
        }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-black/60">
          <View
            className="rounded-t-[32px] bg-white px-6 pt-6 max-h-[92%]"
            style={{ paddingBottom: 0 }}>
            {/* Modal Header */}
            <View className="flex-row items-center justify-between pb-4 border-b border-slate-100">
              <View>
                <Text className="font-bold text-lg text-slate-900">Upload Club Photo</Text>
                <Text className="text-xs text-slate-400">Add a caption for this facility</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (!isUploading) {
                    setUploadModalVisible(false);
                    setPickedPhoto(null);
                    setPhotoCaption('');
                    setAiResult(null);
                    setIsAnalyzingAi(false);
                  }
                }}
                disabled={isUploading}
                className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} className="mt-4">
              {/* Image Preview Box */}
              {pickedPhoto?.uri && (
                <View className="h-44 w-full overflow-hidden rounded-2xl bg-slate-100 relative mb-4">
                  <Image
                    source={{ uri: pickedPhoto.uri }}
                    className="h-full w-full"
                    resizeMode="cover"
                  />
                  <TouchableOpacity
                    onPress={handleSelectSource}
                    disabled={isUploading}
                    className="absolute bottom-2 right-2 flex-row items-center rounded-full bg-black/70 px-3 py-1.5">
                    <Ionicons name="camera-reverse" size={14} color="white" />
                    <Text className="ml-1 text-[11px] font-bold text-white">Change</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* AI Detection Loading Banner */}
              {isAnalyzingAi && (
                <View className="mb-4 flex-row items-center rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
                  <ActivityIndicator size="small" color="#F6163C" />
                  <View className="ml-3 flex-1">
                    <Text className="text-xs font-bold text-rose-800">
                      Analyzing gym area with AI...
                    </Text>
                    <Text className="text-[11px] text-rose-600 mt-0.5">
                      Identifying equipment & specific facility zone
                    </Text>
                  </View>
                </View>
              )}

              {/* AI Detection Result Card */}
              {!isAnalyzingAi && aiResult && (
                <View className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5">
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="h-6 w-6 items-center justify-center rounded-full bg-emerald-100 mr-2">
                        <Ionicons name="sparkles" size={13} color="#059669" />
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-center flex-wrap gap-1.5">
                          <Text className="text-xs font-bold text-emerald-950">
                            {aiResult.area}
                          </Text>
                          <View className="rounded-full bg-emerald-200/80 px-2 py-0.5">
                            <Text className="text-[10px] font-bold text-emerald-800">
                              {Math.round(aiResult.confidence * 100)}% match
                            </Text>
                          </View>
                        </View>
                        {aiResult.reason ? (
                          <Text className="text-[11px] text-emerald-700 mt-1 leading-4">
                            {aiResult.reason}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    {photoCaption !== aiResult.area && (
                      <TouchableOpacity
                        onPress={() => setPhotoCaption(aiResult.area)}
                        disabled={isUploading}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5">
                        <Text className="text-xs font-bold text-white">Apply</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}

              {/* Caption Input */}
              <View className="mb-3">
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-xs font-bold text-slate-700">
                    Facility Area / Caption <Text className="text-rose-500">*</Text>
                  </Text>
                  {pickedPhoto?.uri && !isAnalyzingAi && (
                    <TouchableOpacity
                      onPress={() => runAiAnalysis(pickedPhoto.uri)}
                      disabled={isUploading}
                      className="flex-row items-center">
                      <Ionicons name="sparkles" size={12} color="#F6163C" />
                      <Text className="ml-1 text-[11px] font-bold text-[#F6163C]">
                        Re-scan with AI
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View className="flex-row items-center rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3">
                  <Ionicons name="create-outline" size={18} color="#F6163C" />
                  <TextInput
                    value={photoCaption}
                    onChangeText={setPhotoCaption}
                    placeholder="e.g. Cardio Area, Free Weights Area"
                    placeholderTextColor="#94A3B8"
                    maxLength={60}
                    editable={!isUploading}
                    className="ml-2.5 flex-1 font-semibold text-sm text-slate-900 p-0"
                  />
                  {photoCaption ? (
                    <TouchableOpacity onPress={() => setPhotoCaption('')} disabled={isUploading}>
                      <Ionicons name="close-circle" size={16} color="#94A3B8" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {/* Quick Categories Section */}
              <View className="mb-5">
                <View className="flex-row items-center justify-between mb-2.5">
                  <Text className="text-xs font-bold text-slate-800">Quick Categories</Text>
                  <Text className="text-[11px] font-medium text-slate-400">Tap to select</Text>
                </View>

                <View className="flex-row flex-wrap justify-between gap-y-2">
                  {displayedCategories.map((tag) => {
                    const isSelected = photoCaption.toLowerCase() === tag.toLowerCase();
                    const isAiSuggested = aiResult?.area?.toLowerCase() === tag.toLowerCase();
                    const iconName = CATEGORY_ICONS[tag] || 'fitness-outline';

                    return (
                      <TouchableOpacity
                        key={tag}
                        onPress={() => setPhotoCaption(tag)}
                        disabled={isUploading}
                        activeOpacity={0.7}
                        className={`w-[48.5%] min-h-[48px] flex-row items-center justify-between p-2.5 rounded-xl border ${
                          isSelected
                            ? 'bg-rose-50/90 border-[#F6163C]'
                            : isAiSuggested
                            ? 'bg-emerald-50/90 border-emerald-300'
                            : 'bg-slate-50 border-slate-200/70'
                        }`}>
                        <View className="flex-row items-center flex-1 mr-1">
                          <View
                            className={`h-7 w-7 items-center justify-center rounded-lg mr-2 shrink-0 ${
                              isSelected
                                ? 'bg-[#F6163C]'
                                : isAiSuggested
                                ? 'bg-emerald-500'
                                : 'bg-white border border-slate-200/80'
                            }`}>
                            <Ionicons
                              name={iconName}
                              size={14}
                              color={isSelected || isAiSuggested ? '#FFFFFF' : '#64748B'}
                            />
                          </View>
                          <Text
                            numberOfLines={2}
                            className={`text-[11.5px] leading-4 flex-1 ${
                              isSelected
                                ? 'text-[#F6163C] font-bold'
                                : isAiSuggested
                                ? 'text-emerald-900 font-bold'
                                : 'text-slate-700 font-medium'
                            }`}>
                            {tag}
                          </Text>
                        </View>

                        {isSelected ? (
                          <Ionicons name="checkmark-circle" size={16} color="#F6163C" />
                        ) : isAiSuggested ? (
                          <Ionicons name="sparkles" size={13} color="#059669" />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Show More / Show Less Toggle Button */}
                <TouchableOpacity
                  onPress={() => setShowAllCategories((prev) => !prev)}
                  activeOpacity={0.7}
                  className="mt-2.5 flex-row items-center justify-center py-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <Ionicons
                    name={showAllCategories ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color="#475569"
                  />
                  <Text className="ml-1.5 text-xs font-semibold text-slate-700">
                    {showAllCategories
                      ? 'Show Fewer Categories'
                      : `View All Categories (${GYM_AREA_CATEGORIES.length})`}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Upload Button */}
              <TouchableOpacity
                onPress={handleUploadSinglePhoto}
                disabled={!photoCaption.trim() || isUploading}
                activeOpacity={0.8}
                className={`h-14 w-full flex-row items-center justify-center rounded-2xl ${!photoCaption.trim() || isUploading ? 'bg-slate-300' : 'bg-[#F6163C]'
                  }`}>
                {isUploading ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <View className="flex-row items-center">
                    <Ionicons name="cloud-upload" size={18} color="white" />
                    <Text className="ml-2 font-bold text-[15px] text-white">
                      Upload Club Photo
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </ScrollView>
            <BottomSafeSpacer extraBottom={20} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Container>
  );
};

export default ClubPhotosScreen;