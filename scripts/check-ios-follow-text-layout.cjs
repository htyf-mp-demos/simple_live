/* Measure unedited native input screenshots. This gate is rectangles, not full text pixels. */
const fs=require('node:fs'),crypto=require('node:crypto'),{PNG}=require('pngjs');
const [label,kind,file]=process.argv.slice(2);
if(!/^[a-z0-9-]{1,50}$/.test(label)||!['empty','export','pastedImport'].includes(kind)||!file?.startsWith('.htyf-migration/evidence/target/'))throw Error('Expected label, reference kind and owned target screenshot');
const reference=JSON.parse(fs.readFileSync('.htyf-migration/follow-long-text-source-geometry.json'))[kind],bytes=fs.readFileSync(file),p=PNG.sync.read(bytes);
if(p.width!==1206||p.height!==2622)throw Error('Expected dedicated402x874 native3x screenshot');
function bounds(color,area){let l=Infinity,t=Infinity,r=-1,b=-1,count=0;for(let y=area[1];y<area[3];y++)for(let x=area[0];x<area[2];x++){const i=(y*p.width+x)*4;if(color(p.data[i],p.data[i+1],p.data[i+2])){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);count++}}if(!count)throw Error('Expected source-colored dialog/border missing');return {x:l/3,y:t/3,width:(r-l+1)/3,height:(b-t+1)/3};}
const dialog=bounds((r,g,b)=>r===230&&g===232&&b===238,[0,0,p.width,p.height]);
const area=[(dialog.x+20)*3,(dialog.y+65)*3,(dialog.x+dialog.width-20)*3,(dialog.y+dialog.height-70)*3].map(Math.round),histogram=new Map();
for(let y=area[1];y<area[3];y++)for(let x=area[0];x<area[2];x++){const i=(y*p.width+x)*4,c=[p.data[i],p.data[i+1],p.data[i+2]];if(c[0]>=100&&c[0]<=160&&Math.max(...c)-Math.min(...c)<=18){const k=c.join(',');histogram.set(k,(histogram.get(k)||0)+1)}}
if(!histogram.size)throw Error('Expected unfocused gray border');
const stroke=[...histogram].sort((a,b)=>b[1]-a[1])[0][0].split(',').map(Number),field=bounds((r,g,b)=>r===stroke[0]&&g===stroke[1]&&b===stroke[2],area);
const matches=(a,b)=>['x','y','width','height'].every(k=>Math.abs(a[k]-b[k])<=1/3+1e-8);
const result={rectanglesPass:matches(dialog,reference.dialog)&&matches(field,reference.field),scope:'Unfocused blue/light dedicated iOS dialog+field rectangles only; full text and all other states remain unaccepted',reference:{dialog:reference.dialog,field:reference.field},actual:{dialog,field},strokeRGB:stroke,tolerancePoints:1/3,fullPixelParity:false,source:reference.file,target:file,targetSHA256:crypto.createHash('sha256').update(bytes).digest('hex'),checkedAt:new Date().toISOString()};
if(kind==='empty'){const ink=bounds((r,g,b)=>r<170&&g<170&&b<170,[(field.x+5)*3,(field.y+7)*3,(field.x+field.width-5)*3,(field.y+67)*3].map(Math.round));result.placeholder={actual:ink,source:JSON.parse(fs.readFileSync('.htyf-migration/follow-input-placeholder-before-96.json')).source,widthParity:'pending'};}
fs.writeFileSync('.htyf-migration/follow-text-'+label+'-'+kind+'-geometry.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));if(!result.rectanglesPass)process.exitCode=1;
