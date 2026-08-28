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

function finite(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeCapsuleRect(
  rawRect: any,
  viewport: { width: number; height: number },
  pixelRatio: number,
): CapsuleRect | null {
  if (!rawRect || viewport.width <= 0 || viewport.height <= 0) return null;
  let left = finite(rawRect.left);
  let top = finite(rawRect.top);
  let width = finite(rawRect.width);
  let height = finite(rawRect.height);
  let right = finite(rawRect.right) || left + width;
  let bottom = finite(rawRect.bottom) || top + height;
  if (width <= 0) width = right - left;
  if (height <= 0) height = bottom - top;
  if (left < 0 || top < 0 || width <= 0 || height <= 0) return null;

  const ratio = pixelRatio > 1 ? pixelRatio : 1;
  const exceedsLogicalViewport =
    right > viewport.width + 1 ||
    bottom > viewport.height + 1 ||
    width > Math.min(160, viewport.width * 0.45);
  const physicalRectFits =
    right / ratio <= viewport.width + 1 && bottom / ratio <= viewport.height + 1;
  if (exceedsLogicalViewport && physicalRectFits) {
    left /= ratio;
    top /= ratio;
    right /= ratio;
    bottom /= ratio;
    width /= ratio;
    height /= ratio;
  }

  if (right <= left || bottom <= top || left >= viewport.width) return null;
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
