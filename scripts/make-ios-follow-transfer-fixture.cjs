/* Read-only, device-scoped black-screen feedback loop. Never changes consent or UI. */
const fs = require('node:fs');
const path = require('node:path');
const WebSocket = require('ws');
const deviceName = 'Simple Live HTYF 调试 iOS18';
const expression = `JSON.stringify((()=>{
const hook=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__;let version,room;
for(const [id]of hook.renderers)for(const root of hook.getFiberRoots(id)){const stack=[{f:root.current,inside:false}];while(stack.length){const {f,inside}=stack.pop();if(!f)continue;const t=f.type||f.elementType,n=t?.displayName||t?.name||t?.type?.name||'';const own=n==='MiniAppModal'&&f.memoizedProps?.appInfo?.appid==='plugin_live';if(own)version=f.memoizedProps.appInfo.version;if(inside&&n==='LiveRoomCard'&&f.memoizedProps.site?.id==='bilibili'&&!room){const item=f.memoizedProps.item;if(item?.roomId)room={siteId:'bilibili',id:'bilibili_'+String(item.roomId),roomId:String(item.roomId),userName:'HTYF导入验收',face:'',addTime:'2026-10-29 00:00:00.123456',tag:'HTYF导入验收标签'};}if(f.child)stack.push({f:f.child,inside:inside||own});if(f.sibling)stack.push({f:f.sibling,inside});}}
if(!room)throw Error('Public Bilibili card not available');return {version,fixture:[room]};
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
  if(result.version!=='1.0.92'||!result.fixture?.length)throw Error('Unexpected fixture source');
  fs.mkdirSync(path.resolve(__dirname,'../.htyf-migration/fixtures'),{recursive:true});
  fs.writeFileSync(path.resolve(__dirname,'../.htyf-migration/fixtures/follow-transfer.json'),JSON.stringify(result.fixture));
  console.log(JSON.stringify({version:result.version,rows:result.fixture.length,id:result.fixture[0].id,syntheticName:true}));

})().catch(error => { console.error(error.message); process.exitCode = 2; });
