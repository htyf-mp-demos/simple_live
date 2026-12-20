import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../app/theme';

/** Pinned Flutter RadioListTile uses a40pt control, radius8 + centered2pt
 * stroke, radius4.5 inner dot and200ms easeIn (reverse easeOut in value-space).
 * Native ink/reaction pixels remain a separate comparison from this geometry. */
export default function SourceRadio({
  selected,
  disabled = false,
}: {
  selected: boolean;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  const position = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const previous = useRef(selected);
  useEffect(() => {
    if (previous.current === selected) return;
    previous.current = selected;
    const animation = Animated.timing(position, {
      toValue: selected ? 1 : 0,
      duration: 200,
      easing: Easing.bezier(0.42, 0, 1, 1),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [selected, position]);
  const active = disabled ? colors.onSurface : colors.primary;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={[styles.control, disabled && { opacity: 0.38 }]}
    >
      <Animated.View
        style={[
          styles.ring,
          {
            borderColor: position.interpolate({
              inputRange: [0, 1],
              outputRange: [
                disabled ? colors.onSurface : colors.textSecondary,
                active,
              ],
            }),
          },
        ]}
      />
      <Animated.View
        style={[
          styles.dot,
          { backgroundColor: active, transform: [{ scale: position }] },
        ]}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  control: { width: 40, height: 40 },
  ring: {
    position: 'absolute',
    left: 11,
    top: 11,
    width: 18,
    height: 18,
    borderWidth: 2,
    borderRadius: 9,
  },
  dot: {
    position: 'absolute',
    left: 15.5,
    top: 15.5,
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
});
