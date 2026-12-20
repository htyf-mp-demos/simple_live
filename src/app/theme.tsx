import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  AppState,
  ImageStyle,
  TextStyle,
  ViewStyle,
  useColorScheme,
} from 'react-native';
import { appDataStore } from '../services/storageNative';
import { LocalStorageService } from '../services/LocalStorageService';
import {
  createThemeColors,
  DEFAULT_THEME,
  isDarkTheme,
  readThemePreferences,
  ThemeColors,
  ThemeMode,
  ThemePreferences,
} from './themeColors';

export interface AppTheme {
  colors: ThemeColors;
  dark: boolean;
  preferences: ThemePreferences;
  setMode: (mode: ThemeMode) => Promise<void>;
  setSeed: (seed: number) => Promise<void>;
  setDynamic: (value: boolean) => Promise<void>;
}
const defaultColors = createThemeColors(DEFAULT_THEME.seed, false);
const ThemeContext = createContext<AppTheme>({
  colors: defaultColors,
  dark: false,
  preferences: DEFAULT_THEME,
  setMode: async () => {},
  setSeed: async () => {},
  setDynamic: async () => {},
});

/** Pure theme boundary for embedded views; persistence belongs to AppThemeProvider. */
export const AppThemeScope = ThemeContext.Provider;

/** 小程序局部主题；iOS 与原版一样，在系统不提供动态色时使用保存的种子色。 */
export function AppThemeProvider({
  initialPreferences,
  children,
}: {
  initialPreferences: ThemePreferences;
  children: React.ReactNode;
}) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const system = useColorScheme();
  useEffect(() => {
    let active = true;
    let revision = 0;
    const refresh = () => {
      const current = ++revision;
      void appDataStore
        .readValues()
        .then(values => {
          if (!active || current !== revision) return;
          const next = readThemePreferences(values);
          setPreferences(previous =>
            previous.mode === next.mode &&
            previous.seed === next.seed &&
            previous.dynamic === next.dynamic
              ? previous
              : next,
          );
        })
        .catch(() => {
          /* 读取失败保留当前主题，存储层不会覆盖损坏数据。 */
        });
    };
    const unsubscribe = appDataStore.subscribe(refresh);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    refresh();
    return () => {
      active = false;
      unsubscribe();
      subscription.remove();
    };
  }, []);
  const dark = isDarkTheme(preferences.mode, system);
  const colors = useMemo(
    () => createThemeColors(preferences.seed, dark),
    [preferences.seed, dark],
  );
  const value = useMemo<AppTheme>(() => {
    const storage = LocalStorageService.getInstance();
    return {
      colors,
      dark,
      preferences,
      setMode: mode => storage.setValue(LocalStorageService.kThemeMode, mode),
      setSeed: seed => storage.setValue(LocalStorageService.kStyleColor, seed),
      setDynamic: dynamic =>
        storage.setValue(LocalStorageService.kIsDynamic, dynamic),
    };
  }, [colors, dark, preferences]);
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export const useAppTheme = () => useContext(ThemeContext);
export function useThemeStyles<
  T extends { [K in keyof T]: ViewStyle | TextStyle | ImageStyle },
>(factory: (colors: ThemeColors) => T): T {
  const { colors } = useAppTheme();
  return useMemo(() => factory(colors), [colors, factory]);
}
