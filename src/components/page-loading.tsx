import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../app/theme';

/** 原版 AppLoaddingWidget 的 20 pt Cupertino 转圈与 12 pt 圆形衬底。 */
export default function PageLoading() {
  const { colors, dark } = useAppTheme();
  return (
    <View style={styles.center} pointerEvents="none">
      <View
        style={[
          styles.circle,
          {
            backgroundColor: colors.surfaceLow,
            shadowOpacity: dark ? 0 : 50 / 255,
          },
        ]}
      >
        <ActivityIndicator size="small" color={colors.textSecondary} />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    padding: 12,
    borderRadius: 24,
    shadowColor: '#808080',
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
});
