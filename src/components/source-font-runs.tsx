import React from 'react';
import { Platform } from 'react-native';
import type { TextStyle } from 'react-native';
import { Text } from './text';
import { sourceFontRuns, sourceFontRunStyle } from '../utils/source-font-runs';
import type { SourceFontSize } from '../utils/source-font-runs';

/** Attributed spans preserve the original text, including editable input values. */
export default function SourceFontRuns({
  value,
  size,
  spacing,
}: {
  value: string;
  size: SourceFontSize;
  spacing: number;
}) {
  if (Platform.OS !== 'ios') return value;
  return sourceFontRuns(value).map((run, index) => (
    <Text
      key={index}
      accessible={false}
      style={sourceFontRunStyle(run.kind, size, spacing)}
    >
      {run.text}
    </Text>
  ));
}

/** SkParagraph starts the first glyph half an explicit letter-space in. */
export function sourceFontPaintStyle(spacing: number): TextStyle | undefined {
  return Platform.OS === 'ios'
    ? { transform: [{ translateX: spacing / 2 }] }
    : undefined;
}

export function sourceFontInputStyle(
  size: SourceFontSize,
  spacing: number,
): TextStyle | undefined {
  if (Platform.OS !== 'ios') return undefined;
  return {
    ...sourceFontRunStyle('cjk', size, spacing),
    paddingLeft: spacing / 2,
    paddingRight: 3 - spacing / 2,
  };
}
