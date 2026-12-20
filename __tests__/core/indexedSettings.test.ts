import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import IndexedSettingsPage from '../../src/pages/settings/indexed-settings';
import { bindAnimatedStyleGraph } from '../fixtures/nativeGestureBoundary';

const mockValues = new Map<string, unknown>();
const mockSet = jest.fn(async (key: string, value: unknown) => {
  mockValues.set(key, value);
});
const mockMessage = jest.fn(async () => {});
const mockGet = jest.fn(
  async (key: string, fallback: unknown) => mockValues.get(key) ?? fallback,
);
let mockStateChange: ((state: string) => void) | undefined;
jest.mock('react-native', () => ({
  View: 'View',
  ScrollView: 'ScrollView',
  Image: 'Image',
  TouchableOpacity: 'TouchableOpacity',
  Animated: require('../fixtures/nativeGestureBoundary').animatedBoundary(),
  Easing: { bezier: () => 'curve' },
  AppState: {
    currentState: 'active',
    addEventListener: (_name: string, fn: (state: string) => void) => {
      mockStateChange = fn;
      return {
        remove() {
          mockStateChange = undefined;
        },
      };
    },
  },
  Platform: { OS: 'ios' },
  StyleSheet: { create: (x: unknown) => x, absoluteFill: {} },
  Alert: { alert: jest.fn() },
}));
jest.mock('react-native-gesture-handler', () =>
  require('../fixtures/nativeGestureBoundary').nativeGestureBoundary(),
);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 62, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
jest.mock('react-native-vector-icons/Feather', () => 'Feather');
jest.mock('../../src/components/text', () => ({ Text: 'Text' }));
jest.mock('../../src/components/PageHeader', () => 'PageHeader');
jest.mock('../../src/components/follow-source-icon', () => 'SourceGlyph');
jest.mock('../../src/components/use-in-tree-dialog', () => ({
  useInTreeDialog: () => ({ showMessage: mockMessage, dialog: null }),
}));
jest.mock('../../src/app/theme', () => ({
  useAppTheme: () => ({
    colors: {
      background: '#f7f9ff',
      text: '#181c20',
      textSecondary: '#42474e',
      settingsCard: 'rgba(255,255,255,0.70)',
      divider: 'rgba(128,128,128,0.10)',
    },
  }),
  useThemeStyles: (fn: Function) => fn({ background: '#f7f9ff' }),
}));
jest.mock('../../src/services/LocalStorageService', () => ({
  LocalStorageService: {
    kHomeSort: 'HomeSort',
    kSiteSort: 'SiteSort',
    getInstance: () => ({
      getValue: (key: string, fallback: unknown) => mockGet(key, fallback),
      setValue: (key: string, value: unknown) => mockSet(key, value),
    }),
  },
}));
jest.mock('../../src/pages/home/core/api', () => ({
  BilibiliSite: class {},
  DouyuSite: class {},
  HuyaSite: class {},
  DouyinSite: class {},
}));
jest.mock('../../src/assets/images/bilibili_2.png', () => 'bilibili-logo');
jest.mock('../../src/assets/images/douyu.png', () => 'douyu-logo');
jest.mock('../../src/assets/images/huya.png', () => 'huya-logo');
jest.mock('../../src/assets/images/douyin.png', () => 'douyin-logo');

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let tree: Renderer.ReactTestRenderer;
const style = (value: any): any =>
  Array.isArray(value) ? Object.assign({}, ...value.map(style)) : value || {};
const row = (list: string, id: string) =>
  tree.root
    .findAllByProps({ testID: `sort-${list}-${id}` })
    .find(node => typeof node.type === 'string')!;
