import { useAppTheme } from '../../app/theme';
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Text } from '../../components/text';
import PageHeader from '../../components/PageHeader';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { createLANClient } from '../../services/syncNative';
import { LANDevice } from '../../services/LANSyncClient';
import { SyncKind } from '../../services/syncData';
import { SyncRow, SyncSection, useSyncStyles } from './components';

export default function SyncDevicePage({
  route,
}: {
  route: { params: { address: string; info: LANDevice } };
}) {
  const styles = useSyncStyles();
  const { colors } = useAppTheme();

  const { address, info } = route.params;
  const client = useMemo(() => createLANClient(address), [address]);
  const { dialog, choose, showMessage } = useInTreeDialog();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const pending = useRef(false);
  const send = async (kind: Exclude<SyncKind, 'tags'>) => {
    if (pending.current) return;
    pending.current = true;
    try {
      const mode =
        kind === 'account'
          ? 'replace'
          : await choose('数据覆盖', { merge: '不覆盖', replace: '覆盖' }, '');
      if (!mode) return;
      setBusy(true);
      await client.send(kind, mode === 'replace');
      setMessage('同步完成');
    } catch (error) {
      await showMessage(
        '同步失败',
        error instanceof Error ? error.message : '请重试',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <View style={styles.container}>
      <PageHeader title="设备同步" />
      <ScrollView contentContainerStyle={styles.content}>
        <SyncSection title="设备信息">
          <SyncRow
            title={info.name}
            subtitle={`${info.type} - v${info.version}\n${address}`}
            icon="monitor"
          />
        </SyncSection>
        <SyncSection title="同步数据至其他设备">
          <SyncRow
            title="发送关注列表和标签"
            icon="heart"
            disabled={busy}
            onPress={() => {
              void send('follows');
            }}
          />
          <SyncRow
            title="发送观看记录"
            icon="clock"
            disabled={busy}
            onPress={() => {
              void send('history');
            }}
          />
          <SyncRow
            title="发送弹幕屏蔽词"
            icon="shield"
            disabled={busy}
            onPress={() => {
              void send('shield');
            }}
          />
          <SyncRow
            title="发送哔哩哔哩账号"
            icon="user"
            disabled={busy}
            onPress={() => {
              void send('account');
            }}
          />
        </SyncSection>
        {busy && <ActivityIndicator color={colors.primary} />}
        {!!message && <Text style={styles.message}>{message}</Text>}
      </ScrollView>
      {dialog}
    </View>
  );
}
