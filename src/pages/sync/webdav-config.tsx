import { ThemeTextInput as TextInput } from '../../components/theme-controls';
import { useAppTheme } from '../../app/theme';
import React, { useRef, useState, useSyncExternalStore } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Feather';
import PageHeader from '../../components/PageHeader';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { webDAVSync } from '../../services/syncNative';
import { useSyncStyles } from './components';

export default function WebDAVConfigPage() {
  const styles = useSyncStyles();
  const { colors } = useAppTheme();

  const navigation = useNavigation();
  const state = useSyncExternalStore(
    webDAVSync.subscribe,
    webDAVSync.getSnapshot,
  );
  const { dialog, showMessage } = useInTreeDialog();
  const [url, setURL] = useState(''),
    [user, setUser] = useState(''),
    [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const pending = useRef(false);
  const login = async () => {
    if (pending.current) return;
    pending.current = true;
    try {
      await webDAVSync.login({ url, user, password });
      navigation.goBack();
    } catch {
      /* 控制器将可重试错误显示在页面。 */
    } finally {
      pending.current = false;
    }
  };
  const busy = state.status === 'busy';
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <PageHeader
        title="WebDAV账号配置"
        rightContent={
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="WebDAV帮助"
            style={styles.button}
            onPress={() =>
              showMessage(
                '帮助',
                '此功能可以将您的数据备份到 WebDAV 服务器中或者进行数据恢复。\n\nWebDAV 服务器地址请以 http:// 或 https:// 开头，如坚果云：\nhttps://dav.jianguoyun.com/dav/',
              )
            }
          >
            <Icon name="help-circle" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.message}>WebDAV服务器地址</Text>
        <TextInput
          accessibilityLabel="WebDAV服务器地址"
          style={styles.input}
          placeholder="请以 http:// 或 https:// 开头"
          value={url}
          onChangeText={setURL}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          clearButtonMode="while-editing"
          keyboardType="url"
        />
        <Text style={styles.message}>账号</Text>
        <TextInput
          accessibilityLabel="WebDAV账号"
          style={styles.input}
          value={user}
          onChangeText={setUser}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          clearButtonMode="while-editing"
        />
        <Text style={styles.message}>密码</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TextInput
            accessibilityLabel="WebDAV密码"
            style={[styles.input, { flex: 1 }]}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            clearButtonMode="while-editing"
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={visible ? '隐藏密码' : '显示密码'}
            style={styles.button}
            onPress={() => setVisible(value => !value)}
          >
            <Icon
              name={visible ? 'eye' : 'eye-off'}
              size={24}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            void login();
          }}
          style={[
            styles.button,
            {
              marginVertical: 12,
              borderRadius: 8,
              backgroundColor: colors.primary,
              opacity: busy ? 0.6 : 1,
            },
          ]}
        >
          <Text style={{ color: colors.onPrimary, fontSize: 16 }}>
            {busy ? '正在验证账号…' : '登录'}
          </Text>
        </TouchableOpacity>
        {!!state.message && <Text style={styles.message}>{state.message}</Text>}
      </ScrollView>
      {dialog}
    </KeyboardAvoidingView>
  );
}
