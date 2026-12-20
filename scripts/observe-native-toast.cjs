// Read-only observation of this miniapp's own React tree. No UI handlers,
// preferences, host/other-app values, or original Flutter debug service.
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const WebSocket = require('ws');
const output = process.argv[2];
if (!output || fs.existsSync(output)) throw Error('Choose a fresh report path');
const expression = `JSON.stringify((()=>{
 const result={toasts:[],dialogs:[]};const hook=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__;
 if(!hook?.getFiberRoots)return {...result,error:'inspector unavailable'};
 for(const [id] of hook.renderers)for(const root of hook.getFiberRoots(id)){
  const stack=[{fiber:root.current,inside:false}];let count=0;
  while(stack.length&&count++<15000){const {fiber:f,inside}=stack.pop();if(!f)continue;
   const t=f.type||f.elementType;const n=t?.displayName||t?.name||t?.type?.displayName||t?.type?.name||'';
   const own=inside||(/MiniAppModal/.test(n)&&f.memoizedProps?.appInfo?.appid==='plugin_live');
   if(own&&n==='SourceToastSurface')result.toasts.push({key:f.key,message:f.memoizedProps.message,opacity:f.memoizedProps.opacity,dark:f.memoizedProps.dark});
   if(own&&n==='InTreeDialog'&&f.memoizedProps?.visible)result.dialogs.push({visible:true});
   if(f.child)stack.push({fiber:f.child,inside:own});if(f.sibling)stack.push({fiber:f.sibling,inside});
  }
 }return result;
})())`;
(async () => {
  const targets = await (await fetch('http://127.0.0.1:8081/json/list')).json();
  const target = targets.find(t => t.deviceName === 'Simple Live HTYF 调试 iOS18' && t.appId === 'com.dagouzhi.app.hongtangyun.ios.pro');
  if (!target) throw Error('Dedicated target inspector not found');
  const report = { scope: 'Own miniapp read-only Toast state; native screenshot; no synthesized actions', frames: [], screenshots: [] };
  const started = Date.now(); let firstSeen, previous, busy = false, id = 0;
  const socket = new WebSocket(target.webSocketDebuggerUrl, { origin: 'http://127.0.0.1:8081' });
  const write = () => fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  const interval = setInterval(() => {
    if (Date.now() - started > 90000 || (firstSeen && Date.now() - firstSeen > 6000)) {
      clearInterval(interval); report.finished = true; write(); socket.close(); return;
    }
    if (socket.readyState !== WebSocket.OPEN || busy) return;
    busy = true; socket.send(JSON.stringify({ id: ++id, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
  }, 80);
  socket.on('message', raw => {
    const m = JSON.parse(raw); if (!m.id) return; busy = false;
    if (m.error || m.result?.exceptionDetails) { report.error = 'Read-only query failed'; write(); return; }
    const state = JSON.parse(m.result.result.value);
    const serialized = JSON.stringify(state);
    if (serialized !== previous) { report.frames.push({ at: Date.now() - started, ...state }); previous = serialized; write(); }
    const toast = state.toasts.find(t => t.opacity >= 0.999);
    if (state.toasts.length && !firstSeen) firstSeen = Date.now();
    if (toast && !report.screenshots.length) {
      const png = path.resolve(output.replace(/\.json$/, '.png'));
      cp.execFileSync('xcrun', ['simctl', 'io', '4D0D795C-3C06-4265-B9C1-B7A836CAE851', 'screenshot', png], { stdio: 'ignore', timeout: 5000 });
      report.screenshots.push({ png, message: toast.message, requestedAtOpacity: toast.opacity }); write();
    }
  });
  socket.on('error', error => { clearInterval(interval); report.error = error.message; write(); process.exitCode = 1; });
})().catch(error => { console.error(error.message); process.exitCode = 1; });
