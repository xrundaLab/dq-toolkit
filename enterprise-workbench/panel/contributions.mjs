// Optional client contributions only. Never owns installed apps, identity or grants.
export function createContributions(){
 const listeners=new Set();let providers=[];
 function publish(next){providers=next;for(const fn of listeners)fn()}
 return {
  getSnapshot:()=>providers,
  subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn)},
  register(provider){
   if(!provider.panelId||typeof provider.read!=='function'||providers.some(p=>p.panelId===provider.panelId))throw Error('Invalid or duplicate task provider');
   publish([...providers,provider]);
   return ()=>{if(providers.includes(provider))publish(providers.filter(p=>p!==provider))};
  }
 };
}
const empty=state=>({state,items:[]});
function failure(code){
 if(code==='unsupported_operation')return empty('upgrade');
 if(['not_connected','authorization_expired_or_revoked','credential_invalid','unauthorized'].includes(code))return empty('connect');
 if(['not_authorized','forbidden','insufficient_scope','permission_denied'].includes(code))return empty('denied');
 if(['host_identity_unavailable','wrong_host_identity','web_identity_mismatch','web_login_required','web_identity_unavailable'].includes(code))return empty('identity');
 return empty('error');
}
// Compatibility adapter. Panel identity associates a source with an existing entry;
// it cannot create a launcher. Replace this adapter when Atlas contributes directly.
export function atlasProvider(ctx){
 return {panelId:'xruns-partner-atlas-main',scene:'followup',
  guidance:['进入星图后，点「我的待办 → 查看全部」，按标题找到任务，再点「提交处理结果」。','In Atlas, open My tasks → View all, find the title and submit the result.'],
  async read(signal){
  const call=op=>ctx.connection.rpc.call('/partner-atlas',op,{},signal);
  async function check(){
   signal.throwIfAborted();
   const status=await call('status');
   if(!status.ok)return failure(status.error?.code);
   const grant=status.value;
   if(!grant?.connected)return failure(grant?.reason);
   if(grant.identity_matches!==true||grant.user?.id==null)return empty('identity');
   if(!Array.isArray(grant.scopes)||!grant.scopes.some(s=>s==='atlas.read'||(s?.module==='atlas'&&Array.isArray(s.actions)&&s.actions.includes('read'))))return empty('denied');
   return {owner:String(grant.user.id)};
  }
  const before=await check();
  if(before.state)return before;
  signal.throwIfAborted();
  const result=await call('my-tasks');
  if(!result.ok)return failure(result.error?.code);
  const body=result.value;
  if(body?.user_id==null||String(body.user_id)!==before.owner)return empty('identity');
  if(!Array.isArray(body.items))return empty('error');
  // A source login or grant can change while the personal query is in flight.
  const after=await check();
  signal.throwIfAborted();
  if(after.state)return after;
  if(after.owner!==before.owner)return empty('identity');
  const items=[];
  for(const row of body.items){
   if(!row||row.id==null||typeof row.title!=='string'||!['open','done'].includes(row.status))return empty('error');
   items.push({id:String(row.id),text:row.title,area:'work',done:row.status==='done',due:typeof row.due_at==='string'?row.due_at:''});
  }
  return {state:'ready',items,owner:after.owner};
 }};
}
export function openCounts(rows){
 const counts={task:0,app:0,self:0,total:0};
 for(const {source,done} of rows)if(!done&&['task','app','self'].includes(source)){
  counts[source]++;counts.total++;
 }
 return counts;
}
export function rankBars(rows){
 const max=Math.max(0,...rows.map(([,value])=>value));
 return rows.map(([name,value])=>[name,value,`${max?value/max*100:0}%`]);
}
export function filterTodos(local,sources,source,filter,category,native=[]){
 const tasks=[...native,...(local??[]).map(item=>({...item,source:'self'}))];
 for(const {panelId,label,items,state} of sources){
  if(state==='ready')for(const x of items)tasks.push({...x,source:'app',panelId,label,sourceId:x.id,id:panelId+':'+x.id});
 }
 return tasks.filter(x=>(source==='all'||source===x.source)&&(filter==='all'||x.done===(filter==='done'))&&(category==='all'||category===x.area));
}
export function observeProvider(provider,emit,doc){
 let controller,timer,disposed=false;
 function refresh(){
  clearTimeout(timer);controller?.abort();
  if(disposed)return;
  controller=new AbortController();
  const {signal}=controller;
  const done=value=>{
   if(signal.aborted)return;
   clearTimeout(timer);controller.abort();emit(value);timer=setTimeout(refresh,15000);
  };
  timer=setTimeout(()=>done(empty('timeout')),12000);
  Promise.resolve().then(()=>{signal.throwIfAborted();return provider.read(signal)}).then(value=>{
   done(value&&Array.isArray(value.items)?value:empty('error'));
  },()=>done(empty('error')));
 }
 // The script realm is not necessarily the window displaying the panel. Never
 // gate a mount or explicit retry on document.hidden (no event is guaranteed).
 function invalidate(){if(!disposed){emit(empty('loading'));refresh()}}
 function visibility(){
  if(!doc.hidden)return invalidate();
  clearTimeout(timer);controller?.abort();emit(empty('paused'));
 }
 doc.addEventListener('visibilitychange',visibility);
 doc.defaultView?.addEventListener('focus',invalidate);
 const off=provider.subscribe?.(invalidate);
 refresh();
 return ()=>{disposed=true;clearTimeout(timer);controller?.abort();off?.();doc.removeEventListener('visibilitychange',visibility);doc.defaultView?.removeEventListener('focus',invalidate)};
}
function useTasks(hub,apps,scope,revision,panel){
 const providers=R.useSyncExternalStore(hub.subscribe,hub.getSnapshot);
 const active=JSON.stringify(providers.filter(p=>apps.some(a=>a.id===p.panelId)).map(p=>p.panelId));
 const [snapshots,set]=R.useState(new Map());
 R.useLayoutEffect(()=>{
  set(new Map());if(!scope)return;
  const doc=panel.current?.ownerDocument??document;
  const ids=new Set(JSON.parse(active));
  const stops=providers.filter(p=>ids.has(p.panelId)).map(p=>observeProvider(p,value=>set(old=>new Map(old).set(p.panelId,value)),doc));
  return ()=>stops.forEach(stop=>stop());
 },[providers,active,scope,revision,panel]);
 if(!scope)return [];
 return providers.flatMap(p=>{
  const app=apps.find(a=>a.id===p.panelId);
  return app?[{...(snapshots.get(p.panelId)??empty('loading')),panelId:app.id,label:app.label,scene:p.scene,guidance:p.guidance}]:[];
 });
}
