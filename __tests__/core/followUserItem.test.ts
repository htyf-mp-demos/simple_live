import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import FollowUserItem from '../../src/components/follow-user-item';
import type { FollowUser } from '../../src/models/FollowUser';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  View: 'View',
  TouchableOpacity: 'TouchableOpacity',
  Image: 'Image',
  StyleSheet: { create: (styles: unknown) => styles },
}));
jest.mock('../../src/components/text', () => ({ Text: 'Text' }));
jest.mock('../../src/components/net-image', () => 'NetImage');
jest.mock('../../src/assets/images/logo.png', () => 'source-logo');
jest.mock('../../src/components/follow-source-icon', () => 'FollowIcon');
jest.mock('react-native-vector-icons/Feather', () => 'Icon');
jest.mock('../../src/app/theme', () => ({
  useThemeStyles: (factory: (c: unknown) => unknown) => factory({}),
  useAppTheme: () => ({ colors: {} }),
}));
jest.mock('../../src/app/sites', () => ({
  Sites: {
    allSites: {
      bilibili: { id: 'bilibili', name: '哔哩哔哩', logo: 'bili-icon' },
    },
  },
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const item: FollowUser = {
  id: 'bilibili_1',
  siteId: 'bilibili',
  roomId: '1',
  userName: '验收主播',
  face: '',
  addTime: '2026-01-01',
  tag: '全部',
  liveStatus: 2,
};
let tree: Renderer.ReactTestRenderer;
afterEach(async () => {
  await act(async () => tree?.unmount());
  jest.restoreAllMocks();
});
const strings = () =>
  tree.root
    .findAllByType('Text' as React.ElementType)
    .map(n => n.props.children)
    .flat(Infinity)
    .filter(x => typeof x === 'string')
    .join('');

test.each([
  ['1799992800', '开播了2小时'],
  ['bad', '开播了--小时--分钟'],
  ['1799992800bad', '开播了--小时--分钟'],
  ['', '开播了'],
  ['1800000061', '开播了58分钟'],
])(
  'live start %j produces the source duration label %j',
  async (start, expected) => {
    jest.spyOn(Date, 'now').mockReturnValue(1800000000000);
    await act(async () => {
      tree = Renderer.create(
        React.createElement(FollowUserItem, {
          item: { ...item, liveStartTime: start },
        }),
      );
    });
    expect(strings()).toContain(expected);
  },
);

test('accessible remove, activation and long press retain their distinct actions', async () => {
  const events: string[] = [];
  await act(async () => {
    tree = Renderer.create(
      React.createElement(FollowUserItem, {
        item,
        onRemove: () => events.push('remove'),
        onTap: () => events.push('open'),
        onLongPress: () => events.push('tag'),
      }),
    );
  });
  const row = tree.root
    .findAllByType('TouchableOpacity' as React.ElementType)
    .find(n => n.props.onAccessibilityAction)!;
  expect(row.props.accessibilityActions).toEqual([
    { name: 'longpress', label: '设置标签' },
    { name: 'delete', label: '取消关注' },
  ]);
  await act(async () => row.props.onPress());
  for (const { name: actionName } of row.props.accessibilityActions)
    await act(async () =>
      row.props.onAccessibilityAction({ nativeEvent: { actionName } }),
    );
  expect(events).toEqual(['open', 'tag', 'remove']);
});

test('the tag accessibility action is available independently of removal', async () => {
  const events: string[] = [];
  await act(async () => {
    tree = Renderer.create(
      React.createElement(FollowUserItem, {
        item,
        onLongPress: () => events.push('tag'),
      }),
    );
  });
  const row = tree.root.findByType('TouchableOpacity' as React.ElementType);
  expect(row.props.accessibilityActions).toEqual([
    { name: 'longpress', label: '设置标签' },
  ]);
  await act(async () =>
    row.props.onAccessibilityAction({
      nativeEvent: { actionName: row.props.accessibilityActions[0].name },
    }),
  );
  expect(events).toEqual(['tag']);
});
