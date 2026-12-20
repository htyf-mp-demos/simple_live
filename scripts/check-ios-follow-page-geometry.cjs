/* Analyze unedited native screenshots against the original at the same viewport. */
const fs=require('node:fs'),crypto=require('node:crypto'),{PNG}=require('pngjs');
const [label,kind,file]=process.argv.slice(2);
if(!/^[a-z0-9-]{1,50}$/.test(label)||!['empty','row'].includes(kind)||!file?.startsWith('.htyf-migration/evidence/target/'))throw Error('Expected label, empty|row, owned target PNG');
const original='.htyf-migration/evidence/source/ios18-original-follow-'+(kind==='empty'?'empty-selected':'synthetic-row')+'-1.11.7.png';
const bytes=p=>fs.readFileSync(p),a=bytes(original),b=bytes(file),source=PNG.sync.read(a),target=PNG.sync.read(b);
for(const p of [source,target])if(p.width!==1206||p.height!==2622)throw Error('Expected 402x874 native 3x screenshots');
const point=(p,x,y)=>{const i=(y*p.width+x)*4;return [p.data[i],p.data[i+1],p.data[i+2]]};
const background=[247,249,255];
function bounds(p,area,predicate){let left=Infinity,top=Infinity,right=-1,bottom=-1,count=0;for(let y=area[1]*3;y<area[3]*3;y++)for(let x=area[0]*3;x<area[2]*3;x++)if(predicate(point(p,x,y))){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);count++}if(!count)return null;return {x:left/3,y:top/3,width:(right-left+1)/3,height:(bottom-top+1)/3};}
const different=c=>c.some((v,i)=>Math.abs(v-background[i])>8),dark=c=>c.every(v=>v<80),pink=c=>c[0]>190&&c[1]<150&&c[2]>90,white=c=>c.every(v=>v>253);
const regions=kind==='empty'?{
  allChip:{area:[0,117,69,150],predicate:different},
  liveChip:{area:[70,117,147,150],predicate:different},
  offlineChip:{area:[148,117,230,150],predicate:different},
  emptyAnimation:{area:[100,300,302,550],predicate:different},
  emptyLabel:{area:[100,550,302,610],predicate:different},
}:{
  avatar:{area:[10,150,70,230],predicate:white},
  name:{area:[80,158,202,190],predicate:dark},
  siteLogo:{area:[78,180,103,220],predicate:pink},
};
const compared={};let pass=true;
for(const [name,{area,predicate}]of Object.entries(regions)){const reference=bounds(source,area,predicate),actual=bounds(target,area,predicate);const match=!!reference&&!!actual&&['x','y','width','height'].every(k=>Math.abs(actual[k]-reference[k])<=1);compared[name]={reference,actual,pass:match};pass&&=match}
const result={pass,version:JSON.parse(fs.readFileSync('dist-ios/app.json')).version,scope:kind==='empty'?'Selected-All chips and final empty-state bounds, dedicated blue/light portrait only':'Synthetic short-name row avatar/name/site-logo bounds only; state badge and all other row states are outside this comparison',tolerancePoints:1,source:original,target:file,compared,sourceSHA256:crypto.createHash('sha256').update(a).digest('hex'),targetSHA256:crypto.createHash('sha256').update(b).digest('hex'),checkedAt:new Date().toISOString()};
fs.writeFileSync('.htyf-migration/follow-page-'+label+'-'+kind+'-geometry.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));if(!pass)process.exitCode=1;
