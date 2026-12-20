export interface ToastLine {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Keep the native paragraph's original breaks and exact, unmodified text.
 * Invalid/stale layout events fall back to rendering the intact paragraph. */
export function sourceToastLines(
  message: string,
  lines: readonly ToastLine[],
): ToastLine[] | undefined {
  if (!lines.length || lines.map(line => line.text).join('') !== message)
    return;
  if (
    lines.some(
      (line, index) =>
        ![line.x, line.y, line.width, line.height].every(Number.isFinite) ||
        line.x < 0 ||
        line.y < 0 ||
        line.width < 0 ||
        line.height <= 0 ||
        (index > 0 && line.y < lines[index - 1].y),
    )
  )
    return;
  return lines.map(({ text, x, y, width, height }) => ({
    text,
    x,
    y,
    width,
    height,
  }));
}
