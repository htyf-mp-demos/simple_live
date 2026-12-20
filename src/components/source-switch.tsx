import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  GestureResponderEvent,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { useAppTheme } from '../app/theme';

const mix = (a: string, b: string, t: number) => {
  const part = (i: number) =>
    Math.round(
      parseInt(a.slice(i, i + 2), 16) * (1 - t) +
        parseInt(b.slice(i, i + 2), 16) * t,
    )
      .toString(16)
      .padStart(2, '0');
  return `#${part(1)}${part(3)}${part(5)}`;
};
// Flutter Cubic stops its binary search at .001; RN Easing.bezier uses a
// different numerical solver. Keep the original sampled painter geometry.
const cubic =
  (a: number, b: number, c: number, d: number) => (value: number) => {
    if (value <= 0 || value >= 1) return value <= 0 ? 0 : 1;
    const evaluate = (u: number, v: number, t: number) =>
      3 * u * (1 - t) ** 2 * t + 3 * v * (1 - t) * t * t + t * t * t;
    let low = 0,
      high = 1;
    for (;;) {
      const t = (low + high) / 2,
        estimate = evaluate(a, c, t);
      if (Math.abs(value - estimate) < 0.001) return evaluate(b, d, t);
      if (estimate < value) low = t;
      else high = t;
    }
  };
const back = cubic(0.175, 0.885, 0.32, 1.275),
  easeOut = cubic(0, 0, 0.58, 1),
  easeIn = cubic(0.42, 0, 1, 1);
const a = cubic(0.31, 0, 0.56, 1),
  b = cubic(0.2, 0, 0, 1),
  reactionCurve = cubic(0.4, 0, 0.2, 1);
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Flutter 3.47.1 Material3 Switch (not Switch.adaptive). No host/native
 * theme changes. The track outline is transparent in SettingsSwitch. */
