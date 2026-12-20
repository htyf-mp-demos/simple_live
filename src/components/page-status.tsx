import { useThemeStyles } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './text';
import SourceFontRuns, { sourceFontPaintStyle } from './source-font-runs';
import LottieView from 'lottie-react-native';

/** 复用 Flutter 原版状态动画和文案；错误及空态均可点击刷新。 */
export default function PageStatus({
  error,
  onRefresh,
}: {
  error?: string | null;
  onRefresh: () => void;
}) {
  const styles = useThemeStyles(createStyles);

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.content}
        onPress={onRefresh}
        accessibilityRole="button"
        accessibilityLabel={
          error ? `${error}，点击刷新` : '这里什么都没有，点击刷新'
        }
      >
        <LottieView
          source={
            error
              ? require('../assets/lotties/error.json')
              : require('../assets/lotties/empty.json')
          }
          autoPlay
          loop={false}
          // Flutter Lottie defaults to scaleDown: preserve the 120pt empty asset
          // inside its 200pt canvas, while the larger error asset is scaled down.
          resizeMode={error ? 'contain' : 'center'}
          style={error ? styles.error : styles.empty}
        />
        <Text style={[styles.text, sourceFontPaintStyle(0.25)]}>
          <SourceFontRuns
            value={error ? `${error}\n点击刷新` : '这里什么都没有'}
            size={12}
            spacing={0.25}
          />
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: { padding: 12, alignItems: 'center' },
    error: { width: 260, height: (260 * 900) / 1080 },
    empty: { width: 200, height: 200 },
    text: {
      fontSize: 12,
      lineHeight: 120 / 7,
      letterSpacing: 0.25,
      color: '#9e9e9e',
      textAlign: 'center',
    },
  });
