/* Declared native settings gate, one pair at 402x874@3. Spatial masks retain
 * the existing1px criterion; a partial result never accepts T07 or all UI. */
const fs=require('fs'),{PNG}=require('pngjs');
const [sourcePrefix,targetPath,reportPath]=process.argv.slice(2);
if(!reportPath||fs.existsSync(reportPath))throw Error('Fresh output required');
const meta=JSON.parse(fs.readFileSync(sourcePrefix+'.json')),s=PNG.sync.read(fs.readFileSync(sourcePrefix+'.png')),t=PNG.sync.read(fs.readFileSync(targetPath));
if(meta.ratio!==3||s.width!==1206||s.height!==2622||s.width!==t.width||s.height!==t.height)throw Error('Declared viewport only');
const pixel=(p,x,y)=>Array.from(p.data.subarray((Math.round(y)*p.width+Math.round(x))*4,(Math.round(y)*p.width+Math.round(x))*4+3));
const hex=x=>[parseInt(x.slice(1,3),16),parseInt(x.slice(3,5),16),parseInt(x.slice(5,7),16)];
const gray=hex('#9e9e9e'),text=meta.dark?hex('#e6e0e9'):hex('#181c20');
const bg=pixel(s,300,600),card=pixel(s,60,420),primary=pixel(s,103,474);
const bbox=points=>points.length?points.reduce((r,[x,y])=>[Math.min(r[0],x),Math.min(r[1],y),Math.max(r[2],x),Math.max(r[3],y)],[Infinity,Infinity,-Infinity,-Infinity]):null;
function mask(p,rect,foreground,background){const out=[];const delta=foreground.map((n,i)=>n-background[i]),norm=delta.reduce((a,n)=>a+n*n,0);for(let y=Math.floor(rect[1]*3);y<Math.ceil((rect[1]+rect[3])*3);y++)for(let x=Math.floor(rect[0]*3);x<Math.ceil((rect[0]+rect[2])*3);x++){const rgb=pixel(p,x,y),alpha=rgb.reduce((a,n,i)=>a+(n-background[i])*delta[i],0)/norm;const error=Math.max(...rgb.map((n,i)=>Math.abs(n-(background[i]+alpha*delta[i]))));if(alpha>=.3&&alpha<=1.05&&error<4)out.push([x,y]);}return out;}
function outside(a,b){const keys=new Set(b.map(([x,y])=>y*s.width+x));return a.filter(([x,y])=>{for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(keys.has((y+dy)*s.width+x+dx))return false;return true;}).length;}
const checks=[];
function raster(name,r,fg,background){const a=mask(s,r,fg,background),b=mask(t,r,fg,background),ab=outside(a,b),ba=outside(b,a);checks.push({name,sourceBounds:bbox(a),targetBounds:bbox(b),sourcePixels:a.length,targetPixels:b.length,sourceOutside1px:ab,targetOutside1px:ba,pass:a.length>0&&b.length>0&&!ab&&!ba});}
function sample(name,x,y){const a=pixel(s,x*3,y*3),b=pixel(t,x*3,y*3);checks.push({name,source:a,target:b,pass:a.every((n,i)=>n===b[i])});}
if(meta.name.startsWith('sheet-')){
 const sheet=meta.elements.find(e=>e.type==='BottomSheet');if(!sheet)throw Error('Missing original bottom sheet');const sy=sheet.rect[1],fill=pixel(s,300,1350),handle=pixel(s,603,1323);
 sample('sheet surface',100,450);sample('sheet top center',201,420);sample('barrier over card',100,150);sample('barrier over page',100,220);
 raster('drag handle',[183,437,36,8],handle,fill);
 for(const e of meta.elements.filter(e=>e.type==='RichText'&&e.rect[1]>=sy+48&&e.rect[1]+e.rect[3]<=874&&['gpu','gpu-next','xv (X11 only)','x11 (X11 only)','vdpau (X11 only)','direct3d (Windows only)','sdl'].includes(e.label))){const [x,y,w,h]=e.rect,c=e.textStyle.color>>>0;raster('choice '+e.label,[x-1,y-1,w+2,h+2],[c>>>16&255,c>>>8&255,c&255],fill);raster('radio '+e.label,[25,y-1,22,22],handle,fill);}
 const report={scope:'Dark video driver sheet settled UIView subtree at402x874@3;7 visible unselected rows, handle/barrier/surface; no open/close/drag/selection acceptance',sourcePrefix,targetPath,checks,passed:checks.every(c=>c.pass)};fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({checks:checks.length,passed:report.passed,failed:checks.filter(c=>!c.pass)}));process.exit(report.passed?0:1);
}
// Boundaries: compare the actual paint around every settings card, excluding
// text and the source Material border's1px antialiasing fringe.
for(const [name,r] of [['config',[12,130,378,56]],['drivers',[12,289,378,203]],['logToggle',[12,548,378,72]],['logFiles',[12,668,378,300]]]){
 const [x,y,w,h]=r;const points=[[x+10,y+5],[x+2,y+10],[x+w-3,y+10],[x+10,Math.min(y+h-3,873)]];points.forEach(([px,py],i)=>sample(`${name} card fill ${i}`,px,py));
 const segments=[[x+8,y-1,x+w-8,y+1],[x-1,y+8,x+1,Math.min(y+h-8,873)],[x+w-1,y+8,x+w+1,Math.min(y+h-8,873)]];
 const mismatches=[];for(const [l,top,right,bottom] of segments)for(let py=Math.floor(top*3);py<=Math.floor(bottom*3);py++)for(let px=Math.floor(l*3);px<=Math.floor(right*3);px++){const a=pixel(s,px,py),b=pixel(t,px,py);if(Math.max(...a.map((n,i)=>Math.abs(n-b[i])))>35)mismatches.push([px,py]);}
 checks.push({name:`${name} card edge strip`,mismatchingPixels:mismatches.length,pass:mismatches.length===0});
}
const rich=meta.elements.filter(e=>e.type==='RichText');
for(const label of ['导出配置','导入配置','重置配置','播放器高级设置','自定义输出驱动与硬件加速','视频输出驱动(--vo)','音频输出驱动(--ao)','硬件解码器(--hwdec)','libmpv','audiounit (iOS only)','auto','日志记录','开启日志记录','日志列表','清空日志']){
 const e=rich.find(e=>e.label===label);if(!e)throw Error('Missing source '+label);
 const [x,y,w,h]=e.rect;const color=e.textStyle.color>>>0;const fg=[color>>>16&255,color>>>8&255,color&255];const background=pixel(s,(x+Math.min(w/2,5))*3,(y-2)*3);
 // Card versus page backgrounds are explicit because the source Text rect may
 // fill blank width. No pixel adjustment or alignment search is permitted.
 const isPage=['播放器高级设置','日志记录','日志列表','清空日志'].includes(label);
 raster(label,[x-1,y-1,w+2,h+2],fg,isPage?bg:card);
}
const subtitle=rich.find(e=>e.label==='开启后将记录调试日志，可以将日志文件提供给开发者用于排查问题');
if(subtitle)raster('log subtitle',[27,579,280,34],gray,card);
raster('warning line1',[23,241,356,18],gray,bg);
raster('warning line2 preface',[23,258,188,20],gray,bg);
raster('MPV inline widget link',[211,257,66,22],hex('#2196f3'),bg);
raster('MPV inherited underline',[211,271.5,66,4],text,bg);
for(const e of meta.elements.filter(e=>e.type==='Icon')){
 const [x,y,w,h]=e.rect;if(y<140||y>850)continue;const c=e.color>>>0,fg=[c>>>16&255,c>>>8&255,c&255],isPage=e.code===0xe169;
 raster(`icon U+${e.code.toString(16)} @${x},${y}`,[x-1,y-1,w+2,h+2],fg,isPage?bg:card);
}
for(const e of meta.elements.filter(e=>e.type==='Switch')){
 const [x,y]=e.rect;const offTrack=pixel(s,(x+30)*3,(y+5)*3),thumb=pixel(s,(x+(e.value?40:20))*3,(y+20)*3);
 raster(`switch ${y} track`,[x+3,y+3,54,34],offTrack,card);
 raster(`switch ${y} thumb`,[x+3,y+3,54,34],thumb,offTrack);
}
for(const label of ['2026-10-30 01-59-20.log','123 B']){const e=rich.find(e=>e.label===label);if(e){const [x,y,w,h]=e.rect;const c=e.textStyle.color>>>0;raster(label,[x-1,y-1,w+2,h+2],[c>>>16&255,c>>>8&255,c&255],card);}}
const report={scope:'Declared native settings body regions, original source vs actual RN presenter; no header/status/capsule, animation or complete T07 acceptance',sourcePrefix,targetPath,case:meta.name,checks,passed:checks.every(c=>c.pass)};
fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({checks:checks.length,passed:report.passed,failed:checks.filter(c=>!c.pass).map(c=>({name:c.name,source:c.sourceBounds,target:c.targetBounds,a:c.sourceOutside1px,b:c.targetOutside1px,mismatches:c.mismatchingPixels}))}));process.exitCode=report.passed?0:1;
