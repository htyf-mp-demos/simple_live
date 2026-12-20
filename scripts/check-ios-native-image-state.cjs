/* Scoped read-only comparison of actual controlled native images.
 * Existing gates: frames1/3pt, text1pt, surfaces1RGB, raster edge1px.
 * Pixel edge distance uses the same axis-wise (8-neighbor) raster convention
 * as bounding-box gates. No crops or edited screenshots are saved.
 */
const fs=require('node:fs'),{PNG}=require('pngjs');
const [sp,tp,smPath,tmPath,out]=process.argv.slice(2);if(!out)throw Error('sourcePNG targetPNG sourceJSON targetJSON outputJSON required');
const unwrap=p=>{const d=JSON.parse(fs.readFileSync(p,'utf8'));return d.report||d;};
const sm=unwrap(smPath),tm=unwrap(tmPath),s=PNG.sync.read(fs.readFileSync(sp)),t=PNG.sync.read(fs.readFileSync(tp));
if(s.width!==t.width||s.height!==t.height||sm.pixelRatio!==3||tm.pixelRatio!==3||sm.fixture!==tm.fixture||sm.run!==tm.run||sm.seed!==tm.seed||sm.dark!==tm.dark)throw Error('Mismatched native scenes');
const solo=sm.run.startsWith('solo_');
const checks=[],add=(name,a,b,tol)=>{const delta=a.length===b.length?Math.max(...a.map((x,i)=>Math.abs(x-b[i]))):Infinity;checks.push({name,actual:a,expected:b,tolerance:tol,delta,pass:delta<=tol});};
const pixel=(p,x,y)=>[...p.data.subarray((y*p.width+x)*4,(y*p.width+x)*4+3)];
const mask=(p,rect,test)=>{const pts=[];for(let y=Math.floor(rect[1]*3);y<Math.ceil((rect[1]+rect[3])*3);y++)for(let x=Math.floor(rect[0]*3);x<Math.ceil((rect[0]+rect[2])*3);x++)if(test(pixel(p,x,y)))pts.push([x,y]);return pts;};
const bounds=pts=>pts.length?[Math.min(...pts.map(x=>x[0])),Math.min(...pts.map(x=>x[1])),Math.max(...pts.map(x=>x[0]))+1,Math.max(...pts.map(x=>x[1]))+1]:[];
const edge=(name,a,b)=>{if(!a.length||!b.length){checks.push({name,pass:false,reason:'Missing expected native ink',actualPixels:a.length,expectedPixels:b.length});return;}const near=(a,b)=>{const set=new Set(b.map(([x,y])=>`${x},${y}`));return a.every(([x,y])=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(set.has(`${x+dx},${y+dy}`))return true;return false;});};add(name+' bounds px',bounds(a),bounds(b),1);checks.push({name:name+' shape within1px',actualPixels:a.length,expectedPixels:b.length,pass:near(a,b)&&near(b,a)});};
for(const k of ['root','card','image'])add(k+' frame pt',tm[k],sm[k],1/3);
const sbg=pixel(s,900,1050),tbg=pixel(t,900,1050);
for(const [name,rect] of [['title',[20,268,167,20]],['user',[20,292,167,17]]]){const a=mask(t,rect,c=>Math.max(...c.map((x,i)=>Math.abs(x-tbg[i])))>=70),b=mask(s,rect,c=>Math.max(...c.map((x,i)=>Math.abs(x-sbg[i])))>=70);add(name+' ink px',bounds(a),bounds(b),3);}
add('root RGB',tbg,sbg,1);add('card surface RGB',pixel(t,300,939),pixel(s,300,939),1);
const phase=sm.fixture==='blank'?'blank':sm.loadStates?.[0];
if(phase!=='blank'&&(!['loading','completed','failed'].includes(phase)||!(sm.loadStates?.length===(solo?1:2)&&sm.loadStates.every(x=>x===phase))))throw Error('Source actual load state does not prove a consistent scene');
if(phase==='blank'){
 const blue=([r,g,b])=>r<80&&g>130&&b>190;
 for(const [name,rect]of [['cover',[12,150,183,110]],['avatar',[212,150,48,48]]])edge(name+' blank logo',mask(t,rect,blue),mask(s,rect,blue));
}else if(phase==='loading'||phase==='failed'){
 const gray=c=>Math.max(...c)<180&&Math.max(...c)-Math.min(...c)<4;
 for(const [name,rect] of (solo?[['avatar',[221,159,30,30]]]:[['cover',[90.5,190,30,30]],['avatar',[221,159,30,30]]])){
  edge(name+' '+phase+' glyph',mask(t,rect,gray),mask(s,rect,gray));
  const mode=p=>{const counts=new Map();for(const [x,y]of mask(p,rect,gray)){const c=pixel(p,x,y).join(',');counts.set(c,(counts.get(c)||0)+1);}return counts.size?[...counts].sort((a,b)=>b[1]-a[1])[0][0].split(',').map(Number):[];};add(name+' glyph fill RGB',mode(t),mode(s),1);
 }
}else if(phase==='completed'){
 const fixture=PNG.sync.read(fs.readFileSync('.htyf-migration/reference/card-fixture.png'));
 const palette=[['red',pixel(fixture,60,80)],['green',pixel(fixture,180,80)],['blue',pixel(fixture,300,80)]];
 for(const [name,color]of palette){
  // Use actual fixture RGB, never guessed saturated-color thresholds.
  const match=c=>c.every((v,i)=>Math.abs(v-color[i])<=1);
  if(!solo)edge('cover '+name,mask(t,[20,158,167,60],match),mask(s,[20,158,167,60],match));
  edge('avatar '+name,mask(t,[212,150,48,48],match),mask(s,[212,150,48,48],match));
 }
 for(const [x,y]of (solo?[[216,174],[236,174],[256,174]]:[[40,180],[100,180],[165,180]]))add(`decoded color ${x},${y}`,pixel(t,x*3,y*3),pixel(s,x*3,y*3),1);
}
const report={source:sp,target:tp,scene:{fixture:sm.fixture,phase,dark:sm.dark,seed:sm.seed,run:sm.run},checks,passed:checks.every(x=>x.pass),scope:'Controlled native card/avatar state, frames, ink, surface and specified glyph/PNG edges. Not complete raster, native timing/cache/protocol, press feedback or fullH03 acceptance.'};fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,checks:checks.length,scene:report.scene,failures:checks.filter(x=>!x.pass)}));process.exitCode=report.passed?0:1;