export default function SourceSwitch({
  value,
  onChange,
  label,
  disabled = false,
  accessible = true,
}: {
  value: boolean;
  onChange(value: boolean): void;
  label: string;
  disabled?: boolean;
  accessible?: boolean;
}) {
  const { colors } = useAppTheme();
  const raw = useRef(new Animated.Value(value ? 1 : 0)).current;
  const reactionRaw = useRef(new Animated.Value(0)).current;
  const [reactionProgress, setReactionProgress] = useState(0);
  const pressDeadline = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const reactionDirection = useRef<'forward' | 'reverse'>('forward');
  const positionStatus = useRef<'forward' | 'reverse' | 'idle'>('idle');
  const curveDirection = useRef<boolean | undefined>(undefined);
  const pressRadii = useRef({ inactive: 16, active: 24, skip: false });
  const current = useRef(value ? 1 : 0),
    previous = useRef(value),
    direction = useRef(value);
  const [position, setPosition] = useState(value ? 1 : 0),
    [pressed, setPressed] = useState(false);
  const linearPosition = useRef(false);
  const needsPositionAnimation = useRef(false);
  const [releaseRevision, setReleaseRevision] = useState(0);
  const gesture = useRef<
    | {
        id: GestureResponderEvent['nativeEvent']['identifier'];
        x: number;
        y: number;
        start: number;
        drag: boolean;
        cancel: boolean;
      }
    | undefined
  >(undefined);
  const latest = useRef({ value, onChange, disabled });
  latest.current = { value, onChange, disabled };
  useEffect(() => {
    const id = raw.addListener(({ value: next }) => {
      current.current = next;
      setPosition(next);
    });
    const reactionID = reactionRaw.addListener(({ value: next }) =>
      setReactionProgress(next),
    );
    return () => {
      raw.removeListener(id);
      raw.stopAnimation();
      reactionRaw.removeListener(reactionID);
      reactionRaw.stopAnimation();
      if (pressDeadline.current !== undefined)
        clearTimeout(pressDeadline.current);
    };
  }, [raw, reactionRaw]);
  const beginReaction = () => {
    if (pressDeadline.current !== undefined)
      clearTimeout(pressDeadline.current);
    pressDeadline.current = undefined;
    reactionDirection.current = 'forward';
    setPressed(true);
    Animated.timing(reactionRaw, {
      toValue: 1,
      duration: 100 * (1 - reactionProgress),
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();
  };
  const endReaction = () => {
    if (pressDeadline.current !== undefined)
      clearTimeout(pressDeadline.current);
    pressDeadline.current = undefined;
    reactionDirection.current = 'reverse';
    setPressed(false);
    Animated.timing(reactionRaw, {
      toValue: 0,
      duration: 100 * reactionProgress,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();
  };
  const animate = (next: boolean) => {
    direction.current = next;
    positionStatus.current = next ? 'forward' : 'reverse';
    curveDirection.current ??= next;
    Animated.timing(raw, {
      toValue: next ? 1 : 0,
      duration: 300 * Math.abs((next ? 1 : 0) - current.current),
      easing: Easing.linear,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        positionStatus.current = 'idle';
        curveDirection.current = undefined;
      }
    });
  };
  useEffect(() => {
    if (previous.current === value && !needsPositionAnimation.current) return;
    previous.current = value;
    needsPositionAnimation.current = false;
    if (current.current === 0 || current.current === 1)
      linearPosition.current = false;
    if (!gesture.current?.drag) animate(value);
  }, [value, releaseRevision]);
  const start = (event: GestureResponderEvent) => {
    const e = event.nativeEvent;
    gesture.current = {
      id: e.identifier,
      x: e.pageX,
      y: e.pageY,
      start: current.current,
      drag: false,
      cancel: false,
    };
    pressDeadline.current = setTimeout(() => {
      if (gesture.current && !gesture.current.cancel) beginReaction();
    }, 100);
  };
  const finish = (cancelled: boolean) => {
    const g = gesture.current;
    if (!g) return;
    gesture.current = undefined;
    endReaction();
    const props = latest.current;
    if (cancelled || g.cancel || props.disabled) {
      animate(props.value);
      return;
    }
    const next = g.drag ? current.current >= 0.5 : !props.value;
    if (next !== props.value) {
      props.onChange(next);
      if (g.drag) {
        // The next render determines the committed value. A rejecting parent
        // restores the old endpoint; a committing parent finishes the drag.
        needsPositionAnimation.current = true;
        setReleaseRevision(revision => revision + 1);
      }
      return;
    }
    animate(props.value);
  };
  const p = clamp(position);
  const forwardCurve = curveDirection.current ?? direction.current;
  const visual = linearPosition.current
    ? p
    : forwardCurve
      ? back(p)
      : 1 - back(1 - p);
  const tint = forwardCurve ? easeOut(p) : easeIn(p);
  const reaction = reactionCurve(clamp(reactionProgress));
  const reacting = pressed || reaction > 0;
  if (reactionDirection.current === 'reverse' && !pressRadii.current.skip)
    pressRadii.current.skip = true;
  else {
    pressRadii.current.skip = false;
    if (pressed && reaction >= 1) {
      pressRadii.current.inactive = 28;
      pressRadii.current.active = 28;
    }
    if (visual === 0) {
      pressRadii.current.inactive = 16 + 12 * reaction;
      pressRadii.current.active = 24;
    }
    if (visual === 1) {
      pressRadii.current.active = 24 + 4 * reaction;
      pressRadii.current.inactive = 16;
    }
  }
  const inactiveSize = pressRadii.current.inactive,
    activeSize = pressRadii.current.active;
  let width = activeSize,
    height = activeSize;
  if (pressed && reaction >= 1) {
    width = height = 28;
  } else if (direction.current) {
    if (p < 0.11) {
      const t = a(p / 0.11);
      width = inactiveSize + (34 - inactiveSize) * t;
      height = inactiveSize + (22 - inactiveSize) * t;
    } else if (p < 0.83) {
      const t = b((p - 0.11) / 0.72);
      width = 34 + (activeSize - 34) * t;
      height = 22 + (activeSize - 22) * t;
    }
  } else {
    if (p < 0.17) {
      width = height = inactiveSize;
    } else if (p < 0.89) {
      const t = 1 - b(1 - (p - 0.17) / 0.72);
      width = inactiveSize + (34 - inactiveSize) * t;
      height = inactiveSize + (22 - inactiveSize) * t;
    } else {
      const t = 1 - a(1 - (p - 0.89) / 0.11);
      width = 34 + (activeSize - 34) * t;
      height = 22 + (activeSize - 22) * t;
    }
  }
  const selected =
    reacting || positionStatus.current === 'reverse'
      ? colors.primaryContainer
      : colors.onPrimary;
  const inactive =
    reacting || positionStatus.current === 'forward'
      ? colors.textSecondary
      : colors.outline;
  return (
    <View
      accessible={accessible}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      accessibilityActions={[{ name: 'activate', label: label }]}
      onAccessibilityTap={() => !disabled && onChange(!value)}
      onAccessibilityAction={event => {
        if (event.nativeEvent.actionName === 'activate' && !disabled)
          onChange(!value);
      }}
      style={[styles.control, disabled && { opacity: 0.38 }]}
      onStartShouldSetResponder={() => !disabled}
      onResponderGrant={start}
      onResponderMove={event => {
        const g = gesture.current,
          e = event.nativeEvent;
        if (!g || e.identifier !== g.id) return;
        if (g.cancel) return;
        const dx = e.pageX - g.x,
          dy = e.pageY - g.y;
        if (!g.drag && (Math.abs(dx) > 18 || Math.abs(dy) > 18)) {
          if (Math.abs(dx) > Math.abs(dy)) {
            g.drag = true;
            raw.stopAnimation();
            beginReaction();
            linearPosition.current = true;
            g.x = e.pageX;
            g.start = current.current;
            return;
          } else {
            g.cancel = true;
            endReaction();
          }
        }
        if (g.drag) {
          const next = clamp(g.start + dx / 20);
          current.current = next;
          raw.setValue(next);
        }
      }}
      onResponderEnd={event => {
        if (gesture.current?.id === event.nativeEvent.identifier) finish(false);
      }}
      onResponderRelease={event => {
        if (gesture.current?.id === event.nativeEvent.identifier) finish(false);
      }}
      onResponderTerminationRequest={() => !gesture.current?.drag}
      onResponderTerminate={() => finish(true)}
    >
      <Svg pointerEvents="none" accessible={false} width={60} height={40}>
        <Rect
          x={4}
          y={4}
          width={52}
          height={32}
          rx={16}
          fill={mix(colors.surfaceHighest, colors.primary, tint)}
        />
        {reaction > 0 && (
          <Circle
            cx={20 + 20 * visual - width / 2 + height / 2}
            cy={20}
            r={20 * reaction}
            fill={mix(colors.onSurface, colors.primary, clamp(visual))}
            fillOpacity={26 / 255}
          />
        )}
        <Rect
          x={20 + 20 * visual - width / 2}
          y={20 - height / 2}
          width={width}
          height={height}
          rx={height / 2}
          fill={mix(inactive, selected, tint)}
        />
      </Svg>
    </View>
  );
}
const styles = StyleSheet.create({ control: { width: 60, height: 40 } });
