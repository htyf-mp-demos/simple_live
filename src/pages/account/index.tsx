import { ThemeTextInput as TextInput } from '../../components/theme-controls';
import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Feather';
import PageHeader from '../../components/PageHeader';
import InTreeDialog from '../../components/in-tree-dialog';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { Sites } from '../../app/sites';
import { LocalStorageService } from '../../services/LocalStorageService';
import { bilibiliAccount } from '../../services/accountNative';
import { normalizeDouyinCookie } from '../../services/bilibiliLogin';
import { DouyinSite } from '../home/core/api/douyinSite';

export default function AccountPage() {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const navigation = useNavigation<any>();
  const storage = LocalStorageService.getInstance();
  const account = useSyncExternalStore(
    bilibiliAccount.subscribe,
    bilibiliAccount.getSnapshot,
  );
  const { dialog, choose, confirm, showMessage } = useInTreeDialog();
  const [editing, setEditing] = useState<'bilibili' | 'douyin' | null>(null);
  const [input, setInput] = useState('');
  const [douyinCookie, setDouyinCookie] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void storage
        .getValue(LocalStorageService.kDouyinCookie, '')
        .then(value => {
          if (active) setDouyinCookie(value);
        });
      void bilibiliAccount.refresh();
      return () => {
        active = false;
      };
    }, [storage]),
  );

  const run = async (operation: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await operation();
    } catch {
      await showMessage('操作失败', '本地数据保存失败，请重试');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const bilibiliTap = async () => {
    if (account.hasCookie) {
      if (await confirm('退出登录', '确定要退出哔哩哔哩账号吗？'))
        await run(() => bilibiliAccount.logout());
      return;
    }
    const method = await choose(
      '登录哔哩哔哩',
      {
        web: 'Web登录\n填写用户名密码登录',
        qr: '扫码登录\n使用哔哩哔哩APP扫描二维码登录',
        cookie: 'Cookie登录\n手动输入Cookie登录',
      },
      '',
    );
    if (method === 'web') navigation.navigate('BilibiliWebLogin');
    else if (method === 'qr') navigation.navigate('BilibiliQRLogin');
    else if (method === 'cookie') {
      setInput('');
      setEditing('bilibili');
    }
  };
  const saveDouyin = async (value: string) => {
    const cookie = normalizeDouyinCookie(value);
    await storage.setValue(LocalStorageService.kDouyinCookie, cookie);
    Sites.allSites.douyin.liveSite.setUserCookie(cookie);
    setDouyinCookie(cookie);
  };
  const douyinTap = async () => {
    if (douyinCookie) {
      if (await confirm('清除配置', '确定要清除自定义 ttwid 吗？'))
        await run(() => saveDouyin(''));
    } else {
      setInput('');
      setEditing('douyin');
    }
  };
  const saveInput = () =>
    run(async () => {
      if (editing === 'bilibili') {
        if (!input.trim()) return;
        await bilibiliAccount.setCookie(input);
      } else await saveDouyin(input);
      setEditing(null);
      setInput('');
    });
  const closeEditor = () => {
    if (!pending.current) {
      setEditing(null);
      setInput('');
    }
  };

  return (
    <View style={styles.container}>
      <PageHeader title="账号管理" />
      <ScrollView>
        <Text style={styles.hint}>
          哔哩哔哩账号需要登录才能看高清晰度的直播。
        </Text>
        {['bilibili', 'douyu', 'huya', 'douyin'].map(id => {
          const enabled = id === 'bilibili' || id === 'douyin';
          const subtitle =
            id === 'bilibili'
              ? account.checking
                ? '正在验证账号…'
                : account.name
              : id === 'douyin'
                ? douyinCookie
                  ? `已自定义（${douyinCookie.length} 字符）`
                  : '使用默认 ttwid'
                : '无需登录';
          return (
            <TouchableOpacity
              key={id}
              style={styles.row}
              disabled={!enabled || busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: !enabled || busy }}
              onPress={id === 'bilibili' ? bilibiliTap : douyinTap}
            >
              <Image source={Sites.allSites[id].logo} style={styles.logo} />
              <View style={styles.labels}>
                <Text style={[styles.name, !enabled && styles.disabled]}>
                  {Sites.allSites[id].name}
                </Text>
                <Text style={styles.subtitle}>{subtitle}</Text>
              </View>
              <Icon
                name={
                  id === 'bilibili' && account.hasCookie
                    ? 'log-out'
                    : id === 'douyin' && douyinCookie
                      ? 'trash-2'
                      : 'chevron-right'
                }
                size={24}
                color={enabled ? colors.textSecondary : colors.disabled}
              />
            </TouchableOpacity>
          );
        })}
        {!!account.message && (
          <View style={styles.retry}>
            <Text style={styles.subtitle}>{account.message}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                void run(async () => {
                  if (
                    !account.hasCookie ||
                    account.message.includes('清理失败')
                  )
                    await bilibiliAccount.logout();
                  else await bilibiliAccount.refresh();
                });
              }}
              disabled={account.checking}
              style={styles.button}
            >
              <Text style={styles.link}>重试</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
      <InTreeDialog
        key={editing || 'hidden'}
        visible={!!editing}
        title={editing === 'douyin' ? '配置抖音 ttwid' : '请输入Cookie'}
        onRequestClose={closeEditor}
        actions={[
          { label: '取消', onPress: closeEditor },
          { label: busy ? '正在验证…' : '确定', onPress: saveInput },
        ]}
      >
        {editing === 'douyin' && (
          <Text style={styles.subtitle}>
            默认提供 ttwid，可观看所有画质（包括蓝光）。如有需要可自定义配置。
          </Text>
        )}
        <TextInput
          accessibilityLabel={
            editing === 'douyin' ? '抖音 ttwid' : '哔哩哔哩 Cookie'
          }
          placeholder={
            editing === 'douyin'
              ? '请粘贴 ttwid 值（留空则使用默认值）'
              : '请输入Cookie'
          }
          style={styles.input}
          value={input}
          onChangeText={setInput}
          multiline
          autoCorrect={false}
          autoCapitalize="none"
          editable={!busy}
        />
        {editing === 'douyin' && (
          <TouchableOpacity
            style={styles.button}
            accessibilityRole="button"
            onPress={() =>
              run(async () => {
                setInput(
                  (await DouyinSite.getDouyinDefaultCookie()).replace(
                    /^ttwid=/,
                    '',
                  ),
                );
              })
            }
          >
            <Text style={styles.link}>恢复默认 ttwid</Text>
          </TouchableOpacity>
        )}
      </InTreeDialog>
      {dialog}
    </View>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    hint: {
      padding: 12,
      textAlign: 'center',
      color: colors.text,
      fontSize: 14,
    },
    row: {
      minHeight: 72,
      paddingVertical: 8,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
    },
    logo: { width: 36, height: 36, marginRight: 16 },
    labels: { flex: 1 },
    name: { fontSize: 16, color: colors.text },
    disabled: { color: colors.disabled },
    subtitle: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
    input: {
      color: colors.text,
      borderColor: colors.outline,
      borderWidth: 1,
      borderRadius: 4,
      minHeight: 100,
      padding: 12,
      marginTop: 12,
      textAlignVertical: 'top',
    },
    button: { minHeight: 44, padding: 12, justifyContent: 'center' },
    link: { color: colors.primary, fontSize: 14 },
    retry: { padding: 16 },
  });
