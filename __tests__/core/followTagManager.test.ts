import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { bindAnimatedStyleGraph } from '../fixtures/nativeGestureBoundary';
import {
  FollowTagManager,
  FollowTagPicker,
} from '../../src/pages/follow-user/tag-controls';

let mockViewportWidth = 402;
let mockTextColor = '#191c20';
let mockAppStateChange: ((state: string) => void) | undefined;
const mockScrollTo = jest.fn();
let mockDelayNativeActivation = false;
let mockPendingNativeActivation: (() => void) | undefined;

jest.mock('react-native', () => ({
  Animated: require('../fixtures/nativeGestureBoundary').animatedBoundary(),
  Easing: { bezier: () => 'curve' },
  AppState: {
    addEventListener: (_name: string, callback: (state: string) => void) => {
      mockAppStateChange = callback;
      return {
        remove: () => {
          mockAppStateChange = undefined;
        },
      };
    },
  },
  Platform: { OS: 'ios' },
  View: 'View',
  ScrollView: 'ScrollView',
  TouchableOpacity: 'TouchableOpacity',
  Pressable: 'Pressable',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  PanResponder: { create: (handlers: unknown) => ({ panHandlers: handlers }) },
  useWindowDimensions: () => ({ width: mockViewportWidth, height: 874 }),
  StyleSheet: { create: (styles: unknown) => styles, absoluteFill: {} },
}));
jest.mock('react-native-gesture-handler', () =>
  require('../fixtures/nativeGestureBoundary').nativeGestureBoundary(),
);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 62, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('react-native-vector-icons/Feather', () => 'Icon');
jest.mock('../../src/components/follow-source-icon', () => 'SourceGlyph');
jest.mock('../../src/components/text', () => ({ Text: 'Text' }));
jest.mock('../../src/components/theme-controls', () => ({
  ThemeTextInput: 'TextInput',
}));
jest.mock('../../src/app/theme', () => ({
  useThemeStyles: (factory: (colors: unknown) => unknown) => factory({}),
  useAppTheme: () => ({ colors: { text: mockTextColor } }),
}));
jest.mock('../../src/components/in-tree-overlay', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: (props: any) =>
      React.createElement(
        'Overlay',
        props,
        props.visible ? props.children : null,
      ),
  };
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
Object.assign(globalThis, {
  requestAnimationFrame: (callback: (time: number) => void) =>
    setTimeout(() => callback(performance.now()), 16),
  cancelAnimationFrame: (handle: ReturnType<typeof setTimeout>) =>
    clearTimeout(handle),
});
let tree: Renderer.ReactTestRenderer;
const tags = [
  { id: 'a', tag: 'HTYFSortA', userId: [] },
  { id: 'b', tag: 'HTYFSortB', userId: [] },
];
const close = jest.fn(),
  add = jest.fn(async () => {}),
  rename = jest.fn(async () => {});
const moveTag = jest.fn(async () => {});
const press = (label: string) =>
  tree.root.findByProps({ accessibilityLabel: label }).props.onPress();
const input = () => tree.root.findByType('TextInput' as React.ElementType);
const title = (name: string) =>
  tree.root.findByProps({ accessibilityLabel: name });
const longPressTag = (name: string) =>
  title(name).parent!.props.gesture.handlers.onStart({});
