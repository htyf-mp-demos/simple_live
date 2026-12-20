// Measured original source held surface, not a guessed blend or widened gate.
const fs=require('node:fs'),{PNG}=require('pngjs');
const [file,actor,id,dark]=process.argv.slice(2),p=PNG.sync.read(fs.readFileSync(file));
const pixel=(x,y)=>[...p.data.subarray(((y*3)*p.width+x*3)*4,((y*3)*p.width+x*3)*4+3)];
const reference=JSON.parse(fs.readFileSync('.htyf-migration/flutter-ink-well-reference.json','utf8'));
const expected=reference.cases[(dark==='true'?'dark':'light')+'-hold-confirm'].heldSurfaceRGBA.slice(0,3);
const samples=[[50,313],[100,313],[160,313]].map(([x,y])=>pixel(x,y));
let witness=true;
for(const [row,code]of [[0,Number(id)&255],[1,actor==='source'?0xa5:0x5a]])for(let bit=0;bit<8;bit++){
 const value=(code&(1<<bit))!==0?255:0;
 if(pixel(302+bit*4,442+row*4).some(x=>Math.abs(x-value)>1))witness=false;
}
const pass=p.width===1206&&p.height===2622&&witness&&samples.every(sample=>sample.every((x,i)=>Math.abs(x-expected[i])<=1));
console.log(JSON.stringify({pass,witness,samples,expected,tolerance:1}));process.exitCode=pass?0:2;
