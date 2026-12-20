import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { TextInputProps } from 'react-native';
import { useAppTheme } from '../app/theme';
import { Text } from './text';
import { ThemeTextInput } from './theme-controls';
import SourceFontRuns from './source-font-runs';
import type { SourceFontSize } from '../utils/source-font-runs';

type Props = Omit<
  TextInputProps,
  | 'value'
  | 'defaultValue'
  | 'onChangeText'
  | 'children'
  | 'selection'
  | 'onSelectionChange'
> & {
  value: string;
  onChangeText: (value: string) => void;
  size: SourceFontSize;
  spacing: number;
  lineHeight?: number;
};

/** One controlled iOS attributed-text channel, shared by single/multiline
 * source fields. Leave the native input mounted and ordinary carets native. */
const SourceTextInput = forwardRef<
  React.ComponentRef<typeof ThemeTextInput>,
  Props
>(
  (
    {
      value,
      onChangeText,
      size,
      spacing,
      lineHeight,
      style,
      onChange,
      ...props
    },
    ref,
  ) => {
    const { colors } = useAppTheme();
    const [selectedRange, setSelectedRange] = useState<{
      text: string;
      start: number;
      end: number;
      revision: number;
    }>();
    const nativeChangeCount = useRef(0);
    const live = useRef(true);
    const current = useRef({ value, revision: 0, selectionSince: 0 });
    const revision =
      current.current.revision + (current.current.value === value ? 0 : 1);
    // Fabric's producer timestamps and performance.now use the same RN steady
    // clock. Text/count alone cannot reject queued same-text ABA selections:
    // attributed JS replacements do not advance the native edit counter.
    const selectionSince =
      revision === current.current.revision
        ? current.current.selectionSince
        : Math.max(current.current.selectionSince, performance.now());
    current.current = { value, revision, selectionSince };
    useEffect(() => {
      live.current = true;
      return () => {
        live.current = false;
      };
    }, []);
    const textStyle = {
      fontSize: size,
      lineHeight,
      letterSpacing: spacing,
      fontWeight: '400' as const,
      color: colors.text,
    };
    return (
      <ThemeTextInput
        {...props}
        ref={ref}
        // Fabric appends props.text and attributed children. Supplying both
        // value and children would duplicate real native input contents.
        value={Platform.OS === 'ios' ? undefined : value}
        defaultValue={undefined}
        onChange={event => {
          const count = event.nativeEvent.eventCount;
          if (Number.isInteger(count))
            nativeChangeCount.current = Math.max(
              nativeChangeCount.current,
              count,
            );
          onChange?.(event);
        }}
        onChangeText={next => {
          setSelectedRange(undefined);
          onChangeText(next);
        }}
        // Fabric restores a nonempty range after replacing attributed text,
        // including a color-only theme update. Never control collapsed carets.
        selection={
          selectedRange?.text === value && selectedRange.revision === revision
            ? { start: selectedRange.start, end: selectedRange.end }
            : undefined
        }
        onSelectionChange={event => {
          if (
            !live.current ||
            Platform.OS !== 'ios' ||
            current.current.revision !== revision
          )
            return;
          const payload = event.nativeEvent;
          const { start, end } = payload.selection;
          const { value: text, revision: currentRevision } = current.current;
          // Native Fabric emits these fields although the public RN selection
          // type omits them. Reject late, older-edit and out-of-order events.
          if (
            !('text' in payload) ||
            payload.text !== text ||
            !('eventCount' in payload) ||
            typeof payload.eventCount !== 'number' ||
            !Number.isInteger(payload.eventCount) ||
            payload.eventCount < nativeChangeCount.current ||
            !('timeStamp' in payload) ||
            typeof payload.timeStamp !== 'number' ||
            !Number.isFinite(payload.timeStamp) ||
            payload.timeStamp < current.current.selectionSince
          )
            return;
          if (
            !Number.isInteger(start) ||
            !Number.isInteger(end) ||
            start < 0 ||
            end < start ||
            end > text.length
          )
            return;
          nativeChangeCount.current = payload.eventCount;
          current.current.selectionSince = payload.timeStamp;
          setSelectedRange(previous =>
            start === end
              ? undefined
              : previous?.text === text &&
                  previous.start === start &&
                  previous.end === end &&
                  previous.revision === currentRevision
                ? previous
                : { text, start, end, revision: currentRevision },
          );
        }}
        style={[textStyle, style]}
      >
        {Platform.OS === 'ios' && !!value && (
          <Text style={textStyle}>
            <SourceFontRuns value={value} size={size} spacing={spacing} />
          </Text>
        )}
      </ThemeTextInput>
    );
  },
);

export default SourceTextInput;
