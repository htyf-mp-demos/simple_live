import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import {
  SourceToastProvider,
  useSourceToast,
} from '../../src/components/source-toast';
import { ScopedOverlayProvider } from '../../src/components/scoped-overlay';

jest.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  Platform: { OS: 'ios' },
  StyleSheet: {
    create: (value: unknown) => value,
    absoluteFillObject: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
    },
  },
}));
jest.mock('../../src/app/theme', () => ({
  useAppTheme: () => ({ dark: false }),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const Button = 'Button' as React.ElementType;
const View = 'View' as React.ElementType;
let show!: (message: string) => void;
function Page() {
  show = useSourceToast();
  return React.createElement(Button, {
    testID: 'underlying',
    onPress: () => show('提示'),
  });
}
function Harness({ page = true }) {
  return React.createElement(ScopedOverlayProvider, {
    children: React.createElement(SourceToastProvider, {
      children: page ? React.createElement(Page) : null,
    }),
  });
}
beforeEach(() => {
  jest.useFakeTimers({
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'],
  });
  global.requestAnimationFrame = cb =>
    setTimeout(() => cb(performance.now()), 10) as unknown as number;
  global.cancelAnimationFrame = id => clearTimeout(id);
});
afterEach(() => jest.useRealTimers());
async function tick(ms: number) {
  for (let t = 0; t < ms; t += 10)
    await act(async () => {
      jest.advanceTimersByTime(Math.min(10, ms - t));
    });
}
const bubbles = (tree: Renderer.ReactTestRenderer) =>
  tree.root.findAll(
      node => node.type === View && node.props.testID === 'source-toast-bubble',
  );

test('toast is rooted above navigation, passes touches through and survives its requesting page', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(Harness));
  });
  await act(async () =>
    tree.root.findByProps({ testID: 'underlying' }).props.onPress(),
  );
  await tick(200);
  const host = tree.root.findByProps({ testID: 'miniapp-overlay-host' });
  const toast = host.findAll(
    node => node.type === View && node.props.testID === 'source-toast',
  )[0];
  expect(toast.props.pointerEvents).toBe('none');
  expect(toast.props.style).toMatchObject({
    paddingHorizontal: 30,
    paddingVertical: 50,
    justifyContent: 'flex-end',
  });
  expect(bubbles(tree)[0].props.style[1]).toEqual({
    backgroundColor: '#000000',
    opacity: 1,
  });
  await act(async () =>
    tree.update(React.createElement(Harness, { page: false })),
  );
  expect(bubbles(tree)).toHaveLength(1);
  await tick(1900);
  expect(bubbles(tree)[0].props.style[1].opacity).toBeCloseTo(0.5);
  await tick(100);
  expect(bubbles(tree)).toHaveLength(0);
  await act(async () => tree.unmount());
  expect(jest.getTimerCount()).toBe(0);
});

test('separate miniapp roots do not share a toast and unmount cancels queued work and late calls', async () => {
  let first!: Renderer.ReactTestRenderer, second!: Renderer.ReactTestRenderer;
  await act(async () => {
    first = Renderer.create(React.createElement(Harness));
  });
  const firstShow = show;
  await act(async () => {
    second = Renderer.create(React.createElement(Harness));
  });
  await act(async () => {
    firstShow('A');
    firstShow('B');
  });
  expect(bubbles(first)).toHaveLength(1);
  expect(bubbles(second)).toHaveLength(0);
  await act(async () => first.unmount());
  await act(async () => firstShow('late completion'));
  expect(jest.getTimerCount()).toBe(0);
  await tick(8000);
  expect(bubbles(second)).toHaveLength(0);
  await act(async () => second.unmount());
});
