import type { TextStyle } from 'react-native';

export type SourceFontKind = 'latin' | 'cjk' | 'other';
export type SourceFontSize = 12 | 14 | 16 | 18;
export interface SourceFontRun {
  text: string;
  kind: SourceFontKind;
}

export function sourceFontRuns(text: string): SourceFontRun[] {
  const clusters: string[] = [];
  for (const character of text) {
    const point = character.codePointAt(0)!;
    const mark =
      (point >= 0x300 && point <= 0x36f) ||
      (point >= 0x1ab0 && point <= 0x1aff) ||
      (point >= 0x1dc0 && point <= 0x1dff) ||
      (point >= 0x20d0 && point <= 0x20ff) ||
      point === 0x3099 ||
      point === 0x309a ||
      (point >= 0xfe00 && point <= 0xfe0f) ||
      (point >= 0xe0100 && point <= 0xe01ef) ||
      (point >= 0x1f3fb && point <= 0x1f3ff);
    const previous = clusters[clusters.length - 1];
    if (previous && (mark || point === 0x200d || previous.endsWith('\u200d')))
      clusters[clusters.length - 1] += character;
    else clusters.push(character);
  }
  const runs: SourceFontRun[] = [];
  for (const cluster of clusters) {
    const point = cluster.codePointAt(0)!;
    const emoji =
      /[\u200d\ufe0f\u20e3]/.test(cluster) ||
      (point >= 0x1f000 && point <= 0x1faff);
    const cjk =
      (point >= 0x1100 && point <= 0x11ff) ||
      (point >= 0x2e80 && point <= 0xa4cf) ||
      (point >= 0xac00 && point <= 0xd7af) ||
      (point >= 0xf900 && point <= 0xfaff) ||
      (point >= 0xff00 && point <= 0xffef) ||
      (point >= 0x20000 && point <= 0x323af);
    const latin = point <= 0x2ff || (point >= 0x370 && point <= 0x52f);
    const kind: SourceFontKind = emoji
      ? 'other'
      : cjk
        ? 'cjk'
        : latin
          ? 'latin'
          : 'other';
    const last = runs[runs.length - 1];
    if (last?.kind === kind) last.text += cluster;
    else runs.push({ text: cluster, kind });
  }
  return runs;
}

/** Flutter's pinned Skia leaves HarfBuzz PTEM at its12pt default. The iOS18.5
 * native font tables and four independent native samples establish these
 * corrections: SF's14pt track−22/2048,16pt track−40/2048,
 * 18pt interpolated track−50/2048;
 * PingFang's12pt track21/1000.18pt is used by fixed Chinese dialog titles.
 * Keep this bounded to these text sizes, not display fonts. */
export function sourceFontRunStyle(
  kind: SourceFontKind,
  size: SourceFontSize,
  spacing: number,
): TextStyle {
  const correction =
    kind === 'cjk'
      ? (21 / 1000) * size
      : kind === 'latin' && size !== 12
        ? ((size === 14 ? 22 : size === 16 ? 40 : 50) / 2048) * size
        : 0;
  return {
    fontFamily: kind === 'cjk' ? 'PingFang SC' : 'System',
    letterSpacing: spacing + correction,
  };
}
