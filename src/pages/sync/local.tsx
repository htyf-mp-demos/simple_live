import { ThemeTextInput as TextInput } from '../../components/theme-controls';
import { useAppTheme } from '../../app/theme';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import jssdk from '@htyf-mp/js-sdk';
import PageHeader from '../../components/PageHeader';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { createLANClient } from '../../services/syncNative';
import { SyncSection, useSyncStyles } from './components';

export default function LocalSyncPage({
  route,
}: {
  route: { params?: { address?: string } };
}) {
  const styles = useSyncStyles();
  const { colors } = useAppTheme();

  const navigation = useNavigation<any>();
  const [address, setAddress] = useState(route.params?.address || '');
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const pending = useRef(false),
    mounted = useRef(true);
  const { dialog, choose, showMessage } = useInTreeDialog();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const setScanAddress = async (raw: string) => {
    const list = raw
      .split(';')
      .map(value => value.trim())
      .filter(Boolean);
    if (list.length > 1) {
      const selected = await choose(
        '请选择地址',
        Object.fromEntries(list.map(value => [value, value])),
        '',
      );
      if (selected) setAddress(selected);
    } else if (list[0]) setAddress(list[0]);
  };
  useEffect(() => {
    if (route.params?.address) void setScanAddress(route.params.address);
  }, [route.params?.address]);
  const connect = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    try {
      const client = createLANClient(address),
        info = await client.info();
      if (mounted.current)
        navigation.navigate('SyncDevice', { address: client.address, info });
    } catch (error) {
      if (mounted.current)
        setMessage(error instanceof Error ? error.message : '连接失败，请重试');
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const scan = async () => {
    try {
      const result = await jssdk.openQR({
        text: '请扫描 Simple Live 设备地址',
      });
      if (result?.data) await setScanAddress(result.data);
    } catch {
      await showMessage('扫描失败', '无法打开扫码，请检查相机权限或手动输入');
    }
  };
  return (
    <View style={styles.container}>
      <PageHeader
        title="局域网数据同步"
        rightContent={
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.button}
            onPress={() =>
              showMessage(
                '本机信息',
                '本机接收服务未启动。可以输入其他 Simple Live 设备地址发送数据。',
              )
            }
          >
            <Text style={styles.link}>信息</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <SyncSection>
          <View style={{ padding: 12 }}>
            <Text style={styles.message}>客户端地址</Text>
            <TextInput
              accessibilityLabel="客户端地址"
              placeholder="请输入地址或扫码自动填写"
              style={styles.input}
              value={address}
              onChangeText={setAddress}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
              onSubmitEditing={() => {
                void connect();
              }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.button}
                onPress={() => {
                  void scan();
                }}
              >
                <Text style={styles.link}>扫码</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={busy}
                style={styles.button}
                onPress={() => {
                  void connect();
                }}
              >
                <Text style={styles.link}>连接</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SyncSection>
        {busy && <ActivityIndicator color={colors.primary} />}
        {!!message && <Text style={styles.message}>{message}</Text>}
        <Text style={styles.message}>
          自动发现不可用，可手动输入地址或扫码连接。
        </Text>
      </ScrollView>
      {dialog}
    </View>
  );
}
