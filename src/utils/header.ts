import { useEffect, useMemo, useState } from 'react';
import { AppState, useWindowDimensions } from 'react-native';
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
  getRightInsetForRange: (top: number, bottom: number, gap?: number) => number;
}

export function useHeaderLayout(): HeaderLayout {
  const insets = useSafeAreaInsets();
  const viewport = useWindowDimensions();
  const [capsule, setCapsule] = useState<CapsuleRect | null>(null);

  useEffect(() => {
    let alive = true;
    const update = (raw: unknown) => {
      if (!alive) return;
      const next = normalizeCapsuleRect(raw, viewport);
      setCapsule(previous =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );
    };
    const refresh = () => {
      try {
        update(jssdk.getMenuButtonBoundingClientRect());
      } catch {
        update(null);
      }
    };
    refresh();
    // 新宿主提供异步测量；旧宿主只提供同步读取，定期读取以覆盖布局就绪/胶囊移动。
    const sdk = jssdk as typeof jssdk & {
      getMenuButtonBoundingClientRectAsync?: () => Promise<unknown>;
    };
    try {
      sdk.getMenuButtonBoundingClientRectAsync?.().then(update, () => {});
    } catch {
      /* 同步读取仍可用。 */
    }
    const timer = setInterval(refresh, 1000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      listener.remove();
    };
  }, [viewport.width, viewport.height, insets.top, insets.right, insets.left]);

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
        capsuleRightInsetForRange(capsule, viewport.width, top, bottom, gap),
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
