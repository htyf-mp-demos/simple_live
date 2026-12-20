import React, { memo, useEffect, useState } from 'react';
import { ActivityIndicator, TouchableOpacity, View } from 'react-native';
import { Text } from './components/text';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import createRouter from './router';
import StatementDialog from './components/statement-dialog';
import { ScopedOverlayProvider } from './components/scoped-overlay';
import { LocalStorageService } from './services/LocalStorageService';
import { Sites } from './app/sites';
import { bilibiliAccount } from './services/accountNative';
import { AppThemeProvider, useAppTheme } from './app/theme';
import {
  DEFAULT_THEME,
  readThemePreferences,
  ThemePreferences,
} from './app/themeColors';
import { appDataStore } from './services/storageNative';
import ThemeStatusBar from './components/theme-status-bar';
import BrowserScriptHost from './components/browser-script-host';
import { FollowService } from './services/FollowService';
import { attachAppLogging } from './services/logNative';
import { SourceToastProvider } from './components/source-toast';

const Router = createRouter();

/** 声明弹层属于小程序根树；接受状态沿用原版 FirstRun 持久化键。 */
function Application() {
  const [firstRun, setFirstRun] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [themePreferences, setThemePreferences] =
    useState<ThemePreferences>(DEFAULT_THEME);
  useEffect(() => {
    let mounted = true;
    const stopLogging = attachAppLogging();
    const storage = LocalStorageService.getInstance();
    setError('');
    storage
      .initialize()
      .then(async () => {
        const preferences = readThemePreferences(
          await appDataStore.readValues(),
        );
        if (mounted) setThemePreferences(preferences);
        await bilibiliAccount.initialize();
        void bilibiliAccount.refresh();
        Sites.allSites.douyin.liveSite.setUserCookie(
          await storage.getValue(LocalStorageService.kDouyinCookie, ''),
        );
        return storage.getValue(LocalStorageService.kFirstRun, true);
      })
      .then(value => {
        if (mounted) {
          setFirstRun(value);
          setReady(true);
        }
      })
      .catch(reason => {
        if (mounted)
          setError(
            reason instanceof Error ? reason.message : '本地数据读取失败',
          );
      });
    return () => {
      mounted = false;
      stopLogging();
    };
  }, [attempt]);
  const accept = async () => {
    try {
      await LocalStorageService.getInstance().setValue(
        LocalStorageService.kFirstRun,
        false,
      );
      setFirstRun(false);
    } catch (reason) {
      setReady(false);
      setError(reason instanceof Error ? reason.message : '本地数据保存失败');
    }
  };
  // 先完成只读迁移，再挂载会写入关注/历史/配置的业务页面；失败不以空数据覆盖旧记录。
  if (!ready)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#fff',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        {error ? (
          <>
            <Text style={{ color: '#666', textAlign: 'center' }}>{error}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setAttempt(value => value + 1)}
              style={{ minHeight: 44, justifyContent: 'center', padding: 12 }}
            >
              <Text style={{ color: '#3498db' }}>重试</Text>
            </TouchableOpacity>
          </>
        ) : (
          <ActivityIndicator color="#3498db" />
        )}
      </View>
    );
  return (
    <AppThemeProvider initialPreferences={themePreferences}>
      <ThemedApplication firstRun={firstRun} accept={accept} />
    </AppThemeProvider>
  );
}

function ThemedApplication({
  firstRun,
  accept,
}: {
  firstRun: boolean;
  accept: () => Promise<void>;
}) {
  const { colors, dark } = useAppTheme();
  useEffect(() => {
    const follow = FollowService.getInstance();
    const configure = () => {
      void follow.initTimer().catch(() => {});
    };
    configure();
    const unsubscribe = appDataStore.subscribe(configure);
    return () => {
      unsubscribe();
      follow.destroy();
    };
  }, []);
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.divider,
      notification: colors.error,
    },
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ThemeStatusBar dark={dark} />
      <BrowserScriptHost />
      <ScopedOverlayProvider>
        <SourceToastProvider>
          <NavigationContainer theme={theme}>
            <Router />
          </NavigationContainer>
          <StatementDialog visible={firstRun} onAccept={accept} />
        </SourceToastProvider>
      </ScopedOverlayProvider>
    </View>
  );
}

/** HTYF 入口，保留 React Navigation 的页面参数与 Android 返回栈。 */
function MiniApp() {
  return (
    <SafeAreaProvider>
      <Application />
    </SafeAreaProvider>
  );
}

export default memo(MiniApp);
