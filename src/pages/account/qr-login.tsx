import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import PageHeader from '../../components/PageHeader';
import QRCode from '../../components/qr-code';
import { BilibiliQRLogin } from '../../services/bilibiliLogin';
import { bilibiliAccount, bilibiliQRAPI } from '../../services/accountNative';

export default function BilibiliQRLoginPage() {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const navigation = useNavigation();
  const controller = useMemo(
    () =>
      new BilibiliQRLogin(
        bilibiliQRAPI,
        async cookie => (await bilibiliAccount.setCookie(cookie)).verified,
        () => navigation.goBack(),
      ),
    [navigation],
  );
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  useEffect(() => {
    void controller.start();
    return controller.stop;
  }, [controller]);
  const unavailable = state.status === 'failed' || state.status === 'expired';
  return (
    <View style={styles.container}>
      <PageHeader title="哔哩哔哩账号登录" />
      <View style={styles.body}>
        {state.status === 'loading' ? (
          <ActivityIndicator color={colors.primary} />
        ) : unavailable ? (
          <>
            <Text style={styles.text}>
              {state.status === 'expired'
                ? '二维码已失效'
                : state.message || '二维码加载失败'}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.button}
              onPress={() => {
                void controller.start();
              }}
            >
              <Text style={styles.link}>
                {state.status === 'expired' ? '刷新二维码' : '重试'}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <QRCode value={state.url} />
        )}
        {state.status === 'scanned' && (
          <Text style={styles.status}>已扫描，请在手机上确认登录</Text>
        )}
        {!unavailable && !!state.message && (
          <Text style={styles.status}>{state.message}</Text>
        )}
        <Text style={styles.hint}>请使用哔哩哔哩手机客户端扫描二维码登录</Text>
      </View>
    </View>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    body: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    text: { fontSize: 14, color: colors.text },
    button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
    link: { color: colors.primary },
    status: { marginTop: 8, color: colors.text, fontSize: 14 },
    hint: {
      padding: 24,
      color: colors.text,
      textAlign: 'center',
      fontSize: 14,
    },
  });
