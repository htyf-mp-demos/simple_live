import { useThemeStyles } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/text';
import { StackActions, useNavigation } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import PageHeader from '../../components/PageHeader';
import { captureBilibiliWebLogin } from '../../services/accountNative';
import { isBilibiliLoginDestination } from '../../services/bilibiliLogin';

export default function BilibiliWebLoginPage() {
  const styles = useThemeStyles(createStyles);

  const navigation = useNavigation();
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [message, setMessage] = useState('');
  const capture = async () => {
    if (pending.current) return;
    pending.current = true;
    try {
      const verified = await captureBilibiliWebLogin();
      if (!mounted.current) return;
      if (verified) navigation.goBack();
      else setMessage('账号验证未完成，请继续登录或使用二维码登录');
    } catch {
      if (mounted.current) setMessage('获取登录状态失败，请重试');
    } finally {
      pending.current = false;
    }
  };
  return (
    <View style={styles.container}>
      <PageHeader
        title="哔哩哔哩账号登录"
        rightContent={
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.button}
            onPress={() =>
              navigation.dispatch(StackActions.replace('BilibiliQRLogin'))
            }
          >
            <Text style={styles.link}>二维码登录</Text>
          </TouchableOpacity>
        }
      />
      {!!message && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => {
            void capture();
          }}
          style={styles.button}
        >
          <Text style={styles.message}>{message}</Text>
        </TouchableOpacity>
      )}
      <WebView<object>
        autoManageStatusBarEnabled={false}
        source={{ uri: 'https://passport.bilibili.com/login' }}
        userAgent="Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1 Edg/118.0.0.0"
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        onLoadEnd={event => {
          if (isBilibiliLoginDestination(event.nativeEvent.url)) void capture();
        }}
        onShouldStartLoadWithRequest={request => {
          if (isBilibiliLoginDestination(request.url)) {
            void capture();
            return false;
          }
          return (
            /^https?:\/\//i.test(request.url) || request.url === 'about:blank'
          );
        }}
        onError={() => setMessage('登录页面加载失败，请重试或使用二维码登录')}
      />
    </View>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    button: { minHeight: 44, justifyContent: 'center', padding: 8 },
    link: { color: colors.primary, fontSize: 14 },
    message: { color: colors.textSecondary, fontSize: 14 },
  });
