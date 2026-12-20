/* Read-only expanded-ink comparison. Retains the11 card/image gates and adds
 * the source colored lower-corner edge at the same1physical-pixel convention.
 * The bottom7pt contains no image/text/gradient, so this gate doesn't tighten
 * font raster tolerance or confuse glyphs with the dark pressed background.
 */
const fs=require('node:fs'),cp=require('node:child_process'),{PNG}=require('pngjs');
const [source,target,output]=process.argv.slice(2);if(!output)throw Error('source target output required');
if(fs.existsSync(output))throw Error('Preserve earlier comparison evidence');
const base=output.replace(/\.json$/,'-base.json');
const result=cp.spawnSync(process.execPath,['scripts/check-ios-native-image-state.cjs',source,target,source.replace(/\.png$/,'.json'),target.replace(/\.png$/,'.json'),base],{encoding:'utf8'});
if(!fs.existsSync(base))throw Error(result.stdout+result.stderr);
const report=JSON.parse(fs.readFileSync(base,'utf8')),s=PNG.sync.read(fs.readFileSync(source)),t=PNG.sync.read(fs.readFileSync(target));
const ref=JSON.parse(fs.readFileSync('.htyf-migration/flutter-ink-well-reference.json','utf8'));
const color=ref.cases[(report.scene.dark?'dark':'light')+'-hold-confirm'].heldSurfaceRGBA.slice(0,3);
const mask=p=>{const rows=[];for(let y=310*3;y<317*3;y++)for(let x=12*3;x<195*3;x++){const i=(y*p.width+x)*4;if(color.every((c,k)=>Math.abs(p.data[i+k]-c)<=1))rows.push([x,y]);}return rows;};
const a=mask(t),b=mask(s);
const nearby=(one,other)=>{const set=new Set(other.map(([x,y])=>`${x},${y}`));return one.every(([x,y])=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(set.has(`${x+dx},${y+dy}`))return true;return false;});};
report.checks.push({name:'Expanded pressed lower-corner color edge within1px',actualPixels:a.length,expectedPixels:b.length,pass:a.length>0&&b.length>0&&nearby(a,b)&&nearby(b,a)});
report.passed=report.checks.every(check=>check.pass);
report.scope='Native expanded pressed shared card/frame/ink/surface/logo and lower rounded edge. Not intermediate curve raster, every pointer/keyboard/cancel mode, full pages or performance.';
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,checks:report.checks.length,failures:report.checks.filter(row=>!row.pass)}));process.exitCode=report.passed?0:1;