const rowGesture = (id: string) => {
  const group = tree.root.findByProps({ testID: `tag-row-${id}` }).parent!.props
    .gesture;
  if (!group.gestures) return { ...group, confirm: group };
  const drag = group.gestures.find((gesture: any) => gesture.kind === 'manual');
  const confirm = group.gestures.find(
    (gesture: any) => gesture.kind === 'longPress',
  );
  const manager = {
    begin() {},
    activate: () => {
      const activate = () => drag.handlers.onStart?.({});
      if (mockDelayNativeActivation) mockPendingNativeActivation = activate;
      else activate();
    },
    fail: () => {
      drag.handlers.onEnd?.({}, false);
      drag.handlers.onFinalize?.({}, false);
    },
    end: () => {
      drag.handlers.onEnd?.({}, true);
      drag.handlers.onFinalize?.({}, true);
    },
  };
  return {
    config: drag.config,
    confirm,
    handlers: {
      onTouchesDown: (event: unknown) =>
        drag.handlers.onTouchesDown(event, manager),
      onStart: (event: unknown) => confirm.handlers.onStart(event),
      onTouchesMove: (event: unknown) =>
        drag.handlers.onTouchesMove(event, manager),
      onTouchesUp: (event: unknown) =>
        drag.handlers.onTouchesUp?.(event, manager),
      onEnd: (event: unknown, success: boolean) =>
        drag.handlers.onEnd(event, success),
      onFinalize: (event: unknown, success: boolean) =>
        drag.handlers.onFinalize(event, success),
    },
  };
};
const manager = (values = tags) =>
  React.createElement(FollowTagManager, {
    tags: values,
    onClose: close,
    onAdd: add,
    onRename: rename,
    onDelete: async () => {},
    onMove: moveTag,
  });
// Model both iOS Fabric channels: value plus attributed child text. This catches
// duplicated native contents even when the React tree looks correct.
const nativeInputText = () => {
  const content = (node: Renderer.ReactTestInstance | string): string =>
    typeof node === 'string' ? node : node.children.map(content).join('');
  return (input().props.value || '') + input().children.map(content).join('');
};
beforeEach(async () => {
  jest.clearAllMocks();
  mockViewportWidth = 402;
  mockTextColor = '#191c20';
  mockDelayNativeActivation = false;
  mockPendingNativeActivation = undefined;
  await act(async () => {
    tree = Renderer.create(manager(), {
      createNodeMock: element => {
        const props = element.props;
        const id =
          props && typeof props === 'object' && 'testID' in props
            ? props.testID
            : undefined;
        if (id === 'tag-reorder-root')
          return {
            measureInWindow: (callback: Function) => callback(0, 0, 402, 874),
          };
        if (id === 'tag-reorder-viewport')
          return {
            measureInWindow: (callback: Function) =>
              callback(0, 496.375, 402, 377.625),
          };
        if (id === 'tag-reorder-list') return { scrollTo: mockScrollTo };
        return null;
      },
    });
  });
  await act(async () =>
    tree.root.findByProps({ testID: 'tag-reorder-root' }).props.onLayout(),
  );
});
afterEach(async () => {
  await act(async () => tree.unmount());
  jest.useRealTimers();
});

test('opening and cancelling Add retains the same source manager list underneath the editor', async () => {
  const list = tree.root.findByType('ScrollView' as React.ElementType);
  await act(async () => press('添加标签'));
  expect(
    tree.root.findAllByType('ScrollView' as React.ElementType),
  ).toHaveLength(1);
  expect(tree.root.findByType('ScrollView' as React.ElementType)).toBe(list);
  await act(async () => input().props.onChangeText('unsaved draft'));
  await act(async () => press('否'));
  expect(tree.root.findByType('ScrollView' as React.ElementType)).toBe(list);
  expect(add).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  await act(async () => press('添加标签'));
  expect(nativeInputText()).toBe('');
});

test('mobile manager puts native row gestures inside its actual overlay root and has no desktop handle', () => {
  expect(
    tree.root.findAllByType('GestureRoot' as React.ElementType),
  ).toHaveLength(1);
  expect(tree.root.findAllByProps({ name: 'menu' })).toHaveLength(0);
});

test('native row/title recognizers use source delay/slop and title priority while a quick gesture cannot save', async () => {
  const row = rowGesture('b'),
    name = title('HTYFSortB').parent!.props.gesture;
  expect(row.confirm.config).toMatchObject({
    minDurationMs: 500,
    maxDist: 18,
    shouldCancelWhenOutside: false,
  });
  expect(name.config).toMatchObject({ minDurationMs: 500, maxDist: 18 });
  expect(row.confirm.config.requireToFail).toEqual([name]);
  expect(row.config.blocks[0].kind).toBe('nativeScroll');
  await act(async () => row.handlers.onFinalize({}, false));
  expect(moveTag).not.toHaveBeenCalled();
  expect(
    tree.root.findAllByProps({ testID: 'tag-reorder-proxy' }),
  ).toHaveLength(0);
});

