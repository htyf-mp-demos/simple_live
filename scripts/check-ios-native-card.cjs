/* Read-only scoped comparison of raw, controlled native component scenes.
 * Coordinates come from the matching native window frames, never image edits.
 * This is not full H03/InkWell/image-state/performance acceptance.
 */
const fs = require('node:fs');
const { PNG } = require('pngjs');
const [sourcePath, targetPath, targetMetricsPath, outputPath] = process.argv.slice(2);
if (!outputPath) throw Error('sourcePNG targetPNG targetMetrics outputJSON required');
const source = PNG.sync.read(fs.readFileSync(sourcePath));
const target = PNG.sync.read(fs.readFileSync(targetPath));
const sm = JSON.parse(fs.readFileSync('.htyf-migration/native-htyf-card-source-light-4281637083-blank.json','utf8'));
const tm = JSON.parse(fs.readFileSync(targetMetricsPath,'utf8'));
if (source.width !== target.width || source.height !== target.height) throw Error('Viewport mismatch');
if (sm.fixture !== 'blank' || tm.fixture !== 'blank' || sm.dark || tm.dark || sm.seed !== tm.seed || sm.pixelRatio !== 3 || tm.pixelRatio !== 3) throw Error('Scene mismatch');
const checks = [];
const add = (name, actual, expected, tolerance) => {
  const delta = actual.length === expected.length ? Math.max(...actual.map((v,i)=>Math.abs(v-expected[i]))) : Infinity;
  checks.push({name,actual,expected,tolerance,delta,pass:delta <= tolerance});
};
for(const key of ['root','card','image']) add(key+' frame pt',tm[key],sm[key],1/3);
const pixel = (p,x,y) => [...p.data.subarray((y*p.width+x)*4,(y*p.width+x)*4+3)];
const bounds = (p,rect,match) => {
  let minX=p.width,minY=p.height,maxX=-1,maxY=-1,count=0;
  for(let y=Math.floor(rect[1]*3);y<Math.ceil((rect[1]+rect[3])*3);y++)for(let x=Math.floor(rect[0]*3);x<Math.ceil((rect[0]+rect[2])*3);x++)if(match(pixel(p,x,y))){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);count++;}
  if(!count)throw Error('Empty native ink region');return [minX,minY,maxX+1,maxY+1];
};
const blue = ([r,g,b]) => r<80&&g>130&&b>190;
for(const [name,region] of [['cover logo',[12,150,183,110]],['standalone logo',[212,150,48,48]]])add(name+' blue ink px',bounds(target,region,blue),bounds(source,region,blue),1);
for(const [name,rect,threshold] of [['title',[20,268,167,20],110],['user',[20,292,167,17],180]]){
 const ink=([r,g,b])=>r<threshold&&g<threshold&&b<threshold;
 add(name+' ink px',bounds(target,rect,ink),bounds(source,rect,ink),3);
}
for(const [name,x,y] of [['root',300,350],['card surface',100,313]])add(name+' RGB',pixel(target,x*3,y*3),pixel(source,x*3,y*3),1);
// Straight left-edge falloff at the common card's middle, independent of ink.
const edge = p => {
 const base=pixel(p,0,650);for(let x=0;x<36;x++)if(Math.max(...pixel(p,x,650).map((v,i)=>base[i]-v))>=2)return [x];return [36];
};
add('left shadow visible edge px',edge(target),edge(source),1);
const report={source:sourcePath,target:targetPath,scene:{fixture:'blank',dark:false,seed:sm.seed,pixelRatio:3},checks,passed:checks.every(c=>c.pass),limit:'Scoped blank-logo/layout/ink/surface/shadow edge only. Not full pixel raster, other themes/states, gesture, persistence, press feedback or performance.'};
fs.writeFileSync(outputPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,checks:checks.length,failures:checks.filter(c=>!c.pass)}));
process.exitCode=report.passed?0:1;
