/* Unedited native blue/light portraits only. This does not accept drag,
 * editor glyphs/keyboard layouts, or complete tag-manager pixel parity. */
const fs = require('node:fs'),
  crypto = require('node:crypto'),
  { PNG } = require('pngjs');
const [label, kind, targetFile] = process.argv.slice(2);
const sourceNames = {
  empty: 'tags-empty',
  two: 'tags-two',
  add: 'tag-add-empty',
  rename: 'tag-rename-unfocused',
};
if (
  !/^[a-z0-9-]{1,50}$/.test(label || '') ||
  !sourceNames[kind] ||
  !targetFile?.startsWith('.htyf-migration/evidence/target/')
)
  throw Error('Expected label, empty|two|add|rename and owned target PNG');
const sourceFile =
  '.htyf-migration/evidence/source/ios18-original-' +
  sourceNames[kind] +
  '-1.11.7.png';
const point = (p, x, y) => {
  const i = (Math.round(y * 3) * p.width + Math.round(x * 3)) * 4;
  return [...p.data.slice(i, i + 3)];
};
const closeColor = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 1);
function bounds(p, area, predicate) {
  let l = Infinity,
    t = Infinity,
    r = -1,
    b = -1;
  const [x0, y0, x1, y1] = area.map(v => Math.round(v * 3));
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * p.width + x) * 4,
        c = [p.data[i], p.data[i + 1], p.data[i + 2]];
      if (predicate(c)) {
        l = Math.min(l, x);
        t = Math.min(t, y);
        r = Math.max(r, x);
        b = Math.max(b, y);
      }
    }
  return r < 0
    ? null
    : { x: l / 3, y: t / 3, width: (r - l + 1) / 3, height: (b - t + 1) / 3 };
}
const same = (a, b, tolerance) =>
  !!a &&
  !!b &&
  ['x', 'y', 'width', 'height'].every(
    k => Math.abs(a[k] - b[k]) <= tolerance + 1e-8,
  );
function measure(file) {
  const bytes = fs.readFileSync(file),
    p = PNG.sync.read(bytes);
  if (p.width !== 1206 || p.height !== 2622)
    throw Error('Expected402x874 native3x portrait');
  const result = {
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  };
  if (kind === 'empty' || kind === 'two') {
    const color = point(p, 201, 820),
      rect = bounds(p, [0, 300, 402, 874], c =>
        c.every((v, i) => v === color[i]),
      );
    if (!rect) throw Error('Sheet surface missing');
    result.surface = color;
    result.rect = rect;
    const y = rect.y,
      regions = {
        heading: [8, y + 12, 210, y + 44],
        close: [354, y + 12, 398, y + 44],
        addIcon: [8, y + 69, 48, y + 101],
        addLabel: [52, y + 69, 260, y + 101],
      };
    if (kind === 'two')
      Object.assign(regions, {
        deleteA: [16, y + 126, 64, y + 158],
        nameA: [76, y + 126, 300, y + 158],
        deleteB: [16, y + 182, 64, y + 214],
        nameB: [76, y + 182, 300, y + 214],
      });
    result.ink = Object.fromEntries(
      Object.entries(regions).map(([k, area]) => [
        k,
        bounds(p, area, c => c.every(v => v < 100)),
      ]),
    );
    result.dividers = [54, 111].map(offset =>
      bounds(
        p,
        [0, y + offset, 402, y + offset + 7],
        c =>
          c.every(v => v > 200) && c.some((v, i) => Math.abs(v - color[i]) > 3),
      ),
    );
  } else {
    const color = [230, 232, 238],
      rect = bounds(p, [0, 200, 402, 700], c =>
        c.every((v, i) => v === color[i]),
      );
    if (!rect) throw Error('Tag editor card missing');
    result.rect = rect;
    const area = [
        rect.x + 10,
        rect.y + 30,
        rect.x + rect.width - 10,
        rect.y + 100,
      ],
      hist = new Map();
    for (let y = Math.round(area[1] * 3); y < Math.round(area[3] * 3); y++)
      for (let x = Math.round(area[0] * 3); x < Math.round(area[2] * 3); x++) {
        const i = (y * p.width + x) * 4,
          c = [p.data[i], p.data[i + 1], p.data[i + 2]];
        if (
          c.every(v => v >= 100 && v <= 225) &&
          Math.max(...c) - Math.min(...c) < 20
        ) {
          const key = c.join(',');
          hist.set(key, (hist.get(key) || 0) + 1);
        }
      }
    if (!hist.size) throw Error('Unfocused tag outline missing');
    const stroke = [...hist]
      .sort((a, b) => b[1] - a[1])[0][0]
      .split(',')
      .map(Number);
    result.stroke = stroke;
    result.field = bounds(p, area, c => c.every((v, i) => v === stroke[i]));
    result.background = point(p, 201, 250);
    result.underlay = point(p, 201, 650);
  }
  return result;
}
const source = measure(sourceFile),
  target = measure(targetFile);
const checks = { rect: same(source.rect, target.rect, 1 / 3) };
if (kind === 'empty' || kind === 'two') {
  checks.surface = closeColor(source.surface, target.surface);
  for (const [name, value] of Object.entries(source.ink))
    checks[name] = same(value, target.ink[name], 1);
  checks.dividers = source.dividers.every((rect, index) =>
    same(rect, target.dividers[index], 1 / 3),
  );
} else {
  checks.field = same(source.field, target.field, 1 / 3);
  checks.stroke = closeColor(source.stroke, target.stroke);
  checks.doubleScrim = closeColor(source.background, target.background);
  checks.retainedSheet = closeColor(source.underlay, target.underlay);
}
const pass = Object.values(checks).every(Boolean),
  result = {
    pass,
    kind,
    checks,
    sourceFile,
    targetFile,
    source,
    target,
    rectTolerancePoints: 1 / 3,
    inkTolerancePoints: 1,
    scope:
      'Unfocused blue/light source sheet/card/field bounds, surface and stated ink regions only; drag, editor typography/keyboard and complete pixels remain unaccepted',
    fullPixelParity: false,
    checkedAt: new Date().toISOString(),
  };
fs.writeFileSync(
  '.htyf-migration/tag-manager-' + label + '-' + kind + '.json',
  JSON.stringify(result, null, 2) + '\n',
);
console.log(JSON.stringify(result));
if (!pass) process.exitCode = 1;
