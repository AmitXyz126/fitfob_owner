import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing, Platform, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Container } from '@/components/Container';
import { useAuthStore } from '@/store/useAuthStore';
import { useUserDetail, useClubOwnerMe } from '@/hooks/useUserDetail';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CONFETTI_COUNT = 36;
const GYM_ICONS = [
  { lib: 'mci', name: 'dumbbell' },
  { lib: 'ion', name: 'barbell' },
  { lib: 'mci', name: 'kettlebell' },
  { lib: 'mci', name: 'arm-flex' },
  { lib: 'mci', name: 'weight' },
  { lib: 'mci', name: 'weight-lifter' },
  { lib: 'ion', name: 'trophy' },
  { lib: 'ion', name: 'flame' },
  { lib: 'ion', name: 'medal' },
  { lib: 'mci', name: 'heart-flash' },
] as const;

const GYM_COLORS = ['#F6163C', '#FF2A4D', '#D90429', '#FF6B00', '#FFD700', '#E11D48', '#FF4D6D', '#3B82F6'];

interface GymParticle {
  id: number;
  iconLib: 'mci' | 'ion';
  iconName: string;
  color: string;
  size: number;
  position: Animated.ValueXY;
  rotation: Animated.Value;
  opacity: Animated.Value;
}

const createParticles = (): GymParticle[] => {
  return Array.from({ length: CONFETTI_COUNT }).map((_, index) => {
    const iconDef = GYM_ICONS[index % GYM_ICONS.length];
    return {
      id: index,
      iconLib: iconDef.lib,
      iconName: iconDef.name,
      color: GYM_COLORS[index % GYM_COLORS.length],
      size: Math.floor(Math.random() * 10 + 20), // 20px to 30px
      position: new Animated.ValueXY({ x: 0, y: 0 }),
      rotation: new Animated.Value(0),
      opacity: new Animated.Value(1),
    };
  });
};

