import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/utility/queryClient';
import { SplashScreen, Stack, ErrorBoundaryProps, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import Toast, { BaseToast, ErrorToast, InfoToast, ToastConfig } from 'react-native-toast-message';
import '../global.css';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuthStore } from '@/store/useAuthStore';
import { useEnvStore } from '@/store/useEnvStore';
import {
  registerDeviceTokenWithBackend,
  setupNotificationListeners,
} from '@/services/notificationService';
import {
  consumePendingOwnerNotificationTarget,
  queueOwnerNotificationTarget,
  resolveOwnerNotificationTarget,
  subscribePendingOwnerNotificationTarget,
} from '@/services/notificationNavigation';

// Keep the splash screen visible while loading fonts and assets to avoid white screen flash
SplashScreen.preventAutoHideAsync().catch(() => { });

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#FFFFFF' }}>
        <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#0F172A', marginBottom: 8 }}>
          Something went wrong
        </Text>
        <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', marginBottom: 24, lineHeight: 18 }}>
          {error?.message || 'An unexpected error occurred.'}
        </Text>
        <TouchableOpacity
          onPress={retry}
          style={{ backgroundColor: '#F6163C', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 14 }}>
          <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 }}>Try Again</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaProvider>
  );
}

const toastConfig: ToastConfig = {
  success: (props) => (
    <BaseToast
      {...props}
      text1NumberOfLines={2}
      text2NumberOfLines={3}
      style={{ borderLeftColor: '#28a745', height: 'auto', minHeight: 60, paddingVertical: 8, zIndex: 9999999 }}
      text1Style={{ fontSize: 13, fontWeight: '700' }}
      text2Style={{ fontSize: 12, color: '#475569', lineHeight: 16 }}
    />
  ),
  error: (props) => (
    <ErrorToast
      {...props}
      text1NumberOfLines={2}
      text2NumberOfLines={3}
      style={{ borderLeftColor: '#FE6301', height: 'auto', minHeight: 60, paddingVertical: 8, zIndex: 9999999 }}
      text1Style={{ fontSize: 13, fontWeight: '700' }}
      text2Style={{ fontSize: 12, color: '#475569', lineHeight: 16 }}
    />
  ),
  info: (props) => (
    <InfoToast
      {...props}
      text1NumberOfLines={2}
      text2NumberOfLines={3}
      style={{ borderLeftColor: '#87CEFA', height: 'auto', minHeight: 60, paddingVertical: 8, zIndex: 9999999 }}
      text1Style={{ fontSize: 13, fontWeight: '700' }}
      text2Style={{ fontSize: 12, color: '#475569', lineHeight: 16 }}
    />
  ),
};

export default function Layout() {
  const router = useRouter();
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();

  const [loaded] = useFonts({
    'PlusJakartaSans-Regular': require('../assets/fonts/PlusJakartaSans-Regular.ttf'),
    'PlusJakartaSans-Medium': require('../assets/fonts/PlusJakartaSans-Medium.ttf'),
    'PlusJakartaSans-SemiBold': require('../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    'PlusJakartaSans-Bold': require('../assets/fonts/PlusJakartaSans-Bold.ttf'),
  });

  const user = useAuthStore((state) => state.user);
  const isEnvInitialized = useEnvStore((state) => state.isEnvInitialized);
  const initializeEnv = useEnvStore((state) => state.initializeEnv);
  const [pendingNotifTick, setPendingNotifTick] = useState(0);

  useEffect(() => {
    initializeEnv();
  }, [initializeEnv]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync().catch(() => { });
    }
  }, [loaded]);

  // Setup push notification listeners (foreground alerts, taps, killed state, token refresh)
  useEffect(() => {
    const unsubPending = subscribePendingOwnerNotificationTarget(() => {
      setPendingNotifTick((n) => n + 1);
    });

    const invalidateOwnerQueries = () => {
      queryClient.invalidateQueries({ queryKey: ['today-checkins'] });
      queryClient.invalidateQueries({ queryKey: ['trial-settings'] });
      queryClient.invalidateQueries({ queryKey: ['trial-guests'] });
      queryClient.invalidateQueries({ queryKey: ['payout-summary'] });
      queryClient.invalidateQueries({ queryKey: ['payout-transactions'] });
    };

    const unsubscribe = setupNotificationListeners(
      (notification) => {
        console.log('🔔 Foreground push notification received:', notification);
        invalidateOwnerQueries();
      },
      (response) => {
        console.log('📲 Push notification tapped by user:', response);
        invalidateOwnerQueries();
        const target = resolveOwnerNotificationTarget(response);
        queueOwnerNotificationTarget(target);
      }
    );

    return () => {
      unsubPending();
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  useEffect(() => {
    const authToken = user?.token || user?.jwt;
    if (!loaded || !isEnvInitialized || !rootNavigationState?.key || !authToken) {
      return;
    }

    const firstSegment = segments[0];
    if (!firstSegment || firstSegment === 'splash') {
      return;
    }

    const target = consumePendingOwnerNotificationTarget();
    if (target) {
      router.push({
        pathname: target.pathname as any,
        params: target.params,
      });
    }
  }, [
    loaded,
    isEnvInitialized,
    rootNavigationState?.key,
    user?.token,
    user?.jwt,
    segments,
    pendingNotifTick,
    router,
  ]);

  // Automatically register device token with FitFob backend once user is authenticated
  useEffect(() => {
    const authToken = user?.token || user?.jwt;
    if (authToken) {
      registerDeviceTokenWithBackend().catch((e) => {
        console.warn('⚠️ Push notification device token registration warning:', e);
      });
    }
  }, [user?.token, user?.jwt]);

  if (!loaded || !isEnvInitialized) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" animated />
      <QueryClientProvider client={queryClient}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" options={{ gestureEnabled: false }} />
          <Stack.Screen name="splash" options={{ gestureEnabled: false }} />
          <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
          <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
          <Stack.Screen name="onBoardingScreen/OnBoardingStep" options={{ gestureEnabled: false }} />
          <Stack.Screen name="ReviewStatusScreen" options={{ gestureEnabled: false }} />
          <Stack.Screen name="RejectRequestScreen" options={{ gestureEnabled: false }} />
          <Stack.Screen name="clubProfile" />
          <Stack.Screen name="ClubPhotosScreen" />
          <Stack.Screen name="ManageBankScreen" />
          <Stack.Screen name="addBankAccount" />
          <Stack.Screen name="bankSummary" />
          <Stack.Screen name="payoutHistory" />
          <Stack.Screen name="checkin-list" />
          <Stack.Screen name="notification" />
          <Stack.Screen name="chat" />
          <Stack.Screen name="documents" />
          <Stack.Screen name="clubAmenities" />
          <Stack.Screen name="verificationStatus" />
          <Stack.Screen name="clubTimings" />
          <Stack.Screen name="holidays" />
          <Stack.Screen name="MembershipPlansScreen" />
          <Stack.Screen name="gym-contracts" />
          <Stack.Screen name="members" />
          <Stack.Screen name="offline-members" />
          <Stack.Screen name="member-details" />
          <Stack.Screen name="TrialManagerScreen" />
          <Stack.Screen name="TrialGuestsScreen" />
        </Stack>
        <Toast config={toastConfig} />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

