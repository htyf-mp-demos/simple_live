import {
  SourceInkTimeline,
  sourceInkColors,
} from '../../src/components/source-ink-timeline';
import reference from '../fixtures/flutter-ink-well-3.47.1.json';

test.each(Object.entries(reference.cases))(
  'actual Flutter paint trace: %s',
  (name, sample) => {
    const dark = name.startsWith('dark');
    expect(sourceInkColors(dark)).toEqual(sample.theme);
    const model = new SourceInkTimeline(
      sample.bounds[0],
      sample.bounds[1],
      8,
      sourceInkColors(dark),
    );
    const scenario = name.slice(dark ? 5 : 6);
    let pressed = false,
      released = false;
    sample.frames.forEach((frame, index) => {
      if (scenario === 'focus' || scenario === 'hover') {
        if (index === 0) model.highlight(scenario, true, frame.at);
        if (index === 3) model.highlight(scenario, false, frame.at);
      } else {
        if (
          !pressed &&
          ((scenario === 'quick-confirm' && index === 2) ||
            (scenario !== 'quick-confirm' && frame.at === 100))
        ) {
          model.press(frame.at, [35, 130]);
          pressed = true;
        }
        const releaseFrame =
          index > 0 && frame.at === sample.frames[index - 1].at;
        if (
          !released &&
          releaseFrame &&
          (scenario === 'hold-confirm' || scenario === 'quick-confirm')
        ) {
          model.confirm(frame.at);
          released = true;
        }
        if (scenario === 'cancel' && index === 5) model.cancel(frame.at);
      }
      const actual = model.snapshot(frame.at).layers;
      expect(actual).toHaveLength(frame.layers.length);
      actual.forEach((paint, i) => {
        const expected = frame.layers[i];
        expect(paint.type).toBe(expected.type);
        expect(paint.alpha).toBe(expected.alpha);
        expect(paint.argb).toBe(expected.argb);
        expect(paint.radius).toBeCloseTo(expected.radius, 8);
        if (paint.type === 'ripple' && 'center' in expected)
          paint.center.forEach((coordinate, axis) =>
            expect(coordinate).toBeCloseTo(expected.center![axis], 8),
          );
        if (paint.type === 'highlight' && 'rect' in expected)
          expect(paint.rect).toEqual(expected.rect);
      });
    });
    expect(model.snapshot(sample.frames.at(-1)!.at + 1)).toEqual({
      layers: [],
      animating: false,
    });
  },
);

test('overlapping confirmations preserve independently fading ripples and the reused highlight paint order', () => {
  const model = new SourceInkTimeline(183, 167, 8, sourceInkColors(false));
  model.press(0, [10, 20]);
  model.confirm(100);
  const first = model.snapshot(125).layers[0].id;
  model.press(125, [160, 145]);
  expect(model.snapshot(150).layers.map(layer => layer.type)).toEqual([
    'ripple',
    'highlight',
    'ripple',
  ]);
  expect(model.snapshot(150).layers[0].id).toBe(first);
  model.confirm(175);
  expect(
    model.snapshot(476).layers.filter(layer => layer.type === 'ripple'),
  ).toHaveLength(1);
  expect(model.snapshot(551)).toEqual({ layers: [], animating: false });
});

test('long holding stops scheduling frames but retains its ink until confirm/cancel', () => {
  const model = new SourceInkTimeline(183, 167, 8, sourceInkColors(false));
  model.press(0, [35, 130]);
  const held = model.snapshot(2000);
  expect(held.layers.map(layer => layer.alpha)).toEqual([102, 102]);
  expect(held.animating).toBe(false);
  model.cancel(2000);
  expect(
    model.snapshot(2076).layers.every(layer => layer.type !== 'ripple'),
  ).toBe(true);
  expect(model.snapshot(2201)).toEqual({ layers: [], animating: false });
});

test('cancellation before the first fade-in frame removes ink without leaving a timer', () => {
  const model = new SourceInkTimeline(183, 167, 8, sourceInkColors(false));
  model.press(0, [35, 130]);
  model.cancel(0);
  expect(model.snapshot(0)).toEqual({ layers: [], animating: false });
});

test('layout updates affect current bounds/center while existing ripple target radius and corner stay captured', () => {
  const model = new SourceInkTimeline(183, 167, 8, sourceInkColors(false));
  model.press(0, [35, 130]);
  model.configure(260, 200, 20, sourceInkColors(true));
  const frame = model.snapshot(1000);
  const ripple = frame.layers[0];
  expect(ripple).toMatchObject({
    type: 'ripple',
    center: [130, 100],
    clipRadius: 8,
    alpha: 102,
  });
  expect(ripple.radius).toBeCloseTo(Math.hypot(183, 167) / 2 + 5, 10);
  expect(frame.layers[1]).toMatchObject({
    rect: [0, 0, 260, 200],
    radius: 8,
    alpha: 102,
  });
  model.press(1000, [35, 130]);
  expect(model.snapshot(1075).layers.at(-1)).toMatchObject({
    type: 'ripple',
    clipRadius: 20,
    alpha: 64,
  });
  model.clear();
  expect(model.snapshot(2000)).toEqual({ layers: [], animating: false });
});
