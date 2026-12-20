/** 原版按方向切换 56 pt 无标签底栏和 72 pt 侧栏；尺寸均为逻辑点。 */
export function getNavigationLayout(width: number, height: number) {
  return { landscape: width > height, barHeight: 56, railWidth: 72 };
}

/** 保留已存排序，去除失效/重复项并追加新入口，避免损坏数据令页面消失。 */
export function normalizePageOrder(
  value: unknown,
  available: string[],
): string[] {
  const keys = typeof value === 'string' ? value.split(',') : [];
  return [
    ...new Set([...keys.filter(key => available.includes(key)), ...available]),
  ];
}

/** 对应 HomeListView 的 width ~/ 200，窄屏至少两列，不限制平板列数。 */
export function getRoomGridLayout(width: number) {
  const columns = Math.max(2, Math.floor(width / 200));
  return {
    columns,
    itemWidth: Math.max(0, (width - 24 - 12 * (columns - 1)) / columns),
  };
}
