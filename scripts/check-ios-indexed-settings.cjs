/* Native blue/light402x874@3x only. Dark-ink bounds and unoccluded dominant
 * surface colors tolerate the host's pre-existing light watermark; no image is
 * edited/masked and no full-pixel or moving-proxy claim is made. */
const fs = require('node:fs'),
  crypto = require('node:crypto'),
  { PNG } = require('pngjs');
const [label, targetFile] = process.argv.slice(2);
if (
  !/^[a-z0-9-]{1,60}$/.test(label || '') ||
  !targetFile?.startsWith('.htyf-migration/evidence/target/')
)
  throw Error('Expected label and owned target PNG');
const sourceFile =
  '.htyf-migration/evidence/source/ios18-original-indexed-settings-1.11.7.png';
function bounds(p, area, accept) {
  let left = Infinity,
    top = Infinity,
    right = -1,
    bottom = -1;
  const [x0, y0, x1, y1] = area.map(v => Math.round(v * 3));
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * p.width + x) * 4,
        c = [...p.data.slice(i, i + 3)];
      if (accept(c)) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  return right < 0
    ? null
    : {
        x: left / 3,
        y: top / 3,
        width: (right - left + 1) / 3,
        height: (bottom - top + 1) / 3,
      };
}
function dominant(p, area) {
  const counts = new Map(),
    [x0, y0, x1, y1] = area.map(v => Math.round(v * 3));
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * p.width + x) * 4,
        c = [...p.data.slice(i, i + 3)];
      if (c.every(v => v > 220)) {
        const key = c.join(',');
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (!best) throw Error('Missing bright surface');
  return best[0].split(',').map(Number);
}
function measure(file) {
  const bytes = fs.readFileSync(file),
    p = PNG.sync.read(bytes);
  if (p.width !== 1206 || p.height !== 2622)
    throw Error('Expected native402x874@3x portrait');
  const cards = [
    [0, 155, 402, 360],
    [0, 403, 402, 608],
  ].map(area => {
    const color = dominant(p, area);
    return {
      color,
      fill: bounds(p, area, c => c.every((v, i) => v === color[i])),
    };
  });
  const dark = c => c.every(v => v < 100),
    ink = {};
  for (const [id, y] of [
    ['home', 162],
    ['site', 410],
  ])
    for (let i = 0; i < 4; i++) {
      const top = y + i * 48;
      ink[`${id}Title${i}`] = bounds(p, [60, top + 6, 330, top + 42], dark);
      ink[`${id}Handle${i}`] = bounds(p, [336, top + 6, 372, top + 42], dark);
      if (id === 'home')
        ink[`${id}Icon${i}`] = bounds(p, [24, top + 6, 58, top + 42], dark);
    }
  ink.headingHome = bounds(p, [22, 124, 380, 155], dark);
  ink.headingSite = bounds(p, [22, 372, 380, 403], dark);
  return {
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    cards,
    ink,
  };
}
const source = measure(sourceFile),
  target = measure(targetFile);
const same = (a, b, tolerance) =>
  !!a &&
  !!b &&
  ['x', 'y', 'width', 'height'].every(
    k => Math.abs(a[k] - b[k]) <= tolerance + 1e-8,
  );
const checks = {};
source.cards.forEach((card, i) => {
  checks[`card${i}Fill`] = same(card.fill, target.cards[i].fill, 1 / 3);
  checks[`card${i}Color`] = card.color.every(
    (v, j) => Math.abs(v - target.cards[i].color[j]) <= 1,
  );
});
for (const [key, rect] of Object.entries(source.ink))
  checks[key] = same(
    rect,
    target.ink[key],
    /Title|heading/.test(key) ? 1 : 1 / 3,
  );
const report = {
  pass: Object.values(checks).every(Boolean),
  checks,
  sourceFile,
  targetFile,
  source,
  target,
  tolerances: {
    rectPoints: 1 / 3,
    iconInkPoints: 1 / 3,
    textInkPoints: 1,
    color: 1,
  },
  limit:
    'Specified settled card fill/color and dark-ink bounds only; host light watermark remains. No full pixels, glyph shapes, native touch, shadows, themes or movement acceptance.',
};
fs.writeFileSync(
  `.htyf-migration/indexed-settings-${label}.json`,
  JSON.stringify(report, null, 2) + '\n',
);
console.log(
  JSON.stringify({
    pass: report.pass,
    failed: Object.keys(checks).filter(k => !checks[k]),
  }),
);
if (!report.pass) process.exitCode = 1;
