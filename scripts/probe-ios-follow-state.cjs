/* Read-only, device-scoped black-screen feedback loop. Never changes consent or UI. */
const fs = require('node:fs');
const path = require('node:path');
const WebSocket = require('ws');
const deviceName = 'Simple Live HTYF 调试 iOS18';
const label = process.argv[2] || 'current';
if (!/^[a-z0-9-]{1,50}$/.test(label)) throw Error('Invalid label');
const expression = `JSON.stringify((()=>{
const hook=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__,out={version:null,found:false,followRows:null,selectedFilter:null,tags:[],nativeModals:0,managerMounted:false,pickerMounted:false};
for(const [id]of hook.renderers)for(const root of hook.getFiberRoots(id)){const stack=[{f:root.current,inside:false}];while(stack.length){const {f,inside}=stack.pop();if(!f)continue;const t=f.type||f.elementType,n=t?.displayName||t?.name||t?.type?.displayName||t?.type?.name||'';const own=n==='MiniAppModal'&&f.memoizedProps?.appInfo?.appid==='plugin_live';if(own)out.version=f.memoizedProps.appInfo.version;
if(inside&&n==='FollowUserPage'){out.found=true;let state=f.memoizedState;while(state){const v=state.memoizedState;if(Array.isArray(v)&&v.length&&v[0]?.roomId)out.followRows=v.length;if(v&&!Array.isArray(v)&&typeof v==='object'&&typeof v.tag==='string'&&Array.isArray(v.userId))out.selectedFilter={id:v.id,name:v.tag};state=state.next;}if(out.followRows===null)out.followRows=0;}
if(inside&&n==='FollowActions'){const states=[];for(let h=f.memoizedState;h;h=h.next)if(h.queue)states.push(h.memoizedState);const start=states.findIndex((v,i)=>(v===undefined||['menu','import','export'].includes(v))&&typeof states[i+1]==='string'&&typeof states[i+2]==='string'&&typeof states[i+3]==='number'&&typeof states[i+4]==='boolean'&&typeof states[i+5]==='string'&&typeof states[i+6]==='string');if(start<0)out.transfer={observed:false};else{const [mode,text,snapshot,height,busy,error,notice]=states.slice(start,start+7);out.transfer={observed:true,mode:mode||null,textCharacters:text.length,textIsInvalidFixture:text==='not-json',textIsSyntheticFixture:text.includes('HTYF导入验收'),snapshotCharacters:snapshot.length,error:error.includes('bookmark://')?'无法读取所选文件（安全作用域书签）':error,notice,busy,inputHeight:height};}}
if(inside&&n==='InTreeDialog'&&f.memoizedProps?.visible&&['从文本导入','导出为文本'].includes(f.memoizedProps.title))out.textDialog={title:f.memoizedProps.title,width:f.memoizedProps.width};
if(inside&&n==='FollowTransferField'){out.textField={height:f.memoizedProps.height,viewportHeight:Math.max(0,f.memoizedProps.height-32),editable:f.memoizedProps.editable,focused:null};for(let h=f.memoizedState;h;h=h.next)if(h.queue&&typeof h.memoizedState==='boolean'){out.textField.focused=h.memoizedState;break;}}
if(inside&&n==='FollowTagManager'){out.managerMounted=true;out.tags=(f.memoizedProps.tags||[]).map(tag=>({id:tag.id,testName:/^HTYF(?:导入)?验收/.test(tag.tag)?tag.tag:null,members:tag.userId.length,order:tag.order}));}
if(inside&&n==='FollowTagPicker')out.pickerMounted=true;
if(inside&&/RCTModalHostView|RNCModalHostView/.test(n))out.nativeModals++;
if(f.child)stack.push({f:f.child,inside:inside||own});if(f.sibling)stack.push({f:f.sibling,inside});}}
return out;
})())`;

(async () => {
  const response = await fetch('http://127.0.0.1:8081/json/list', { signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error(`Inspector list HTTP ${response.status}`);
  const target = (await response.json()).find(value => value.deviceName === deviceName && value.appId === 'com.dagouzhi.app.hongtangyun.ios.pro');
  if (!target) throw new Error('Dedicated Simple Live inspector is not live');
  const result = await new Promise((resolve, reject) => {
    const socket = new WebSocket(target.webSocketDebuggerUrl, { origin: 'http://127.0.0.1:8081' });
    const timer = setTimeout(() => { socket.close(); reject(new Error('Inspector response timeout')); }, 5000);
    socket.on('open', () => socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } })));
    socket.on('message', raw => {
      const message = JSON.parse(raw);
      if (message.id !== 1) return;
      clearTimeout(timer); socket.close();
      if (message.error || message.result?.exceptionDetails) reject(new Error('Runtime probe failed'));
      else resolve(JSON.parse(message.result.result.value));
    });
    socket.on('error', reject);
  });
  const output = path.resolve(__dirname, '../.htyf-migration/follow-state-'+label+'.json');
  fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
  if (process.argv.includes('--closed') ? result.found || result.managerMounted || result.pickerMounted : !result.found) process.exitCode = 1;
})().catch(error => { console.error(error.message); process.exitCode = 2; });
