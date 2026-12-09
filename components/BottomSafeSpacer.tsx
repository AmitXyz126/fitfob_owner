import React from 'react';
import { Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface BottomSafeSpacerProps {
  /** Extra visual gap below the last element on top of the native bottom safe-area inset. */
  extraBottom?: number;
}

/**
 * Native bottom safe-area spacer for bottom sheets and modals.
 * Reads the host window's own WindowInsets / safeAreaInsets directly via SafeAreaView,
 * which prevents Android <Modal> dialogs from overlapping the 3-button or gesture navigation bar
 * even when parent useSafeAreaInsets().bottom is 0.
 */
export const BottomSafeSpacer = ({
  extraBottom = Platform.OS === 'ios' ? 20 : 24,
}: BottomSafeSpacerProps) => {
  return (
    <SafeAreaView
      edges={['bottom']}
      pointerEvents="none"
      style={{ paddingBottom: extraBottom, width: '100%', flexShrink: 0 }}
    />
  );
};

export default BottomSafeSpacer;