const holdRowB = async () => {
  const gesture = rowGesture('b');
  await act(async () => {
    gesture.handlers.onTouchesDown({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 580.375 }],
    });
    gesture.handlers.onStart({ absoluteY: 580.375 });
  });
  return gesture;
};

test('repeated tag proxy drops keep the native-prop graph compatible with shadow animation', async () => {
  jest.useFakeTimers();
  for (let attempt = 0; attempt < 2; attempt++) {
    const gesture = await holdRowB();
    const detach = bindAnimatedStyleGraph(
      tree.root.findByProps({ testID: 'tag-reorder-proxy' }).props.style,
    );
    await act(async () =>
      gesture.handlers.onTouchesMove({
        changedTouches: [{ id: 1, absoluteY: 524.375 }],
      }),
    );
    await act(async () => {
      gesture.handlers.onEnd({}, true);
      gesture.handlers.onFinalize({}, true);
    });
    await act(async () => jest.advanceTimersByTime(250));
    detach();
  }
  expect(moveTag).toHaveBeenCalledTimes(2);
  expect(moveTag).toHaveBeenLastCalledWith('b', 0, ['a', 'b']);
});

test('native drag keeps its recognizer active, settles for250ms and saves the stable ID snapshot once', async () => {
  jest.useFakeTimers();
  const gesture = await holdRowB();
  expect(rowGesture('b').config.enabled).toBe(true);
  expect(
    tree.root.findAllByProps({ testID: 'tag-reorder-proxy' }),
  ).toHaveLength(1);
  await act(async () =>
    gesture.handlers.onTouchesMove({
      changedTouches: [{ id: 1, absoluteY: 524.375 }],
    }),
  );
  await act(async () => gesture.handlers.onEnd({ absoluteY: 524.375 }, true));
  await act(async () => gesture.handlers.onFinalize({}, true));
  await act(async () => jest.advanceTimersByTime(249));
  expect(moveTag).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(moveTag).toHaveBeenCalledTimes(1);
  expect(moveTag).toHaveBeenCalledWith('b', 0, ['a', 'b']);
  expect(
    tree.root.findAllByProps({ testID: 'tag-reorder-proxy' }),
  ).toHaveLength(0);
});

test('release coordinates alone cannot move a held row without a native pointer move', async () => {
  jest.useFakeTimers();
  const gesture = await holdRowB();
  await act(async () => gesture.handlers.onEnd({ absoluteY: 0 }, true));
  await act(async () => jest.advanceTimersByTime(250));
  expect(moveTag).not.toHaveBeenCalled();
});

test('native long-press failure beyond18pt after activation cannot cancel the independent drag', async () => {
  jest.useFakeTimers();
  const gesture = await holdRowB();
  await act(async () =>
    gesture.handlers.onTouchesMove({
      changedTouches: [{ id: 1, absoluteY: 524.375 }],
    }),
  );
  // Pinned RNLongPressHandler fails on distance even after activation. Only
  // the independent native drag owns completion after the hold succeeds.
  await act(async () => {
    gesture.confirm.handlers.onEnd?.({}, false);
    gesture.confirm.handlers.onFinalize?.({}, false);
  });
  expect(
    tree.root.findAllByProps({ testID: 'tag-reorder-proxy' }),
  ).toHaveLength(1);
  await act(async () => gesture.handlers.onEnd({}, true));
  await act(async () => jest.advanceTimersByTime(250));
  expect(moveTag).toHaveBeenCalledWith('b', 0, ['a', 'b']);
});

