/* Device-scoped timer observation. Preserves callback behavior and never changes UI. */
const fs = require('node:fs');
const path = require('node:path');
const WebSocket = require('ws');
const deviceName = 'Simple Live HTYF 调试 iOS18';
const label=process.argv[2]||'current',mode=process.argv[3]||'read';
if(!/^[a-z0-9-]{1,50}$/.test(label)||!['observe','read','clear'].includes(mode))throw Error('Invalid arguments');
const expression = `JSON.stringify((()=>{
const mode=${JSON.stringify(mode)},hook=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__;let own=0,sandbox;
for(const [id]of hook.renderers)for(const root of hook.getFiberRoots(id)){const stack=[root.current];while(stack.length){const f=stack.pop();if(!f)continue;const t=f.type||f.elementType,n=t?.displayName||t?.name||'';if(n==='MPCore'&&f.memoizedProps?.data?.appid==='plugin_live')sandbox=f.memoizedProps.sandbox;if(n==='MiniAppModal'&&f.memoizedProps?.appInfo?.appid==='plugin_live')own++;if(f.child)stack.push(f.child);if(f.sibling)stack.push(f.sibling);}}
if(mode==='observe'){
 if(own!==1||!sandbox)throw Error('Dedicated sandbox missing or ambiguous');
 if(!globalThis.__simpleLiveFollowTimerTrace){
 const context=sandbox.globalContext;
 const state={sandbox,context,set:context.setInterval,clear:context.clearInterval,events:[]};
 state.wrappedSet=function(callback,delay,...args){
  if(delay!==60000)return state.set(callback,delay,...args);
  const event={delayMs:delay,fired:0,active:true,startedAt:Date.now()};
  const timer=state.set(function(...values){event.fired++;event.lastFiredAt=Date.now();return callback(...values);},delay,...args);
  state.events.push({timer,event});return timer;
 };
 state.wrappedClear=function(timer){for(const entry of state.events)if(entry.timer===timer)entry.event.active=false;return state.clear(timer);};
 context.setInterval=state.wrappedSet;context.clearInterval=state.wrappedClear;globalThis.__simpleLiveFollowTimerTrace=state;
 }}
const state=globalThis.__simpleLiveFollowTimerTrace,out={miniappMounted:own===1,observed:!!state,events:state?.events.map(x=>({...x.event,active:x.event.active&&(state.sandbox.__intervalIds__?.has(x.timer)??true),owned:state.sandbox.__intervalIds__?.has(x.timer)??false}))||[],sandboxIntervals:state?.sandbox.__intervalIds__?.size??null,wrapperStillInstalled:state?.context.setInterval===state?.wrappedSet,contextIsGlobal:state?.sandbox.globalContext===globalThis,contextSharesSet:state?.sandbox.globalContext?.setInterval===globalThis.setInterval};
if(mode==='clear'&&state){if(state.context.setInterval===state.wrappedSet)state.context.setInterval=state.set;if(state.context.clearInterval===state.wrappedClear)state.context.clearInterval=state.clear;delete globalThis.__simpleLiveFollowTimerTrace;out.observerRemoved=true;}
return out;
})())`;
new Function(expression);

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
  const output = path.resolve(__dirname, '../.htyf-migration/follow-timer-'+label+'.json');
  fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
  if (mode !== 'clear' && !result.observed) process.exitCode = 1;
})().catch(error => { console.error(error.message); process.exitCode = 2; });
