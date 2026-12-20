import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TextLayoutEvent } from 'react-native';
import { Text } from '../../components/text';
import SourceTextInput from '../../components/source-text-input';
import { useAppTheme } from '../../app/theme';
import { followTextInputHeight } from './follow-text-layout';
import SourceFontRuns, {
  sourceFontInputStyle,
} from '../../components/source-font-runs';

/** Native text measurement also runs for JS clipboard/export updates. The real
 * input stays mounted, so width/height updates do not reset focus or selection. */
export default function FollowTransferField({
  value,
  onChangeText,
  placeholder,
  editable,
  dialogWidth,
  height,
  measurementReady,
  onIntrinsicWidth,
  onHeight,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  editable: boolean;
  dialogWidth: number;
  height: number;
  measurementReady: boolean;
  onIntrinsicWidth: (width: number) => void;
  onHeight: (height: number) => void;
}) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const input = useRef<React.ComponentRef<typeof SourceTextInput>>(null);
  const live = useRef(true),
    current = useRef({ value, dialogWidth, editable });
  current.current = { value, dialogWidth, editable };
  const focusInput = () => {
    if (live.current && current.current.editable) input.current?.focus();
  };
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const natural = (event: TextLayoutEvent) => {
    if (!live.current || current.current.value !== value) return;
    let width = 0,
      found = false;
    for (const line of event.nativeEvent.lines) {
      if (Number.isFinite(line.width)) {
        width = Math.max(width, line.width);
        found = true;
      }
    }
    if (found) onIntrinsicWidth(width);
  };
  const wrapped = (event: TextLayoutEvent) => {
    if (
      !live.current ||
      current.current.value !== value ||
      current.current.dialogWidth !== dialogWidth
    )
      return;
    onHeight(followTextInputHeight(event.nativeEvent.lines.length));
  };
  return (
    <View testID="follow-text-field" style={{ height }}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.measurements}
      >
        <Text
          key={`intrinsic:${value}`}
          testID="follow-text-intrinsic"
          accessible={false}
          style={[styles.text, styles.natural]}
          onTextLayout={natural}
        >
          <SourceFontRuns
            value={value || placeholder || ' '}
            size={16}
            spacing={0.5}
          />
        </Text>
        {measurementReady && (
          <Text
            key={`wrapped:${dialogWidth}:${value}`}
            testID="follow-text-wrapped"
            accessible={false}
            numberOfLines={9}
            ellipsizeMode="clip"
            style={[
              styles.text,
              styles.wrapped,
              { width: Math.max(0, dialogWidth - 83) },
            ]}
            onTextLayout={wrapped}
          >
            <SourceFontRuns value={value + '\u200b'} size={16} spacing={0.5} />
          </Text>
        )}
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.outline,
          {
            borderColor: focused ? colors.primary : colors.outline,
            borderWidth: focused ? 2 : 1,
          },
        ]}
      />
      <View style={styles.viewport}>
        <SourceTextInput
          ref={input}
          accessibilityLabel="关注列表文本"
          multiline
          value={value}
          onChangeText={onChangeText}
          size={16}
          spacing={0.5}
          lineHeight={24}
          placeholder={placeholder}
          editable={editable}
          autoCorrect={false}
          autoCapitalize="none"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.text,
            styles.input,
            { height: Math.max(0, height - 32), color: colors.text },
            sourceFontInputStyle(16, 0.5),
          ]}
          textAlignVertical="top"
        />
      </View>
      {(['topPad', 'bottomPad', 'leftPad', 'rightPad'] as const).map(side => (
        <Pressable
          key={side}
          testID="follow-text-focus-pad"
          accessible={false}
          disabled={!editable}
          style={styles[side]}
          onPress={focusInput}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    fontWeight: '400',
  },
  measurements: { position: 'absolute', left: 0, top: 0, opacity: 0 },
  natural: { width: 100000 },
  wrapped: { position: 'absolute', left: 0, top: 0, height: 216 },
  outline: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
  },
  // Flutter clips RenderEditable separately from InputDecorator's padding.
  // A padded UITextView paints into that padding and exposed nine lines at224.
  viewport: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 16,
    bottom: 16,
    overflow: 'hidden',
  },
  input: { padding: 0, paddingRight: 3, top: -2 },
  // Only the decorator padding forwards focus. Interior selection/scrolling
  // remains entirely with UITextView, with no parent responder interception.
  topPad: { position: 'absolute', top: 0, left: 0, right: 0, height: 16 },
  bottomPad: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 16 },
  leftPad: { position: 'absolute', left: 0, top: 16, bottom: 16, width: 16 },
  rightPad: { position: 'absolute', right: 0, top: 16, bottom: 16, width: 16 },
});
