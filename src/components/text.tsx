import React, { forwardRef } from 'react';
import { Text as NativeText, TextProps as NativeTextProps } from 'react-native';

export type TextProps = Omit<
  NativeTextProps,
  'allowFontScaling' | 'maxFontSizeMultiplier'
>;

/**
 * 原版 MyApp 的 MediaQuery 将 textScaler 固定为 1.0。
 * 仅约束本小程序文字，保留原生文字属性和 ref，不修改宿主共享的 Text.defaultProps。
 */
export const Text = forwardRef<
  React.ComponentRef<typeof NativeText>,
  TextProps
>((props, ref) => (
  <NativeText
    {...props}
    ref={ref}
    allowFontScaling={false}
    maxFontSizeMultiplier={1}
  />
));
Text.displayName = 'AppText';
