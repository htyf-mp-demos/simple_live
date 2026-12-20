import React, { useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { ScopedOverlay } from './scoped-overlay';
import useOverlayEscape from './use-overlay-escape';

/** 复杂播放器菜单仍留在小程序根视图中，不创建宿主之外的原生 Modal。 */
export default function InTreeOverlay({
  visible,
  onRequestClose,
  children,
}: {
  visible: boolean;
  onRequestClose: () => void;
  children: React.ReactNode;
}) {
  const escape = useOverlayEscape(visible, onRequestClose);
  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        onRequestClose();
        return true;
      },
    );
    return () => subscription.remove();
  }, [visible, onRequestClose]);
  if (!visible) return null;
  return (
    <ScopedOverlay>
      <View
        style={styles.overlay}
        collapsable={false}
        accessibilityViewIsModal
        importantForAccessibility="yes"
        onAccessibilityEscape={escape}
      >
        {children}
      </View>
    </ScopedOverlay>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 2000,
    elevation: 2000,
  },
});
