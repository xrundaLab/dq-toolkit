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
 if(['not_authorized','forbidden','insufficient_scope'].includes(code))return empty('denied');
 if(['wrong_host_identity','web_identity_mismatch','web_login_required','web_identity_unavailable'].includes(code))return empty('identity');
 return empty('error');
}
// Compatibility adapter. Panel identity associates a source with an existing entry;
// it cannot create a launcher. Replace this adapter when Atlas contributes directly.
export function atlasProvider(ctx){
 return {panelId:'xruns-partner-atlas-main',async read(signal){
  const call=op=>ctx.connection.rpc.call('/partner-atlas',op,{},signal);
  async function check(){
   signal.throwIfAborted();
   const status=await call('status');
   if(!status.ok)return failure(status.error?.code);
   const grant=status.value;
   if(!grant?.connected)return failure(grant?.reason);
   if(grant.identity_matches!==true||grant.user?.id==null)return empty('identity');
   if(!grant.scopes?.some(s=>s.module==='atlas'&&s.actions?.includes('read')))return empty('denied');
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
  return {state:'ready',items};
 }};
}
export function filterTodos(local,sources,source,filter,category){
 const tasks=(local??[]).map(item=>({...item,source:'self'}));
 for(const {panelId,label,items,state} of sources){
  if(state==='ready')for(const x of items)tasks.push({...x,source:'app',panelId,label,id:panelId+':'+x.id});
 }
 return tasks.filter(x=>(source==='all'||source===x.source)&&(filter==='all'||x.done===(filter==='done'))&&(category==='all'||category===x.area));
}
export function observeProvider(provider,emit,doc){
 let controller,timer,disposed=false;
 function refresh(){
  clearTimeout(timer);controller?.abort();
  if(disposed)return;
  if(doc.hidden){emit(empty('loading'));return}
  controller=new AbortController();
  const {signal}=controller;
  const done=value=>{
   if(signal.aborted)return;
   clearTimeout(timer);controller.abort();emit(value);timer=setTimeout(refresh,15000);
  };
  timer=setTimeout(()=>done(empty('error')),12000);
  Promise.resolve().then(()=>{signal.throwIfAborted();return provider.read(signal)}).then(value=>{
   done(value&&Array.isArray(value.items)?value:empty('error'));
  },()=>done(empty('error')));
 }
 doc.addEventListener('visibilitychange',refresh);
 const off=provider.subscribe?.(()=>{emit(empty('loading'));refresh()});
 refresh();
 return ()=>{disposed=true;clearTimeout(timer);controller?.abort();off?.();doc.removeEventListener('visibilitychange',refresh)};
}
function useTasks(hub,apps,scope,revision){
 const providers=R.useSyncExternalStore(hub.subscribe,hub.getSnapshot);
 const [snapshots,set]=R.useState(new Map());
 R.useLayoutEffect(()=>{
  set(new Map());if(!scope)return;
  const stops=providers.filter(p=>apps.some(a=>a.id===p.panelId)).map(p=>observeProvider(p,value=>set(old=>new Map(old).set(p,value)),document));
  return ()=>stops.forEach(stop=>stop());
 },[providers,apps,scope,revision]);
 if(!scope)return [];
 return providers.flatMap(p=>{
  const app=apps.find(a=>a.id===p.panelId);
  return app?[{...(snapshots.get(p)??empty('loading')),panelId:app.id,label:app.label}]:[];
 });
}
