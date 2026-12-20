/** VLC 1.0.98 的 JS render 会补写 source 和 initOptions；每次渲染给它独立副本。 */
export function mutableVLCSource<T extends { initOptions?: string[] }>(
  source: T,
): T {
  return {
    ...source,
    initOptions: source.initOptions ? [...source.initOptions] : [],
  };
}
