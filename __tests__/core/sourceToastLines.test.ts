import fixtures from '../fixtures/native-toast-lines.json';
import { sourceToastLines } from '../../src/components/source-toast-lines';

test('all six actual native samples preserve text and their exact measured wrapping', () => {
  for (const sample of fixtures) {
    const result = sourceToastLines(sample.message, sample.lines);
    expect(result?.map(line => line.text).join('')).toBe(sample.message);
    expect(result).toEqual(
      sample.lines.map(({ text, x, y, width, height }) => ({
        text,
        x,
        y,
        width,
        height,
      })),
    );
    expect(result?.[0]).not.toBe(sample.lines[0]);
  }
  expect(
    fixtures.find(sample => sample.message.length > 100)?.lines,
  ).toHaveLength(8);
});
test('stale/truncated native text or invalid geometry cannot replace an intact message', () => {
  const sample = fixtures[0];
  expect(sourceToastLines('新的提示', sample.lines)).toBeUndefined();
  expect(sourceToastLines(sample.message, [])).toBeUndefined();
  for (const field of ['x', 'y', 'width', 'height'] as const) {
    expect(
      sourceToastLines(sample.message, [{ ...sample.lines[0], [field]: NaN }]),
    ).toBeUndefined();
    expect(
      sourceToastLines(sample.message, [{ ...sample.lines[0], [field]: -1 }]),
    ).toBeUndefined();
  }
});
