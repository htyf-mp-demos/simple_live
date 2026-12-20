import { SourceInkGesture } from '../../src/components/source-ink-gesture';
import {
  SourceInkTimeline,
  sourceInkColors,
} from '../../src/components/source-ink-timeline';
import reference from '../fixtures/flutter-ink-well-3.47.1.json';

function fixture(dark = false) {
  let time = 0,
    sequence = 0;
  const jobs = new Map<number, { at: number; work: () => void }>();
  const timeline = new SourceInkTimeline(183, 167, 8, sourceInkColors(dark));
  const activate = jest.fn(),
    changed = jest.fn();
  const gesture = new SourceInkGesture(timeline, {
    now: () => time,
    after: (delay, work) => {
      const id = sequence++;
      jobs.set(id, { at: time + delay, work });
      return id;
    },
    cancel: handle => {
      jobs.delete(handle as number);
    },
    changed,
    activate,
    center: () => [91.5, 83.5],
  });
  const advance = (at: number) => {
    for (;;) {
      const next = [...jobs]
        .filter(([, job]) => job.at <= at)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      jobs.delete(next[0]);
      time = next[1].at;
      next[1].work();
    }
    time = at;
  };
  return {
    gesture,
    timeline,
    activate,
    changed,
    advance,
    jobs,
    frame: () => timeline.snapshot(time),
  };
}

test.each(Object.entries(reference.cases))(
  'responder/clock chain preserves original gesture trace: %s',
  (name, sample) => {
    const f = fixture(name.startsWith('dark'));
    const mode = name.slice(name.startsWith('dark') ? 5 : 6);
    if (mode !== 'focus' && mode !== 'hover') f.gesture.down([35, 130]);
    sample.frames.forEach((frame, index) => {
      f.advance(frame.at);
      const duplicate = index > 0 && sample.frames[index - 1].at === frame.at;
      if (mode === 'focus' || mode === 'hover') {
        if (index === 0) f.gesture[mode](true);
        if (duplicate) f.gesture[mode](false);
      } else if (duplicate) {
        if (mode === 'cancel') f.gesture.terminate();
        else f.gesture.up();
      }
      expect(f.frame().layers.map(layer => [layer.type, layer.alpha])).toEqual(
        frame.layers.map(layer => [layer.type, layer.alpha]),
      );
      expect(f.activate).toHaveBeenCalledTimes(frame.activations);
    });
    f.gesture.dispose();
    expect(f.jobs.size).toBe(0);
  },
);

test('movement above18pt before recognition cancels the pending deadline and never activates', () => {
  const f = fixture();
  f.gesture.down([35, 130]);
  f.advance(50);
  f.gesture.move([35, 148.01]);
  f.advance(200);
  f.gesture.up();
  expect(f.frame().layers).toEqual([]);
  expect(f.activate).not.toHaveBeenCalled();
  expect(f.jobs.size).toBe(0);
});

test('movement at18pt stays a tap, including release just outside the rectangle', () => {
  const f = fixture();
  f.gesture.down([5, 130]);
  f.advance(50);
  f.gesture.move([-13, 130]);
  f.gesture.up();
  f.gesture.up();
  expect(f.activate).toHaveBeenCalledTimes(1);
  expect(f.jobs.size).toBe(0);
});

test('a native scroll termination after recognition fades ink without invoking the room action', () => {
  const f = fixture();
  f.gesture.down([35, 130]);
  f.advance(150);
  expect(f.frame().layers.some(layer => layer.alpha > 0)).toBe(true);
  f.gesture.terminate();
  f.gesture.up();
  f.advance(226);
  expect(f.frame().layers).toEqual([]);
  expect(f.activate).not.toHaveBeenCalled();
});

test('a disposed row cancels timers/ink, ignores late events and never activates its replacement', () => {
  const f = fixture();
  f.gesture.down([35, 130]);
  const queued = [...f.jobs.values()][0].work;
  f.gesture.dispose();
  f.advance(200);
  queued();
  f.gesture.down([35, 130]);
  f.gesture.up();
  f.gesture.focus(true);
  f.gesture.hover(true);
  f.gesture.accessibilityActivate();
  expect(f.jobs.size).toBe(0);
  expect(f.frame()).toEqual({ layers: [], animating: false });
  expect(f.activate).not.toHaveBeenCalled();
});

test('accessibility activation uses the center and confirms once without a phantom delayed press', () => {
  const f = fixture();
  f.gesture.down([1, 1]);
  f.advance(25);
  f.gesture.accessibilityActivate();
  f.gesture.up();
  f.advance(100);
  expect(f.frame().layers[0]).toMatchObject({
    type: 'ripple',
    center: [91.5, 83.5],
    alpha: 102,
  });
  expect(f.jobs.size).toBe(0);
  expect(f.activate).toHaveBeenCalledTimes(1);
});
