// Read-only view of the current composer's effective interaction, not a task archive.
const idleNative={subscribe:()=>()=>{},getSnapshot:()=>null};
export function requestKind(p){
 if(!p?.key)return null;
 if(p.kind==='approval')return p.answerable===true?'approval':null;
 if(!['question','plan-review'].includes(p.kind)||p.review!==undefined)return null;
 const state=p.getSnapshot?.();
 if(!state||state.closed||!['waterfall','rpc'].includes(state.channel))return null;
 if(state.channel==='rpc'&&state.state!=='continued')return null;
 return p.questions?.some(q=>q.intent?.kind==='approval')?'approval':p.kind;
}
export function nativeCandidates(sessions,spaces,pending){
 if(!sessions||!spaces||!pending||sessions.error||spaces.error||spaces.state==='error'||sessions.state==='error')return {state:'error',rows:[]};
 if(sessions.phase!=='ready'||spaces.phase!=='ready'||spaces.state==='loading')return {state:'loading',rows:[]};
 const membership=new Map(),archived=new Set(spaces.archivedSessionIds);
 for(const w of spaces.items)for(const id of w.sessionIds)membership.set(id,w);
 const rows=[];
 for(const id of sessions.ids){
  const p=pending.get(id),s=sessions.byId[id];
  if(!p||p.sessionId!==id||!s||s.blank||s.origin==='subagent'||s.origin==='side'||archived.has(id))continue;
  if(!['approval','question','plan-review'].includes(p.kind))continue;
  const w=membership.get(id);
  rows.push({id,request:p,workspaceId:w?.workspaceId,workspace:w?.title||w?.path?.split(/[\\/]/).filter(Boolean).pop(),title:s.displayTitle||s.title||id});
 }
 return {state:'ready',rows};
}
export function nativeSource(ctx){
 const {sessions,workspaces,uiSession,uiWorkspace}=ctx;
 const pending=uiSession.pendingInteractions;
 const get=()=>nativeCandidates(sessions.list.getSnapshot(),workspaces.list.getSnapshot(),pending.getSnapshot());
 let snapshot={state:'loading',rows:[]};
 const listeners=new Set(),watched=new Map();let timer,failed=false;
 function publish(value){snapshot=value;for(const f of listeners)f()}
 function watch(row){
  const {request:p,id,workspaceId}=row,off=[];
  const item={p,workspaceId,access:new Set(),dispose:()=>off.splice(0).forEach(f=>f())};
  function gate(service,key,action){
   off.push(service.whenAccess(key,action,()=>{
    item.access.add(action);if(watched.get(id)===item)sync();
    return ()=>{item.access.delete(action);if(watched.get(id)===item)sync()};
   }));
  }
  try{
   gate(uiSession,id,'session/follow');
   if(workspaceId)gate(uiWorkspace,workspaceId,'workspace/follow');
   if(p.kind!=='approval')gate(uiSession,id,'userQuestions/answer');
   if(p.subscribe){
    // Ignore countdown ticks: only changes to actionability affect this list.
    let previous=requestKind(p);
    off.push(p.subscribe(()=>{const next=requestKind(p);if(next!==previous){previous=next;sync()}}));
   }
   return item;
  }catch(error){item.dispose();throw error}
 }
 function remove(id){const item=watched.get(id);watched.delete(id);item?.dispose()}
 function valid(row){
  const item=watched.get(row.id);
  return item&&item.p===row.request&&item.workspaceId===row.workspaceId&&item.access.has('session/follow')&&
   (!row.workspaceId||item.access.has('workspace/follow'))&&
   (item.p.kind==='approval'||item.access.has('userQuestions/answer'))&&requestKind(row.request);
 }
 function sync(){
  if(!listeners.size)return;
  try{
   const {state,rows}=get();
   const ids=new Set(rows.map(r=>r.id));
   for(const id of watched.keys())if(!ids.has(id))remove(id);
   for(const row of rows){
    const old=watched.get(row.id);
    if(old?.p!==row.request||old.workspaceId!==row.workspaceId){remove(row.id);watched.set(row.id,watch(row))}
   }
   if(state==='loading'){
    if(!timer&&!failed)timer=setTimeout(()=>{failed=true;sync()},12000);
   }else{clearTimeout(timer);timer=undefined;failed=false}
   const tasks=[];
   for(const row of rows){
    const kind=valid(row);if(!kind)continue;
    const {id,workspace,title,request}=row;
    tasks.push({id:'native:'+id+':'+request.key,source:'task',kind,workspace,title,done:false,
     open(){
      const current=get().rows.find(r=>r.id===id);
      if(!current||current.workspaceId!==row.workspaceId||current.request!==request||!valid(current))return false;
      uiWorkspace.openSession(id);return true;
     }});
   }
   publish({state:failed?'error':state,rows:tasks});
  }catch{for(const id of watched.keys())remove(id);publish({state:'error',rows:[]})}
 }
 let stops=[];
 return {getSnapshot:()=>snapshot,subscribe(fn){
  listeners.add(fn);
  if(listeners.size===1){
   try{
    for(const source of [sessions.list,workspaces.list,pending])stops.push(source.subscribe(sync));
    sync();
   }catch{
    stops.splice(0).forEach(stop=>stop());publish({state:'error',rows:[]});
   }
  }
  return ()=>{listeners.delete(fn);if(listeners.size)return;
   clearTimeout(timer);timer=undefined;failed=false;
   stops.splice(0).forEach(stop=>stop());for(const id of watched.keys())remove(id);
   snapshot={state:'loading',rows:[]};
  };
 }};
}
