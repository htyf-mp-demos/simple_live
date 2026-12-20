import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './text';
import InTreeDialog from './in-tree-dialog';
import { ThemeTextInput } from './theme-controls';
import { useThemeStyles } from '../app/theme';
import { ThemeColors } from '../app/themeColors';

export function formatExitDuration(minutes: number): string {
  return `${Math.floor(minutes / 60)}小时${minutes % 60}分钟`;
}

/** 原版 inputOnly 的 24 小时时长输入；取消不写入，保存失败可原地重试。 */
export default function DurationPicker({
  visible,
  minutes,
  onCancel,
  onSave,
  title = '设置关闭时间',
  fieldLabel = '关闭时间',
}: {
  visible: boolean;
  minutes: number;
  onCancel: () => void;
  onSave: (minutes: number) => Promise<void>;
  title?: string;
  fieldLabel?: string;
}) {
  const styles = useThemeStyles(createStyles);
  const [hours, setHours] = useState('1'),
    [remaining, setRemaining] = useState('0');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    if (visible) {
      setHours(String(Math.floor(minutes / 60)));
      setRemaining(String(minutes % 60));
      setError('');
    }
  }, [visible, minutes]);
  const cancel = () => {
    if (!busy) onCancel();
  };
  const save = async () => {
    if (busy) return;
    const hour = Number(hours),
      minute = Number(remaining);
    if (
      !/^\d{1,2}$/.test(hours) ||
      !/^\d{1,2}$/.test(remaining) ||
      hour > 23 ||
      minute > 59 ||
      hour * 60 + minute === 0
    ) {
      setError('请输入 00:01 至 23:59 的有效时间');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave(hour * 60 + minute);
    } catch {
      setError('保存失败，请重试');
    } finally {
      setBusy(false);
    }
  };
  return (
    <InTreeDialog
      visible={visible}
      title={title}
      onRequestClose={cancel}
      actions={[
        { label: '取消', onPress: cancel },
        {
          label: busy ? '正在保存…' : '确定',
          onPress: () => {
            void save();
          },
        },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.field}>
          <Text style={styles.label}>小时</Text>
          <ThemeTextInput
            accessibilityLabel={`${fieldLabel}小时`}
            value={hours}
            onChangeText={setHours}
            keyboardType="number-pad"
            maxLength={2}
            style={styles.input}
            editable={!busy}
            selectTextOnFocus
          />
        </View>
        <Text style={styles.colon}>:</Text>
        <View style={styles.field}>
          <Text style={styles.label}>分钟</Text>
          <ThemeTextInput
            accessibilityLabel={`${fieldLabel}分钟`}
            value={remaining}
            onChangeText={setRemaining}
            keyboardType="number-pad"
            maxLength={2}
            style={styles.input}
            editable={!busy}
            selectTextOnFocus
          />
        </View>
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </InTreeDialog>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: 12,
      alignItems: 'center',
      paddingVertical: 8,
    },
    field: { flex: 1 },
    label: { color: colors.textSecondary, fontSize: 14, marginBottom: 8 },
    input: {
      color: colors.text,
      backgroundColor: colors.surfaceLow,
      fontSize: 28,
      borderRadius: 8,
      textAlign: 'center',
      minHeight: 60,
      padding: 8,
    },
    colon: { fontSize: 28, color: colors.text, marginTop: 20 },
    error: { fontSize: 14, color: colors.error, marginTop: 12 },
  });
