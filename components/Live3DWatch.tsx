import React, { memo, useEffect, useState } from 'react';
import { Animated, AppState, Easing, Image, View } from 'react-native';

interface Live3DWatchProps {
  /** Rendered width and height of the square 3D watch illustration. */
  size?: number;
}

/**
 * Displays the 3D crimson gym stopwatch illustration with live real-time ticking hands
 * aligned to the blank watch dial's exact 3/4 perspective center.
 */
export const Live3DWatch: React.FC<Live3DWatchProps> = memo(({ size = 148 }) => {
  const [now, setNow] = useState(() => new Date());
  const [watchScale] = useState(() => new Animated.Value(0.3));
  const [watchRotate] = useState(() => new Animated.Value(0));
  const [watchFloat] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.spring(watchScale, {
        toValue: 1,
        tension: 48,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.timing(watchRotate, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(watchFloat, {
          toValue: -4,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(watchFloat, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();

    return () => {
      floatLoop.stop();
    };
  }, [watchFloat, watchRotate, watchScale]);

  // Keep clock synced to the exact device wall clock
  useEffect(() => {
    const syncClock = () => setNow(new Date());

    const intervalId = setInterval(syncClock, 500);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncClock();
      }
    });

    return () => {
      clearInterval(intervalId);
      appStateSub.remove();
    };
  }, []);

  const watchRotateY = watchRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-24deg', '0deg'],
  });

  // Exact normalized dial center & geometry measured from club_timings_watch_3d.jpg (1024x1024)
  const cx = size * 0.4854;
  const cy = size * 0.5537;
  const dialRadius = size * 0.21;
  const dialBox = dialRadius * 2;
  const halfDial = dialBox / 2;

  const seconds = now.getSeconds();
  const minutes = now.getMinutes();
  const hours = now.getHours() % 12;

  const secondDeg = seconds * 6;
  const minuteDeg = minutes * 6 + seconds * 0.1;
  const hourDeg = hours * 30 + minutes * 0.5;

  // Hand proportions scaled cleanly with watch size
  const hourLen = dialRadius * 0.58;
  const hourTail = dialRadius * 0.14;
  const minuteLen = dialRadius * 0.80;
  const minuteTail = dialRadius * 0.17;
  const secondLen = dialRadius * 0.86;
  const secondTail = dialRadius * 0.22;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [
          { perspective: 900 },
          { translateY: watchFloat },
          { rotateY: watchRotateY },
          { scale: watchScale },
        ],
      }}>
      <Image
        source={require('@/assets/images/club_timings_watch_3d.jpg')}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />

      {/* Live real-time hands matching the watch's slight 3/4 tilt */}
      <View
        style={{
          position: 'absolute',
          left: cx - halfDial,
          top: cy - halfDial,
          width: dialBox,
          height: dialBox,
          transform: [{ rotate: '2.2deg' }, { scaleX: 0.94 }],
        }}>
        {/* Hour Hand (Dark metallic graphite) */}
        <View
          style={{
            position: 'absolute',
            left: halfDial - 3,
            top: 0,
            width: 6,
            height: dialBox,
            alignItems: 'center',
            transform: [{ rotate: `${hourDeg}deg` }],
          }}>
          <View
            style={{
              position: 'absolute',
              top: halfDial - hourLen,
              width: 3.4,
              height: hourLen + hourTail,
              borderRadius: 2,
              backgroundColor: '#1E293B',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.25,
              shadowRadius: 1.5,
              elevation: 2,
            }}
          />
        </View>

        {/* Minute Hand (Graphite with crimson accent collar) */}
        <View
          style={{
            position: 'absolute',
            left: halfDial - 3,
            top: 0,
            width: 6,
            height: dialBox,
            alignItems: 'center',
            transform: [{ rotate: `${minuteDeg}deg` }],
          }}>
          <View
            style={{
              position: 'absolute',
              top: halfDial - minuteLen,
              width: 2.5,
              height: minuteLen + minuteTail,
              borderRadius: 1.5,
              backgroundColor: '#334155',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.22,
              shadowRadius: 1.2,
              elevation: 3,
            }}
          />
        </View>

        {/* Second Hand (FitFob Crimson) */}
        <View
          style={{
            position: 'absolute',
            left: halfDial - 2,
            top: 0,
            width: 4,
            height: dialBox,
            alignItems: 'center',
            transform: [{ rotate: `${secondDeg}deg` }],
          }}>
          <View
            style={{
              position: 'absolute',
              top: halfDial - secondLen,
              width: 1.4,
              height: secondLen + secondTail,
              borderRadius: 1,
              backgroundColor: '#F6163C',
            }}
          />
        </View>

        {/* 3D Center Pin Cap */}
        <View
          style={{
            position: 'absolute',
            left: halfDial - 4,
            top: halfDial - 4,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: '#1E293B',
            borderWidth: 1.5,
            borderColor: '#E2E8F0',
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 4,
          }}>
          <View
            style={{
              width: 3,
              height: 3,
              borderRadius: 1.5,
              backgroundColor: '#F6163C',
            }}
          />
        </View>
      </View>
    </Animated.View>
  );
});

Live3DWatch.displayName = 'Live3DWatch';

export default Live3DWatch;
