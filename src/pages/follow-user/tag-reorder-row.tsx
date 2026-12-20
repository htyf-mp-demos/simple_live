import React, { useLayoutEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Text } from '../../components/text';
import FollowSourceIcon from '../../components/follow-source-icon';
import SourceFontRuns, {
  sourceFontPaintStyle,
} from '../../components/source-font-runs';
import { useAppTheme } from '../../app/theme';
import { useDelayedReorderGesture } from '../../components/use-delayed-reorder-gesture';
import { FollowUserTag } from '../../models/FollowUser';
import {
  TAG_REORDER_ANIMATION,
  TAG_REORDER_DELAY,
  TAG_ROW_HEIGHT,
} from './tag-reorder';

type NativeScrollGesture = ReturnType<typeof Gesture.Native>;
const gapCurve = Easing.bezier(0.42, 0, 0.58, 1);

export default function ReorderRow({
  tag,
  index,
  count,
  enabled,
  dragging,
  hasSession,
  offset,
  scrollGesture,
  onBegin,
  onMove,
  onRelease,
  onCancel,
  onHeight,
  onRename,
  onDelete,
  onAccessibleMove,
}: {
  tag: FollowUserTag;
  index: number;
  count: number;
  enabled: boolean;
  dragging: boolean;
  hasSession: boolean;
  offset: number;
  scrollGesture: NativeScrollGesture;
  onBegin: (downY: number, currentY: number) => void;
  onMove: (y: number) => void;
  onRelease: () => void;
  onCancel: () => void;
  onRename: () => void;
  onDelete: () => void;
  onAccessibleMove: (index: number) => void;
  onHeight: (height: number) => void;
}) {
  const shift = useRef(new Animated.Value(0)).current;
  const current = useRef({
    accepts: enabled || dragging,
    onBegin,
    onMove,
    onRelease,
    onCancel,
    onRename,
    onDelete,
    onAccessibleMove,
  });
  current.current = {
    accepts: enabled || dragging,
    onBegin,
    onMove,
    onRelease,
    onCancel,
    onRename,
    onDelete,
    onAccessibleMove,
  };
  useLayoutEffect(() => {
    if (!hasSession || dragging) {
      shift.stopAnimation();
      shift.setValue(0);
      return;
    }
    const animation = Animated.timing(shift, {
      toValue: offset,
      duration: TAG_REORDER_ANIMATION,
      easing: gapCurve,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [offset, hasSession, dragging, shift]);
  const titleGesture = useMemo(
    () =>
      Gesture.LongPress()
        .minDuration(TAG_REORDER_DELAY)
        .maxDistance(18)
        .shouldCancelWhenOutside(false)
        .runOnJS(true)
        .onStart(() => current.current.onRename()),
    [],
  );
  const rowGesture = useDelayedReorderGesture({
    enabled,
    dragging,
    scrollGesture,
    titleGesture,
    onBegin,
    onMove,
    onRelease,
    onCancel,
  });
  titleGesture.enabled(enabled);
  return (
    <GestureDetector gesture={rowGesture}>
      <Animated.View
        testID={`tag-row-${tag.id}`}
        onLayout={event => onHeight(event.nativeEvent.layout.height)}
        style={[
          styles.row,
          { opacity: dragging ? 0 : 1, transform: [{ translateY: shift }] },
        ]}
      >
        <TagRowContents
          tag={tag}
          enabled={enabled}
          titleGesture={titleGesture}
          onDelete={() => current.current.onDelete()}
          titleProps={{
            accessible: true,
            accessibilityRole: 'adjustable',
            accessibilityLabel: tag.tag,
            accessibilityValue: { text: `第 ${index + 1} 项，共 ${count} 项` },
            accessibilityActions: [
              { name: 'longpress', label: '修改标签' },
              { name: 'decrement', label: '上移' },
              { name: 'increment', label: '下移' },
              { name: 'first', label: '移到开头' },
              { name: 'last', label: '移到末尾' },
            ],
            onAccessibilityAction: event => {
              if (!enabled) return;
              const action = event.nativeEvent.actionName;
              if (action === 'longpress') {
                current.current.onRename();
                return;
              }
              const target =
                action === 'decrement'
                  ? index - 1
                  : action === 'increment'
                    ? index + 1
                    : action === 'first'
                      ? 0
                      : action === 'last'
                        ? count - 1
                        : -1;
              if (target >= 0 && target < count && target !== index)
                current.current.onAccessibleMove(target);
            },
          }}
        />
      </Animated.View>
    </GestureDetector>
  );
}

export function TagRowContents({
  tag,
  enabled = false,
  titleGesture,
  onDelete,
  titleProps,
}: {
  tag: FollowUserTag;
  enabled?: boolean;
  titleGesture?: ReturnType<typeof Gesture.LongPress>;
  onDelete?: () => void;
  titleProps?: React.ComponentProps<typeof View>;
}) {
  const { colors } = useAppTheme();
  const title = (
    <View {...titleProps} style={styles.title}>
      <Text
        style={[styles.text, { color: colors.text }, sourceFontPaintStyle(0.5)]}
      >
        <SourceFontRuns value={tag.tag} size={16} spacing={0.5} />
      </Text>
    </View>
  );
  return (
    <>
      <TouchableOpacity
        style={styles.delete}
        accessibilityRole="button"
        accessibilityLabel={`删除标签${tag.tag}`}
        disabled={!enabled}
        onPress={onDelete}
      >
        <FollowSourceIcon name="delete" color={colors.textSecondary} />
      </TouchableOpacity>
      <View style={styles.titleWrap}>
        {titleGesture ? (
          <GestureDetector gesture={titleGesture}>{title}</GestureDetector>
        ) : (
          title
        )}
      </View>
    </>
  );
}

export const tagRowStyles = StyleSheet.create({
  row: {
    minHeight: TAG_ROW_HEIGHT,
    paddingLeft: 16,
    paddingRight: 24,
    flexDirection: 'row',
    alignItems: 'center',
  },
  delete: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1, marginLeft: 16, paddingVertical: 8 },
  title: { justifyContent: 'center' },
  text: { fontSize: 16, lineHeight: 24, letterSpacing: 0.5, fontWeight: '400' },
});
const styles = tagRowStyles;
