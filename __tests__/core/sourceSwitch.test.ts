import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { createThemeColors } from '../../src/app/themeColors';
import SourceSwitch from '../../src/components/source-switch';
import motionReference from '../fixtures/flutter-switch-motion-3.47.1.json';
const mockAnimationValues: { setValue(value: number): void }[] = [];
const mockColors = createThemeColors(0xff3498db, false);
jest.mock('../../src/app/theme', () => ({
  useAppTheme: () => ({ colors: mockColors }),
}));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Circle: 'Circle',
  Rect: 'Rect',
}));
jest.mock('react-native', () => {
  class Value {
    value: number;
    listeners = new Map<string, (mockUpdate: { value: number }) => void>();
    constructor(n: number) {
      this.value = n;
      mockAnimationValues.push(this);
    }
    addListener(fn: (mockUpdate: { value: number }) => void) {
      this.listeners.set('1', fn);
      return '1';
    }
    removeListener(id: string) {
      this.listeners.delete(id);
    }
    stopAnimation() {}
    setValue(n: number) {
      this.value = n;
      mockAnimationValues.push(this);
      this.listeners.forEach(fn => fn({ value: n }));
    }
  }
  return {
    View: 'View',
    StyleSheet: { create: (s: unknown) => s },
    Easing: { linear: (n: number) => n, bezier: () => (n: number) => n },
    Animated: {
      Value,
      timing: (v: Value, config: { toValue: number }) => ({
        start: () => v.setValue(config.toValue),
      }),
    },
  };
});
beforeAll(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
});
const event = (id: string, x: number, y: number) => ({
  nativeEvent: { identifier: id, pageX: x, pageY: y },
});
async function mount() {
  const changed = jest.fn();
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(SourceSwitch, {
        value: false,
        onChange: changed,
        label: '自定义输出',
      }),
    );
  });
  const control = () => tree.root.findByType('View' as never);
  return { changed, control, tree };
}
test('native responder tap toggles once even when end and release both arrive', async () => {
  const t = await mount();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
    t.control().props.onResponderEnd?.(event('first', 20, 20));
    t.control().props.onResponderRelease(event('first', 20, 20));
  });
  expect(t.changed.mock.calls).toEqual([[true]]);
  await act(async () => t.tree.unmount());
});
test('horizontal drag uses thumb position, while vertical cancellation never toggles', async () => {
  const t = await mount();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
    t.control().props.onResponderMove(event('first', 45, 22));
    t.control().props.onResponderMove(event('first', 57, 22));
    expect(t.control().props.onResponderTerminationRequest()).toBe(false);
    t.control().props.onResponderRelease(event('first', 45, 22));
  });
  expect(t.changed.mock.calls).toEqual([[true]]);
  t.changed.mockClear();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
    t.control().props.onResponderMove(event('first', 22, 45));
    expect(t.control().props.onResponderTerminationRequest()).toBe(true);
    t.control().props.onResponderTerminate();
  });
  expect(t.changed).not.toHaveBeenCalled();
  await act(async () => t.tree.unmount());
});
test('a secondary pointer cannot release or activate the primary switch gesture', async () => {
  const t = await mount();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
    t.control().props.onResponderRelease(event('second', 20, 20));
  });
  expect(t.changed).not.toHaveBeenCalled();
  await act(async () => {
    t.control().props.onResponderRelease(event('first', 20, 20));
  });
  expect(t.changed.mock.calls).toEqual([[true]]);
  await act(async () => t.tree.unmount());
});

// Original Flutter reference: crossing slop begins a drag at the current point.
// A single22pt move then up leaves the off switch unchanged; a subsequent12pt
// move crosses half of the20pt track and commits exactly once.
test('crossing horizontal slop alone does not change a switch', async () => {
  const t = await mount();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
    t.control().props.onResponderMove(event('first', 42, 20));
    t.control().props.onResponderRelease(event('first', 42, 20));
  });
  expect(t.changed).not.toHaveBeenCalled();
  await act(async () => t.tree.unmount());
});

test('a controlled switch rolls back when its parent rejects the released value', async () => {
  const t = await mount();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
    t.control().props.onResponderMove(event('first', 42, 20));
    t.control().props.onResponderMove(event('first', 54, 20));
    t.control().props.onResponderRelease(event('first', 54, 20));
  });
  expect(t.changed.mock.calls).toEqual([[true]]);
  // The original calls its parent once, then animates to the value the next
  // build actually supplies. A rejecting parent rolls back to false.
  const thumb = t.tree.root.findAllByType('Rect' as never).at(-1)!;
  expect(thumb.props.x + thumb.props.width / 2).toBeCloseTo(20, 6);
  await act(async () => t.tree.unmount());
});

