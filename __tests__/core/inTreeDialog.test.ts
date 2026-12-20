import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useInTreeDialog } from '../../src/components/use-in-tree-dialog';
import InTreeDialog from '../../src/components/in-tree-dialog';
import reference from '../fixtures/flutter-theme-3.47.1.json';

jest.mock('../../src/app/theme', () => {
  const { createThemeColors, DEFAULT_THEME } = jest.requireActual(
    '../../src/app/themeColors',
  );
  const colors = createThemeColors(DEFAULT_THEME.seed, false);
  return {
    useThemeStyles: (factory: (value: unknown) => unknown) => factory(colors),
  };
});

jest.mock('react-native', () => {
  const listeners = new Set<() => boolean>();
  return {
    View: 'View',
    Text: 'Text',
    TouchableOpacity: 'TouchableOpacity',
    Pressable: 'Pressable',
    ScrollView: 'ScrollView',
    StyleSheet: {
      create: (value: unknown) => value,
      absoluteFill: { position: 'absolute' },
    },
    useWindowDimensions: () => ({ width: 402, height: 874 }),
    findNodeHandle: jest.fn(() => null),
    AccessibilityInfo: { setAccessibilityFocus: jest.fn() },
    BackHandler: {
      addEventListener: (_: string, listener: () => boolean) => {
        listeners.add(listener);
        return { remove: () => listeners.delete(listener) };
      },
    },
    __listeners: listeners,
  };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 62, right: 0, bottom: 34, left: 0 }),
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let controls!: ReturnType<typeof useInTreeDialog>;
function Harness() {
  controls = useInTreeDialog();
  return controls.dialog;
}
let tree: TestRenderer.ReactTestRenderer;
beforeEach(async () => {
  await act(async () => {
    tree = TestRenderer.create(React.createElement(Harness));
  });
});
afterEach(async () => {
  await act(async () => {
    tree.unmount();
  });
});

function press(label: string) {
  const buttons = tree.root.findAll(
    node => node.type === ('TouchableOpacity' as unknown),
  );
  const button = buttons.find(
    node =>
      node.findAll(
        child =>
          child.type === ('Text' as unknown) && child.props.children === label,
      ).length > 0,
  );
  if (!button) throw new Error(`Missing button ${label}`);
  button.props.onPress();
}

function flatten(style: unknown): Record<string, any> {
  return Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
}

test('long dialog matches executed Flutter disclaimer geometry and keeps its footer outside the scroll area', async () => {
  await act(async () => {
    tree.update(
      React.createElement(InTreeDialog, {
        visible: true,
        title: '免责声明',
        children: 'long content',
        onRequestClose: jest.fn(),
        actions: [
          { label: '退出', onPress: jest.fn() },
          { label: '已阅读并同意', onPress: jest.fn() },
        ],
      }),
    );
  });
  const expected = reference.disclaimerDialog;
  const views = tree.root.findAllByType('View' as any);
  const overlay = flatten(views[0].props.style);
  const card = flatten(views[1].props.style);
  const title = flatten(tree.root.findAllByType('Text' as any)[0].props.style);
  const body = tree.root.findByType('ScrollView' as any);
  const bodyStyle = flatten(body.props.style);
  const bodyContent = flatten(body.props.contentContainerStyle);
  const footer = flatten(views[2].props.style);
  const buttons = tree.root.findAllByType('TouchableOpacity' as any);
  const button = flatten(buttons[0].props.style);
  const actionText = flatten(buttons[0].findByType('Text' as any).props.style);
  const titleHeight = title.paddingTop + title.lineHeight + title.paddingBottom;
  const footerHeight =
    footer.paddingTop + button.minHeight + footer.paddingBottom;
  const height = titleHeight + bodyStyle.maxHeight + footerHeight;
  const top =
    overlay.paddingTop +
    (874 - overlay.paddingTop - overlay.paddingBottom - height) / 2;
  expect(402 - 2 * overlay.paddingHorizontal).toBe(expected.width);
  expect(card.borderRadius).toBe(expected.radius);
  expect(height).toBe(expected.height);
  expect(top).toBe(expected.top);
  expect(overlay.paddingHorizontal + title.paddingHorizontal).toBe(
    expected.titleLeft,
  );
  expect(top + title.paddingTop).toBe(expected.titleTop);
  expect(title.lineHeight).toBe(expected.titleHeight);
  expect(top + titleHeight).toBe(expected.bodyTop);
  expect(bodyStyle.maxHeight).toBe(expected.bodyHeight);
  expect(bodyContent.paddingVertical).toBe(12);
  expect(top + titleHeight + bodyStyle.maxHeight + footer.paddingTop).toBe(
    expected.acceptButton.top,
  );
  expect(button.minHeight).toBe(expected.acceptButton.height);
  expect(actionText.fontSize).toBe(expected.actionFontSize);
  expect(actionText.letterSpacing).toBe(expected.actionLetterSpacing);
  expect(body.findAllByType('TouchableOpacity' as any)).toHaveLength(0);
});