export default function VerificationStatusScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { profileStatus } = useUserDetail();
  const { data: myOwnerData, refetch: refetchOwner } = useClubOwnerMe();
  const [cachedOwnerId, setCachedOwnerId] = useState<string | null>(null);

  React.useEffect(() => {
    refetchOwner?.();
    AsyncStorage.getItem('club_owner_me').then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          const cid = parsed?.clubId || parsed?.club_id || parsed?.id;
          if (cid) setCachedOwnerId(String(cid));
        } catch (e) {}
      }
    });
  }, []);

  // 3D badge flip + choreographed page entrance animations
  const [badgeScale] = useState(() => new Animated.Value(0.25));
  const [badgeRotate] = useState(() => new Animated.Value(0));
  const [badgeOpacity] = useState(() => new Animated.Value(0));
  const [badgeFloat] = useState(() => new Animated.Value(0));
  const [textAnim] = useState(() => new Animated.Value(0));
  const [cardAnim] = useState(() => new Animated.Value(0));
  const [btnAnim] = useState(() => new Animated.Value(0));

  // Gym assets particles
  const [particles] = useState<GymParticle[]>(createParticles);

  const triggerBlast = useCallback(() => {
    particles.forEach((p) => {
      p.position.setValue({ x: 0, y: 0 });
      p.rotation.setValue(0);
      p.opacity.setValue(1);
    });

    const blastAnimations = particles.map((p) => {
      const blastX = (Math.random() - 0.5) * 360; // shoot sideways
      const blastY = -120 - Math.random() * 180;  // shoot upwards
      const fallX = blastX + (Math.random() - 0.5) * 100; // drift sideways
      const fallY = 600; // fall past bottom of screen
      const fallDuration = 2000 + Math.random() * 1200;

      return Animated.sequence([
        Animated.delay(450 + Math.random() * 100), // staggered timing
        // Blast up
        Animated.parallel([
          Animated.timing(p.position, {
            toValue: { x: blastX, y: blastY },
            duration: 600,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(p.rotation, {
            toValue: 360 + Math.random() * 360,
            duration: 600,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        // Gravity Fall
        Animated.parallel([
          Animated.timing(p.position, {
            toValue: { x: fallX, y: fallY },
            duration: fallDuration,
            easing: Easing.in(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(p.rotation, {
            toValue: 1080 + Math.random() * 1080,
            duration: fallDuration,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(p.opacity, {
            toValue: 0,
            duration: fallDuration * 0.9,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ]),
      ]);
    });

    Animated.parallel(blastAnimations).start();
  }, [particles]);

  const playBadgeFlip = useCallback(() => {
    badgeScale.setValue(0.25);
    badgeRotate.setValue(0);
    badgeOpacity.setValue(0);

    Animated.parallel([
      Animated.timing(badgeOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.spring(badgeScale, {
        toValue: 1,
        tension: 44,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.timing(badgeRotate, {
        toValue: 1,
        duration: 880,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      }),
    ]).start();
  }, [badgeOpacity, badgeRotate, badgeScale]);

  React.useEffect(() => {
    textAnim.setValue(0);
    cardAnim.setValue(0);
    btnAnim.setValue(0);

    // 1. Full 3D flip entrance for the verified emblem
    playBadgeFlip();

    // 2. Staggered reveal across the rest of the page
    Animated.stagger(120, [
      Animated.delay(140),
      Animated.spring(textAnim, {
        toValue: 1,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.spring(cardAnim, {
        toValue: 1,
        tension: 48,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.spring(btnAnim, {
        toValue: 1,
        tension: 52,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // 3. Gentle continuous 3D float loop
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(badgeFloat, {
          toValue: -5,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(badgeFloat, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();

    // 4. Trigger Gym Assets Celebration Blast
    triggerBlast();

    return () => {
      floatLoop.stop();
    };
  }, [badgeFloat, btnAnim, cardAnim, playBadgeFlip, textAnim, triggerBlast]);

  const badgeRotateY = badgeRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });

  const textTranslateY = textAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 0],
  });

  const cardRotateX = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['22deg', '0deg'],
  });

  const cardTranslateY = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [26, 0],
  });

  const cardScale = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });

  const btnTranslateY = btnAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [22, 0],
  });

  // Resolve Verified ID from all dynamic sources
  const rawOwnerId =
    user?.clubOwnerDetail?.clubId ||
    myOwnerData?.clubId ||
    myOwnerData?.club_id ||
    cachedOwnerId ||
    user?.clubOwnerDetail?.id ||
    myOwnerData?.id ||
    profileStatus?.clubOwnerDetail?.clubId ||
    profileStatus?.clubId ||
    profileStatus?.pendingClubOwnerId ||
    profileStatus?.id;

  const ownerId = rawOwnerId
    ? String(rawOwnerId)
    : (user?.id ? `FIT-${String(user.id).padStart(4, '0')}` : 'FIT-0001');

  const ownerEmail =
    user?.email ||
    myOwnerData?.email ||
    profileStatus?.email ||
    'owner@fitfob.com';

  return (
    <Container safeBottom={false}>
      {/* Gym Assets Confetti Blast Overlay */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none" className="z-50 items-center justify-center">
        {particles.map((p) => {
          const spin = p.rotation.interpolate({
            inputRange: [0, 360],
            outputRange: ['0deg', '360deg'],
          });

          return (
            <Animated.View
              key={p.id}
              style={{
                position: 'absolute',
                transform: [
                  { translateX: p.position.x },
                  { translateY: p.position.y },
                  { rotate: spin },
                ],
                opacity: p.opacity,
              }}
            >
              {p.iconLib === 'mci' ? (
                <MaterialCommunityIcons name={p.iconName as any} size={p.size} color={p.color} />
              ) : (
                <Ionicons name={p.iconName as any} size={p.size} color={p.color} />
              )}
            </Animated.View>
          );
        })}
      </View>

      {/* Header */}
      <View className="flex-row items-center justify-between py-3 mb-2">
        <TouchableOpacity
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full active:bg-gray-100"
        >
          <Ionicons name="chevron-back" size={24} color="#1C1C1C" />
        </TouchableOpacity>

        <Text className="font-sans font-bold text-[18px] text-[#1C1C1C] text-center flex-1 mr-10">
          Verification Status
        </Text>
      </View>

      {/* Main Content */}
      <View className="flex-1 px-1 mt-2">
        {/* 3D Gym Verified Emblem Wrapper */}
        <View className="items-center mb-5">
          {/* Animated 3D Gym Verified Badge (Tap to replay 3D flip + burst) */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              playBadgeFlip();
              triggerBlast();
            }}
            style={{ width: 220, height: 204, alignItems: 'center', justifyContent: 'center' }}
            className="mb-1"
          >
            <Animated.View
              style={{
                width: 220,
                height: 204,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: badgeOpacity,
                transform: [
                  { perspective: 1000 },
                  { translateY: badgeFloat },
                  { rotateY: badgeRotateY },
                  { scale: badgeScale },
                ],
              }}
            >
              <Image
                source={require('@/assets/images/verification_verified_3d.jpg')}
                style={{ width: 216, height: 200 }}
                resizeMode="contain"
              />
            </Animated.View>
          </TouchableOpacity>

          {/* Title & Message */}
          <Animated.View
            style={{
              alignItems: 'center',
              width: '100%',
              opacity: textAnim,
              transform: [{ translateY: textTranslateY }],
            }}
          >
            <Text className="font-sans font-extrabold text-[20px] text-[#1C1C1C] text-center">
              Your Account is Verified!
            </Text>

            {/* Informative message */}
            <Text className="mt-3.5 text-center font-sans text-[12px] font-normal leading-[18px] text-slate-400 max-w-[85%]">
              Thank you for completing your verification. Your business documents and club details have been approved. You now have full access to manage memberships, payouts, and edit club preferences.
            </Text>
          </Animated.View>
        </View>

        {/* Detail Parameters Card (3D tilt-in entrance) */}
        <Animated.View
          style={{
            opacity: cardAnim,
            transform: [
              { perspective: 1000 },
              { translateY: cardTranslateY },
              { rotateX: cardRotateX },
              { scale: cardScale },
            ],
          }}
          className="w-full rounded-[12px] border border-[#E2E8F0] bg-white p-5"
        >
          <View className="flex-row justify-between py-3 border-b border-slate-100">
            <Text className="font-sans font-medium text-slate-400 text-[13px]">Verified ID</Text>
            <Text className="font-sans font-bold text-[#1C1C1C] text-[13px]">{ownerId}</Text>
          </View>
          <View className="flex-row justify-between py-3">
            <Text className="font-sans font-medium text-slate-400 text-[13px]">Registered Email</Text>
            <Text className="font-sans font-bold text-[#1C1C1C] text-[13px]">{ownerEmail}</Text>
          </View>
        </Animated.View>
      </View>

      {/* Done Button */}
      <Animated.View
        style={{
          bottom: Math.max(insets.bottom + 8, Platform.OS === 'android' ? 20 : 16),
          opacity: btnAnim,
          transform: [{ translateY: btnTranslateY }],
        }}
        className="absolute left-4 right-4 bg-white py-2">
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.8}
          className="flex-row items-center justify-center rounded-2xl bg-[#F6163C] py-4 shadow-md"
        >
          <Ionicons name="checkmark" size={20} color="#FFF" />
          <Text className="font-sans font-bold text-[16px] text-white ml-1">
            Done
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </Container>
  );
}
