import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import PageHeader from '../../components/PageHeader';
import DurationPicker, {
  formatExitDuration,
} from '../../components/duration-picker';
import { ThemeSwitch } from '../../components/theme-controls';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { useAppTheme, useThemeStyles } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import { appDataStore } from '../../services/storageNative';
import { LocalStorageService } from '../../services/LocalStorageService';
import { validExitMinutes } from '../../services/AutoExitTimer';

export default function AutoExitSettingsPage() {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [enabled, setEnabled] = useState(false),
    [minutes, setMinutes] = useState(60);
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [editing, setEditing] = useState(false);
  const { dialog, showMessage } = useInTreeDialog();
  useEffect(() => {
    let mounted = true,
      revision = 0;
    const refresh = () => {
      const current = ++revision;
      void appDataStore
        .readValues()
        .then(values => {
          if (!mounted || current !== revision) return;
          setEnabled(values[LocalStorageService.kAutoExitEnable] === true);
          setMinutes(
            validExitMinutes(values[LocalStorageService.kAutoExitDuration]),
          );
          setReady(true);
        })
        .catch(() => {
          if (mounted)
            void showMessage('读取失败', '定时关闭设置读取失败，请返回重试');
        });
    };
    const unsubscribe = appDataStore.subscribe(refresh);
    refresh();
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [showMessage]);
  const toggle = async (value: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await LocalStorageService.getInstance().setValue(
        LocalStorageService.kAutoExitEnable,
        value,
      );
    } catch {
      void showMessage('保存失败', '定时关闭设置未保存，请重试');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.container}>
      <PageHeader title="定时关闭设置" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 12 },
        ]}
      >
        {!ready ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.label}>启用定时关闭</Text>
              <ThemeSwitch
                accessibilityLabel="启用全局定时关闭"
                value={enabled}
                disabled={busy}
                onValueChange={value => {
                  void toggle(value);
                }}
              />
            </View>
            {enabled && (
              <>
                <View style={styles.divider} />
                <TouchableOpacity
                  style={styles.row}
                  accessibilityRole="button"
                  onPress={() => setEditing(true)}
                >
                  <View style={styles.labels}>
                    <Text style={styles.label}>自动关闭时间</Text>
                    <Text style={styles.subtitle}>从进入直播间开始倒计时</Text>
                  </View>
                  <Text style={styles.value}>
                    {formatExitDuration(minutes)}
                  </Text>
                  <Icon
                    name="chevron-right"
                    size={24}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      </ScrollView>
      <DurationPicker
        visible={editing}
        minutes={minutes}
        onCancel={() => setEditing(false)}
        onSave={async value => {
          await LocalStorageService.getInstance().setValue(
            LocalStorageService.kAutoExitDuration,
            value,
          );
          setEditing(false);
        }}
      />
      {dialog}
    </View>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 12 },
    card: {
      backgroundColor: colors.settingsCard,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: 'rgba(158,158,158,0.098)',
      overflow: 'hidden',
    },
    row: {
      minHeight: 56,
      paddingLeft: 16,
      paddingRight: 8,
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    label: { flexGrow: 1, flexShrink: 1, color: colors.text, fontSize: 16 },
    labels: { flex: 1 },
    subtitle: { marginTop: 4, fontSize: 12, color: colors.muted },
    value: { fontSize: 14, color: colors.textSecondary },
    divider: {
      height: 1,
      marginHorizontal: 12,
      backgroundColor: colors.divider,
    },
  });
