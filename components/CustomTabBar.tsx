import { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  PanResponder,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Scan, Wallet } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useRouter } from 'expo-router';

export interface CustomTabBarProps {
  state: {
    routes: { key: string; name: string; params?: Record<string, any> }[];
    index: number;
  };
  descriptors: Record<string, { options: any }>;
  navigation?: any;
  emitter?: any;
  navigateToTab?: (routeKey: string) => void;
}

export function CustomTabBar({
  state,
  descriptors,
  navigation,
  emitter,
  navigateToTab,
}: CustomTabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Position tab bar near bottom (lifted higher on Android)
  const bottomInset =
    Platform.OS === 'ios' ? Math.max(insets.bottom - 10, 6) : Math.max(insets.bottom + 12, 18);

  const navigateTo = useCallback(
    (route: { key: string; name: string; params?: Record<string, any> }) => {
      if (typeof navigateToTab === 'function') {
        navigateToTab(route.key);
      } else if (navigation?.navigate) {
        navigation.navigate(route.name, route.params);
      } else {
        router.navigate((route.name === 'index' ? '/(tabs)' : `/(tabs)/${route.name}`) as any);
      }
    },
    [navigateToTab, navigation, router]
  );

  // Filter visible tabs
  const visibleRoutes = useMemo(
    () =>
      state.routes.filter((route) => {
        const { options } = descriptors[route.key] || {};
        return (options as { href?: string | null })?.href !== null && route.name !== 'earningDetail';
      }),
    [state.routes, descriptors]
  );

  const activeRouteName = state.routes[state.index]?.name;
  const activeVisibleIndex = visibleRoutes.findIndex((r) => r.name === activeRouteName);

  // Dynamic bar width
  const screenWidth = Dimensions.get('window').width;
  const [barWidth, setBarWidth] = useState(screenWidth - 32);

  // Real-time finger slide tracking gesture across tabs (only when user actually slides horizontally)
  const panHandlers = useMemo(() => {
    const handleGestureMove = (pageX: number) => {
      if (barWidth <= 0) return;
      const relativeX = pageX - 16;
      const third = barWidth / 3;

      let targetIndex = 0;
      if (relativeX < third) {
        targetIndex = 0; // Home
      } else if (relativeX < third * 2) {
        targetIndex = 1; // Scan
      } else {
        targetIndex = 2; // Wallet
      }

      if (visibleRoutes[targetIndex] && activeVisibleIndex !== targetIndex) {
        navigateTo(visibleRoutes[targetIndex]);
      }
    };

    return PanResponder.create({
      // Let taps reach each tab button's TouchableOpacity directly on first click
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        const { dx, dy } = gestureState;
        return Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy);
      },
      onPanResponderMove: (evt) => {
        handleGestureMove(evt.nativeEvent.pageX);
      },
      onPanResponderRelease: (evt) => {
        handleGestureMove(evt.nativeEvent.pageX);
      },
    }).panHandlers;
  }, [barWidth, visibleRoutes, activeVisibleIndex, navigateTo]);

  // SVG Curve dimensions
  const w = barWidth;
  const h = 72;
  const topY = 16;
  const cx = w / 2;
  const cornerR = 20;

  const d = `
    M ${cornerR},${topY}
    L ${cx - 48},${topY}
    C ${cx - 28},${topY} ${cx - 24},2 ${cx},2
    C ${cx + 24},2 ${cx + 28},${topY} ${cx + 48},${topY}
    L ${w - cornerR},${topY}
    Q ${w},${topY} ${w},${topY + cornerR}
    L ${w},${h - cornerR}
    Q ${w},${h} ${w - cornerR},${h}
    L ${cornerR},${h}
    Q 0,${h} 0,${h - cornerR}
    L 0,${topY + cornerR}
    Q 0,${topY} ${cornerR},${topY}
    Z
  `;

  return (
    <View
      {...panHandlers}
      onLayout={(e) => {
        const { width } = e.nativeEvent.layout;
        if (width > 0) setBarWidth(width);
      }}
      style={[styles.container, { bottom: bottomInset }]}>
      {/* SVG Curved Background with crisp border stroke */}
      <View style={StyleSheet.absoluteFill}>
        <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <Path d={d} fill="#FFFFFF" stroke="#E2E8F0" strokeWidth={1.2} />
        </Svg>
      </View>

      {/* Tab Overlay */}
      <View style={styles.tabRow}>
        {visibleRoutes.map((route) => {
          const { options } = descriptors[route.key];
          const isFocused = state.routes[state.index]?.key === route.key;

          const onPress = () => {
            const event = (emitter || navigation)?.emit?.({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event?.defaultPrevented) {
              navigateTo(route);
            }
          };

          const onLongPress = () => {
            (emitter || navigation)?.emit?.({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          if (route.name === 'index') {
            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel || 'Home'}
                onPress={onPress}
                onLongPress={onLongPress}
                activeOpacity={0.8}
                style={styles.sideTabItem}>
                <View style={styles.iconContainer}>
                  <Home
                    size={22}
                    color={isFocused ? '#F6163C' : '#64748B'}
                    strokeWidth={isFocused ? 2.3 : 1.8}
                  />
                </View>
                <Text style={[styles.label, isFocused ? styles.activeLabel : styles.inactiveLabel]}>
                  Home
                </Text>
              </TouchableOpacity>
            );
          }

          if (route.name === 'checkins') {
            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel || 'Scan'}
                onPress={onPress}
                onLongPress={onLongPress}
                activeOpacity={0.85}
                style={styles.centerTabItem}>
                <View style={[styles.centerOuterHalo, isFocused && styles.centerOuterHaloActive]}>
                  <View
                    style={[
                      styles.centerRedButton,
                      isFocused ? styles.centerRedButtonActive : styles.centerRedButtonInactive,
                    ]}>
                    <Scan
                      size={24}
                      color={isFocused ? '#FFFFFF' : '#F6163C'}
                      strokeWidth={isFocused ? 2.4 : 2.0}
                    />
                  </View>
                </View>
                <Text
                  style={[
                    styles.label,
                    isFocused ? styles.activeLabel : styles.inactiveLabel,
                    styles.centerLabel,
                  ]}>
                  Scan
                </Text>
              </TouchableOpacity>
            );
          }

          if (route.name === 'wallet') {
            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel || 'Wallet'}
                onPress={onPress}
                onLongPress={onLongPress}
                activeOpacity={0.8}
                style={styles.sideTabItem}>
                <View style={styles.iconContainer}>
                  <Wallet
                    size={22}
                    color={isFocused ? '#F6163C' : '#64748B'}
                    strokeWidth={isFocused ? 2.3 : 1.8}
                  />
                </View>
                <Text style={[styles.label, isFocused ? styles.activeLabel : styles.inactiveLabel]}>
                  Wallet
                </Text>
              </TouchableOpacity>
            );
          }

          return null;
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 72,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 16,
  },
  tabRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingTop: 16,
    paddingBottom: 6,
  },
  sideTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  centerTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
  },
  centerOuterHalo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#F8FAFC',
  },
  centerOuterHaloActive: {
    shadowColor: '#F6163C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  centerRedButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerRedButtonActive: {
    backgroundColor: '#F6163C',
  },
  centerRedButtonInactive: {
    backgroundColor: '#FFF0F3',
  },
  label: {
    fontSize: 11,
    marginTop: 1,
  },
  centerLabel: {
    marginTop: 2,
  },
  activeLabel: {
    color: '#F6163C',
    fontWeight: '600',
  },
  inactiveLabel: {
    color: '#64748B',
    fontWeight: '500',
  },
});
