import React, { useEffect, useState, useSyncExternalStore } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from './text';
import Icon from 'react-native-vector-icons/Feather';
import { AutoExitTimer } from '../services/AutoExitTimer';
import { LocalStorageService } from '../services/LocalStorageService';
import { useAppTheme, useThemeStyles } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
import InTreeDialog from './in-tree-dialog';
import DurationPicker, { formatExitDuration } from './duration-picker';
import { ThemeSwitch } from './theme-controls';

export default function RoomAutoExit({
  timer,
  visible,
  onClose,
}: {
  timer: AutoExitTimer;
  visible: boolean;
  onClose: () => void;
}) {
  const state = useSyncExternalStore(timer.subscribe, timer.getDisplaySnapshot);
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();
  const [delaying, setDelaying] = useState(false),
    [editingTime, setEditingTime] = useState(false);
  const closeSettings = () => {
    setDelaying(false);
    onClose();
  };
  const blocked = state.ready && !timer.editable;
  const open = visible || delaying;
  useEffect(() => {
    if (state.phase === 'expiring') {
      Keyboard.dismiss();
      setEditingTime(false);
    }
  }, [state.phase]);
  return (
    <>
      <InTreeDialog
        visible={open && !editingTime && state.phase !== 'expiring'}
        title="定时关闭"
        onRequestClose={closeSettings}
        actions={[{ label: '关闭', onPress: closeSettings }]}
      >
        {!state.ready ? (
          <ActivityIndicator color={colors.primary} />
        ) : blocked ? (
          <Text style={styles.text}>已设置了全局定时关闭</Text>
        ) : (
          <>
            <View style={styles.row}>
              <Text style={styles.text}>启用定时关闭</Text>
              <ThemeSwitch
                accessibilityLabel="启用房间定时关闭"
                value={state.enabled}
                onValueChange={value => timer.setEnabled(value)}
              />
            </View>
            <TouchableOpacity
              style={styles.row}
              accessibilityRole="button"
              disabled={!state.enabled}
              onPress={() => setEditingTime(true)}
            >
              <Text
                style={[
                  styles.text,
                  !state.enabled && { color: colors.disabled },
                ]}
              >
                自动关闭时间：{formatExitDuration(state.minutes)}
              </Text>
              <Icon
                name="chevron-right"
                size={20}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            {state.enabled && (
              <Text style={styles.hint}>
                剩余 {state.remainingMinutes} 分钟
              </Text>
            )}
          </>
        )}
      </InTreeDialog>
      <DurationPicker
        visible={open && editingTime && state.phase !== 'expiring'}
        minutes={state.minutes}
        onCancel={() => setEditingTime(false)}
        onSave={async value => {
          await LocalStorageService.getInstance().setValue(
            LocalStorageService.kRoomAutoExitDuration,
            value,
          );
          timer.setMinutes(value);
          setEditingTime(false);
        }}
      />
      <InTreeDialog
        visible={state.phase === 'expiring'}
        title="延迟关闭"
        onRequestClose={() => {
          void timer.close();
        }}
        actions={[
          {
            label: '关闭',
            onPress: () => {
              void timer.close();
            },
          },
          {
            label: '延迟',
            onPress: () => {
              timer.delay();
              setDelaying(true);
            },
          },
        ]}
      >
        <Text style={styles.text}>定时关闭已到时,是否延迟关闭?</Text>
        <Text style={styles.hint}>{state.graceSeconds} 秒后自动关闭</Text>
      </InTreeDialog>
      <InTreeDialog
        visible={state.phase === 'closeFailed'}
        title="关闭失败"
        onRequestClose={() => {
          void timer.close();
        }}
        actions={[
          {
            label: '重试关闭',
            onPress: () => {
              void timer.close();
            },
          },
        ]}
      >
        <Text style={styles.text}>播放已停止，小程序未能关闭，请重试。</Text>
      </InTreeDialog>
    </>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 8,
    },
    text: { flexShrink: 1, flexGrow: 1, fontSize: 16, color: colors.text },
    hint: { color: colors.textSecondary, fontSize: 14, marginTop: 12 },
  });
