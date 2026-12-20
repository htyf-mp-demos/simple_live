/* Native long-text card gate. Existing11 blank-card gates remain unchanged.
 * Added before target captures: each text raster within1physical pixel,
 * title/user ink bounds within1pt and no ink outside source clipping edge.
 */
const fs = require('node:fs'), cp = require('node:child_process');
const { PNG } = require('pngjs');
const [sp, tp, sj, tj, out] = process.argv.slice(2);
if (!out || fs.existsSync(out)) throw Error('Choose an unused output path');
const unwrap = file => { const d = JSON.parse(fs.readFileSync(file)); return d.report || d; };
const sm = unwrap(sj), tm = unwrap(tj);
if (sm.diagnosticRevision !== 'card11-width-text-touch' || tm.diagnosticRevision !== sm.diagnosticRevision || sm.cardWidth !== tm.cardWidth || sm.longText !== tm.longText || sm.fixture !== 'blank' || sm.scrollOffset !== 0 || tm.scrollOffset !== 0)
  throw Error('Not matching initial native card11 scenes');
const base = out.replace(/\.json$/, '-base.json');
const result = cp.spawnSync(process.execPath, ['scripts/check-ios-native-image-state.cjs', sp, tp, sj, tj, base], { encoding: 'utf8' });
if (![0, 1].includes(result.status)) throw Error(result.stderr || result.stdout);
const report = JSON.parse(fs.readFileSync(base));
const s = PNG.sync.read(fs.readFileSync(sp)), t = PNG.sync.read(fs.readFileSync(tp));
const pixel = (p, x, y) => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 3)];
const mask = (p, rect) => {
  const bg = pixel(p, 900, 1050), pts = [];
  for (let y = Math.floor(rect[1] * 3); y < Math.ceil((rect[1] + rect[3]) * 3); y++)
    for (let x = Math.floor(rect[0] * 3); x < Math.ceil((rect[0] + rect[2]) * 3); x++)
      if (Math.max(...pixel(p, x, y).map((v, i) => Math.abs(v - bg[i]))) >= 70) pts.push([x, y]);
  return pts;
};
const outsideCount = (a, b) => {
  const points = new Set(b.map(([x, y]) => `${x},${y}`));
  return a.filter(([x, y]) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (points.has(`${x + dx},${y + dy}`)) return false;
    return true;
  }).length;
};
const [x, y, width] = sm.card;
for (const [name, top, height] of [['title', 118, 20], ['user', 142, 17]]) {
  const rect = [x + 8, y + top, width - 16, height];
  const a = mask(t, rect), b = mask(s, rect);
  const actualOutside1px = outsideCount(a, b), expectedOutside1px = outsideCount(b, a);
  report.checks.push({ name: name + ' native glyph raster within1px', actualPixels: a.length, expectedPixels: b.length, actualOutside1px, expectedOutside1px, pass: a.length > 0 && b.length > 0 && actualOutside1px === 0 && expectedOutside1px === 0 });
  const spill = [x + width - 8, y + top, 12, height];
  const sa = mask(t, spill), sb = mask(s, spill);
  report.checks.push({ name: name + ' no ink beyond source right clip', actualPixels: sa.length, expectedPixels: sb.length, pass: sa.length === 0 && sb.length === 0 });
}
report.passed = report.checks.every(x => x.pass);
report.cardWidth = sm.cardWidth; report.longText = sm.longText;
report.scope = 'Real shared card at specified width/text; original11 gates plus glyph1px and source clipping. Not full pages, every viewport/font, touch cancellation, ink motion or performance.';
if (tm.fontPaintProbe) {
  report.fontPaintProbe = tm.fontPaintProbe;
  report.hypothesisOnly = true;
  report.scope = 'Experimental copied target card with title translations; existing15 gates unchanged. No actual-product acceptance claim.';
}
fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ passed: report.passed, checks: report.checks.length, width: sm.cardWidth, longText: sm.longText, failures: report.checks.filter(x => !x.pass) }));
process.exitCode = report.passed ? 0 : 1;
