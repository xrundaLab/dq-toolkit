const qa=/使用原生提问工具二选一|只读命令审批流程核对|原生提问选择方案甲或乙|跨工作区验收核对确认|普通会话回归测试|\bQA\b|提问工具测试/i;
export function excerpt(text,n){
 const safe=text.replace(/```[\s\S]*?(?:```|$)/g,'[code]').replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi,'')
  .replace(/(?:https?:\/\/|file:\/\/|\/Users\/)\S+/gi,'[link]').replace(/\S+@\S+\.\w+|\b1[3-9]\d{9}\b|[a-zA-Z0-9_\-]{32,}/g,'[redacted]')
  .replace(/[^\n]*(?:password|passwd|token|secret|api[_ -]?key|bearer |cookie|密码|密钥|验证码|私钥)[^\n]*/gi,'[redacted]').replace(/\s+/g,' ').trim();
 return safe.length>n?safe.slice(0,Math.floor(n*.6))+'…'+safe.slice(-Math.floor(n*.4)):safe;
}
export function candidates(sessions,spaces,target){
 if(sessions.phase!=='ready'||spaces.phase!=='ready'||spaces.state==='error'||!sessions.ids.includes(target))throw Error('catalog-unavailable');
 const membership=new Map();
 for(const w of spaces.items)for(const id of w.sessionIds)membership.set(id,w);
 if(!membership.has(target))throw Error('scope-unavailable');
 const archived=new Set(spaces.archivedSessionIds);
 return sessions.ids.flatMap(id=>{
  const s=sessions.byId[id],w=membership.get(id);
  if(id===target||!w||!s||s.blank||archived.has(id)||['subagent','side'].includes(s.origin)||qa.test(s.title??''))return [];
  return [{id,workspaceId:w.workspaceId,workspace:excerpt(w.title||'未命名工作区',50),title:excerpt(s.title||'未命名会话',90),updatedAt:s.updatedAt,running:s.running}];
 }).sort((a,b)=>b.updatedAt-a.updatedAt);
}
export function extract(records,review=false,work=false){
 const lines=[];
 for(const {event:e} of records){
  if(!e||e.surfaceOp!=='append'||e.data?.interrupted)continue;
  const user=e.type==='user/message';
  const m=user?e.data:e.type==='assistant/message'?e.data?.message:null;
  if(!m||m.source?.kind!==(user?'user':'model')||!Array.isArray(m.content))continue;
  const raw=m.content.filter(x=>x.type==='text'&&typeof x.text==='string').map(x=>x.text).join('\n');
  let body=excerpt(raw,review?2300:user?420:560);
  if(work&&!user&&raw.length>560){
   const relevant=raw.split(/[。；\n]/).find(line=>/另谈|单独报价|增值服务|独立报价|另行收费/.test(line));
   if(relevant)body=excerpt(raw,390)+' … '+excerpt(relevant,160);
  }
  if(!body)continue;
  const item={seq:e.seq,role:user?'user':'assistant',text:body};
  if(!user&&lines.at(-1)?.role==='assistant')lines.pop();
  lines.push(item);
 }
 return review?lines.filter(x=>review.some(word=>x.text.toLowerCase().includes(word))).slice(-5):lines.slice(-6);
}
export async function sample(ctx,row,target,signal,review=false,work=false){
 const gate=new AbortController(),off=[];
 const allowed=(svc,id,op)=>{
  let active=false;
  off.push(svc.whenAccess(id,op,()=>{active=true;return ()=>gate.abort()}));
  return active;
 };
 const valid=()=>candidates(ctx.sessions.list.getSnapshot(),ctx.workspaces.list.getSnapshot(),target).some(x=>x.id===row.id&&x.workspaceId===row.workspaceId);
 try{
  if(!allowed(ctx.uiWorkspace,row.workspaceId,'workspace/follow')||!allowed(ctx.uiSession,row.id,'session/events')||!valid())return {error:'not-visible'};
  const stop=AbortSignal.any([signal,gate.signal,AbortSignal.timeout(12000)]);
  let throughSeq,beforeSeq,items=[],more=false;
  for(let i=0;i<3;i++){
   stop.throwIfAborted();
   const result=await ctx.remote.session.events({address:{kind:'session',sessionId:row.id},maxMessages:12,...(i?{throughSeq,beforeSeq}:{})},stop);
   if(!result.ok)return {error:result.error?.code||'history-unavailable'};
   const page=result.value;throughSeq??=page.cursor;more=page.hasMore;
   items=[...page.records,...items];beforeSeq=page.records[0]?.event.seq;
   if(!more||!beforeSeq||(!review&&extract(items).filter(x=>x.role==='user').length>=3))break;
  }
  if(stop.aborted||!valid())return {error:'scope-changed'};
  const messages=extract(items,review,work);
  return {...row,throughSeq,more,messages};
 }catch{return {error:gate.signal.aborted?'access-ended':'read-failed'}}finally{off.forEach(f=>f())}
}
