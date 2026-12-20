import React, { useState } from 'react';
import { ScrollView, TouchableOpacity, View } from 'react-native';
import { ThemeTextInput as TextInput } from '../../components/theme-controls';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import jssdk from '@htyf-mp/js-sdk';
import PageHeader from '../../components/PageHeader';
import InTreeDialog from '../../components/in-tree-dialog';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { normalizeRoomId } from '../../services/SyncRoom';
import { SyncRow, SyncSection, useSyncStyles } from './components';

export default function SyncPage() {
  const styles = useSyncStyles();
  const navigation = useNavigation<any>();
  const [joining, setJoining] = useState(false),
    [roomId, setRoomId] = useState(''),
    [error, setError] = useState('');
  const { dialog, showMessage } = useInTreeDialog();
  const scan = async () => {
    try {
      const result = await jssdk.openQR({
        text: '请扫描 Simple Live 房间号或设备地址',
      });
      if (!result?.data) return;
      const value = result.data.trim();
      if (value.length === 5)
        navigation.navigate('SyncRoom', { roomId: normalizeRoomId(value) });
      else navigation.navigate('LocalSync', { address: value });
    } catch {
      await showMessage('扫描失败', '无法打开扫码，请检查相机权限或手动输入');
    }
  };
  const join = () => {
    try {
      const value = normalizeRoomId(roomId);
      setJoining(false);
      navigation.navigate('SyncRoom', { roomId: value });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '请输入房间号');
    }
  };
  return (
    <View style={styles.container}>
      <PageHeader
        title="数据同步"
        rightContent={
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.button}
            onPress={() => {
              void scan();
            }}
          >
            <Text style={styles.link}>扫一扫</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <SyncSection title="远程同步">
          <SyncRow
            title="创建房间"
            subtitle="其他设备可以通过房间号加入"
            icon="home"
            onPress={() => navigation.navigate('SyncRoom')}
          />
          <SyncRow
            title="加入房间"
            subtitle="加入其他设备创建的房间"
            icon="plus-circle"
            onPress={() => {
              setRoomId('');
              setError('');
              setJoining(true);
            }}
          />
          <SyncRow
            title="WebDAV"
            subtitle="通过WebDAV同步数据"
            icon="upload-cloud"
            onPress={() => navigation.navigate('WebDAV')}
          />
        </SyncSection>
        <SyncSection title="局域网同步">
          <SyncRow
            title="局域网同步"
            subtitle="在局域网内同步数据"
            icon="monitor"
            onPress={() => navigation.navigate('LocalSync')}
          />
        </SyncSection>
      </ScrollView>
      <InTreeDialog
        visible={joining}
        title="加入房间"
        onRequestClose={() => setJoining(false)}
        actions={[
          { label: '取消', onPress: () => setJoining(false) },
          { label: '确定', onPress: join },
        ]}
      >
        <TextInput
          accessibilityLabel="房间号"
          placeholder="请输入房间号,不区分大小写"
          value={roomId}
          onChangeText={value => {
            setRoomId(value.toUpperCase());
            setError('');
          }}
          maxLength={5}
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
          onSubmitEditing={join}
        />
        {!!error && <Text style={styles.message}>{error}</Text>}
      </InTreeDialog>
      {dialog}
    </View>
  );
}
