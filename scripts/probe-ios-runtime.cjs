/* Read-only, device-scoped black-screen feedback loop. Never changes consent or UI. */
const fs = require('node:fs');
const path = require('node:path');
const WebSocket = require('ws');
const deviceName = 'Simple Live HTYF 调试 iOS18';
const expression = `JSON.stringify((()=>{
  const hook=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__;
  const result={device:${JSON.stringify(deviceName)},miniAppFound:false,runtimeMounted:false,businessMounted:false,tipMounted:false,mountedVLCNodes:0,ownedRoomProbeGlobals:Object.keys(globalThis).filter(key=>key.startsWith('__HTYF_ANONYMOUS_ROOM_PROBE_')).length};
  if(!hook?.getFiberRoots)return {...result,error:'React inspector unavailable'};
  for(const [id] of hook.renderers)for(const root of hook.getFiberRoots(id)){
    const pending=[{fiber:root.current,inside:false}];let count=0;
    while(pending.length&&count++<15000){
      const {fiber:f,inside}=pending.pop();if(!f)continue;
      const type=f.type||f.elementType;const name=type?.displayName||type?.name||type?.type?.displayName||type?.type?.name||'';
      const isMini=/MiniAppModal/.test(name)&&f.memoizedProps?.appInfo?.appid==='plugin_live';
      if(isMini){result.miniAppFound=true;result.version=f.memoizedProps.appInfo.version;}
      if(/TipModal/.test(name))result.tipMounted=true;
      if(inside&&/RuntimeView/.test(name))result.runtimeMounted=true;
      if(inside&&/Application|HomePage|StatementDialog/.test(name))result.businessMounted=true;
      if(inside&&/VLCPlayer/.test(name))result.mountedVLCNodes++;
      if(f.child)pending.push({fiber:f.child,inside:inside||isMini});
      if(f.sibling)pending.push({fiber:f.sibling,inside});
    }
  }
  return result;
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
  const output = path.resolve(__dirname, '../.htyf-migration/runtime-probe.json');
  fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
  if (!result.runtimeMounted || !result.businessMounted) process.exitCode = 1;
})().catch(error => { console.error(error.message); process.exitCode = 2; });
