import React, { useEffect, useRef } from 'react';
import { TextInput, TextInputProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface AnimatedOtpBoxProps extends TextInputProps {
  index: number;
  digit: string;
  waveTrigger: number;
  inputRef: (ref: TextInput | null) => void;
  boxClassName?: string;
}

/**
 * Single OTP digit box with Reanimated UI-thread animations:
 * - Bounces up-and-down whenever a digit is entered in this box.
 * - Plays a staggered left-to-right up-and-down wave across all boxes when waveTrigger increments.
 */
export const AnimatedOtpBox: React.FC<AnimatedOtpBoxProps> = ({
  index,
  digit,
  waveTrigger,
  inputRef,
  boxClassName = '',
  className = '',
  ...textInputProps
}) => {
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const prevDigitRef = useRef(digit);
  const prevWaveTriggerRef = useRef(waveTrigger);

  useEffect(() => {
    const digitChanged = Boolean(digit) && digit !== prevDigitRef.current;
    const waveFired = waveTrigger > 0 && waveTrigger !== prevWaveTriggerRef.current;

    prevDigitRef.current = digit;
    prevWaveTriggerRef.current = waveTrigger;

    if (waveFired) {
      const waveDelay = 210 + index * 65;

      if (digitChanged) {
        // Immediate tap pop on this box, then smoothly join the start-to-end completion wave
        translateY.value = withSequence(
          withTiming(-8, { duration: 90, easing: Easing.out(Easing.cubic) }),
          withTiming(0, { duration: 100, easing: Easing.inOut(Easing.quad) }),
          withDelay(
            waveDelay - 190,
            withSequence(
              withTiming(-12, { duration: 130, easing: Easing.out(Easing.cubic) }),
              withSpring(0, { damping: 8, stiffness: 230, mass: 0.75 })
            )
          )
        );
        scale.value = withSequence(
          withTiming(1.07, { duration: 90, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: 100, easing: Easing.inOut(Easing.quad) }),
          withDelay(
            waveDelay - 190,
            withSequence(
              withTiming(1.1, { duration: 120, easing: Easing.out(Easing.quad) }),
              withSpring(1, { damping: 9, stiffness: 240, mass: 0.75 })
            )
          )
        );
        return;
      }

      translateY.value = withDelay(
        waveDelay,
        withSequence(
          withTiming(-12, { duration: 130, easing: Easing.out(Easing.cubic) }),
          withSpring(0, { damping: 8, stiffness: 230, mass: 0.75 })
        )
      );
      scale.value = withDelay(
        waveDelay,
        withSequence(
          withTiming(1.1, { duration: 120, easing: Easing.out(Easing.quad) }),
          withSpring(1, { damping: 9, stiffness: 240, mass: 0.75 })
        )
      );
      return;
    }

    if (digitChanged) {
      translateY.value = withSequence(
        withTiming(-9, { duration: 105, easing: Easing.out(Easing.cubic) }),
        withSpring(0, { damping: 9, stiffness: 260, mass: 0.7 })
      );
      scale.value = withSequence(
        withTiming(1.08, { duration: 95, easing: Easing.out(Easing.quad) }),
        withSpring(1, { damping: 10, stiffness: 260, mass: 0.7 })
      );
    }
  }, [digit, index, scale, translateY, waveTrigger]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle} className={boxClassName}>
      <TextInput
        ref={inputRef}
        className={`h-full w-full p-0 text-center font-bold text-xl text-slate-900 ${className}`}
        {...textInputProps}
      />
    </Animated.View>
  );
};

export default AnimatedOtpBox;