test('activation replays the source pre-hold pending displacement from the original down point', async () => {
  jest.useFakeTimers();
  const gesture = rowGesture('b');
  await act(async () =>
    gesture.handlers.onTouchesDown({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 580.375 }],
    }),
  );
  await act(async () =>
    gesture.handlers.onTouchesMove({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 590.375 }],
    }),
  );
  await act(async () => gesture.handlers.onStart({ absoluteY: 590.375 }));
  const proxy = tree.root.findByProps({ testID: 'tag-reorder-proxy' });
  const style = Object.assign({}, ...proxy.props.style);
  expect(style.transform[0].translateY.value).toBe(562.375);
});

test('moving beyond18pt before confirmation fails the pending drag and ignores a queued hold callback', async () => {
  jest.useFakeTimers();
  const gesture = rowGesture('b');
  await act(async () =>
    gesture.handlers.onTouchesDown({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 580.375 }],
    }),
  );
  await act(async () =>
    gesture.handlers.onTouchesMove({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 600.375 }],
    }),
  );
  await act(async () => gesture.handlers.onStart({ absoluteY: 600.375 }));
  expect(
    tree.root.findAllByProps({ testID: 'tag-reorder-proxy' }),
  ).toHaveLength(0);
  expect(moveTag).not.toHaveBeenCalled();
});

test('a confirmed move and UP survive the asynchronous native activation acknowledgement', async () => {
  jest.useFakeTimers();
  mockDelayNativeActivation = true;
  const gesture = await holdRowB();
  await act(async () =>
    gesture.handlers.onTouchesMove({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 524.375 }],
    }),
  );
  // Returning the pointer to origin must retain source gap hysteresis. Replaying
  // only the final UP coordinate would incorrectly turn this into a no-op.
  await act(async () =>
    gesture.handlers.onTouchesMove({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 580.375 }],
    }),
  );
  await act(async () =>
    gesture.handlers.onTouchesUp({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 580.375 }],
    }),
  );
  expect(moveTag).not.toHaveBeenCalled();
  await act(async () => mockPendingNativeActivation?.());
  await act(async () => jest.advanceTimersByTime(250));
  expect(moveTag).toHaveBeenCalledWith('b', 0, ['a', 'b']);
});

test.each(['cancel', 'unmount'])(
  'confirmed pending activation is retired by %s before the acknowledgement',
  async reason => {
    jest.useFakeTimers();
    mockDelayNativeActivation = true;
    const gesture = await holdRowB();
    await act(async () =>
      reason === 'unmount'
        ? tree.unmount()
        : gesture.handlers.onFinalize({}, false),
    );
    await act(async () => mockPendingNativeActivation?.());
    await act(async () => jest.advanceTimersByTime(1000));
    expect(moveTag).not.toHaveBeenCalled();
  },
);

test('native measured wrapped-row heights determine the proxy landing position', async () => {
  jest.useFakeTimers();
  await act(async () =>
    tree.root
      .findByProps({ testID: 'tag-row-b' })
      .props.onLayout({ nativeEvent: { layout: { height: 112 } } }),
  );
  const gesture = rowGesture('a');
  await act(async () => {
    gesture.handlers.onTouchesDown({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 524.375 }],
    });
    gesture.handlers.onStart({ absoluteY: 524.375 });
  });
  const proxy = tree.root.findByProps({ testID: 'tag-reorder-proxy' });
  const style = Object.assign({}, ...proxy.props.style);
  const position = style.transform[0].translateY;
  await act(async () =>
    gesture.handlers.onTouchesMove({
      changedTouches: [{ id: 1, absoluteY: 704.375 }],
    }),
  );
  await act(async () => gesture.handlers.onEnd({}, true));
  await act(async () => jest.advanceTimersByTime(250));
  expect(position.value).toBe(608.375);
  expect(moveTag).toHaveBeenCalledWith('a', 1, ['a', 'b']);
});

test.each(['changed list', 'unmount'])(
  'settled drag is cancelled by %s before its delayed save',
  async reason => {
    jest.useFakeTimers();
    const gesture = await holdRowB();
    await act(async () =>
      gesture.handlers.onTouchesMove({
        changedTouches: [{ id: 1, absoluteY: 524.375 }],
      }),
    );
    await act(async () => gesture.handlers.onEnd({ absoluteY: 524.375 }, true));
    await act(async () =>
      reason === 'unmount' ? tree.unmount() : tree.update(manager([tags[0]])),
    );
    await act(async () => jest.advanceTimersByTime(1000));
    expect(moveTag).not.toHaveBeenCalled();
  },
);

