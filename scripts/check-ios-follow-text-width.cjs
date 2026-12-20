/* Native image gate for the bounded width correction, with vertical gaps
 * reported separately. Full input pixel parity is not implied by this gate. */
const fs = require('node:fs');
const crypto = require('node:crypto');
const { PNG } = require('pngjs');
const [label, kind, targetFile] = process.argv.slice(2);
if (
  !/^[a-z0-9-]{1,50}$/.test(label || '') ||
  !['empty', 'export', 'pastedImport'].includes(kind) ||
  !targetFile?.startsWith('.htyf-migration/evidence/target/')
)
  throw Error('Expected label, input reference kind and owned target PNG');
const reference = JSON.parse(
  fs.readFileSync('.htyf-migration/follow-long-text-source-geometry.json'),
)[kind];
const sourceFile = '.htyf-migration/evidence/source/' + reference.file;
function measure(file) {
  const bytes = fs.readFileSync(file),
    p = PNG.sync.read(bytes);
  if (p.width !== 1206 || p.height !== 2622)
    throw Error('Expected native402x874@3x image');
  const field = reference.field,
    bands = [];
  const area = [
    field.x + 15,
    field.y + 7,
    field.x + field.width - 15,
    kind === 'empty' ? field.y + 67 : field.y + field.height - 5,
  ].map(v => Math.round(v * 3));
  let active;
  for (let y = area[1]; y < area[3]; y++) {
    let left = Infinity,
      right = -1;
    for (let x = area[0]; x < area[2]; x++) {
      const i = (y * p.width + x) * 4,
        limit = kind === 'empty' ? 170 : 80;
      if ([p.data[i], p.data[i + 1], p.data[i + 2]].every(v => v < limit)) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
    if (right >= 0) {
      if (!active) active = { left, right, top: y, bottom: y };
      else {
        active.left = Math.min(active.left, left);
        active.right = Math.max(active.right, right);
        active.bottom = y;
      }
    } else if (active) {
      bands.push(active);
      active = undefined;
    }
  }
  if (active) bands.push(active);
  if (!bands.length) throw Error('Input ink missing');
  return {
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    lines: bands.map(b => ({
      x: b.left / 3,
      y: b.top / 3,
      width: (b.right - b.left + 1) / 3,
      height: (b.bottom - b.top + 1) / 3,
    })),
  };
}
const source = measure(sourceFile),
  target = measure(targetFile),
  tolerance = 1;
const matches = keys =>
  source.lines.length === target.lines.length &&
  source.lines.every((line, index) =>
    keys.every(
      key => Math.abs(line[key] - target.lines[index][key]) <= tolerance + 1e-8,
    ),
  );
const result = {
  horizontalBoundsPass: matches(['x', 'width']),
  verticalBoundsPass: matches(['y', 'height']),
  tolerancePoints: tolerance,
  scope:
    'Unfocused blue/light input ink horizontal bounds at402x874@3x; separate vertical result and no full pixel acceptance',
  sourceFile,
  targetFile,
  source,
  target,
  checkedAt: new Date().toISOString(),
};
fs.writeFileSync(
  '.htyf-migration/follow-text-width-' + label + '-' + kind + '.json',
  JSON.stringify(result, null, 2) + '\n',
);
console.log(JSON.stringify(result));
if (!result.horizontalBoundsPass) process.exitCode = 1;
