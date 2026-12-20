/* Unedited same-device portraits and exact All/B/A fixture only. Accepts stated
 * settled bounds/colors/ink, not motion, press reactions, or full pixel parity. */
const fs = require('node:fs'), crypto = require('node:crypto');
const { PNG } = require('pngjs');
const [label, targetFile, kind = 'all'] = process.argv.slice(2);
if (!/^[a-z0-9-]{1,50}$/.test(label || '') ||
    !targetFile?.startsWith('.htyf-migration/evidence/target/') ||
    !['all', 'b'].includes(kind)) throw Error('Expected label, owned target PNG, all|b');
const sourceFile = `.htyf-migration/evidence/source/ios18-original-tag-picker-${kind}-1.11.7.png`;
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 1);
function measure(file) {
  const bytes = fs.readFileSync(file), p = PNG.sync.read(bytes);
  if (p.width !== 1206 || p.height !== 2622) throw Error('Expected402x874@3x native portrait');
  const point = (x, y) => {
    const i = (Math.round(y * 3) * p.width + Math.round(x * 3)) * 4;
    return [...p.data.slice(i, i + 3)];
  };
  const bounds = (area, predicate) => {
    let l = Infinity, t = Infinity, r = -1, b = -1;
    const [x0, y0, x1, y1] = area.map(v => Math.round(v * 3));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * p.width + x) * 4;
      if (!predicate([...p.data.slice(i, i + 3)])) continue;
      l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y);
    }
    return r < 0 ? null : {x: l / 3, y: t / 3, width: (r - l + 1) / 3, height: (b - t + 1) / 3};
  };
  const colors = {
    card: point(200, 265), scrim: point(390, 450), divider: point(200, 325),
    border: point(200, 389.5),
    primary: point(92, kind === 'all' ? 353 : 410),
    inactive: point(92, kind === 'all' ? 410 : 353),
  };
  const rects = {
    card: bounds([35, 245, 367, 655], c => near(c, colors.card)),
    divider: bounds([54, 317, 348, 333], c => near(c, colors.divider)),
    border0: bounds([54, 387, 348, 392], c => near(c, colors.border)),
    border1: bounds([54, 444, 348, 449], c => near(c, colors.border)),
    border2: bounds([54, 501, 348, 506], c => near(c, colors.border)),
  };
  const ink = {};
  for (const [name, area] of Object.entries({
    title: [52, 275, 150, 312], check: [302, 275, 342, 312],
    all: [123, 345, 340, 378], b: [123, 402, 340, 435], a: [123, 459, 340, 492],
    radio0: [78, 348, 107, 375], radio1: [78, 405, 107, 432], radio2: [78, 462, 107, 489],
  })) ink[name] = bounds(area, c => c.every(v => v < (name.startsWith('radio') ? 150 : 100)));
  return {sha256: crypto.createHash('sha256').update(bytes).digest('hex'), colors, rects, ink};
}
const source = measure(sourceFile), target = measure(targetFile);
const closeRect = (a, b, tolerance) => !!a && !!b && ['x', 'y', 'width', 'height'].every(k => Math.abs(a[k] - b[k]) <= tolerance + 1e-8);
const checks = {
  ...Object.fromEntries(Object.keys(source.colors).map(k => [`color.${k}`, near(source.colors[k], target.colors[k])])),
  ...Object.fromEntries(Object.keys(source.rects).map(k => [`rect.${k}`, closeRect(source.rects[k], target.rects[k], 1 / 3)])),
  ...Object.fromEntries(Object.keys(source.ink).map(k => [`ink.${k}`, closeRect(source.ink[k], target.ink[k], 1)])),
};
const result = {
  pass: Object.values(checks).every(Boolean), checks, sourceFile, targetFile, source, target,
  rectTolerancePoints: 1 / 3, inkTolerancePoints: 1, colorTolerance: 1,
  sameTagOrder: ['全部', 'HTYFSortB', 'HTYFSortA'], selected: kind,
  scope: 'Settled blue/light card/divider/borders and specified check/title/radio/label ink only',
  fullPixelParity: false, checkedAt: new Date().toISOString(),
};
fs.writeFileSync(`.htyf-migration/tag-picker-${label}-${kind}.json`, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
if (!result.pass) process.exitCode = 1;
