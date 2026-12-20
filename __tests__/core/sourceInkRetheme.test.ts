import {
  SourceInkTimeline,
  sourceInkColors,
} from '../../src/components/source-ink-timeline';
import reference from '../fixtures/flutter-ink-retheme-3.47.1.json';

test.each(Object.entries(reference.cases))(
  'executed source theme change during %s ink',
  (_name, sample) => {
    const model = new SourceInkTimeline(183, 167, 8, sourceInkColors(false));
    for (const frame of sample.frames) {
      switch (frame.event) {
        case 'press':
          model.press(frame.at, [35, 130]);
          break;
        case 'confirm':
          model.confirm(frame.at);
          break;
        case 'cancel':
          model.cancel(frame.at);
          break;
        case 'configure':
          model.configure(183, 167, 8, sourceInkColors(frame.dark));
          break;
      }
      const actual = model.snapshot(frame.at).layers;
      expect(actual).toHaveLength(frame.layers.length);
      actual.forEach((paint, index) => {
        const expected = frame.layers[index];
        expect(paint.type).toBe(expected.type);
        expect(paint.argb).toBe(expected.argb);
        expect(paint.alpha).toBe(expected.alpha);
        expect(paint.radius).toBeCloseTo(expected.radius, 8);
        if (paint.type === 'ripple' && 'center' in expected)
          paint.center.forEach((coordinate, axis) =>
            expect(coordinate).toBeCloseTo(expected.center![axis], 8),
          );
      });
    }
  },
);
