import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import InTreeOverlay from '../../src/components/in-tree-overlay';
import { ScopedOverlayProvider } from '../../src/components/scoped-overlay';
import { FollowTagManager } from '../../src/pages/follow-user/tag-controls';
import { useInTreeDialog } from '../../src/components/use-in-tree-dialog';

const mockBackListeners = new Set<() => boolean>();
jest.mock('react-native', () => ({
  Animated: require('../fixtures/nativeGestureBoundary').animatedBoundary(),
  Easing: { bezier: () => 'curve' },
  AppState: {
    currentState: 'active',
    addEventListener: () => ({ remove() {} }),
  },
  BackHandler: {
    addEventListener: (_name: string, listener: () => boolean) => {
      mockBackListeners.add(listener);
      return { remove: () => mockBackListeners.delete(listener) };
    },
  },
  Platform: { OS: 'ios' },
  View: 'View',
  ScrollView: 'ScrollView',
  TouchableOpacity: 'TouchableOpacity',
  Pressable: 'Pressable',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  StyleSheet: { create: (styles: unknown) => styles, absoluteFill: {} },
  useWindowDimensions: () => ({ width: 402, height: 874 }),
  findNodeHandle: () => null,
  AccessibilityInfo: { setAccessibilityFocus() {} },
}));
jest.mock('react-native-gesture-handler', () =>
  require('../fixtures/nativeGestureBoundary').nativeGestureBoundary(),
);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 62, bottom: 34 }),
}));
jest.mock('../../src/components/text', () => ({ Text: 'Text' }));
jest.mock('../../src/components/source-text-input', () => 'TextInput');
jest.mock('../../src/components/follow-source-icon', () => 'SourceGlyph');
jest.mock('../../src/app/theme', () => ({
  useThemeStyles: (factory: (colors: unknown) => unknown) => factory({}),
  useAppTheme: () => ({ colors: { text: '#181c20' } }),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let tree: Renderer.ReactTestRenderer;
const close = jest.fn(),
  add = jest.fn(async (_name: string) => {});
const manager = () =>
  React.createElement(FollowTagManager, {
    tags: [{ id: 'owned', tag: 'HTYFTag', userId: [] }],
    onClose: close,
    onAdd: add,
    onRename: async () => {},
    onDelete: async () => {},
    onMove: async () => {},
  });
const mount = async (child: React.ReactNode) => {
  await act(async () => {
    tree = Renderer.create(
      React.createElement(ScopedOverlayProvider, { children: child }),
    );
  });
};
const text = (node: Renderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const heading = (label: string) =>
  tree.root.findAll(
    node =>
      node.type === ('Text' as React.ElementType) &&
      node.props.accessibilityRole === 'header' &&
      text(node) === label,
  )[0];
const press = (label: string) => {
  const direct = tree.root
    .findAllByProps({ accessibilityLabel: label })
    .find(node => typeof node.props.onPress === 'function');
  const button =
    direct ??
    tree.root
      .findAllByType('TouchableOpacity' as React.ElementType)
      .find(node => text(node) === label);
  if (!button) throw Error('Missing button ' + label);
  button.props.onPress();
};
// Model UIKit's ancestor search over real rendered native components. No mock
// overlay/provider or native event timing/pixel claim is hidden in this helper.
const escapeAncestor = (
  node: Renderer.ReactTestInstance,
): Renderer.ReactTestInstance => {
  for (
    let current: Renderer.ReactTestInstance | null = node;
    current;
    current = current.parent
  ) {
    if (
      typeof current.type === 'string' &&
      typeof current.props.onAccessibilityEscape === 'function'
    )
      return current;
  }
  throw Error('Native modal ancestor has no Escape handler');
};
const escapeHandler = (node: Renderer.ReactTestInstance): (() => void) =>
  escapeAncestor(node).props.onAccessibilityEscape;
// Fabric reads currentProps from the queued event's native target at dispatch,
// not the JS callback captured at production. Retired targets exercise their
// last callback too, covering delivery during native teardown.
const queuedNativeEscape = (node: Renderer.ReactTestInstance) => {
  const target = escapeAncestor(node),
    retiredProps = target.props;
  return {
    target,
    dispatch: () => {
      const mountedTarget = tree.root.findAll(current => current === target)[0];
      (mountedTarget?.props ?? retiredProps).onAccessibilityEscape();
    },
  };
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});
afterEach(async () => {
  if (tree) await act(async () => tree.unmount());
  expect(mockBackListeners.size).toBe(0);
  jest.useRealTimers();
});

test('Escape from the top tag editor discards its draft, keeps the real provider manager/list, then closes the manager', async () => {
  await mount(manager());
  const list = tree.root.findByProps({ testID: 'tag-reorder-list' });
  await act(async () => press('添加标签'));
  const nativeEditor = escapeAncestor(heading('添加标签'));
  const nativeInput = tree.root.findByType('TextInput' as React.ElementType);
  await act(async () =>
    tree.root
      .findByType('TextInput' as React.ElementType)
      .props.onChangeText('unsaved'),
  );
  expect(escapeAncestor(heading('添加标签'))).toBe(nativeEditor);
  expect(tree.root.findByType('TextInput' as React.ElementType)).toBe(
    nativeInput,
  );
  await act(async () => escapeHandler(heading('添加标签'))());
  expect(heading('添加标签')).toBeUndefined();
  expect(heading('标签管理')).toBeDefined();
  expect(tree.root.findByProps({ testID: 'tag-reorder-list' })).toBe(list);
  expect(add).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  await act(async () => escapeHandler(heading('标签管理'))());
  expect(close).toHaveBeenCalledTimes(1);
});

test('a retired editor Escape cannot close a reopened editor or change its new draft', async () => {
  await mount(manager());
  await act(async () => press('添加标签'));
  const retired = escapeHandler(heading('添加标签'));
  await act(async () => retired());
  await act(async () => press('添加标签'));
  await act(async () =>
    tree.root
      .findByType('TextInput' as React.ElementType)
      .props.onChangeText('new draft'),
  );
  await act(async () => retired());
  expect(heading('添加标签')).toBeDefined();
  expect(
    tree.root.findByType('TextInput' as React.ElementType).props.value,
  ).toBe('new draft');
  expect(add).not.toHaveBeenCalled();
});

test('current and previously queued Escape both respect the busy-save guard', async () => {
  let finish!: () => void;
  add.mockImplementationOnce(
    () =>
      new Promise<void>(resolve => {
        finish = resolve;
      }),
  );
  await mount(manager());
  await act(async () => press('添加标签'));
  await act(async () =>
    tree.root
      .findByType('TextInput' as React.ElementType)
      .props.onChangeText('saved'),
  );
  const beforeSaving = escapeHandler(heading('添加标签'));
  await act(async () => press('是'));
  await act(async () => {
    beforeSaving();
    escapeHandler(heading('添加标签'))();
  });
  expect(heading('添加标签')).toBeDefined();
  expect(close).not.toHaveBeenCalled();
  await act(async () => finish());
  expect(heading('添加标签')).toBeUndefined();
  expect(add).toHaveBeenCalledWith('saved');
});

test('Escape settles confirmation false but a retired callback cannot cancel its replacement', async () => {
  let controls!: ReturnType<typeof useInTreeDialog>;
  function Harness() {
    controls = useInTreeDialog();
    return controls.dialog;
  }
  await mount(React.createElement(Harness));
  let first!: Promise<boolean>, second!: Promise<boolean>;
  await act(async () => {
    first = controls.confirm('first', 'body');
  });
  const retired = escapeHandler(heading('first'));
  await act(async () => {
    second = controls.confirm('second', 'body');
  });
  expect(await first).toBe(false);
  await act(async () => retired());
  expect(heading('second')).toBeDefined();
  await act(async () => escapeHandler(heading('second'))());
  expect(await second).toBe(false);
  expect(mockBackListeners.size).toBe(0);
});

test('a queued native Escape target cannot dispatch its current replacement props to another confirmation', async () => {
  let controls!: ReturnType<typeof useInTreeDialog>;
  function Harness() {
    controls = useInTreeDialog();
    return controls.dialog;
  }
  await mount(React.createElement(Harness));
  let first!: Promise<boolean>, second!: Promise<boolean>;
  await act(async () => {
    first = controls.confirm('first', 'body');
  });
  const queued = queuedNativeEscape(heading('first'));
  await act(async () => {
    second = controls.confirm('second', 'body');
  });
  expect(await first).toBe(false);
  await act(async () => queued.dispatch());
  expect(heading('second')).toBeDefined();
  expect(escapeAncestor(heading('second'))).not.toBe(queued.target);
  await act(async () => escapeHandler(heading('second'))());
  expect(await second).toBe(false);
});

test('invisible and unmounted overlay lifetimes retire their native callbacks even with a stable close function', async () => {
  const props = {
    onRequestClose: close,
    children: React.createElement(
      'Text',
      { accessibilityRole: 'header' },
      'standalone',
    ),
  };
  await mount(React.createElement(InTreeOverlay, { ...props, visible: true }));
  const retired = escapeHandler(heading('standalone'));
  await act(async () =>
    tree.update(
      React.createElement(ScopedOverlayProvider, {
        children: React.createElement(InTreeOverlay, {
          ...props,
          visible: false,
        }),
      }),
    ),
  );
  await act(async () =>
    tree.update(
      React.createElement(ScopedOverlayProvider, {
        children: React.createElement(InTreeOverlay, {
          ...props,
          visible: true,
        }),
      }),
    ),
  );
  await act(async () => retired());
  expect(close).not.toHaveBeenCalled();
  const current = escapeHandler(heading('standalone'));
  await act(async () => current());
  expect(close).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
  await act(async () => current());
  expect(close).toHaveBeenCalledTimes(1);
});
