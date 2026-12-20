// Reject UIKit application-switch presentation frames. Settled background
// values come from the executed original AppStyle theme/native references.
const fs=require('fs'),crypto=require('crypto'),{PNG}=require('pngjs');
const [path,dark,actor,id]=process.argv.slice(2),p=PNG.sync.read(fs.readFileSync(path));
const expected=dark==='true'?[20,18,24]:[247,249,255];
if(p.width!==1206||p.height!==2622)throw Error('Wrong owned-device viewport');
const points=[[0,400],[401,400],[200,450],[300,400],[12,450]];
const samples=points.map(([x,y])=>{const k=(y*3*p.width+x*3)*4;return [...p.data.subarray(k,k+3)];});
const bgPass=samples.every(c=>c.every((x,i)=>Math.abs(x-expected[i])<=1));
let witnessPass=true;
if(actor){
 const codes=[Number(id)&255,actor==='source'?0xa5:0x5a];
 for(let row=0;row<2;row++)for(let bit=0;bit<8;bit++){
  const x=(302+bit*4)*3,y=(442+row*4)*3,k=(y*p.width+x)*4;
  const value=(codes[row]&(1<<bit))!==0?255:0;
  if([...p.data.subarray(k,k+3)].some(v=>Math.abs(v-value)>1))witnessPass=false;
 }
}
const pass=bgPass&&witnessPass;
const h=crypto.createHash('sha256');for(const [x,y,w,hh]of [[36,450,549,501],[636,450,144,144],[900,1320,96,24]])for(let row=y;row<y+hh;row++)h.update(p.data.subarray((row*p.width+x)*4,(row*p.width+x+w)*4));
console.log(JSON.stringify({pass,bgPass,witnessPass,samples,expected,rasterSHA256:h.digest('hex')}));process.exitCode=pass?0:2;
