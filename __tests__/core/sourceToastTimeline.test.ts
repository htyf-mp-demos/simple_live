import source from '../fixtures/source-toast-reference.json';
import { SourceToastTimeline } from '../../src/components/source-toast-timeline';

// These frames were produced by the exact original locked Flutter widget,
// not by the target's constants or an independently inferred animation.
for (const [name, sample] of Object.entries(source.cases)) {
  test(`normal toast timing matches the original widget: ${name}`, () => {
    const timeline = new SourceToastTimeline();
    for (const frame of sample.frames) {
      for (const event of sample.events.filter(e => e.at === frame.at))
        timeline.show(event.message, frame.at);
      const actual = timeline.snapshot(frame.at).toast;
      const expected = frame.layers[0];
      expect(actual?.message).toBe(expected?.message);
      if (expected) expect(actual?.opacity).toBeCloseTo(expected.opacity, 6);
    }
  });
}

test('arrival while fading queues safely without reusing the original disposed overlay', () => {
  const timeline = new SourceToastTimeline();
  timeline.show('A', 0);
  timeline.show('B', 2050);
  timeline.show('C', 2100);
  expect(timeline.snapshot(2100).toast?.message).toBe('A');
  expect(timeline.snapshot(2200).toast).toBeUndefined();
  expect(timeline.snapshot(2300).toast?.message).toBe('B');
  expect(timeline.snapshot(4600).toast?.message).toBe('C');
  expect(timeline.snapshot(6900).toast).toBeUndefined();
});

test('identical messages are retained and clear discards all current and queued work', () => {
  const timeline = new SourceToastTimeline();
  timeline.show('重复', 0);
  timeline.show('重复', 100);
  expect(timeline.snapshot(2300).toast?.message).toBe('重复');
  timeline.clear();
  expect(timeline.snapshot(2400).toast).toBeUndefined();
  expect(timeline.snapshot(9000).wakeAt).toBeUndefined();
  timeline.show('新提示', 10000);
  expect(timeline.snapshot(10000).toast?.opacity).toBe(0);
});
