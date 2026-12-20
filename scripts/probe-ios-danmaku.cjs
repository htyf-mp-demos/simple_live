/* Scoped debugging: reads only the task simulator. --drop closes its selected platform socket. */
const fs = require('node:fs'),
  crypto = require('node:crypto'),
  WebSocket = require('ws');
const label = process.argv[2] || 'current';
if (!/^[a-z0-9-]{1,50}$/.test(label)) throw Error('Invalid evidence label');
const site =
  process.argv.find(value => value.startsWith('--site='))?.slice(7) || 'douyu';
if (!['douyu', 'huya', 'bilibili', 'douyin'].includes(site))
  throw Error('Unsupported platform');
const drop = process.argv.includes('--drop'),
  observe = process.argv.includes('--observe-heartbeat'),
  protocol = process.argv.includes('--observe-protocol'),
  clear = process.argv.includes('--clear'),
  hold = process.argv.includes('--hold-cleanup');
const expression = `JSON.stringify((()=>{
 const hook=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__,out={site:${JSON.stringify(site)}},candidates=[];
 const matches=url=>{
  if(${JSON.stringify(site)}==='douyu')return url==='wss://danmuproxy.douyu.com:8506';
  if(${JSON.stringify(site)}==='huya')return url==='wss://cdnws.api.huya.com';
  const parts=typeof url==='string'?url.split('/'):[],host=(parts[2]||'').split(':')[0],path='/'+parts.slice(3).join('/');
  if(parts[0]!=='wss:')return false;
  return ${JSON.stringify(site)}==='bilibili'?host.endsWith('.bilibili.com')&&path==='/sub':/^webcast[35]-ws-web-[a-z]+[.]douyin[.]com$/.test(host)&&path.startsWith('/webcast/im/push/v2/');
 };
 for(const [id]of hook.renderers)for(const root of hook.getFiberRoots(id)){
  const stack=[{f:root.current,inside:false}];while(stack.length){const {f,inside}=stack.pop();if(!f)continue;
   const type=f.type||f.elementType,name=type?.displayName||type?.name||'';
   const own=name==='MiniAppModal'&&f.memoizedProps?.appInfo?.appid==='plugin_live';if(own)out.version=f.memoizedProps.appInfo.version;
   if(inside&&name==='RoomPlayer'&&f.memoizedProps?.route?.params?.site_id===${JSON.stringify(site)})for(let h=f.memoizedState;h;h=h.next){const v=h.memoizedState;
    if(v&&typeof v==='object'&&matches(v.ws?.config?.url))candidates.push(v);
    if(Array.isArray(v)&&v.some(m=>m&&['system','chat','danmaku'].includes(m.type)&&typeof m.content==='string')){
     const chats=v.filter(m=>m?.type==='chat'||m?.type==='danmaku');out.chatCount=chats.length;out.lastChat=chats.at(-1)?.content||'';
     out.readyCount=v.filter(m=>m?.content==='弹幕服务器连接正常').length;
     out.reconnectCount=v.filter(m=>typeof m?.content==='string'&&m.content.includes('正在尝试重连')).length;
    }
   }
   if(f.child)stack.push({f:f.child,inside:inside||own});if(f.sibling)stack.push({f:f.sibling,inside});
  }
 }
 out.candidateCount=candidates.length;
 if(candidates.length>1)throw Error('Multiple matching rooms; probe will not select one automatically');
 if(candidates.length===1){const v=candidates[0];
     const t=v.ws,s=t.ws;
     if(${hold})globalThis.__simpleLiveCleanupTransport=t;
     if(${observe}&&!t.__htyfOriginalHeartbeat){
      t.__htyfOriginalHeartbeat=t.config.onHeartBeat;t.__htyfHeartbeatCallbacks=0;t.__htyfHeartbeatsSent=0;
      t.config.onHeartBeat=()=>{
       t.__htyfHeartbeatCallbacks++;
       const native=t.ws,send=native?.send;
       if(!native||typeof send!=='function')return t.__htyfOriginalHeartbeat?.();
       native.send=function(data){const result=send.call(native,data);t.__htyfHeartbeatsSent++;return result;};
       try{return t.__htyfOriginalHeartbeat?.();}finally{native.send=send;}
      };
     }
     if(${protocol}&&!v.__htyfOriginalDecode&&typeof v.decodeMessage==='function'){
      v.__htyfOriginalDecode=v.decodeMessage;v.__htyfProtocolCounts={};
      v.decodeMessage=function(data){
       if(data?.byteLength>=16){const header=new DataView(data.buffer,data.byteOffset,data.byteLength),version=header.getUint16(6);v.__htyfProtocolCounts[version]=(v.__htyfProtocolCounts[version]||0)+1;}
       return v.__htyfOriginalDecode.call(v,data);
      };
     }
     if(v.__htyfProtocolCounts)out.protocolCounts=v.__htyfProtocolCounts;
     if(${clear}&&v.__htyfOriginalDecode){v.decodeMessage=v.__htyfOriginalDecode;delete v.__htyfOriginalDecode;delete v.__htyfProtocolCounts;out.protocolObserverRemoved=true;}
     out.danmaku={status:t.status,attempts:t.reconnectAttempts,readyState:s?.readyState??null,socketId:s?._socketId??null,heartbeatActive:t.heartbeatTimer!==undefined,heartbeatCallbacks:t.__htyfHeartbeatCallbacks??null,heartbeatsSent:t.__htyfHeartbeatsSent??null};
     if(${drop}){if(!s||s.readyState!==1)throw Error('Selected socket is not open');s.close(1001);out.injectedCloseCode=1001;}
     if(${clear}&&t.__htyfOriginalHeartbeat){t.config.onHeartBeat=t.__htyfOriginalHeartbeat;delete t.__htyfOriginalHeartbeat;delete t.__htyfHeartbeatCount;delete t.__htyfHeartbeatCallbacks;delete t.__htyfHeartbeatsSent;out.heartbeatObserverRemoved=true;}
 }
 const held=globalThis.__simpleLiveCleanupTransport;
 if(held)out.heldTransport={status:held.status,active:held.active,socketPresent:!!held.ws,reconnectTimer:held.reconnectTimer!==undefined,heartbeatTimer:held.heartbeatTimer!==undefined,connectTimer:held.connectTimer!==undefined};
 if(${clear}&&!out.danmaku){delete globalThis.__simpleLiveCleanupTransport;out.heldTransportRemoved=true;}
 return out;
})())`;
new Function(expression); // Parse diagnostic code locally before touching the runtime.
(async () => {
  const response = await fetch('http://127.0.0.1:8081/json/list', {
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw Error('Inspector unavailable');
  const targets = (await response.json()).filter(
    t =>
      t.deviceName === 'Simple Live HTYF 调试 iOS18' &&
      t.appId === 'com.dagouzhi.app.hongtangyun.ios.pro',
  );
  if (targets.length !== 1)
    throw Error('Dedicated runtime is missing or ambiguous');
  const target = targets[0];
  const out = await new Promise((resolve, reject) => {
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
  if (typeof out.lastChat === 'string') {
    out.lastChatSHA256 = crypto
      .createHash('sha256')
      .update(out.lastChat)
      .digest('hex');
    delete out.lastChat;
  }
  out.checkedAt = new Date().toISOString();
  fs.writeFileSync(
    '.htyf-migration/danmaku-' + label + '.json',
    JSON.stringify(out, null, 2) + '\n',
  );
  console.log(JSON.stringify(out));
  if (process.argv.includes('--idle') ? !!out.danmaku : !out.danmaku)
    process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exitCode = 2;
});
