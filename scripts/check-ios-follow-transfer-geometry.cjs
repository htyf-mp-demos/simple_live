/* Native screenshot analysis only; no UI actions or image edits. */
const fs=require('node:fs'),crypto=require('node:crypto');
const {PNG}=require('pngjs');
const label=process.argv[2],file=process.argv[3];
if(!label||!/^[a-z0-9-]{1,50}$/.test(label)||!file?.startsWith('.htyf-migration/evidence/target/'))throw Error('Expected label and owned target screenshot');
const source='.htyf-migration/evidence/source/ios18-original-follow-import-1.11.7.png';
const bytes=path=>fs.readFileSync(path),hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const original=bytes(source),target=bytes(file),a=PNG.sync.read(original),b=PNG.sync.read(target);
if(a.width!==1206||a.height!==2622||b.width!==a.width||b.height!==a.height)throw Error('Expected dedicated 402x874 3x screenshots');
const pixel=(p,x,y)=>Array.from(p.data.subarray((y*p.width+x)*4,(y*p.width+x)*4+3));
const color=pixel(a,603,900);
function bounds(p){let left=p.width,top=p.height,right=-1,bottom=-1,count=0;for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++){const i=(y*p.width+x)*4;if(p.data[i]===color[0]&&p.data[i+1]===color[1]&&p.data[i+2]===color[2]){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);count++;}}if(count<10000)throw Error('Source-colored dialog missing');return {pixels:[left,top,right+1,bottom+1],points:{x:left/3,y:top/3,width:(right+1-left)/3,height:(bottom+1-top)/3},fillPixels:count};}
const reference=bounds(a),actual=bounds(b),pass=reference.pixels.every((value,index)=>Math.abs(actual.pixels[index]-value)<=1);
const out={pass,scope:'Dedicated iOS18.5 / 402x874 / original light-blue theme, empty keyboard-hidden import dialog only',reference:reference.points,actual:actual.points,fillRGB:color,tolerancePixels:1,source,sourceSHA256:hash(original),target:file,targetSHA256:hash(target),checkedAt:new Date().toISOString()};
fs.writeFileSync('.htyf-migration/follow-transfer-'+label+'-geometry.json',JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));if(!pass)process.exitCode=1;
