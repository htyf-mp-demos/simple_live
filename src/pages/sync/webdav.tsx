import { useAppTheme } from '../../app/theme';
import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Feather';
import PageHeader from '../../components/PageHeader';
import InTreeDialog from '../../components/in-tree-dialog';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { webDAVSync } from '../../services/syncNative';
import { allSyncData, SyncSelection } from '../../services/syncData';
import { SyncRow, SyncSection, useSyncStyles } from './components';

const options: Record<keyof SyncSelection, string> = {
  follows: '同步关注列表',
  history: '同步播放历史记录',
  shield: '同步屏蔽字',
  account: '同步哔哩哔哩账号',
};
const time = (value: number) =>
  value ? new Date(value).toLocaleString() : '--';

export default function WebDAVPage() {
  const styles = useSyncStyles();
  const { colors } = useAppTheme();

  const navigation = useNavigation<any>();
  const state = useSyncExternalStore(
    webDAVSync.subscribe,
    webDAVSync.getSnapshot,
  );
  const [selection, setSelection] = useState({ ...allSyncData });
  const [showOptions, setShowOptions] = useState(false);
  const { dialog, confirm, showMessage } = useInTreeDialog();
  const pending = useRef(false);
  useEffect(() => {
    void webDAVSync.initialize();
  }, []);
  const run = async (task: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    try {
      await task();
    } catch (error) {
      await showMessage(
        '同步失败',
        error instanceof Error ? error.message : '操作失败，请重试',
      );
    } finally {
      pending.current = false;
    }
  };
  const busy = state.status === 'busy' || state.status === 'checking';
  const signedIn = state.status === 'ready' || state.status === 'busy';
  return (
    <View style={styles.container}>
      <PageHeader title="WebDAV同步" />
      <ScrollView contentContainerStyle={styles.content}>
        <SyncSection>
          {signedIn ? (
            <>
              <SyncRow
                title="已登录"
                subtitle={state.user}
                icon="cloud"
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    if (await confirm('退出登录', '确定要登出WebDAV账号？'))
                      await webDAVSync.logout();
                  })
                }
                trailing={
                  <Icon name="log-out" size={24} color={colors.textSecondary} />
                }
              />
              <SyncRow
                title="上传到云端"
                subtitle={`上次上传：${time(state.lastUpload)}`}
                icon="upload-cloud"
                disabled={busy}
                onPress={() => run(webDAVSync.upload)}
              />
              <SyncRow
                title="恢复到本地"
                subtitle={`上次恢复：${time(state.lastRecover)}`}
                icon="download-cloud"
                disabled={busy}
                onPress={() => run(() => webDAVSync.recovery(selection))}
                onLongPress={() => setShowOptions(true)}
                trailing={
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="同步选项"
                    style={styles.button}
                    onPress={() => setShowOptions(true)}
                  >
                    <Icon
                      name="settings"
                      size={24}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                }
              />
            </>
          ) : (
            <SyncRow
              title="点击登录"
              subtitle="登录后可以同步您的所有数据"
              icon="log-in"
              disabled={busy}
              onPress={() => navigation.navigate('WebDAVConfig')}
            />
          )}
        </SyncSection>
        {busy && <ActivityIndicator color={colors.primary} />}
        {!!state.message && (
          <Text style={styles.message} selectable>
            {state.message}
          </Text>
        )}
        {state.status === 'error' && (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.button}
            onPress={() => {
              void webDAVSync.initialize();
            }}
          >
            <Text style={styles.link}>重试连接</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      <InTreeDialog
        title="同步选项"
        visible={showOptions}
        onRequestClose={() => setShowOptions(false)}
        actions={[{ label: '确定', onPress: () => setShowOptions(false) }]}
      >
        {Object.entries(options).map(([name, label]) => {
          const key = name as keyof SyncSelection;
          return (
            <TouchableOpacity
              key={key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selection[key] }}
              style={{
                minHeight: 52,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
              onPress={() =>
                setSelection(current => ({ ...current, [key]: !current[key] }))
              }
            >
              <Text style={{ color: colors.text, fontSize: 16 }}>{label}</Text>
              <Icon
                name={selection[key] ? 'check-square' : 'square'}
                size={24}
                color={colors.primary}
              />
            </TouchableOpacity>
          );
        })}
      </InTreeDialog>
      {dialog}
    </View>
  );
}
