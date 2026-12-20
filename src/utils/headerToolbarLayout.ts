/** iOS AppBar 几何，坐标和尺寸均为 Header 父容器内的逻辑点。 */
export function headerToolbarLayout({
  width,
  safeLeft = 0,
  safeRight = 0,
  rightInset = 0,
  hasBack,
  actionWidth = 0,
  titleWidth = 0,
}: {
  width: number;
  safeLeft?: number;
  safeRight?: number;
  rightInset?: number;
  hasBack: boolean;
  actionWidth?: number;
  titleWidth?: number;
}) {
  const positive = (value: number) =>
    Number.isFinite(value) ? Math.max(0, value) : 0;
  width = positive(width);
  safeLeft = positive(safeLeft);
  safeRight = positive(safeRight);
  actionWidth = positive(actionWidth);
  const actionRight = Math.max(safeRight, positive(rightInset));
  const left = safeLeft + (hasBack ? 56 : 0) + 16;
  // 胶囊排除区已包含间距；短标题仍以原版安全区域中心为首选位置。
  const right = Math.min(
    width - safeRight - 16,
    width - actionRight - (actionWidth ? actionWidth + 16 : 0),
  );
  const titleMaxWidth = Math.max(0, right - left);
  const measuredWidth = Math.min(positive(titleWidth), titleMaxWidth);
  const preferredCenter = (safeLeft + width - safeRight) / 2;
  return {
    height: 56,
    backLeft: safeLeft + 4,
    backTop: 4,
    backSize: 48,
    actionRight,
    actionMaxWidth: Math.max(0, width - actionRight - left),
    titleMaxWidth,
    titleLeft: Math.max(
      left,
      Math.min(preferredCenter - measuredWidth / 2, right - measuredWidth),
    ),
  };
}
