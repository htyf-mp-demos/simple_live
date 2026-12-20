/* Native Toast gate: exact 402x874@3 pair; box edges within1 physical pixel
 * and glyph masks within1px (same original glyph criterion as card gates).
 * Never converts a partial visual result to complete Toast/page acceptance. */
const fs = require('node:fs');
const { PNG } = require('pngjs');
const [sourcePrefix, targetPath, reportPath] = process.argv.slice(2);
if (!reportPath || fs.existsSync(reportPath)) throw Error('Choose a fresh report');
const meta = JSON.parse(fs.readFileSync(sourcePrefix + '.json'));
const source = PNG.sync.read(fs.readFileSync(sourcePrefix + '.png'));
const target = PNG.sync.read(fs.readFileSync(targetPath));
if (meta.ratio !== 3 || source.width !== 1206 || source.height !== 2622 || target.width !== source.width || target.height !== source.height)
  throw Error('This gate covers the declared 402x874@3 pairs only');
const background=meta.dark?96:0;
const [x, y, w, h] = meta.entries[0].outer;
const box = [(x + 30) * 3, (y + 50) * 3, (w - 60) * 3, (h - 100) * 3];
const ink = [box[0] + 75, box[1] + 30, box[2] - 150, box[3] - 60];
function mask(p, r, white) {
  const pixels = [];
  for (let py = Math.floor(r[1]); py < Math.ceil(r[1] + r[3]); py++)
    for (let px = Math.floor(r[0]); px < Math.ceil(r[0] + r[2]); px++) {
      const k = (py * p.width + px) * 4;
      const rgb = p.data.subarray(k, k + 3);
      if (white ? Math.min(...rgb)-background >= 70 : Math.max(...rgb.map(v=>Math.abs(v-background))) < 20) pixels.push([px, py]);
    }
  return pixels;
}
const bounds = a => {
  const rect=[Infinity,Infinity,-Infinity,-Infinity];
  for(const [px,py] of a){rect[0]=Math.min(rect[0],px);rect[1]=Math.min(rect[1],py);rect[2]=Math.max(rect[2],px);rect[3]=Math.max(rect[3],py);}
  return rect;
};
function outside(a, b) {
  const set = new Set(b.map(p => p.join(',')));
  return a.filter(([px, py]) => {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (set.has([px + dx, py + dy].join(','))) return false;
    return true;
  }).length;
}
const search = [box[0] - 3, box[1] - 3, box[2] + 6, box[3] + 6];
const sb = bounds(mask(source, search, false)), tb = bounds(mask(target, search, false));
const si = mask(source, ink, true), ti = mask(target, ink, true);
const a = outside(si, ti), b = outside(ti, si);
const pixel=(p,px,py)=>Array.from(p.data.subarray((py*p.width+px)*4,(py*p.width+px)*4+3));
const sample=[Math.floor(box[0]+box[2]/2),Math.floor(box[1]+6)];
const sourceFill=pixel(source,...sample),targetFill=pixel(target,...sample);
const brightest=(p,points)=>points.reduce((v,[px,py])=>Math.max(v,Math.min(...pixel(p,px,py))),0);
const cornerChecks=[];
for(const [name,rx,ry] of [
  ['top-left',box[0]-2,box[1]-2],['top-right',box[0]+box[2]-60,box[1]-2],
  ['bottom-left',box[0]-2,box[1]+box[3]-60],['bottom-right',box[0]+box[2]-60,box[1]+box[3]-60],
]){
  const r=[rx,ry,62,62],s=mask(source,r,false),t=mask(target,r,false);
  const sourceOutside1px=outside(s,t),targetOutside1px=outside(t,s);
  cornerChecks.push({name:`${name} corner within1px`,sourceOutside1px,targetOutside1px,pass:s.length>0&&t.length>0&&sourceOutside1px===0&&targetOutside1px===0});
}
const report = {
  scope: 'Native default Toast at declared viewport/messages/mode only; no whole-page or touch acceptance',
  sourcePrefix, targetPath, message: meta.message,
  checks: [
    { name: 'bubble edges within1px', source: sb, target: tb, pass: sb.every((v, i) => Math.abs(v - tb[i]) <= 1) },
    { name: 'glyph raster within1px', source: bounds(si), target: bounds(ti), sourcePixels: si.length, targetPixels: ti.length, sourceOutside1px: a, targetOutside1px: b, pass: si.length > 0 && ti.length > 0 && a === 0 && b === 0 },
    {name:'bubble fill RGB',source:sourceFill,target:targetFill,pass:sourceFill.every((v,i)=>v===targetFill[i])},
    {name:'text foreground white',source:brightest(source,si),target:brightest(target,ti),pass:brightest(source,si)===255&&brightest(target,ti)===255},
    ...cornerChecks,
  ],
};
report.passed = report.checks.every(c => c.pass);
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
process.exitCode = report.passed ? 0 : 1;
