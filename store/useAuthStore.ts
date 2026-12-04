import { storageAPI } from '@/utility/storage';
import { queryClient } from '@/utility/queryClient';
import { useCheckinStore } from '@/store/useCheckinStore';
import { useMembershipPlanStore } from '@/store/useMembershipPlanStore';
import { useMemberStore } from '@/store/useMemberStore';
import { useEnvStore } from '@/store/useEnvStore';
import { create } from 'zustand';

interface User {
  id: number;
  username: string;
  email: string;
  token: string;
  role?: any;
  verification_status?: string;
  [key: string]: any;
}

interface AuthStore {
  user: User | null;
  setUser: (user: User | null, rememberMe?: boolean) => Promise<void>;
  logOut: () => Promise<void>;
  initializeAuth: () => Promise<void>;
}

const STORAGE_KEY = 'authUser';

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,

  setUser: async (user, rememberMe = false) => {
    if (!user) {
      set({ user: null });
      await storageAPI.removeItem(STORAGE_KEY);
      return;
    }

    set({ user });

    try {
      const ttlMinutes = rememberMe ? undefined : 1440;
      await storageAPI.setItem(STORAGE_KEY, JSON.stringify(user), ttlMinutes);
    } catch (error) {
      console.error('Failed to save user to storage', error);
    }
  },

  logOut: async () => {
    try {
      // 1. Unregister push notification device token from backend while auth token is still valid
      try {
        const { unregisterDeviceTokenWithBackend } = await import('@/services/notificationService');
        await unregisterDeviceTokenWithBackend();
      } catch (tokenErr) {
        console.warn('⚠️ Could not unregister push token on logout:', tokenErr);
      }

      // 2. Sign out from social auth providers (Google / Facebook) if active
      try {
        const { googleAuthService } = await import('@/services/googleAuth');
        await googleAuthService.signOut();
      } catch (googleErr) {
        console.warn('⚠️ Google sign-out warning:', googleErr);
      }

      try {
        const { facebookAuthService } = await import('@/services/facebookAuth');
        await facebookAuthService.signOut();
      } catch (fbErr) {
        console.warn('⚠️ Facebook sign-out warning:', fbErr);
      }

      // 3. Clear React Query cache
      queryClient.clear();

      // 4. Reset all Zustand stores
      useCheckinStore.getState().resetCheckins();
      useMembershipPlanStore.getState().reset();
      useMemberStore.getState().reset();
      useEnvStore.getState().resetEnv();

      // 5. Clear all persisted AsyncStorage & localStorage data
      await storageAPI.clear();

      // 6. Clear auth user in memory
      set({ user: null });
    } catch (error) {
      console.error('Logout failed', error);
      queryClient.clear();
      useCheckinStore.getState().resetCheckins();
      useMembershipPlanStore.getState().reset();
      useMemberStore.getState().reset();
      useEnvStore.getState().resetEnv();
      await storageAPI.clear().catch(() => {});
      set({ user: null });
    }
  },

  initializeAuth: async () => {
    try {
      const storedUser = await storageAPI.getItem(STORAGE_KEY);

      if (storedUser) {
        const parsedUser = typeof storedUser === 'string' ? JSON.parse(storedUser) : storedUser;
        if (parsedUser && (parsedUser.token || parsedUser.jwt)) {
          set({ user: parsedUser });
        } else {
          set({ user: null });
        }
      } else {
        set({ user: null });
      }
    } catch (error) {
      console.error('Auth initialization failed:', error);
      await storageAPI.removeItem(STORAGE_KEY);
      set({ user: null });
    }
  },
}));