const mount = async () => {
  await act(async () => {
    tree = Renderer.create(React.createElement(IndexedSettingsPage), {
      createNodeMock: element => {
        const id = (element.props as any)?.testID;
        if (id === 'source-reorder-root')
          return {
            measureInWindow: (fn: Function) => fn(0, 0, 402, 874),
          };
        if (id === 'sort-list-home' || id === 'sort-list-site')
          return {
            measureInWindow: (fn: Function) =>
              fn(12, id === 'sort-list-home' ? 162 : 410, 378, 192),
          };
        return null;
      },
    });
  });
  for (const id of [
    'source-reorder-root',
    'sort-list-home',
    'sort-list-site',
  ]) {
    const node = tree.root.findAllByProps({ testID: id })[0];
    if (node) await act(async () => node.props.onLayout?.({}));
  }
};
const gesture = (list: string, id: string, delayActivation = false) => {
  const composite = row(list, id).parent!.props.gesture;
  const drag = composite.gestures.find((x: any) => x.kind === 'manual');
  const hold = composite.gestures.find((x: any) => x.kind === 'longPress');
  let acknowledge: (() => void) | undefined;
  const state = {
    begin() {},
    activate() {
      if (delayActivation) acknowledge = () => drag.handlers.onStart({});
      else drag.handlers.onStart({});
    },
    fail() {
      drag.handlers.onEnd({}, false);
      drag.handlers.onFinalize({}, false);
    },
    end() {
      drag.handlers.onEnd({}, true);
      drag.handlers.onFinalize({}, true);
    },
  };
  const down = async (y: number, confirm = true) => {
    await act(async () =>
      drag.handlers.onTouchesDown(
        {
          changedTouches: [{ id: 1, absoluteX: 200, absoluteY: y }],
        },
        state,
      ),
    );
    if (confirm) await act(async () => hold.handlers.onStart({ absoluteY: y }));
  };
  const move = async (y: number) =>
    act(async () =>
      drag.handlers.onTouchesMove(
        {
          changedTouches: [{ id: 1, absoluteX: 200, absoluteY: y }],
        },
        state,
      ),
    );
  const up = async (y: number) =>
    act(async () =>
      drag.handlers.onTouchesUp(
        {
          changedTouches: [{ id: 1, absoluteX: 200, absoluteY: y }],
        },
        state,
      ),
    );
  return {
    down,
    move,
    up,
    hold,
    drag,
    state,
    acknowledge: async () => act(async () => acknowledge?.()),
  };
};
beforeEach(() => {
  jest.clearAllMocks();
  mockValues.clear();
  mockGet.mockImplementation(
    async (key, fallback) => mockValues.get(key) ?? fallback,
  );
  mockSet.mockImplementation(async (key, value) => {
    mockValues.set(key, value);
  });
});
afterEach(async () => {
  if (tree) await act(async () => tree.unmount());
  jest.useRealTimers();
});

test('source two four-row cards render48pt rows, actual site logos and handles without visible arrows', async () => {
  await mount();
  expect(style(row('home', 'recommend').props.style).height).toBe(48);
  expect(style(row('site', 'bilibili').props.style).height).toBe(48);
  expect(tree.root.findAllByType('Feather' as React.ElementType)).toHaveLength(
    0,
  );
  expect(
    tree.root
      .findAllByType('Image' as React.ElementType)
      .map(x => x.props.source),
  ).toEqual(['bilibili-logo', 'douyu-logo', 'huya-logo', 'douyin-logo']);
  expect(tree.root.findAllByProps({ name: 'dragHandle' })).toHaveLength(8);
  expect(
    style(tree.root.findByProps({ testID: 'sort-list-home' }).props.style)
      .borderRadius,
  ).toBe(8);
});

test.each([
  ['home', 'follow', 234, 186, 'HomeSort', 'follow,recommend,category,user'],
  ['site', 'douyu', 482, 434, 'SiteSort', 'douyu,bilibili,huya,douyin'],
])(
  'whole %s row holds500ms then persists a settled final1→0 index without a success alert',
  async (list, id, downY, upY, key, expected) => {
    await mount();
    jest.useFakeTimers();
    const g = gesture(String(list), String(id));
    expect(g.hold.config.minDurationMs).toBe(500);
    await g.down(Number(downY));
    await g.move(Number(upY));
    expect(mockSet).not.toHaveBeenCalled();
    await g.up(Number(upY));
    await act(async () => jest.advanceTimersByTime(249));
    expect(mockSet).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(1));
    expect(mockValues.get(String(key))).toBe(expected);
    expect(mockSet).toHaveBeenCalledTimes(1);
    expect(require('react-native').Alert.alert).not.toHaveBeenCalled();
    expect(mockMessage).not.toHaveBeenCalled();
  },
);

