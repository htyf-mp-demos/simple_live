/* Unedited native portraits, same unfocused HTYFSortB draft only. This gate
 * accepts stated ink bounds, not complete pixels, focus, keyboard or dragging. */
const fs = require('node:fs');
const crypto = require('node:crypto');
const { PNG } = require('pngjs');
const [label, targetFile, kind = 'rename'] = process.argv.slice(2);
if (
  !/^[a-z0-9-]{1,50}$/.test(label || '') ||
  !targetFile?.startsWith('.htyf-migration/evidence/target/') ||
  !['add', 'rename'].includes(kind)
)
  throw Error('Expected label and owned target PNG');
const sourceFile =
  '.htyf-migration/evidence/source/ios18-original-' +
  (kind === 'add' ? 'tag-add-empty' : 'tag-rename-unfocused') +
  '-1.11.7.png';
function measure(file) {
  const bytes = fs.readFileSync(file);
  const p = PNG.sync.read(bytes);
  if (p.width !== 1206 || p.height !== 2622)
    throw Error('Expected402x874 native3x portrait');
  const result = {
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  };
  const areas = {
    title: [130, 385, 275, 412],
    input: [85, 421, 300, 455],
  };
  for (const [name, area] of Object.entries(areas)) {
    let left = Infinity,
      top = Infinity,
      right = -1,
      bottom = -1;
    const [x0, y0, x1, y1] = area.map(v => Math.round(v * 3));
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = (y * p.width + x) * 4;
        if (![p.data[i], p.data[i + 1], p.data[i + 2]].every(v => v < 100))
          continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    result[name] =
      right < 0
        ? null
        : {
            x: left / 3,
            y: top / 3,
            width: (right - left + 1) / 3,
            height: (bottom - top + 1) / 3,
          };
  }
  return result;
}
const source = measure(sourceFile),
  target = measure(targetFile);
const checks = Object.fromEntries(
  ['title', 'input'].map(name => [
    name,
    kind === 'add' && name === 'input'
      ? source[name] === null && target[name] === null
      : !!source[name] &&
        !!target[name] &&
        ['x', 'y', 'width', 'height'].every(
          key => Math.abs(source[name][key] - target[name][key]) <= 1 + 1e-8,
        ),
  ]),
);
const result = {
  pass: Object.values(checks).every(Boolean),
  checks,
  sourceFile,
  targetFile,
  source,
  target,
  inkTolerancePoints: 1,
  sameInputText: kind === 'add' ? '' : 'HTYFSortB',
  scope: 'Unfocused same-value ' + kind + ' editor title/input ink bounds only',
  fullPixelParity: false,
  checkedAt: new Date().toISOString(),
};
fs.writeFileSync(
  '.htyf-migration/tag-editor-ink-' + label + '.json',
  JSON.stringify(result, null, 2) + '\n',
);
console.log(JSON.stringify(result));
if (!result.pass) process.exitCode = 1;
