import { useThemeStyles } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
import React, { ReactNode, useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  findNodeHandle,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text } from './text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScopedOverlay } from './scoped-overlay';
import useOverlayEscape from './use-overlay-escape';

interface InTreeDialogProps {
  visible: boolean;
  avoidKeyboard?: boolean;
  width?: number;
  standardPadding?: boolean;
  title: string;
  children: ReactNode;
  onRequestClose: () => void;
  actions: { label: string; onPress: () => void }[];
}

/** 宿主页根树内弹窗；返回键/遮罩关闭，正文可滚动且按钮不覆盖正文。尺寸为逻辑点。 */
export default function InTreeDialog({
  visible,
  avoidKeyboard = false,
  width,
  standardPadding = false,
  title,
  children,
  onRequestClose,
  actions,
}: InTreeDialogProps) {
  const styles = useThemeStyles(createStyles);
  const escape = useOverlayEscape(visible, onRequestClose);

  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const close = useRef(onRequestClose);
  close.current = onRequestClose;
  const heading = useRef<React.ComponentRef<typeof Text>>(null);
  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        close.current();
        return true;
      },
    );
    const timer = setTimeout(() => {
      const node = findNodeHandle(heading.current);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }, 0);
    return () => {
      subscription.remove();
      clearTimeout(timer);
    };
  }, [visible]);
  if (!visible) return null;
  const OverlayView = avoidKeyboard ? KeyboardAvoidingView : View;
  const card = (
    <View
      style={[
        styles.card,
        width ? { width, maxWidth: '100%' } : undefined,
        {
          maxHeight: Math.max(0, height - insets.top - insets.bottom - 48),
        },
      ]}
    >
      <Text
        ref={heading}
        accessibilityRole="header"
        style={[styles.title, standardPadding && { paddingBottom: 0 }]}
      >
        {title}
      </Text>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.body}
        contentContainerStyle={[
          styles.bodyContent,
          standardPadding && { paddingTop: 16, paddingBottom: 24 },
        ]}
      >
        {children}
      </ScrollView>
      <View style={[styles.actions, standardPadding && { paddingTop: 0 }]}>
        {actions.map(action => (
          <TouchableOpacity
            key={action.label}
            style={styles.button}
            accessibilityRole="button"
            onPress={action.onPress}
          >
            <Text style={styles.buttonText}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
  return (
    <ScopedOverlay>
      <OverlayView
        {...(avoidKeyboard ? { behavior: 'padding' as const } : {})}
        style={[
          styles.overlay,
          {
            paddingTop: avoidKeyboard ? 0 : insets.top + 24,
            paddingBottom: avoidKeyboard ? 0 : insets.bottom + 24,
          },
        ]}
        accessibilityViewIsModal
        importantForAccessibility="yes"
        collapsable={false}
        onAccessibilityEscape={escape}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onRequestClose}
          accessible={false}
        />
        {avoidKeyboard ? (
          <View
            pointerEvents="box-none"
            style={{
              flex: 1,
              width: '100%',
              alignItems: 'center',
              justifyContent: 'center',
              paddingTop: insets.top + 24,
              paddingBottom: insets.bottom + 24,
            }}
          >
            {card}
          </View>
        ) : (
          card
        )}
      </OverlayView>
    </ScopedOverlay>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      zIndex: 1000,
      elevation: 1000,
      backgroundColor: 'rgba(0,0,0,0.54)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 40,
    },
    card: {
      width: '100%',
      maxWidth: 560,
      backgroundColor: colors.dialog,
      borderRadius: 28,
    },
    title: {
      paddingHorizontal: 24,
      paddingTop: 24,
      paddingBottom: 16,
      fontSize: 24,
      lineHeight: 32,
      fontFamily: 'PingFangSC-Regular',
      fontWeight: '400',
      letterSpacing: 0,
      color: colors.text,
    },
    // 原版 Utils.showAlertDialog 限制滚动正文为 400，正文内上下各留 12。
    body: { flexGrow: 0, flexShrink: 1, maxHeight: 400 },
    bodyContent: { paddingHorizontal: 24, paddingVertical: 12 },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      paddingHorizontal: 24,
      paddingTop: 24,
      paddingBottom: 24,
      gap: 8,
    },
    button: {
      minWidth: 64,
      minHeight: 48,
      paddingHorizontal: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    buttonText: {
      fontSize: 14,
      lineHeight: 20.02,
      letterSpacing: 0.1,
      fontWeight: '500',
      color: colors.primary,
    },
  });