test('downward drag can cross the whole card and targets the final last index', async () => {
  await mount();
  jest.useFakeTimers();
  const g = gesture('home', 'recommend');
  await g.down(186);
  await g.move(400);
  await g.up(400);
  await act(async () => jest.advanceTimersByTime(250));
  expect(mockValues.get('HomeSort')).toBe('follow,category,user,recommend');
});

test('consecutive proxy drops across both lists do not mix native and JS animation drivers', async () => {
  await mount();
  jest.useFakeTimers();
  for (const [list, id, from, to] of [
    ['home', 'follow', 234, 186],
    ['site', 'douyu', 482, 434],
    ['home', 'recommend', 234, 186],
  ] as const) {
    const g = gesture(list, id);
    await g.down(from);
    const detach = bindAnimatedStyleGraph(
      tree.root.findByProps({ testID: 'source-reorder-proxy' }).props.style,
    );
    await g.move(to);
    await g.up(to);
    await act(async () => jest.advanceTimersByTime(250));
    detach();
  }
  expect(mockSet).toHaveBeenCalledTimes(3);
  expect(mockValues.get('HomeSort')).toBe('recommend,follow,category,user');
  expect(mockValues.get('SiteSort')).toBe('douyu,bilibili,huya,douyin');
});

test.each(['cancel', 'background', 'unmount'])(
  'a %s retires the preview without writing the new order',
  async reason => {
    await mount();
    jest.useFakeTimers();
    const g = gesture('home', 'follow');
    await g.down(234);
    await g.move(186);
    await act(async () => {
      if (reason === 'cancel') g.drag.handlers.onTouchesCancelled({}, g.state);
      else if (reason === 'background') mockStateChange?.('background');
      else tree.unmount();
    });
    await act(async () => jest.advanceTimersByTime(1000));
    expect(mockSet).not.toHaveBeenCalled();
  },
);

test('failed persistence restores both ordering and a usable next gesture', async () => {
  await mount();
  jest.useFakeTimers();
  mockSet.mockRejectedValueOnce(Error('disk unavailable'));
  let g = gesture('home', 'follow');
  await g.down(234);
  await g.move(186);
  await g.up(186);
  await act(async () => jest.advanceTimersByTime(250));
  expect(mockValues.has('HomeSort')).toBe(false);
  expect(mockMessage).toHaveBeenCalledWith('错误', '排序保存失败，请重试');
  expect(row('home', 'recommend').props.accessibilityValue.text).toBe(
    '第 1 项，共 4 项',
  );
  g = gesture('home', 'follow');
  await g.down(234);
  await g.move(186);
  await g.up(186);
  await act(async () => jest.advanceTimersByTime(250));
  expect(mockValues.get('HomeSort')).toBe('follow,recommend,category,user');
});

test('reopening reads saved order and repairs unknown or missing keys consistently with navigation', async () => {
  mockValues.set('HomeSort', 'user,unknown,user,follow');
  await mount();
  expect(row('home', 'user').props.accessibilityValue.text).toBe(
    '第 1 项，共 4 项',
  );
  expect(row('home', 'recommend').props.accessibilityValue.text).toBe(
    '第 3 项，共 4 项',
  );
});

test('pre-hold swipe leaves outer scrolling available and never saves a reorder', async () => {
  await mount();
  jest.useFakeTimers();
  const g = gesture('home', 'follow');
  await g.down(234, false);
  expect(
    tree.root.findByProps({ testID: 'indexed-sort-scroll' }).props
      .scrollEnabled,
  ).toBe(true);
  await g.move(200);
  await act(async () => g.hold.handlers.onStart({ absoluteY: 200 }));
  await g.up(200);
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockSet).not.toHaveBeenCalled();
  expect(
    tree.root.findAllByProps({ testID: 'source-reorder-proxy' }),
  ).toHaveLength(0);
});

