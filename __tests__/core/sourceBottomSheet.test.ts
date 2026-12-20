import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import SourceBottomSheet from '../../src/components/source-bottom-sheet';

const mockAnimations: { finish(): void; to: number; duration: number }[] = [];
let mockGesture: Record<string, (...args: any[]) => any>;
jest.mock('react-native', () => {
  class Value {
    value: number;
    constructor(value: number) {
      this.value = value;
    }
    setValue(value: number) {
      this.value = value;
    }
    stopAnimation(callback?: (value: number) => void) {
      callback?.(this.value);
    }
    interpolate() {
      return this;
    }
  }
  return {
    Animated: {
      Value,
      View: 'AnimatedView',
      timing: (v: Value, config: { toValue: number; duration: number }) => ({
        start: (callback?: (result: { finished: boolean }) => void) => {
          mockAnimations.push({
            to: config.toValue,
            duration: config.duration,
            finish() {
              v.value = config.toValue;
              callback?.({ finished: true });
            },
          });
        },
      }),
    },
    Easing: { bezier: () => (n: number) => n, linear: (n: number) => n },
    PanResponder: {
      create: (handlers: typeof mockGesture) => {
        mockGesture = handlers;
        return { panHandlers: handlers };
      },
    },
    View: 'View',
    TouchableOpacity: 'TouchableOpacity',
    StyleSheet: {
      create: (s: unknown) => s,
      absoluteFill: { position: 'absolute' },
    },
    useWindowDimensions: () => ({ height: 874 }),
  };
});
jest.mock('../../src/components/in-tree-overlay', () => ({
  __esModule: true,
  default: ({ visible, children }: any) => (visible ? children : null),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const update = async (
  tree: Renderer.ReactTestRenderer,
  visible: boolean,
  close: () => void,
) => {
  await act(async () =>
    tree.update(
      React.createElement(SourceBottomSheet, {
        visible,
        onClose: close,
        color: '#fff',
        children: React.createElement('View', {
          testID: visible ? 'content' : 'replacement',
        }),
      }),
    ),
  );
};
async function mounted() {
  mockAnimations.length = 0;
  const close = jest.fn();
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(SourceBottomSheet, {
        visible: true,
        onClose: close,
        color: '#fff',
        children: React.createElement('View', { testID: 'content' }),
      }),
    );
  });
  await act(async () => mockAnimations.at(-1)!.finish());
  await act(async () =>
    tree.root
      .findByProps({ testID: 'source-bottom-sheet' })
      .props.onLayout({ nativeEvent: { layout: { height: 400 } } }),
  );
  return { tree, close };
}
test('close retains the previous options and modal barrier through the 200ms reverse transition', async () => {
  const { tree, close } = await mounted();
  await update(tree, false, close);
  expect(tree.root.findAllByProps({ testID: 'content' })).toHaveLength(1);
  expect(
    tree.root.findByType('TouchableOpacity' as never).props.accessibilityLabel,
  ).toBe('关闭');
  expect(
    tree.root.findByProps({ testID: 'source-bottom-sheet' }).props
      .pointerEvents,
  ).toBe('none');
  expect(mockAnimations.at(-1)).toMatchObject({ to: 0, duration: 200 });
  await act(async () => mockAnimations.at(-1)!.finish());
  expect(tree.root.findAllByProps({ testID: 'content' })).toHaveLength(0);
  await act(async () => tree.unmount());
});
test('drag handle dismisses past halfway or at source fling speed, while a short drag returns', async () => {
  const { tree, close } = await mounted();
  await act(async () => {
    mockGesture.onPanResponderGrant(null, { dy: 0 });
    mockGesture.onPanResponderMove(null, { dy: 100 });
    mockGesture.onPanResponderRelease(null, { dy: 100, vy: 0.1 });
  });
  expect(close).not.toHaveBeenCalled();
  expect(mockAnimations.at(-1)?.to).toBe(1);
  await act(async () => mockAnimations.at(-1)!.finish());
  await act(async () => {
    mockGesture.onPanResponderGrant(null, { dy: 0 });
    mockGesture.onPanResponderMove(null, { dy: 210 });
    mockGesture.onPanResponderRelease(null, { dy: 210, vy: 0.1 });
  });
  expect(close).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});

test('a downward fling closes even before halfway', async () => {
  const { tree, close } = await mounted();
  await act(async () => {
    mockGesture.onPanResponderGrant(null, { dy: 18 });
    mockGesture.onPanResponderMove(null, { dy: 40 });
    mockGesture.onPanResponderRelease(null, { dy: 40, vy: 0.71 });
  });
  expect(close).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});
test('reopening while closing ignores a stale reverse completion', async () => {
  const { tree, close } = await mounted();
  await update(tree, false, close);
  const oldClose = mockAnimations.at(-1)!;
  await update(tree, true, close);
  await act(async () => oldClose.finish());
  expect(tree.root.findAllByProps({ testID: 'content' })).toHaveLength(1);
  await act(async () => tree.unmount());
});

test('the drag handle exposes the original accessible dismiss action', async () => {
  const { tree, close } = await mounted();
  const handle = tree.root.findByProps({
    testID: 'source-bottom-sheet-handle-action',
  });
  expect(handle.props.accessibilityRole).toBe('button');
  expect(handle.props.accessibilityLabel).toBe('关闭');
  await act(async () => handle.props.onAccessibilityTap());
  expect(close).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});

test('handle recognizes vertical drag only after the Flutter 18-point touch slop', async () => {
  const { tree } = await mounted();
  expect(mockGesture.onMoveShouldSetPanResponder(null, { dy: 12, dx: 0 })).toBe(
    false,
  );
  expect(mockGesture.onMoveShouldSetPanResponder(null, { dy: 18, dx: 0 })).toBe(
    false,
  );
  expect(mockGesture.onMoveShouldSetPanResponder(null, { dy: 19, dx: 0 })).toBe(
    true,
  );
  expect(
    mockGesture.onMoveShouldSetPanResponder(null, { dy: -19, dx: 0 }),
  ).toBe(true);
  await act(async () => tree.unmount());
});

test('a responder termination arriving after dismissal cannot restart an opening animation', async () => {
  const { tree, close } = await mounted();
  await act(async () => {
    mockGesture.onPanResponderGrant(null, { dy: 20 });
    mockGesture.onPanResponderMove(null, { dy: 60 });
  });
  await update(tree, false, close);
  const dismissal = mockAnimations.at(-1)!;
  expect(dismissal.to).toBe(0);
  await act(async () => mockGesture.onPanResponderTerminate());
  expect(mockAnimations.at(-1)).toBe(dismissal);
  await act(async () => dismissal.finish());
  expect(
    tree.root.findAllByProps({ testID: 'source-bottom-sheet' }),
  ).toHaveLength(0);
  await act(async () => tree.unmount());
});

test('a queued responder grant after dismissal cannot interrupt the closing transition', async () => {
  const { tree, close } = await mounted();
  await update(tree, false, close);
  const dismissal = mockAnimations.at(-1)!;
  await act(async () => mockGesture.onPanResponderGrant(null, { dy: 20 }));
  await act(async () => dismissal.finish());
  expect(
    tree.root.findAllByProps({ testID: 'source-bottom-sheet' }),
  ).toHaveLength(0);
  await act(async () => tree.unmount());
});