test('confirm and hardware back settle the actual awaited result and clean up listeners', async () => {
  let pending!: Promise<boolean>;
  await act(async () => {
    pending = controls.confirm('确认', '正文');
  });
  await act(async () => {
    press('确定');
  });
  expect(await pending).toBe(true);
  await act(async () => {
    pending = controls.confirm('确认', '正文');
  });
  const { __listeners } = jest.requireMock('react-native');
  expect(__listeners.size).toBe(1);
  await act(async () => {
    [...(__listeners as Set<() => boolean>)][0]();
  });
  expect(await pending).toBe(false);
  expect(__listeners.size).toBe(0);
});

test('long option lists retain the last actionable item and choose the correct value', async () => {
  let pending!: Promise<string | undefined>;
  const options = Object.fromEntries(
    Array.from({ length: 30 }, (_, index) => [`key${index}`, `选项${index}`]),
  );
  await act(async () => {
    pending = controls.choose('选择', options, 'key0');
  });
  expect(
    tree.root.findAll(node => node.type === ('ScrollView' as unknown)),
  ).toHaveLength(1);
  await act(async () => {
    press('选项29');
  });
  expect(await pending).toBe('key29');
});

test('replacing a request cancels its promise; unmount cancels the remaining request', async () => {
  let first!: Promise<boolean>, second!: Promise<string | undefined>;
  await act(async () => {
    first = controls.confirm('确认', '正文');
  });
  await act(async () => {
    second = controls.choose('选择', { value: '值' }, 'value');
  });
  expect(await first).toBe(false);
  await act(async () => {
    tree.unmount();
  });
  expect(await second).toBeUndefined();
});

test('editing an open dialog keeps input accessibility focus while Back uses the latest close callback', async () => {
  const native = jest.requireMock('react-native');
  native.findNodeHandle.mockReturnValue(17);
  native.AccessibilityInfo.setAccessibilityFocus.mockClear();
  jest.useFakeTimers();
  const first = jest.fn(),
    second = jest.fn();
  try {
    await act(async () => {
      tree.update(
        React.createElement(InTreeDialog, {
          visible: true,
          title: '从文本导入',
          onRequestClose: first,
          actions: [],
          children: React.createElement('Input', { value: '' }),
        }),
      );
    });
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    expect(
      native.AccessibilityInfo.setAccessibilityFocus,
    ).toHaveBeenCalledTimes(1);
    await act(async () => {
      tree.update(
        React.createElement(InTreeDialog, {
          visible: true,
          title: '从文本导入',
          onRequestClose: second,
          actions: [],
          children: React.createElement('Input', { value: '输入内容' }),
        }),
      );
    });
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    expect(
      native.AccessibilityInfo.setAccessibilityFocus,
    ).toHaveBeenCalledTimes(1);
    await act(async () => {
      [...native.__listeners].at(-1)();
    });
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
    native.findNodeHandle.mockReturnValue(null);
  }
});
