import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import FollowSettingsPage from '../../src/pages/settings/follow-settings';
import { Text } from '../../src/components/text';
import { ThemeSwitch } from '../../src/components/theme-controls';

jest.mock('react-native', () => ({
  View: 'View',
  ScrollView: 'ScrollView',
  TouchableOpacity: 'TouchableOpacity',
  StyleSheet: { create: (x: unknown) => x },
  Alert: { alert: jest.fn() },
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
jest.mock('react-native-vector-icons/Feather', () => 'Icon');
jest.mock('../../src/components/text', () => ({ Text: 'Text' }));
jest.mock('../../src/components/PageHeader', () => 'Header');
jest.mock('../../src/components/theme-controls', () => ({
  ThemeSwitch: 'Switch',
  ThemeTextInput: 'TextInput',
}));
jest.mock('../../src/app/theme', () => ({
  useThemeStyles: (fn: (c: unknown) => unknown) =>
    fn({ primary: '#123', text: '#000', textSecondary: '#666', error: '#900' }),
}));
jest.mock('../../src/components/in-tree-dialog', () => ({
  __esModule: true,
  default: (p: any) =>
    p.visible
      ? require('react').createElement(
          'dialog',
          p,
          p.children,
          ...p.actions.map((a: any) =>
            require('react').createElement(
              'button',
              { key: a.label, onPress: a.onPress },
              a.label,
            ),
          ),
        )
      : null,
}));
jest.mock('../../src/services/LocalStorageService', () => ({
  LocalStorageService: {
    kAutoUpdateFollowEnable: 'enabled',
    kUpdateFollowDuration: 'minutes',
    kUpdateFollowThreadCount: 'threads',
    getInstance: () => ({
      getValue: async (k: string, f: unknown) => mockValues[k] ?? f,
      setValue: async (k: string, v: unknown) => {
        mockValues[k] = v;
      },
    }),
  },
}));
jest.mock('../../src/services/FollowService', () => ({
  FollowService: { getInstance: () => ({ initTimer: async () => {} }) },
}));
jest.mock('../../src/services/logicalCpuCount', () => ({
  readLogicalCpuCount: async () => 8,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let mockValues: Record<string, unknown>;
let tree: Renderer.ReactTestRenderer;
beforeEach(() => {
  mockValues = {};
});
afterEach(async () => {
  if (tree) await act(async () => tree.unmount());
});
async function mount() {
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowSettingsPage));
  });
}
function text(value: string) {
  return tree.root.findAll(
    n =>
      (n.type === Text || n.type === 'button') && n.children.join('') === value,
  )[0];
}
async function pressText(value: string) {
  const node = text(value);
  if (!node) throw Error('Missing action ' + value);
  let target = node;
  while (typeof target.props.onPress !== 'function') {
    if (!target.parent) throw Error('No action ' + value);
    target = target.parent;
  }
  await act(async () => target.props.onPress());
}

test('default auto refresh is off while manual concurrency stays available', async () => {
  await mount();
  expect(tree.root.findByType(ThemeSwitch).props.value).toBe(false);
  expect(text('更新并发数')).toBeDefined();
  expect(text('自动更新间隔')).toBeUndefined();
});

test('a 90-minute interval saves only after confirmation and zero cannot overwrite it', async () => {
  mockValues = { enabled: true, minutes: 10 };
  await mount();
  await pressText('自动更新间隔');
  await act(async () => {
    tree.root
      .findByProps({ accessibilityLabel: '更新间隔小时' })
      .props.onChangeText('1');
    tree.root
      .findByProps({ accessibilityLabel: '更新间隔分钟' })
      .props.onChangeText('30');
  });
  expect(mockValues.minutes).toBe(10);
  await pressText('确定');
  expect(mockValues.minutes).toBe(90);
  await pressText('自动更新间隔');
  await act(async () => {
    tree.root
      .findByProps({ accessibilityLabel: '更新间隔小时' })
      .props.onChangeText('0');
    tree.root
      .findByProps({ accessibilityLabel: '更新间隔分钟' })
      .props.onChangeText('0');
  });
  await pressText('确定');
  expect(mockValues.minutes).toBe(90);
  expect(text('请输入 00:01 至 23:59 的有效时间')).toBeDefined();
  await pressText('取消');
  expect(mockValues.minutes).toBe(90);
});

test('quick concurrency choices accept automatic zero and twenty; invalid custom input never writes', async () => {
  await mount();
  await pressText('更新并发数');
  await pressText('自动 (20)');
  expect(mockValues.threads).toBe(0);
  await pressText('更新并发数');
  await pressText('20');
  expect(mockValues.threads).toBe(20);
  await pressText('更新并发数');
  await act(async () => {
    tree.root
      .findByProps({ accessibilityLabel: '自定义并发数' })
      .props.onChangeText('21');
  });
  await act(async () => {
    await tree.root
      .findByProps({ accessibilityLabel: '自定义并发数' })
      .props.onSubmitEditing();
  });
  expect(mockValues.threads).toBe(20);
  await act(async () => {
    tree.root
      .findByProps({ accessibilityLabel: '自定义并发数' })
      .props.onChangeText('12');
  });
  await act(async () => {
    await tree.root
      .findByProps({ accessibilityLabel: '自定义并发数' })
      .props.onSubmitEditing();
  });
  expect(mockValues.threads).toBe(12);
});
