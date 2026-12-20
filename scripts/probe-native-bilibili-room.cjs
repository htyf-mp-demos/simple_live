/* Native HTTP probe through an isolated anonymous instance of the mounted
 * business client. No UI handlers, shared Axios changes, account reads, or
 * shared signing-cache resets. Save endpoint/status/counts only. */
const fs = require('node:fs'), WebSocket = require('ws');
const output = process.argv[2];
if (!output || fs.existsSync(output)) throw Error('Choose an unused report path');
const rejectFirst = process.argv[3] || 'none';
if (!['none', 'room', 'danmaku'].includes(rejectFirst)) throw Error('Expected none/room/danmaku scenario');
const deviceName = 'Simple Live HTYF 调试 iOS18';
const probeKey = '__HTYF_ANONYMOUS_ROOM_PROBE_' + Date.now();
const expression = `(async()=>{
  const report={scope:'Actual native client, isolated anonymous instance; not physical-iOS reproduction or video acceptance',controlledFirstRejection:${JSON.stringify(rejectFirst)},readsUserAccount:false,events:[],stages:[]};
  const hook=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__;
  if(!hook?.getFiberRoots)throw Error('React inspector unavailable');
  let site,roomId;
  for(const [id] of hook.renderers)for(const root of hook.getFiberRoots(id)){
    const pending=[{f:root.current,inside:false}];let count=0;
    while(pending.length&&count++<20000){
      const {f,inside}=pending.pop();if(!f)continue;
      const type=f.type||f.elementType,name=type?.displayName||type?.name||type?.type?.displayName||type?.type?.name||'';
      const mini=/MiniAppModal/.test(name)&&f.memoizedProps?.appInfo?.appid==='plugin_live';
      if(mini)report.version=f.memoizedProps.appInfo.version;
      const props=f.memoizedProps;
      if(inside&&props?.site?.id==='bilibili'&&typeof props.site.liveSite?.getRoomDetail==='function'){
        if(!site)site=new props.site.liveSite.constructor();
        if(!roomId&&props.item?.roomId)roomId=String(props.item.roomId);
      }
      if(f.child)pending.push({f:f.child,inside:inside||mini});
      if(f.sibling)pending.push({f:f.sibling,inside});
    }
  }
  if(!site||!roomId)throw Error('Owned Bilibili Home card unavailable');
  if(site.cookie!==''||site.userId!==0)throw Error('Fresh client is not anonymous');
  report.roomId=roomId;
  const request=site.request.bind(site);let phase='initial',initialDevice,injected=false;
  site.request=async(url,options)=>{
    const endpoint=new URL(url).pathname;
    const event={phase,endpoint,explicitCookieHeader:typeof options.headers?.cookie==='string'};
    report.events.push(event);
    if(!injected&&((report.controlledFirstRejection==='room'&&endpoint.endsWith('/getInfoByRoom'))||(report.controlledFirstRejection==='danmaku'&&endpoint.endsWith('/getDanmuInfo')))){
      injected=true;event.synthetic=true;event.apiCode=-352;
      return {data:{code:-352,message:'Owned isolated first-rejection fixture'}};
    }
    try{
      const response=await request(url,{...options,timeout:10000});
      event.http=response.status;event.apiCode=typeof response.data?.code==='number'?response.data.code:null;
      return response;
    }catch(e){event.networkCode=e.code||e.name;throw e;}
  };
  const step=async(name,work)=>{
    phase=name;
    try{const value=await work();report.stages.push({name,ok:true});return value;}
    catch(e){report.stages.push({name,ok:false,errorKind:e.name,apiCodeInMessage:/\\((-?\\d+)\\)/.exec(String(e.message))?.[1]||null});}
  };
  let detail=await step('first-room-entry',()=>site.getRoomDetail(roomId));
  report.firstRoomSucceeded=!!detail;
  if(!detail)detail=await step('one-manual-refresh',()=>site.getRoomDetail(roomId));
  if(detail){
    report.live=!!detail.status;
    initialDevice=site.buvid3;
    if(detail.status){
      const qualities=await step('play-qualities',()=>site.getPlayQualities(detail));
      report.qualityCount=qualities?.length||0;
      if(qualities?.length){
        const urls=await step('play-addresses',()=>site.getPlayUrls(detail,qualities[0]));
        report.urlCount=urls?.urls?.length||0;
        report.formats=[...new Set((urls?.urls||[]).map(value=>/\\.m3u8(?:\\?|$)/.test(value)?'hls':/\\.flv(?:\\?|$)/.test(value)?'flv':'other'))];
      }
    }
    report.deviceStableAfterRoom=site.buvid3===initialDevice;
  }
  report.anonymousAtEnd=site.cookie===''&&site.userId===0;
  report.checkedAt=new Date().toISOString();
  return JSON.stringify(report);
})()`;
(async()=>{
  const response=await fetch('http://127.0.0.1:8081/json/list',{signal:AbortSignal.timeout(3000)});
  const target=(await response.json()).find(value=>value.deviceName===deviceName&&value.appId==='com.dagouzhi.app.hongtangyun.ios.pro');
  if(!target)throw Error('Dedicated Simple Live inspector is not live');
  const report=await new Promise((resolve,reject)=>{
    const socket=new WebSocket(target.webSocketDebuggerUrl,{origin:'http://127.0.0.1:8081'});
    let nextId=1,poll;
    const send=code=>socket.send(JSON.stringify({id:nextId++,method:'Runtime.evaluate',params:{expression:code,returnByValue:true}}));
    const cleanup=()=>{clearTimeout(timer);clearTimeout(poll);if(socket.readyState===WebSocket.OPEN)send('delete globalThis['+JSON.stringify(probeKey)+']');socket.close();};
    const timer=setTimeout(()=>{cleanup();reject(Error('Native API observation timeout; inspect current runtime without restarting'));},55000);
    socket.on('open',()=>send('globalThis['+JSON.stringify(probeKey)+']={pending:true};'+expression+'.then(value=>{const state=globalThis['+JSON.stringify(probeKey)+'];if(state){state.pending=false;state.value=value;}},()=>{const state=globalThis['+JSON.stringify(probeKey)+'];if(state){state.pending=false;state.failed=true;}});"started"'));
    socket.on('message',raw=>{
      const message=JSON.parse(raw);if(!message.id)return;
      if(message.error||message.result?.exceptionDetails){cleanup();reject(Error('Owned native API probe failed'));return;}
      const value=message.result?.result?.value;
      if(value==='started'||value==='pending'){
        poll=setTimeout(()=>send('(()=>{const state=globalThis['+JSON.stringify(probeKey)+'];return state?.pending?"pending":state?.failed?"failed":state?.value||"missing"})()'),250);
      }else if(typeof value==='string'&&value.startsWith('{')){cleanup();resolve(JSON.parse(value));}
      else{cleanup();reject(Error('Native API probe did not return a sanitized report'));}
    });
    socket.on('error',error=>{cleanup();reject(error);});
  });
  fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
  if(!report.firstRoomSucceeded||!(report.urlCount>0))process.exitCode=1;
})().catch(error=>{console.error(error.message);process.exitCode=2;});
