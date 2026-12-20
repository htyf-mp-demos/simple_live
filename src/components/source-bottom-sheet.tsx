import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import InTreeOverlay from './in-tree-overlay';

/** SettingsMenu's Material bottom-sheet route, contained in this miniapp root.
 * The handle owns dismissal gestures; the option ScrollView keeps its own
 * responder. Full content-drag/scroll arbitration still needs native parity.
 */
export default function SourceBottomSheet({
  visible,
  onClose,
  color,
  handleColor = '#777',
  maxHeight,
  children,
}: {
  visible: boolean;
  onClose(): void;
  color: string;
  handleColor?: string;
  maxHeight?: number;
  children: React.ReactNode;
}) {
  const viewport = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [height, setHeight] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const current = useRef(0);
  const heightRef = useRef(0);
  const visibleRef = useRef(visible);
  const closeRef = useRef(onClose);
  const snapshot = useRef(children);
  const dragStart = useRef(1);
  const dragOrigin = useRef(0);
  const sequence = useRef(0);
  visibleRef.current = visible;
  closeRef.current = onClose;
  if (visible) snapshot.current = children;

  useEffect(() => {
    const id = ++sequence.current;
    if (visible) setMounted(true);
    progress.stopAnimation(value => {
      current.current = value;
      const target = visible ? 1 : 0;
      Animated.timing(progress, {
        toValue: target,
        duration: (visible ? 250 : 200) * Math.abs(target - value),
        easing: Easing.bezier(0, 0, 0.2, 1),
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (!finished || sequence.current !== id) return;
        current.current = target;
        if (!visible) setMounted(false);
      });
    });
    return () => {
      ++sequence.current;
      progress.stopAnimation();
    };
  }, [visible, progress]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          visibleRef.current &&
          Math.abs(gesture.dy) > 18 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderGrant: (_event, gesture) => {
          if (!visibleRef.current) return;
          ++sequence.current;
          dragOrigin.current = gesture.dy;
          progress.stopAnimation(value => {
            dragStart.current = value;
            current.current = value;
          });
        },
        onPanResponderMove: (_event, gesture) => {
          if (!visibleRef.current) return;
          const extent = heightRef.current || viewport.height;
          current.current = Math.max(
            0,
            Math.min(
              1,
              dragStart.current - (gesture.dy - dragOrigin.current) / extent,
            ),
          );
          progress.setValue(current.current);
        },
        onPanResponderRelease: (_event, gesture) => {
          if (!visibleRef.current) return;
          if (gesture.vy > 0.7 || current.current < 0.5) {
            closeRef.current();
            return;
          }
          const id = ++sequence.current;
          Animated.timing(progress, {
            toValue: 1,
            duration: 250 * (1 - current.current),
            easing: Easing.bezier(0, 0, 0.2, 1),
            useNativeDriver: false,
          }).start(({ finished }) => {
            if (finished && sequence.current === id) current.current = 1;
          });
        },
        onPanResponderTerminate: () => {
          if (!visibleRef.current) return;
          const id = ++sequence.current;
          Animated.timing(progress, {
            toValue: 1,
            duration: 250 * (1 - current.current),
            easing: Easing.bezier(0, 0, 0.2, 1),
            useNativeDriver: false,
          }).start(({ finished }) => {
            if (finished && sequence.current === id) current.current = 1;
          });
        },
      }),
    [progress, viewport.height],
  );
  const extent = height || viewport.height;
  return (
    <InTreeOverlay visible={mounted} onRequestClose={onClose}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: 'black',
            opacity: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 0.54],
            }),
          },
        ]}
      />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="关闭"
        activeOpacity={1}
        onPress={onClose}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        testID="source-bottom-sheet"
        pointerEvents={visible ? 'auto' : 'none'}
        onLayout={event => {
          const value = event.nativeEvent.layout.height;
          if (value > 0) {
            heightRef.current = value;
            setHeight(value);
          }
        }}
        style={[
          styles.sheet,
          {
            backgroundColor: color,
            maxHeight,
            transform: [
              {
                translateY: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [extent, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View
          testID="source-bottom-sheet-handle"
          style={styles.handleSlot}
          {...responder.panHandlers}
        >
          <View
            testID="source-bottom-sheet-handle-action"
            accessible
            accessibilityRole="button"
            accessibilityLabel="关闭"
            onAccessibilityTap={onClose}
            style={styles.handleAction}
          >
            <View style={[styles.handle, { backgroundColor: handleColor }]} />
          </View>
        </View>
        {snapshot.current}
      </Animated.View>
    </InTreeOverlay>
  );
}
const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  handleSlot: { height: 48, alignItems: 'center', justifyContent: 'center' },
  handleAction: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: { height: 4, width: 32, borderRadius: 2 },
});