test('native edge scrolling stops on background cancellation without persisting the preview', async () => {
  jest.useFakeTimers();
  const many = Array.from({ length: 20 }, (_, index) => ({
    id: String(index),
    tag: `HTYFSort${index}`,
    userId: [],
  }));
  await act(async () => tree.update(manager(many)));
  const gesture = rowGesture('0');
  await act(async () => {
    gesture.handlers.onTouchesDown({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 524.375 }],
    });
    gesture.handlers.onStart({ absoluteY: 524.375 });
  });
  await act(async () =>
    gesture.handlers.onTouchesMove({
      changedTouches: [{ id: 1, absoluteY: 900 }],
    }),
  );
  await act(async () => jest.advanceTimersByTime(100));
  expect(mockScrollTo).toHaveBeenCalled();
  await act(async () => mockAppStateChange?.('background'));
  const calls = mockScrollTo.mock.calls.length;
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockScrollTo).toHaveBeenCalledTimes(calls);
  expect(moveTag).not.toHaveBeenCalled();
  expect(
    tree.root.findAllByProps({ testID: 'tag-reorder-proxy' }),
  ).toHaveLength(0);
  // A queued native activation cannot restart the cancelled drag in background.
  await act(async () => gesture.handlers.onStart({ absoluteY: 524.375 }));
  expect(
    tree.root.findAllByProps({ testID: 'tag-reorder-proxy' }),
  ).toHaveLength(0);
});

test('a stationary hold on the partly clipped seventh row starts scrolling and cancellation stops it', async () => {
  // Actual pinned source showTagsManager: viewport496.375..874, row6 ends
  // at888.375. Its zero-delta activation starts scrolling by14.375 per20ms.
  // This boundary exercises our committed component without pretending to
  // reproduce UIKit's recognizer arena or Flutter test-pump scheduling.
  jest.useFakeTimers();
  const many = Array.from({ length: 20 }, (_, index) => ({
    id: String(index),
    tag: `HTYFSort${index}`,
    userId: [],
  }));
  await act(async () => tree.update(manager(many)));
  const gesture = rowGesture('6');
  await act(async () => {
    gesture.handlers.onTouchesDown({
      changedTouches: [{ id: 1, absoluteX: 398, absoluteY: 853.1875 }],
    });
    gesture.handlers.onStart({ absoluteY: 853.1875 });
  });
  const proxy = tree.root.findByProps({ testID: 'tag-reorder-proxy' });
  const style = Object.assign({}, ...proxy.props.style);
  const position = style.transform[0].translateY;
  await act(async () => jest.advanceTimersByTime(100));
  expect(mockScrollTo).toHaveBeenCalled();
  expect(mockScrollTo.mock.calls.at(-1)[0].y).toBeGreaterThan(0);
  expect(position.value).toBe(832.375);
  expect(moveTag).not.toHaveBeenCalled();
  await act(async () => gesture.handlers.onFinalize({}, false));
  const calls = mockScrollTo.mock.calls.length;
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockScrollTo).toHaveBeenCalledTimes(calls);
  expect(moveTag).not.toHaveBeenCalled();
  expect(
    tree.root.findAllByProps({ testID: 'tag-reorder-proxy' }),
  ).toHaveLength(0);
});

test('Add and rename wait for a user focus gesture before opening the native keyboard', async () => {
  await act(async () => press('添加标签'));
  expect(input().props.autoFocus).toBeFalsy();
  await act(async () => press('否'));
  await act(async () => longPressTag('HTYFSortB'));
  expect(nativeInputText()).toBe('HTYFSortB');
  expect(input().props.autoFocus).toBeFalsy();
});

