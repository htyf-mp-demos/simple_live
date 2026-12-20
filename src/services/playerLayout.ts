export type PlayerScaleMode = 0 | 1 | 2 | 3 | 4;
export const PLAYER_SCALE_LABELS: Record<string, string> = {
  0: '适应',
  1: '拉伸',
  2: '铺满',
  3: '16:9',
  4: '4:3',
};
export function readPlayerScaleMode(value: unknown): PlayerScaleMode {
  return value === 1 || value === 2 || value === 3 || value === 4 ? value : 0;
}

/** iOS VLC 不导出 resizeMode；通过视口裁剪和已导出的 aspect ratio 实现源 BoxFit。 */
export function getPlayerLayout(
  mode: PlayerScaleMode,
  width: number,
  height: number,
  videoWidth: number,
  videoHeight: number,
) {
  if (!(width > 0 && height > 0))
    return { width: 0, height: 0, aspect: undefined };
  const natural = videoWidth > 0 && videoHeight > 0;
  let aspect: string | undefined = natural
    ? `${videoWidth}:${videoHeight}`
    : undefined;
  if (mode === 1) aspect = `${Math.round(width)}:${Math.round(height)}`;
  if (mode === 3) aspect = '16:9';
  if (mode === 4) aspect = '4:3';
  if (mode === 1 || (!natural && mode !== 3 && mode !== 4))
    return { width, height, aspect };
  const ratio =
    mode === 3 ? 16 / 9 : mode === 4 ? 4 / 3 : videoWidth / videoHeight;
  const factor =
    mode === 2
      ? Math.max(width / ratio, height)
      : Math.min(width / ratio, height);
  return { width: ratio * factor, height: factor, aspect };
}

/** 先以视频原始比例绘制，再在 RN 视图层拉伸；规避 iOS VLC 忽略运行时 aspect setter。 */
export function getVideoTransform(
  width: number,
  height: number,
  videoWidth: number,
  videoHeight: number,
) {
  if (!(width > 0 && height > 0 && videoWidth > 0 && videoHeight > 0))
    return { width, height, scaleX: 1, scaleY: 1 };
  const naturalHeight = Math.min(height, (width * videoHeight) / videoWidth);
  const naturalWidth = (naturalHeight * videoWidth) / videoHeight;
  return {
    width: naturalWidth,
    height: naturalHeight,
    scaleX: width / naturalWidth,
    scaleY: height / naturalHeight,
  };
}