test('press feedback waits100ms and a quick tap leaves no radial reaction', async () => {
  jest.useFakeTimers();
  const t = await mount();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
  });
  expect(t.tree.root.findAllByType('Circle' as never)).toHaveLength(0);
  await act(async () => {
    jest.advanceTimersByTime(50);
    t.control().props.onResponderRelease(event('first', 20, 20));
    jest.advanceTimersByTime(200);
  });
  expect(t.tree.root.findAllByType('Circle' as never)).toHaveLength(0);
  await act(async () => t.tree.unmount());
  jest.useRealTimers();
});
test('a held pointer starts a100ms radial reaction only after its press deadline', async () => {
  jest.useFakeTimers();
  const t = await mount();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
    jest.advanceTimersByTime(99);
  });
  expect(t.tree.root.findAllByType('Circle' as never)).toHaveLength(0);
  await act(async () => jest.advanceTimersByTime(1));
  expect(t.tree.root.findAllByType('Circle' as never)).toHaveLength(1);
  await act(async () => t.tree.unmount());
  jest.useRealTimers();
});

test.each(['quick', 'quick-reverse'])(
  'actual switch paint follows Flutter %s frame geometry and colors',
  async scenario => {
    mockAnimationValues.length = 0;
    let rendered!: Renderer.ReactTestRenderer;
    await act(async () => {
      rendered = Renderer.create(
        React.createElement(SourceSwitch, {
          value: scenario === 'quick-reverse',
          onChange: () => {},
          label: '自定义输出',
        }),
      );
    });
    const t = { tree: rendered };
    await act(async () =>
      t.tree.update(
        React.createElement(SourceSwitch, {
          value: scenario === 'quick',
          onChange: () => {},
          label: '自定义输出',
        }),
      ),
    );
    for (const frame of motionReference.records.filter(
      r => r.scenario === scenario && r.phase === 'after-up',
    )) {
      await act(async () => mockAnimationValues[0].setValue(frame.raw));
      const actual = t.tree.root.findAllByType('Rect' as never),
        track = actual[0],
        thumb = actual.at(-1)!;
      const expected = frame.paint.filter(
        p => p.kind === 'Symbol("drawRRect")' && p.argb !== 0,
      );
      const shape = [
        thumb.props.x,
        thumb.props.y,
        thumb.props.width,
        thumb.props.height,
        thumb.props.rx,
      ];
      shape.forEach((n, i) =>
        expect(n).toBeCloseTo(expected.at(-1)!.shape![i], 6),
      );
      const hex = (argb: number) =>
        '#' + (argb & 0xffffff).toString(16).padStart(6, '0');
      expect(track.props.fill).toBe(hex(expected[0].argb));
      expect(thumb.props.fill).toBe(hex(expected.at(-1)!.argb));
    }
    await act(async () => t.tree.unmount());
  },
);

test('held off-switch thumb and radial paint use the original progressive reaction', async () => {
  jest.useFakeTimers();
  mockAnimationValues.length = 0;
  const t = await mount();
  await act(async () => {
    t.control().props.onResponderGrant(event('first', 20, 20));
    jest.advanceTimersByTime(100);
  });
  for (const [rawReaction, at] of [
    [0.25, 125],
    [0.5, 150],
    [1, 200],
  ]) {
    await act(async () => mockAnimationValues[1].setValue(rawReaction));
    const frame = motionReference.records.find(
      r => r.scenario === 'hold' && r.phase === 'down' && r.at === at,
    )!;
    const rect = t.tree.root.findAllByType('Rect' as never).at(-1)!;
    const expected = frame.paint
      .filter(p => p.kind === 'Symbol("drawRRect")' && p.argb !== 0)
      .at(-1)!;
    [
      rect.props.x,
      rect.props.y,
      rect.props.width,
      rect.props.height,
      rect.props.rx,
    ].forEach((n, i) => expect(n).toBeCloseTo(expected.shape![i], 6));
    expect(rect.props.fill).toBe(
      '#' + (expected.argb & 0xffffff).toString(16).padStart(6, '0'),
    );
    const actualCircle = t.tree.root.findByType('Circle' as never),
      circle = frame.paint.find(p => p.kind === 'Symbol("drawCircle")')!;
    [
      actualCircle.props.cx,
      actualCircle.props.cy,
      actualCircle.props.r,
    ].forEach((n, i) => expect(n).toBeCloseTo(circle.shape![i], 6));
    expect(Math.round(actualCircle.props.fillOpacity * 255)).toBe(26);
  }
  await act(async () => t.tree.unmount());
  jest.useRealTimers();
});