test('a short name tap does not rename; closing the editor alone preserves the manager and tag data', async () => {
  const name = title('HTYFSortA');
  expect(name.props.onPress).toBeUndefined();
  await act(async () => longPressTag('HTYFSortA'));
  const overlays = tree.root
    .findAllByType('Overlay' as React.ElementType)
    .filter(node => node.props.visible);
  const editor = overlays[overlays.length - 1];
  await act(async () => input().props.onChangeText('discarded'));
  await act(async () => editor.props.onRequestClose());
  expect(
    tree.root.findAllByType('TextInput' as React.ElementType),
  ).toHaveLength(0);
  expect(rename).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  expect(tags[0]).toEqual({ id: 'a', tag: 'HTYFSortA', userId: [] });
});

test('saving the editor passes the selected tag identity and current draft to the atomic operation', async () => {
  await act(async () => longPressTag('HTYFSortB'));
  await act(async () => input().props.onChangeText('renamed B'));
  await act(async () => press('是'));
  expect(rename).toHaveBeenCalledTimes(1);
  expect(rename).toHaveBeenCalledWith('b', 'renamed B');
  expect(add).not.toHaveBeenCalled();
  expect(
    tree.root.findAllByType('TextInput' as React.ElementType),
  ).toHaveLength(0);
});

test('tag input paints Unicode once and preserves a native range through restyling without reusing it after an edit', async () => {
  await act(async () => press('添加标签'));
  const draft = 'HTYF标签𠮷e\u0301👨‍👩‍👧‍👦';
  await act(async () => input().props.onChangeText(draft));
  expect(nativeInputText()).toBe(draft);
  expect(input().props.onSelectionChange).toEqual(expect.any(Function));
  await act(async () =>
    input().props.onSelectionChange({
      nativeEvent: {
        text: draft,
        eventCount: 0,
        timeStamp: performance.now(),
        selection: { start: 1, end: draft.length },
      },
    }),
  );
  mockTextColor = '#e1e2e8';
  await act(async () => input().props.onFocus());
  expect(input().props.selection).toEqual({ start: 1, end: draft.length });
  expect(nativeInputText()).toBe(draft);
  await act(async () => input().props.onChangeText(draft + '新'));
  expect(input().props.selection).toBeUndefined();
  await act(async () =>
    input().props.onSelectionChange({
      nativeEvent: {
        text: draft,
        eventCount: 0,
        timeStamp: performance.now(),
        selection: { start: 1, end: draft.length },
      },
    }),
  );
  expect(input().props.selection).toBeUndefined();
  expect(nativeInputText()).toBe(draft + '新');
  await act(async () => press('是'));
  expect(add).toHaveBeenCalledWith(draft + '新');
});

// Source setFollowTagDialog uses a300pt choice box inside16pt padding,
// constrained by the native AlertDialog's40pt side insets. This catches an
// editor-only width leaking into the shared picker on three viewport sizes.
test.each([
  [402, 290],
  [320, 208],
  [600, 300],
])(
  'source picker retains its content width on a %ipt viewport',
  async (viewport, expectedContent) => {
    mockViewportWidth = viewport;
    await act(async () =>
      tree.update(
        React.createElement(FollowTagPicker, {
          item: {
            id: 'fixture',
            siteId: 'bilibili',
            roomId: '6136246',
            userName: 'fixture',
            face: '',
            addTime: '2026-10-29',
            tag: '全部',
          },
          tags,
          initialId: '0',
          onClose: close,
          onSave: async () => {},
        }),
      ),
    );
    const flatten = (value: unknown): Record<string, unknown> =>
      Object.assign({}, ...[value].flat(Infinity).filter(Boolean));
    const cards = tree.root
      .findAllByType('View' as React.ElementType)
      .map(view => flatten(view.props.style))
      .filter(
        style =>
          style.padding === 16 &&
          style.borderRadius === 12 &&
          typeof style.width === 'number',
      );
    expect(cards).toHaveLength(1);
    const width = cards[0].width;
    if (typeof width !== 'number') throw Error('Missing native dialog width');
    expect(Math.min(width, viewport - 80) - 32).toBe(expectedContent);
  },
);
