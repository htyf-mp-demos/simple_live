import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from './text';
import SourceFontRuns from './source-font-runs';
import { sourceToastLines, ToastLine } from './source-toast-lines';

/** iOS TextKit applies the whole paragraph's maximum font leading to every
 * run. A final SF-only line then sits below the original Flutter paragraph.
 * Keep its exact native wrapping/measurement, but paint independent lines so
 * each gets its own font leading. No inserted struts or changed characters.
 * Declared native acceptance:402x874@3, six source Toast specimens.
 */
export default function SourceToastText({ message }: { message: string }) {
  const [layout, setLayout] = useState<{
    message: string;
    lines: ToastLine[];
  }>();
  const lines = layout?.message === message ? layout.lines : undefined;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={message}>
      <Text
        testID="source-toast-measure"
        accessible={false}
        accessibilityElementsHidden
        style={[styles.text, styles.paint, { opacity: lines ? 0 : 1 }]}
        onTextLayout={event => {
          if (Platform.OS !== 'ios') return;
          const next = sourceToastLines(message, event.nativeEvent.lines);
          setLayout(previous =>
            next
              ? previous?.message === message &&
                JSON.stringify(previous.lines) === JSON.stringify(next)
                ? previous
                : { message, lines: next }
              : undefined,
          );
        }}
      >
        <SourceFontRuns value={message} size={14} spacing={0.25} />
      </Text>
      {lines?.map((line, index) => (
        <Text
          testID="source-toast-line"
          key={index}
          accessible={false}
          numberOfLines={1}
          style={[
            styles.text,
            { position: 'absolute', left: line.x, top: line.y, right: 0 },
            styles.paint,
          ]}
        >
          <SourceFontRuns value={line.text} size={14} spacing={0.25} />
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  text: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
    letterSpacing: 0.25,
  },
  // Native subpixel paint origins measured independently from box/font widths.
  paint:
    Platform.OS === 'ios'
      ? { transform: [{ translateX: 0.125 + 1 / 6 }, { translateY: -1 / 6 }] }
      : {},
});
