import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { FollowTagPicker } from '../../src/pages/follow-user/tag-controls';

const mockScrollTo = jest.fn();
jest.mock('react-native', () => ({
  Animated: require('../fixtures/nativeGestureBoundary').animatedBoundary(),
  Easing: { bezier: () => 'curve' },
  Platform: { OS: 'ios' },
  View: 'View',
  ScrollView: 'ScrollView',
  TouchableOpacity: 'TouchableOpacity',
  Pressable: 'Pressable',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  StyleSheet: { create: (styles: unknown) => styles, absoluteFill: {} },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 62, bottom: 34 }),
}));
jest.mock('react-native-vector-icons/Feather', () => 'Icon');
jest.mock('../../src/components/text', () => ({ Text: 'Text' }));
jest.mock('../../src/components/source-text-input', () => 'TextInput');
jest.mock('../../src/components/follow-source-icon', () => 'SourceGlyph');
jest.mock(
  '../../src/pages/follow-user/tag-reorder-surface',
  () => 'ReorderSurface',
);
jest.mock('../../src/app/theme', () => ({
  useThemeStyles: (factory: (colors: unknown) => unknown) => factory({}),
  useAppTheme: () => ({ colors: {} }),
}));
jest.mock('../../src/components/in-tree-overlay', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: (props: any) =>
      React.createElement('Overlay', props, props.children),
  };
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const tags = Array.from({ length: 20 }, (_, i) => ({
  id: `custom${i}`,
  tag: `HTYFPicker${i}`,
  userId: [],
}));
const item = {
  id: 'fixture',
  siteId: 'bilibili',
  roomId: '6136246',
  userName: 'fixture',
  face: '',
  addTime: '2026-10-29',
  tag: 'DifferentItemTag',
};
let tree: Renderer.ReactTestRenderer;
const close = jest.fn(),
  save = jest.fn(async (_item: unknown, _id: string) => {});
const list = () => tree.root.findByType('ScrollView' as React.ElementType);
const choice = (index: number) =>
  tree.root.findByProps({ accessibilityLabel: tags[index].tag });
const confirm = () => tree.root.findByProps({ accessibilityLabel: '确定标签' });
const mount = async (initialId = 'custom13') => {
  await act(async () => {
    tree = Renderer.create(
      React.createElement(FollowTagPicker, {
        item,
        tags,
        initialId,
        onClose: close,
        onSave: save,
      }),
      {
        createNodeMock: element =>
          element.type === 'ScrollView' ? { scrollTo: mockScrollTo } : null,
      },
    );
  });
};
const measure = async (contentHeight = 1400) => {
  await act(async () => {
    list().props.onLayout({ nativeEvent: { layout: { height: 300 } } });
    list().props.onContentSizeChange(290, contentHeight);
  });
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});
afterEach(async () => {
  if (tree) await act(async () => tree.unmount());
  jest.useRealTimers();
});

test('source selected-filter index uses60pt and300ms, waiting for the native viewport/content', async () => {
  await mount();
  expect(choice(13).props.accessibilityState.checked).toBe(true);
  expect(mockScrollTo).not.toHaveBeenCalled();
  await measure();
  await act(async () => jest.advanceTimersByTime(299));
  expect(mockScrollTo.mock.lastCall![0].y).toBeGreaterThan(0);
  expect(mockScrollTo.mock.lastCall![0].y).toBeLessThan(840);
  await act(async () => jest.advanceTimersByTime(1));
  expect(mockScrollTo).toHaveBeenLastCalledWith({ y: 840, animated: false });
  expect(save).not.toHaveBeenCalled();
});

test('selection remains a draft, supersedes queued scrolling, and confirms only the final identity', async () => {
  await mount('0');
  await measure();
  await act(async () => choice(14).props.onPress());
  expect(save).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(100));
  const halfway = mockScrollTo.mock.lastCall![0].y;
  expect(halfway).toBeGreaterThan(0);
  expect(halfway).toBeLessThan(900);
  await act(async () => choice(1).props.onPress());
  await act(async () => jest.advanceTimersByTime(300));
  expect(mockScrollTo.mock.calls.map(call => call[0].y)).not.toContain(900);
  expect(mockScrollTo).toHaveBeenLastCalledWith({ y: 120, animated: false });
  await act(async () => confirm().props.onPress());
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith(item, 'custom1');
  expect(close).toHaveBeenCalledTimes(1);
});

test('user scroll interrupts selected-item animation; unmount cannot later jump or confirm', async () => {
  await mount();
  await measure();
  await act(async () => jest.advanceTimersByTime(100));
  expect(mockScrollTo.mock.lastCall![0].y).toBeGreaterThan(0);
  expect(mockScrollTo.mock.lastCall![0].y).toBeLessThan(840);
  await act(async () => {
    list().props.onScrollBeginDrag();
    list().props.onScroll({ nativeEvent: { contentOffset: { y: 350 } } });
  });
  const stoppedCalls = mockScrollTo.mock.calls.length;
  await act(async () => jest.advanceTimersByTime(300));
  expect(mockScrollTo).toHaveBeenCalledTimes(stoppedCalls);
  await act(async () => choice(0).props.onPress());
  await act(async () => jest.advanceTimersByTime(16));
  const resumed = mockScrollTo.mock.lastCall![0].y;
  expect(resumed).toBeLessThan(350);
  expect(resumed).toBeGreaterThan(60);
  const beforeUnmount = mockScrollTo.mock.calls.length;
  await act(async () => tree.unmount());
  await act(async () => jest.advanceTimersByTime(300));
  expect(mockScrollTo).toHaveBeenCalledTimes(beforeUnmount);
  expect(save).not.toHaveBeenCalled();
});

test('failed save retains the selected draft and supports retry, while a late unmounted save cannot close another picker', async () => {
  await mount('0');
  await act(async () => choice(1).props.onPress());
  save.mockRejectedValueOnce(new Error('fixture write failed'));
  await act(async () => confirm().props.onPress());
  expect(close).not.toHaveBeenCalled();
  expect(choice(1).props.accessibilityState.checked).toBe(true);
  expect(
    tree.root.findByProps({ accessibilityRole: 'alert' }).children,
  ).toEqual(['fixture write failed']);
  let finish!: () => void;
  save.mockImplementationOnce(
    () =>
      new Promise<void>(resolve => {
        finish = resolve;
      }),
  );
  await act(async () => confirm().props.onPress());
  expect(confirm().props.disabled).toBe(true);
  await act(async () => tree.unmount());
  await act(async () => finish());
  expect(close).not.toHaveBeenCalled();
});
