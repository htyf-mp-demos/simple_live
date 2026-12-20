import React, { forwardRef } from 'react';
import { Switch, TextInput } from 'react-native';
import { useAppTheme } from '../app/theme';

/** 输入法外观、占位文字及原版 1.0 字号缩放仅在当前小程序生效。 */
export const ThemeTextInput = forwardRef<
  React.ComponentRef<typeof TextInput>,
  React.ComponentProps<typeof TextInput>
>(
  (
    {
      style,
      placeholderTextColor,
      selectionColor,
      keyboardAppearance,
      ...props
    },
    ref,
  ) => {
    const { colors, dark } = useAppTheme();
    return (
      <TextInput
        {...props}
        ref={ref}
        allowFontScaling={false}
        maxFontSizeMultiplier={1}
        style={[{ color: colors.text }, style]}
        placeholderTextColor={placeholderTextColor ?? colors.textSecondary}
        selectionColor={selectionColor ?? colors.primary}
        keyboardAppearance={keyboardAppearance ?? (dark ? 'dark' : 'light')}
      />
    );
  },
);

export function ThemeSwitch(props: React.ComponentProps<typeof Switch>) {
  const { colors } = useAppTheme();
  return (
    <Switch
      {...props}
      trackColor={{ false: colors.surfaceHigh, true: colors.primary }}
      thumbColor={props.value ? colors.onPrimary : colors.outline}
    />
  );
}
