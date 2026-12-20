/* Device-scoped playback identity probe. No UI actions or business state changes. */
const fs = require('node:fs');
const crypto = require('node:crypto');
const WebSocket = require('ws');
const label = process.argv[2] || 'current';
const expectedPlayers = process.argv.includes('--idle') ? 0 : 1;
const clearIdentities = process.argv.includes('--clear-identities');
if (!/^[a-z0-9-]{1,50}$/.test(label)) throw Error('Invalid evidence label');
const expression = `JSON.stringify((()=>{
 const hook=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__;
 // Weak identities only: debug bookkeeping does not retain players or alter their props.
 const ids=globalThis.__simpleLivePlayerIdentities ||= {map:new WeakMap(),next:1};
 const identity=value=>{if(!value||typeof value!=='object')return null;if(!ids.map.has(value))ids.map.set(value,ids.next++);return ids.map.get(value)};
 const result={players:[]};
 const style=s=>Array.isArray(s)?Object.assign({},...s.map(style)):s&&typeof s==='object'?s:{};
 for(const [id]of hook.renderers)for(const root of hook.getFiberRoots(id)){
  const pending=[{f:root.current,inside:false,frame:false,surface:false}];
  while(pending.length){const {f,inside,frame,surface}=pending.pop();if(!f)continue;
   const type=f.type||f.elementType,name=typeof type==='string'?type:type?.displayName||type?.name||'';
   const own=name==='MiniAppModal'&&f.memoizedProps?.appInfo?.appid==='plugin_live';if(own)result.version=f.memoizedProps.appInfo.version;
   const p=f.memoizedProps||{},isFrame=inside&&p.testID==='room-video-frame';
   if(isFrame)result.viewportStyle=style(p.style);
   if(inside&&name==='PlayerSurface'){result.metadata=[];for(let h=f.memoizedState;h;h=h.next){const v=h.memoizedState;if(v&&typeof v.width==='number'&&typeof v.height==='number')result.metadata.push({width:v.width,height:v.height});}}
   if(inside&&name==='VLCPlayer'){
    const v=f.stateNode,n=v?._root;
    result.players.push({instanceId:identity(v),nativeTag:n?._nativeTag??n?.__nativeTag??null,paused:!!p.paused,sourceURI:p.source?.uri||'',rootKeys:n?Object.keys(n):[]});
   }
   if(frame&&/ActivityIndicator/.test(name))result.bufferingIndicator=true;
   if(surface&&p.style?.transform)result.videoRender=p.style;
   if(f.child)pending.push({f:f.child,inside:inside||own,frame:frame||isFrame,surface:surface||name==='PlayerSurface'});
   if(f.sibling)pending.push({f:f.sibling,inside,frame,surface});
  }
 }
 if(${clearIdentities}){
  if(result.players.length)throw Error('Cannot clear identities while a player is mounted');
  delete globalThis.__simpleLivePlayerIdentities;result.identityRegistryRemoved=true;
 }
 return result;
})())`;
(async () => {
  const response = await fetch('http://127.0.0.1:8081/json/list', {
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw Error('Inspector unavailable');
  const target = (await response.json()).find(
    t =>
      t.deviceName === 'Simple Live HTYF 调试 iOS18' &&
      t.appId === 'com.dagouzhi.app.hongtangyun.ios.pro',
  );
  if (!target) throw Error('Dedicated Simple Live runtime unavailable');
  const result = await new Promise((resolve, reject) => {
    const socket = new WebSocket(target.webSocketDebuggerUrl, {
      origin: 'http://127.0.0.1:8081',
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(Error('Probe timeout'));
    }, 5000);
    socket.on('open', () =>
      socket.send(
        JSON.stringify({
          id: 1,
          method: 'Runtime.evaluate',
          params: { expression, returnByValue: true },
        }),
      ),
    );
    socket.on('message', raw => {
      const m = JSON.parse(raw);
      if (m.id !== 1) return;
      clearTimeout(timer);
      socket.close();
      if (m.error || m.result?.exceptionDetails)
        return reject(Error('Probe failed'));
      resolve(JSON.parse(m.result.result.value));
    });
    socket.on('error', reject);
  });
  for (const p of result.players) {
    p.sourceSHA256 = crypto
      .createHash('sha256')
      .update(p.sourceURI)
      .digest('hex');
    delete p.sourceURI;
  }
  result.checkedAt = new Date().toISOString();
  fs.writeFileSync(
    '.htyf-migration/player-identity-' + label + '.json',
    JSON.stringify(result, null, 2) + '\n',
  );
  console.log(JSON.stringify(result));
  if (result.players.length !== expectedPlayers) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exitCode = 2;
});