test('the drag proxy is opaque outside the card and restores outer scrolling after save', async () => {
  await mount();
  jest.useFakeTimers();
  const g = gesture('home', 'follow');
  await g.down(234);
  const proxy = tree.root.findByProps({ testID: 'source-reorder-proxy' });
  expect(style(proxy.props.style).backgroundColor).toBe('#f7f9ff');
  expect(
    tree.root.findByProps({ testID: 'indexed-sort-scroll' }).props
      .scrollEnabled,
  ).toBe(false);
  await g.move(186);
  await g.up(186);
  await act(async () => jest.advanceTimersByTime(250));
  expect(
    tree.root.findByProps({ testID: 'indexed-sort-scroll' }).props
      .scrollEnabled,
  ).toBe(true);
});

test('a confirmed UP before native ACTIVE is replayed then saved once', async () => {
  await mount();
  jest.useFakeTimers();
  const g = gesture('home', 'follow', true);
  await g.down(234);
  await g.move(186);
  await g.up(186);
  expect(mockSet).not.toHaveBeenCalled();
  await g.acknowledge();
  await act(async () => jest.advanceTimersByTime(250));
  expect(mockValues.get('HomeSort')).toBe('follow,recommend,category,user');
  expect(mockSet).toHaveBeenCalledTimes(1);
});

test('cancel before native ACTIVE cannot revive the held row', async () => {
  await mount();
  jest.useFakeTimers();
  const g = gesture('home', 'follow', true);
  await g.down(234);
  await act(async () => g.drag.handlers.onTouchesCancelled({}, g.state));
  await g.acknowledge();
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockSet).not.toHaveBeenCalled();
  expect(
    tree.root.findAllByProps({ testID: 'source-reorder-proxy' }),
  ).toHaveLength(0);
});

test('background during drop settlement prevents the delayed write', async () => {
  await mount();
  jest.useFakeTimers();
  const g = gesture('home', 'follow');
  await g.down(234);
  await g.move(186);
  await g.up(186);
  await act(async () => jest.advanceTimersByTime(200));
  await act(async () => mockStateChange?.('background'));
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockSet).not.toHaveBeenCalled();
});

test('saved page order is read on reopening without changing the other section', async () => {
  await mount();
  jest.useFakeTimers();
  const g = gesture('home', 'follow');
  await g.down(234);
  await g.move(186);
  await g.up(186);
  await act(async () => jest.advanceTimersByTime(250));
  await act(async () => tree.unmount());
  await mount();
  expect(row('home', 'follow').props.accessibilityValue.text).toBe(
    '第 1 项，共 4 项',
  );
  expect(row('site', 'bilibili').props.accessibilityValue.text).toBe(
    '第 1 项，共 4 项',
  );
  expect(mockValues.has('SiteSort')).toBe(false);
});

test('load failure can be retried without replacing data with an empty order', async () => {
  mockGet.mockRejectedValueOnce(Error('read unavailable'));
  await mount();
  expect(mockSet).not.toHaveBeenCalled();
  await act(async () =>
    tree.root
      .findByProps({ accessibilityLabel: '重新加载排序' })
      .props.onPress(),
  );
  expect(row('home', 'recommend').props.accessibilityValue.text).toBe(
    '第 1 项，共 4 项',
  );
});

test('native reorder actions expose only reachable source destinations at either end', async () => {
  await mount();
  expect(
    row('home', 'recommend').props.accessibilityActions.map(
      (action: any) => action.label,
    ),
  ).toEqual(['下移', '移到末尾']);
  expect(
    row('home', 'follow').props.accessibilityActions.map(
      (action: any) => action.label,
    ),
  ).toEqual(['下移', '移到末尾', '移到开头', '上移']);
  expect(
    row('home', 'user').props.accessibilityActions.map(
      (action: any) => action.label,
    ),
  ).toEqual(['移到开头', '上移']);
  await act(async () =>
    row('home', 'follow').props.onAccessibilityAction({
      nativeEvent: { actionName: 'decrement' },
    }),
  );
  expect(mockValues.get('HomeSort')).toBe('follow,recommend,category,user');
});
