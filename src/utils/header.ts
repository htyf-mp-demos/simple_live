import { useMemo } from 'react';
import { PixelRatio, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import jssdk from '@htyf-mp/js-sdk';

import {
  DEFAULT_CAPSULE_GAP,
  DEFAULT_TOUCH_HEIGHT,
  calculateHeaderRowLayout,
  capsuleRightInsetForRange,
  normalizeCapsuleRect,
  type CapsuleRect,
} from './headerLayout';

export {
  calculateHeaderRowLayout,
  capsuleRightInsetForRange,
  normalizeCapsuleRect,
} from './headerLayout';

export interface HeaderLayout {
  paddingTop: number;
  paddingLeft: number;
  paddingRight: number;
  height: number;
  rightOffset: number;
  contentRight: number;
  capsule: CapsuleRect | null;
  getRightInsetForRange: (
    top: number,
    bottom: number,
    gap?: number,
  ) => number;
}

export function useHeaderLayout(): HeaderLayout {
  const insets = useSafeAreaInsets();
  const viewport = useWindowDimensions();
  const pixelRatio = PixelRatio.get();

  const capsule = useMemo(() => {
    try {
      return normalizeCapsuleRect(
        jssdk.getMenuButtonBoundingClientRect(),
        viewport,
        pixelRatio,
      );
    } catch {
      return null;
    }
  }, [pixelRatio, viewport.height, viewport.width]);

  return useMemo(() => {
    const paddingTop = insets.top;
    const row = calculateHeaderRowLayout({
      viewportWidth: viewport.width,
      capsule,
      rowTop: paddingTop,
      rowHeight: DEFAULT_TOUCH_HEIGHT,
    });
    const paddingRight = Math.max(insets.right, row.rightInset);
    const getRightInsetForRange = (
      top: number,
      bottom: number,
      gap = DEFAULT_CAPSULE_GAP,
    ) =>
      Math.max(
        insets.right,
        capsuleRightInsetForRange(
          capsule,
          viewport.width,
          top,
          bottom,
          gap,
        ),
      );

    return {
      paddingTop,
      paddingLeft: insets.left,
      paddingRight,
      height: paddingTop + DEFAULT_TOUCH_HEIGHT,
      rightOffset: paddingRight,
      contentRight: viewport.width - paddingRight,
      capsule,
      getRightInsetForRange,
    };
  }, [capsule, insets.left, insets.right, insets.top, viewport.width]);
}

export function getMenuButtonLayout() {
  return jssdk.getMenuButtonBoundingClientRect();
}
