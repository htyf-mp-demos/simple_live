import {
  Hct,
  hexFromArgb,
  MaterialDynamicColors,
  SchemeTonalSpot,
} from '@material/material-color-utilities';
import { storageKeys } from '../services/storageKeys';

export type ThemeMode = 0 | 1 | 2;
export interface ThemePreferences {
  mode: ThemeMode;
  seed: number;
  dynamic: boolean;
}
export const DEFAULT_THEME: ThemePreferences = {
  mode: 0,
  seed: 0xff3498db,
  dynamic: false,
};
export const THEME_SEEDS = [
  0xffef5350, 0xff3498db, 0xfff06292, 0xff9575cd, 0xff26c6da, 0xff26a69a,
  0xfffff176, 0xffff9800,
] as const;

export function readThemePreferences(
  values: Readonly<Record<string, unknown>>,
): ThemePreferences {
  const mode = values[storageKeys.kThemeMode];
  const seed = values[storageKeys.kStyleColor];
  return {
    mode: mode === 1 || mode === 2 ? mode : 0,
    seed:
      typeof seed === 'number' &&
      Number.isInteger(seed) &&
      seed >= 0 &&
      seed <= 0xffffffff
        ? seed >>> 0
        : DEFAULT_THEME.seed,
    dynamic: values[storageKeys.kIsDynamic] === true,
  };
}

export function isDarkTheme(
  mode: ThemeMode,
  system: 'light' | 'dark' | 'unspecified' | null | undefined,
): boolean {
  return mode === 2 || (mode === 0 && system === 'dark');
}

/** 与 ColorScheme.fromSeed 的默认 tonalSpot / normal contrast 对应；不修改宿主主题。 */
export function createThemeColors(seed: number, dark: boolean) {
  const scheme = new SchemeTonalSpot(Hct.fromInt(seed), dark, 0, '2021');
  const material = new MaterialDynamicColors();
  const hex = (role: { getArgb: (s: SchemeTonalSpot) => number }) =>
    hexFromArgb(role.getArgb(scheme));
  const background = dark ? '#141218' : '#f7f9ff';
  return {
    background,
    surface: hex(material.surface()),
    onSurface: hex(material.onSurface()),
    surfaceContainer: hex(material.surfaceContainer()),
    surfaceLow: hex(material.surfaceContainerLow()),
    surfaceHigh: hex(material.surfaceContainerHigh()),
    surfaceHighest: hex(material.surfaceContainerHighest()),
    primary: hex(material.primary()),
    onPrimary: hex(material.onPrimary()),
    primaryContainer: hex(material.primaryContainer()),
    onPrimaryContainer: hex(material.onPrimaryContainer()),
    secondaryContainer: hex(material.secondaryContainer()),
    onSecondaryContainer: hex(material.onSecondaryContainer()),
    // 原版先创建 AppStyle 基础主题，再 copyWith(colorScheme)，正文前景仍来自基础主题。
    // 色值由 Flutter 3.47.1 实际 AppStyle 对照测试取得，见 fixtures/flutter-theme-3.47.1.json。
    text: dark ? '#e6e0e9' : '#181c20',
    appBarText: dark ? '#ffffff' : '#333333',
    textSecondary: hex(material.onSurfaceVariant()),
    muted: '#808080',
    disabled: dark ? '#77747c' : '#999999',
    outline: hex(material.outline()),
    outlineVariant: hex(material.outlineVariant()),
    divider: 'rgba(128,128,128,0.10)',
    settingsCard: dark ? 'rgba(158,158,158,0.196)' : 'rgba(255,255,255,0.70)',
    dialog: hex(material.surfaceContainerHigh()),
    error: hex(material.error()),
    onError: hex(material.onError()),
  };
}
export type ThemeColors = ReturnType<typeof createThemeColors>;
