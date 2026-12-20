import { useAppTheme } from '../../app/theme';
import React, {
  useEffect,
  useMemo,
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
import QRCode from '../../components/qr-code';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { createSyncRoom } from '../../services/roomNative';
import { SyncKind } from '../../services/syncData';
import { Utils } from '../../utils';
import { SyncRow, SyncSection, useSyncStyles } from './components';

const labels = {
  follows: '发送关注列表',
  history: '发送观看记录',
  shield: '发送弹幕屏蔽词',
  account: '发送哔哩哔哩账号',
};
const icons = {
  follows: 'heart',
  history: 'clock',
  shield: 'shield',
  account: 'user',
};
export default function SyncRoomPage({
  route,
}: {
  route: { params?: { roomId?: string } };
}) {
  const styles = useSyncStyles();
  const { colors } = useAppTheme();

  const navigation = useNavigation();
  const initialRoom = route.params?.roomId || '';
  const room = useMemo(
    () => createSyncRoom(initialRoom, () => navigation.goBack()),
    [initialRoom, navigation],
  );
  const state = useSyncExternalStore(room.subscribe, room.getSnapshot);
  const [showInfo, setShowInfo] = useState(false);
  const { dialog, choose, showMessage } = useInTreeDialog();
  useEffect(() => {
    void room.connect();
    return room.dispose;
  }, [room]);
  const send = async (kind: Exclude<SyncKind, 'tags'>) => {
    if (state.users.length <= 1) {
      await showMessage('提示', '无设备连接');
      return;
    }
    const mode =
      kind === 'account'
        ? 'replace'
        : await choose('数据覆盖', { merge: '不覆盖', replace: '覆盖' }, '');
    if (!mode) return;
    try {
      await room.send(kind, mode === 'replace');
    } catch (error) {
      await showMessage(
        '发送失败',
        error instanceof Error ? error.message : '发送失败，请重试',
      );
    }
  };
  const connected = state.status === 'connected';
  const status = connected
    ? '已连接'
    : state.status === 'disconnected'
      ? '断开连接'
      : '连接中';
  return (
    <View style={styles.container}>
      <PageHeader
        title="数据同步"
        rightContent={
          <Text style={{ color: connected ? '#16a34a' : '#777', fontSize: 14 }}>
            {status}
          </Text>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {!initialRoom && (
          <SyncSection>
            <SyncRow
              title={`${state.remaining}秒后房间将会自动关闭`}
              icon="clock"
            />
          </SyncSection>
        )}
        <SyncSection title="房间号">
          <SyncRow
            title={state.roomId}
            icon="home"
            trailing={
              <View style={{ flexDirection: 'row' }}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="复制房间号"
                  style={styles.button}
                  disabled={!connected}
                  onPress={() => {
                    void Utils.copyToClipboard(state.roomId);
                  }}
                >
                  <Icon name="copy" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="房间信息"
                  style={styles.button}
                  disabled={!connected}
                  onPress={() => setShowInfo(true)}
                >
                  <Icon name="grid" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            }
          />
        </SyncSection>
        <SyncSection title="同步数据至其他设备">
          {Object.entries(labels).map(([key, label]) => (
            <SyncRow
              key={key}
              title={label}
              icon={icons[key as keyof typeof icons]}
              disabled={!connected || state.busy}
              onPress={() => {
                void send(key as keyof typeof labels);
              }}
            />
          ))}
        </SyncSection>
        <SyncSection title="已连接设备">
          {state.users.map(user => (
            <SyncRow
              key={user.connectionId}
              title={`${user.shortId}${user.isCreator ? ' 创建者' : ''}`}
              subtitle={`${user.app} - v${user.version}`}
              icon={
                user.platform === 'tv'
                  ? 'tv'
                  : user.platform === 'ios' || user.platform === 'android'
                    ? 'smartphone'
                    : 'monitor'
              }
              trailing={
                user.connectionId === state.connectionId ? (
                  <Text style={styles.message}>本机</Text>
                ) : null
              }
            />
          ))}
        </SyncSection>
        {(state.status === 'connecting' ||
          state.status === 'reconnecting' ||
          state.busy) && <ActivityIndicator color={colors.primary} />}
        {!!state.message && (
          <Text selectable style={styles.message}>
            {state.message}
          </Text>
        )}
        {state.status === 'disconnected' && (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.button}
            onPress={() => {
              void room.connect();
            }}
          >
            <Text style={styles.link}>重新连接</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      <InTreeDialog
        title="房间信息"
        visible={showInfo}
        onRequestClose={() => setShowInfo(false)}
        actions={[{ label: '关闭', onPress: () => setShowInfo(false) }]}
      >
        <View style={{ alignItems: 'center' }}>
          <QRCode value={state.roomId} />
          <Text
            selectable
            style={{ fontSize: 24, color: colors.text, marginVertical: 24 }}
          >
            {state.roomId}
          </Text>
          <Text style={{ color: colors.text, textAlign: 'center' }}>
            请使用其他Simple Live客户端扫描上方二维码{'\n'}
            建立连接后可选择需要同步的数据
          </Text>
        </View>
      </InTreeDialog>
      {dialog}
    </View>
  );
}
