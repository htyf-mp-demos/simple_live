import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import Icon from 'react-native-vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PageHeader from '../../components/PageHeader';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { useAppTheme, useThemeStyles } from '../../app/theme';
import { THEME_SEEDS, ThemeColors, ThemeMode } from '../../app/themeColors';

const options: { value: ThemeMode; title: string }[] = [
  { value: 0, title: '跟随系统' },
  { value: 1, title: '浅色模式' },
  { value: 2, title: '深色模式' },
];

/** 对应原版 RadioListTile / SettingsCard 与八个种子色；切换不重建导航和播放器。 */
export default function AppStyleSettingPage() {
  const { preferences, colors, setMode, setSeed, setDynamic } = useAppTheme();
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { showMessage, dialog } = useInTreeDialog();
  const [busy, setBusy] = useState(false);
  const save = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch {
      void showMessage('保存失败', '外观设置未保存，请重试');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.container}>
      <PageHeader title="外观设置" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 12 },
        ]}
      >
        <Text style={[styles.sectionTitle, { paddingTop: 0 }]}>显示主题</Text>
        <View style={styles.card} accessibilityRole="radiogroup">
          {options.map(option => (
            <TouchableOpacity
              key={option.value}
              style={styles.radioRow}
              accessibilityRole="radio"
              accessibilityState={{
                checked: preferences.mode === option.value,
                disabled: busy,
              }}
              disabled={busy}
              onPress={() => {
                void save(() => setMode(option.value));
              }}
            >
              <View
                style={[
                  styles.radio,
                  {
                    borderColor:
                      preferences.mode === option.value
                        ? colors.primary
                        : colors.textSecondary,
                  },
                ]}
              >
                {preferences.mode === option.value && (
                  <View style={styles.radioDot} />
                )}
              </View>
              <Text style={styles.label}>{option.title}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[styles.sectionTitle, { marginTop: 12 }]}>主题颜色</Text>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <Text style={styles.label}>动态取色</Text>
            <Switch
              accessibilityLabel="动态取色"
              value={preferences.dynamic}
              disabled={busy}
              trackColor={{ false: colors.surfaceHigh, true: colors.primary }}
              thumbColor={
                preferences.dynamic ? colors.onPrimary : colors.outline
              }
              onValueChange={value => {
                void save(() => setDynamic(value));
              }}
            />
          </View>
          {!preferences.dynamic && (
            <>
              <View style={styles.divider} />
              <View style={styles.swatches}>
                {THEME_SEEDS.map((seed, index) => (
                  <TouchableOpacity
                    key={seed}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: `#${(seed & 0xffffff).toString(16).padStart(6, '0')}`,
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityLabel={
                      [
                        '红色',
                        '蓝色',
                        '粉色',
                        '紫色',
                        '青色',
                        '绿色',
                        '黄色',
                        '橙色',
                      ][index]
                    }
                    accessibilityState={{
                      checked: preferences.seed === seed,
                      disabled: busy,
                    }}
                    disabled={busy}
                    onPress={() => {
                      void save(() => setSeed(seed));
                    }}
                  >
                    {preferences.seed === seed && (
                      <Icon name="check" color="#fff" size={24} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
      {dialog}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 12 },
    sectionTitle: {
      padding: 12,
      fontSize: 14,
      fontWeight: '500',
      color: colors.text,
    },
    card: {
      backgroundColor: colors.settingsCard,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: 'rgba(158,158,158,0.098)',
      overflow: 'hidden',
    },
    radioRow: {
      minHeight: 48,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
    },
    radio: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      margin: 12,
    },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
    },
    label: { flex: 1, fontSize: 16, color: colors.text },
    switchRow: {
      minHeight: 56,
      paddingLeft: 16,
      paddingRight: 8,
      flexDirection: 'row',
      alignItems: 'center',
    },
    divider: {
      height: 1,
      marginHorizontal: 12,
      backgroundColor: colors.divider,
    },
    swatches: { padding: 12, gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
    swatch: {
      width: 36,
      height: 36,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: 'rgba(158,158,158,0.196)',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
