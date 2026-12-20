import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { AppDataStore } from '../../src/services/AppDataStore';
import {
  createThemeColors,
  DEFAULT_THEME,
  readThemePreferences,
  THEME_SEEDS,
} from '../../src/app/themeColors';
import { storageKeys } from '../../src/services/storageKeys';
import flutterReference from '../fixtures/flutter-theme-3.47.1.json';

const mockDisk = new Map<string, string>();
jest.mock('../../src/services/storageNative', () => ({
  appDataStore: new (jest.requireActual(
    '../../src/services/AppDataStore',
  ).AppDataStore)(
    {
      getString: (key: string) => mockDisk.get(key),
      set: (key: string, value: string) => mockDisk.set(key, value),
    },
    async () => ({}),
  ),
}));
let mockSystem = 'light';
jest.mock('react-native', () => ({
  useColorScheme: () => mockSystem,
  StyleSheet: { create: (value: unknown) => value },
  AppState: { addEventListener: () => ({ remove: jest.fn() }) },
}));
import { appDataStore } from '../../src/services/storageNative';
import { AppThemeProvider, useAppTheme } from '../../src/app/theme';

beforeAll(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
});

test('invalid imported theme settings fall back without rewriting stored values', () => {
  const invalid = {
    [storageKeys.kThemeMode]: '2',
    [storageKeys.kStyleColor]: 'red',
    [storageKeys.kIsDynamic]: 'true',
  };
  expect(readThemePreferences(invalid)).toEqual(DEFAULT_THEME);
  expect(invalid[storageKeys.kStyleColor]).toBe('red');
  expect(
    readThemePreferences({ [storageKeys.kStyleColor]: 0xffff9800 }).seed,
  ).toBe(0xffff9800);
});

test('all eight seeds generate distinct light/dark primary colors and readable foregrounds', () => {
  const pairs = THEME_SEEDS.map(seed => [
    createThemeColors(seed, false),
    createThemeColors(seed, true),
  ]);
  expect(new Set(pairs.map(([light]) => light.primary)).size).toBe(8);
  const luminance = (hex: string) => {
    const rgb = [1, 3, 5]
      .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  for (const pair of pairs)
    for (const colors of pair) {
      const [a, b] = [
        luminance(colors.primary),
        luminance(colors.onPrimary),
      ].sort((x, y) => y - x);
      expect((a + 0.05) / (b + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
});

test('all eight light/dark schemes match values emitted by the original Flutter 3.47.1 AppStyle', () => {
  const roles = [
    'primary',
    'onPrimary',
    'primaryContainer',
    'onPrimaryContainer',
    'secondaryContainer',
    'onSecondaryContainer',
    'surface',
    'onSurface',
    'surfaceContainer',
    'surfaceLow',
    'surfaceHigh',
    'outline',
    'error',
    'onError',
  ] as const;
  for (const expected of flutterReference.schemes) {
    const colors = createThemeColors(expected.seed, expected.dark);
    for (const role of roles) expect(colors[role]).toBe(expected.colors[role]);
    expect(colors.textSecondary).toBe(expected.colors.onSurfaceVariant);
    const base = expected.dark ? flutterReference.dark : flutterReference.light;
    expect(colors.background).toBe(base.background);
    expect(colors.text).toBe(base.text);
    expect(colors.appBarText).toBe(base.appBarText);
  }
});

test('theme consumers react to settings, imports, reset and system changes without remounting', async () => {
  let current!: ReturnType<typeof useAppTheme>;
  let mounts = 0;
  const Probe = () => {
    current = useAppTheme();
    React.useEffect(() => {
      mounts++;
    }, []);
    return null;
  };
  const tree = () =>
    React.createElement(AppThemeProvider, {
      initialPreferences: DEFAULT_THEME,
      children: React.createElement(Probe),
    });
  let rendered!: Renderer.ReactTestRenderer;
  await act(async () => {
    rendered = Renderer.create(tree());
  });
  expect(current.dark).toBe(false);
  const original = current.colors.primary;
  await act(async () => {
    await current.setMode(2);
    await current.setSeed(0xffff9800);
  });
  expect(current.dark).toBe(true);
  expect(current.preferences.seed).toBe(0xffff9800);
  expect(current.colors.primary).not.toBe(original);
  await act(async () => {
    await appDataStore.importConfiguration({
      config: {
        [storageKeys.kThemeMode]: 1,
        [storageKeys.kStyleColor]: 0xffef5350,
      },
      shield: {},
    });
  });
  expect(current.dark).toBe(false);
  expect(current.preferences.seed).toBe(0xffef5350);
  await act(async () => {
    await appDataStore.resetConfiguration();
  });
  expect(current.preferences).toEqual(DEFAULT_THEME);
  mockSystem = 'dark';
  await act(async () => {
    rendered.update(tree());
  });
  expect(current.dark).toBe(true);
  expect(mounts).toBe(1);
  await act(async () => {
    rendered.unmount();
  });
});

test('failed storage writes do not notify consumers or change the committed settings', async () => {
  let fail = false;
  const disk = new Map<string, string>();
  const store = new AppDataStore(
    {
      getString: key => disk.get(key),
      set: (key, value) => {
        if (fail) throw Error('disk full');
        disk.set(key, value);
      },
    },
    async () => ({ ThemeMode: 1 }),
  );
  await store.initialize();
  const changed = jest.fn();
  store.subscribe(changed);
  fail = true;
  await expect(store.setValue('ThemeMode', 2)).rejects.toThrow('disk full');
  expect(changed).not.toHaveBeenCalled();
  expect(await store.getValue('ThemeMode', 0)).toBe(1);
});
