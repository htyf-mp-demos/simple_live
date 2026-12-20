/* Native screenshot assertion for the dedicated iPhone 16 Pro only. No UI mutations. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { PNG } = require('pngjs');

const udid = '4D0D795C-3C06-4265-B9C1-B7A836CAE851';
const label = process.argv[2];
if (!/^[a-z0-9-]{1,50}$/.test(label || ''))
  throw Error('Invalid evidence label');
const dark = process.argv.includes('--dark');
const root = path.resolve(__dirname, '..');
const file = path.join(
  root,
  '.htyf-migration/evidence/target',
  `ios18-statusbar-${label}.png`,
);
const appearance = execFileSync('xcrun', ['simctl', 'ui', udid, 'appearance'], {
  encoding: 'utf8',
}).trim();
execFileSync('xcrun', ['simctl', 'io', udid, 'screenshot', file], {
  stdio: 'ignore',
});
const bytes = fs.readFileSync(file);
const png = PNG.sync.read(bytes);
if (png.width !== 1206 || png.height !== 2622)
  throw Error('Unexpected dedicated simulator viewport');

// Clock only: 48..98 x 18..34 logical points, away from the Dynamic Island.
// A readable dark theme needs >100 bright pixels; light needs >100 dark pixels.
// Also assert the matching background, so a stale light screenshot cannot pass dark.
const values = [];
for (let y = 18 * 3; y < 34 * 3; y++) {
  for (let x = 48 * 3; x < 98 * 3; x++) {
    const i = (y * png.width + x) * 4;
    values.push((png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3);
  }
}
values.sort((a, b) => a - b);
const median = values[Math.floor(values.length / 2)];
const brightPixels = values.filter(value => value > 180).length;
const darkPixels = values.filter(value => value < 80).length;
const pass = dark
  ? median < 80 && brightPixels > 100
  : median > 180 && darkPixels > 100;
const result = {
  pass,
  udid,
  appearance,
  expectedForeground: dark ? 'light-content' : 'dark-content',
  clockRegionPt: [48, 18, 50, 16],
  backgroundMedian: median,
  brightPixels,
  darkPixels,
  screenshot: path.relative(root, file),
  screenshotSHA256: crypto.createHash('sha256').update(bytes).digest('hex'),
  checkedAt: new Date().toISOString(),
};
fs.writeFileSync(
  path.join(root, `.htyf-migration/statusbar-${label}.json`),
  JSON.stringify(result, null, 2) + '\n',
);
console.log(JSON.stringify(result));
if (!pass) process.exitCode = 1;
