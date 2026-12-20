import { sourceFontRuns } from '../../src/utils/source-font-runs';

test('separates source SF Latin and regular PingFang without splitting Latin kerning pairs', () => {
  expect(sourceFontRuns('HTYF导入验收 6136246')).toEqual([
    { text: 'HTYF', kind: 'latin' },
    { text: '导入验收', kind: 'cjk' },
    { text: ' 6136246', kind: 'latin' },
  ]);
});

test('preserves combining marks, emoji joins, flags and keycap text byte-for-byte', () => {
  const value = 'e\u0301文👨‍👩‍👧‍👦 🇨🇳 1\ufe0f\u20e3好\n';
  const runs = sourceFontRuns(value);
  expect(runs.map(run => run.text).join('')).toBe(value);
  expect(runs.some(run => run.kind === 'latin' && run.text === 'e\u0301')).toBe(
    true,
  );
  expect(
    runs.some(run => run.kind === 'other' && run.text.includes('👨‍👩‍👧‍👦')),
  ).toBe(true);
  expect(
    runs.some(
      run => run.kind === 'other' && run.text.includes('1\ufe0f\u20e3'),
    ),
  ).toBe(true);
});

test('handles empty and supplementary Han strings without changing surrogate pairs', () => {
  expect(sourceFontRuns('')).toEqual([]);
  const value = 'Room𠮷野家';
  expect(sourceFontRuns(value)).toEqual([
    { text: 'Room', kind: 'latin' },
    { text: '𠮷野家', kind: 'cjk' },
  ]);
});
