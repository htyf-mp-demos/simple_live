import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/text';
import { ThemeSwitch, ThemeTextInput } from '../../components/theme-controls';
import PageHeader from '../../components/PageHeader';
import InTreeDialog from '../../components/in-tree-dialog';
import DurationPicker, {
  formatExitDuration,
} from '../../components/duration-picker';
import { useThemeStyles } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import { LocalStorageService } from '../../services/LocalStorageService';
import { FollowService } from '../../services/FollowService';
import { readLogicalCpuCount } from '../../services/logicalCpuCount';

/** Matches the source settings, including concurrency when automatic refresh is disabled. */
export default function FollowSettingsPage() {
  const styles = useThemeStyles(createStyles);
  const storage = LocalStorageService.getInstance();
  const follow = FollowService.getInstance();
  const [enabled, setEnabled] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [threads, setThreads] = useState(4);
  const [busy, setBusy] = useState(false);
  const [timeDialog, setTimeDialog] = useState(false);
  const [concurrencyDialog, setConcurrencyDialog] = useState(false);
  const [cores, setCores] = useState<number>();
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void Promise.all([
      storage.getValue(LocalStorageService.kAutoUpdateFollowEnable, false),
      storage.getValue(LocalStorageService.kUpdateFollowDuration, 10),
      storage.getValue(LocalStorageService.kUpdateFollowThreadCount, 4),
    ])
      .then(([e, m, t]) => {
        if (!active) return;
        setEnabled(e);
        setMinutes(m);
        setThreads(t);
      })
      .catch(() => {
        if (active) setError('读取设置失败，请重试');
      });
    return () => {
      active = false;
    };
  }, [storage]);
  useEffect(() => {
    if (!concurrencyDialog) return;
    let active = true;
    void readLogicalCpuCount()
      .then(value => {
        if (active) setCores(value);
      })
      .catch(reason => {
        if (active)
          setError(
            reason instanceof Error ? reason.message : 'CPU 核心数读取失败',
          );
      });
    return () => {
      active = false;
    };
  }, [concurrencyDialog]);
  const auto = cores
    ? Math.max(4, Math.min(20, Math.round(cores * 2.5)))
    : undefined;
  const save = async (
    key: string,
    value: number | boolean,
    commit: () => void,
  ) => {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await storage.setValue(key, value);
      await follow.initTimer();
      commit();
      return true;
    } catch {
      setError('保存失败，请重试');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const setConcurrency = async (value: number) => {
    if (value === 0 && !cores) {
      setError('CPU 核心数读取后可选择自动，或选择手动并发数');
      return;
    }
    await save(LocalStorageService.kUpdateFollowThreadCount, value, () => {
      setThreads(value);
      setConcurrencyDialog(false);
    });
  };
  const submitCustom = async () => {
    if (!/^\d{1,2}$/.test(custom) || Number(custom) > 20) {
      setError('请输入 0–20 之间的整数');
      return;
    }
    await setConcurrency(Number(custom));
  };
  return (
    <View style={styles.container}>
      <PageHeader title="关注设置" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={[styles.label, { flex: 1 }]}>
              自动更新关注直播状态
            </Text>
            <ThemeSwitch
              accessibilityLabel="自动更新关注直播状态"
              value={enabled}
              disabled={busy}
              onValueChange={(value: boolean) => {
                void save(
                  LocalStorageService.kAutoUpdateFollowEnable,
                  value,
                  () => setEnabled(value),
                );
              }}
            />
          </View>
          {enabled && (
            <>
              <View style={styles.divider} />
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.row}
                disabled={busy}
                onPress={() => {
                  setError('');
                  setTimeDialog(true);
                }}
              >
                <Text style={styles.label}>自动更新间隔</Text>
                <Text style={styles.value}>{formatExitDuration(minutes)}</Text>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>
            </>
          )}
          <View style={styles.divider} />
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.row}
            disabled={busy}
            onPress={() => {
              setCustom('');
              setError('');
              setConcurrencyDialog(true);
            }}
          >
            <View style={styles.info}>
              <Text style={styles.label}>更新并发数</Text>
              <Text style={styles.subtitle}>
                0 = 自动根据 CPU 核心数优化（推荐），或手动设置 1-20
              </Text>
            </View>
            <Text style={styles.value}>
              {threads === 0 ? '自动 (根据 CPU 核心数)' : String(threads)}
            </Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        </View>
        {!!error && !concurrencyDialog && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
      </ScrollView>
      <DurationPicker
        visible={timeDialog}
        title="输入时间"
        fieldLabel="更新间隔"
        minutes={minutes}
        onCancel={() => {
          if (!busy) setTimeDialog(false);
        }}
        onSave={async value => {
          const saved = await save(
            LocalStorageService.kUpdateFollowDuration,
            value,
            () => {
              setMinutes(value);
              setTimeDialog(false);
            },
          );
          if (!saved) throw new Error('保存失败');
        }}
      />
      <InTreeDialog
        visible={concurrencyDialog}
        title="设置更新并发数"
        onRequestClose={() => {
          if (!busy) setConcurrencyDialog(false);
        }}
        actions={[
          {
            label: '取消',
            onPress: () => {
              if (!busy) setConcurrencyDialog(false);
            },
          },
        ]}
      >
        <Text style={styles.subtitle}>CPU 核心数: {cores ?? '读取中…'}</Text>
        <Text style={styles.subtitle}>自动推荐值: {auto ?? '读取中…'}</Text>
        <Text style={styles.choose}>选择并发数：</Text>
        <View style={styles.choices}>
          {[0, 4, 8, 12, 16, 20].map(value => (
            <TouchableOpacity
              key={value}
              accessibilityRole="radio"
              accessibilityState={{
                checked: threads === value,
                disabled: busy || (value === 0 && !cores),
              }}
              style={[styles.chip, threads === value && styles.selectedChip]}
              disabled={busy || (value === 0 && !cores)}
              onPress={() => {
                void setConcurrency(value);
              }}
            >
              <Text style={styles.chipText}>
                {value === 0 ? `自动 (${auto ?? '…'})` : String(value)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.choose}>自定义 (1-20)</Text>
        <ThemeTextInput
          accessibilityLabel="自定义并发数"
          value={custom}
          onChangeText={setCustom}
          keyboardType="numbers-and-punctuation"
          returnKeyType="done"
          maxLength={2}
          editable={!busy}
          placeholder="输入 1-20 之间的数字"
          style={styles.input}
          onSubmitEditing={() => {
            void submitCustom();
          }}
        />
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
      </InTreeDialog>
    </View>
  );
}
const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    content: { padding: 12 },
    card: {
      backgroundColor: c.settingsCard,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: 'rgba(158,158,158,0.098)',
      overflow: 'hidden',
    },
    row: {
      minHeight: 56,
      paddingLeft: 16,
      paddingRight: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    label: { fontSize: 16, color: c.text },
    info: { flex: 1, paddingVertical: 12 },
    value: {
      marginLeft: 'auto',
      fontSize: 14,
      color: c.textSecondary,
      flexShrink: 1,
    },
    subtitle: { fontSize: 12, color: c.textSecondary },
    chevron: { fontSize: 24, color: c.textSecondary, marginLeft: 4 },
    divider: { height: 1, backgroundColor: c.divider, marginHorizontal: 12 },
    choose: { fontSize: 14, color: c.text, marginTop: 16, marginBottom: 8 },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      minHeight: 32,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.outline,
      paddingHorizontal: 12,
      justifyContent: 'center',
    },
    selectedChip: { backgroundColor: c.primaryContainer },
    chipText: { fontSize: 14, color: c.text },
    input: {
      minHeight: 56,
      borderWidth: 1,
      borderColor: c.outline,
      borderRadius: 4,
      padding: 12,
      color: c.text,
      fontSize: 16,
    },
    error: { fontSize: 14, color: c.error, marginTop: 12 },
  });
