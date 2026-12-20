export interface CapsuleRect {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

export const DEFAULT_TOUCH_HEIGHT = 44;
export const DEFAULT_CAPSULE_GAP = 10;

/** SDK 返回窗口逻辑点；不根据尺寸猜测物理像素，也不从胶囊推断窗口大小。 */
export function normalizeCapsuleRect(
  rawRect: any,
  viewport: { width: number; height: number },
  _pixelRatio = 1,
): CapsuleRect | null {
  if (!rawRect || viewport.width <= 0 || viewport.height <= 0) return null;
  const { left, top } = rawRect;
  const width = rawRect.width ?? rawRect.right - left;
  const height = rawRect.height ?? rawRect.bottom - top;
  if (
    ![left, top, width, height].every(
      value => typeof value === 'number' && Number.isFinite(value),
    )
  )
    return null;
  const right = left + width;
  const bottom = top + height;
  if (
    left < 0 ||
    top < 0 ||
    width <= 0 ||
    height <= 0 ||
    left >= viewport.width ||
    top >= viewport.height
  )
    return null;
  return { left, top, right, bottom, width, height };
}

export function capsuleRightInsetForRange(
  capsule: CapsuleRect | null,
  viewportWidth: number,
  contentTop: number,
  contentBottom: number,
  gap = DEFAULT_CAPSULE_GAP,
): number {
  if (
    !capsule ||
    contentBottom <= capsule.top ||
    contentTop >= capsule.bottom
  ) {
    return 0;
  }
  return Math.max(0, viewportWidth - capsule.left + gap);
}

export function calculateHeaderRowLayout(options: {
  viewportWidth: number;
  capsule: CapsuleRect | null;
  rowTop: number;
  rowHeight?: number;
  horizontalPadding?: number;
  leftActionCount?: number;
  rightActionCount?: number;
  gap?: number;
}) {
  const rowHeight = Math.max(DEFAULT_TOUCH_HEIGHT, options.rowHeight || 0);
  const horizontalPadding = options.horizontalPadding ?? 16;
  const rightInset = capsuleRightInsetForRange(
    options.capsule,
    options.viewportWidth,
    options.rowTop,
    options.rowTop + rowHeight,
    options.gap,
  );
  const contentLeft = horizontalPadding;
  const contentRight = Math.max(
    contentLeft,
    options.viewportWidth - Math.max(horizontalPadding, rightInset),
  );
  const actionWidth =
    ((options.leftActionCount || 0) + (options.rightActionCount || 0)) *
    DEFAULT_TOUCH_HEIGHT;
  return {
    rowHeight,
    rightInset,
    contentLeft,
    contentRight,
    titleMaxWidth: Math.max(0, contentRight - contentLeft - actionWidth),
  };
}
