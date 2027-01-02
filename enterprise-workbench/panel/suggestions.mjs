// No calls on a timer. Catalog subscriptions never fetch message history.
const atlasPanel='xruns-partner-atlas-main';
function catalog(ctx){
 const sessions=ctx.sessions.list.getSnapshot(),spaces=ctx.workspaces.list.getSnapshot();
 if(sessions.phase!=='ready'||spaces.phase!=='ready'||spaces.state==='error'||sessions.error)throw Error('catalog');
 return {sessions,spaces};
}
export function sourceInfo(ctx,row){
 try{
  const {sessions,spaces}=catalog(ctx),s=sessions.byId[row.id];
  const w=spaces.items.find(x=>x.workspaceId===row.workspaceId&&x.sessionIds.includes(row.id));
  if(!s||!w||!sessions.ids.includes(row.id)||spaces.archivedSessionIds.includes(row.id)||['side','subagent'].includes(s.origin))return null;
  return {workspace:w.title||w.path?.split(/[\\/]/).filter(Boolean).pop(),title:s.displayTitle||s.title||row.id};
 }catch{return null}
}
export function watchSource(ctx,row,notify){
 const active=new Set(),off=[];let disposed=false,ready=false;
 // whenAccess may install synchronously. Don't publish a partial set of grants.
 const publish=()=>{if(ready&&!disposed)notify(active.size===3?sourceInfo(ctx,row):null)};
 function gate(service,id,op){
  off.push(service.whenAccess(id,op,()=>{active.add(op);publish();return ()=>{active.delete(op);publish()}}));
 }
 try{
  gate(ctx.uiWorkspace,row.workspaceId,'workspace/follow');
  gate(ctx.uiSession,row.id,'session/events');gate(ctx.uiSession,row.id,'session/follow');
  off.push(ctx.sessions.list.subscribe(publish),ctx.workspaces.list.subscribe(publish));ready=true;publish();
 }catch{disposed=true;notify(null)}
 return ()=>{disposed=true;off.forEach(f=>f())};
}
export function workContent(row){
 const users=row.messages?.filter(m=>m.role==='user').map(m=>m.text)??[];
 if(!users.length||/回归测试|审批探测|测试草稿|虚构伙伴|隔离样例|待办任务列表|查询星图账号个人待办|^Atlas connection status$|普通会话测试|身份询问|询问助手身份/i.test(row.title))return false;
 if(users.every(s=>/^(?:你是谁[？?]?|你好|谢谢|atlas_\w+|ok|再查一下)$/i.test(s)||/虚构伙伴|虚构测试|fictional partner|只回复|插件修复验收|仅用于核对现有安全审批/.test(s)))return false;
 return true;
}
function modelAnchor(ctx){
 const {sessions,spaces}=catalog(ctx);
 const current=sessions.ids.find(id=>sessions.byId[id]?.retainedBy?.mainView>0);
 const workspace=spaces.items.find(w=>w.sessionIds.includes(current));
 if(!current||!workspace||['side','subagent'].includes(sessions.byId[current]?.origin))throw Error('model');
 return {id:current,workspaceId:workspace.workspaceId};
}
export async function collect(ctx,{suppressed,progress=[]},controller,notify){
 const {sessions,spaces}=catalog(ctx),anchor=modelAnchor(ctx),current=anchor.id;
 const pending=ctx.uiSession.pendingInteractions.getSnapshot();
 const list=candidates(sessions,spaces,current).filter(r=>!suppressed.includes(r.id)&&!pending.has(r.id)&&!r.running)
  .sort((a,b)=>Number(progress.includes(b.id))-Number(progress.includes(a.id))).slice(0,24);
 const off=[],rows=[];let skipped=0;
 const guard=row=>watchSource(ctx,row,info=>{if(!info)controller.abort()});
 try{
  off.push(guard(anchor));
  for(const row of list){
   controller.signal.throwIfAborted();notify(rows.length);
    const result=await sample(ctx,row,current,controller.signal,false,true);
   if(result.error){skipped++;continue}
   if(!workContent(result))continue;
   off.push(guard(row));
   rows.push({id:row.id,workspaceId:row.workspaceId,title:row.title,messages:result.messages});
   if(rows.length===10)break;
  }
  controller.signal.throwIfAborted();
  if(!rows.length)throw Error(skipped?'catalog':'empty');
  return {anchor,rows,skipped,release:()=>off.forEach(f=>f())};
 }catch(error){off.forEach(f=>f());throw error}
}
function Suggestion({ctx,t,item,busy,feedback,link,open,onAccess}){
 const [info,setInfo]=R.useState(null),[edit,setEdit]=R.useState(false),[note,change]=R.useState(item.note||'');
 const valid=R.useRef(false);
 R.useLayoutEffect(()=>{
  const stop=watchSource(ctx,item,v=>{valid.current=!!v;setInfo(v);onAccess(item.id,!!v)});
  return ()=>{stop();onAccess(item.id,false)};
 },[ctx,item.id,item.workspaceId,onAccess]);
 if(!info)return null;
 const button=(label,run)=>h('button',{type:'button',onClick:run,disabled:busy},label);
 return h('details', {className:'xwb-insight'},
  h('summary',null,h('b',null,item.title),
   h('small',null,item.stale?t('已有新进展 · 待更新','New progress · refresh'):item.state==='verify'?t('待核实','Verify'):t('建议继续','Suggested'),
    link?' · '+link.name+(link.title?' / '+link.title:''):item.partner?t(' · 未核实：',' · Unverified: ')+item.partner:'',
    ' · ',info.workspace,' / ',info.title)),
  h('div',{className:'xwb-detail'},
  item.note&&h('div',null,t('我的补充：','My update: '),item.note),
  h('div',null,item.stale?t('原进展：','Earlier: '):t('已知进展：','Progress: '),item.progress),
  !item.stale&&h('div',null,t('建议下一步：','Next: '),item.next),
  h('p',null,t('会话依据 · 消息序号 ','Evidence · event '),item.seq,' · “',item.quote,'”'),
  link?h('div',{className:'xwb-actions'},h('small',null,t('星图匹配：','Atlas: '),link.name,' #',link.partnerId,link.title?` / ${link.title} #${link.opportunityId}`:''),button(t('打开星图','Open Atlas'),()=>open(atlasPanel))):
   item.partner&&h('small',null,t('会话提及 · 未核实：','Mentioned · unverified: '),item.partner),
  !item.stale&&item.lead&&h('p',null,t('潜在线索 · 待核实 · 消息 ','Potential lead · verify · event '),item.leadSeq,' · ',item.lead),
  h('div',{className:'xwb-actions'},button(t('继续工作','Continue'),()=>{if(valid.current&&sourceInfo(ctx,item))ctx.uiWorkspace.openSession(item.id)}),
   button(t('已完成','Done'),()=>feedback(item,'done')),button(t('忽略','Ignore'),()=>feedback(item,'ignore')),
   button(t('已有新进展','Update'),()=>setEdit(!edit))),
  edit&&h('form',{onSubmit:async e=>{e.preventDefault();if(await feedback(item,'progress',note))setEdit(false)}},
   h('textarea',{value:note,maxLength:240,placeholder:t('可选：补充一句最新进展，不要填写敏感信息','Optional: add a short non-sensitive note'),onChange:e=>change(e.target.value)}),
   h('button',{className:'xwb-primary',disabled:busy},t('保存进展','Save update')))));
}
function Suggestions({ctx,t,scope,open,atlas,show,onCount}){
 const [data,setData]=R.useState(null),[busy,setBusy]=R.useState(false),[message,notify]=R.useState('');
 const active=R.useRef(null),loaded=R.useRef(false);
 const [visible,setVisible]=R.useState(()=>new Set());
 const onAccess=R.useCallback((id,allowed)=>setVisible(prev=>{
  if(prev.has(id)===allowed)return prev;
  const next=new Set(prev);if(allowed)next.add(id);else next.delete(id);return next;
 }),[]);
 async function perform(op,extra={}){
  if(active.current)return false;
  const controller=new AbortController();active.current=controller;setBusy(true);notify('');
  const {signal}=controller;let batch;
  const timer=setTimeout(()=>controller.abort(),125000);
  try{
   const body={scope,...extra};
   if(op!=='read')body.version=data.version;
    if(op==='match')body.anchor=modelAnchor(ctx);
    if(op==='run'){
    batch=await collect(ctx,data,controller,n=>notify(t(`正在筛选近期会话 · 已选 ${n}`,`Selecting conversations · ${n}`)));
    Object.assign(body,{anchor:batch.anchor,rows:batch.rows,atlas:atlas?.state==='ready'});
    notify(t('正在分析会话并核对来源…','Reviewing conversations…'));
   }
   const r=await ctx.connection.rpc.call('/xwb-insights',op,body,signal);
   if(signal.aborted||active.current!==controller)throw Error('cancelled');
   if(!r.ok){const e=Error(r.error?.code||'unavailable');e.details=r.error?.details??{};throw e}
   setData({...r.value,atlas:r.value.atlas??(op==='feedback'?data.atlas:undefined)});loaded.current=true;
   notify(batch?.skipped?t(`已跳过 ${batch.skipped} 个无法读取的会话`,`Skipped ${batch.skipped} unavailable sessions`):'');
   return true;
  }catch(error){
   if(active.current!==controller)return false;
   if(['access','conflict'].includes(error.message)){setData(null);loaded.current=false}
   notify(signal.aborted?t('已停止或来源权限变化，请重试。','Stopped or access changed.'):failureText(t,error.message,error.details));return false;
  }finally{clearTimeout(timer);batch?.release();if(active.current===controller){active.current=null;setBusy(false)}}
 }
 R.useLayoutEffect(()=>()=>{active.current?.abort();active.current=null},[]);
 R.useEffect(()=>{if(show&&!loaded.current)void perform('read')},[show]);
 R.useLayoutEffect(()=>{
  onCount(data?visible.size:null);
  return ()=>onCount(null);
 },[onCount,!!data,visible.size]);
 const links=atlas?.state==='ready'&&atlas.owner&&atlas.owner===data?.atlas?.identity?data.atlas.links:[];
 const feedback=(item,action,note='')=>perform('feedback',{id:item.id,action,note});
 return h('div',{className:'xwb-suggest',hidden:!show},h('header',null,h('b',null,t('智能建议','Suggestions')),
  h('button',{type:'button',onClick:()=>busy?active.current?.abort():perform(data?'run':'read')},busy?t('取消','Cancel'):!data?t('重新读取','Reload'):data.at?t('更新建议','Refresh suggestions'):t('智能识别','Find work'))),
  h('small',null,t('不计入未完成。手动识别将向当前会话模型发送最多 10 个其他会话的文字摘录及你的进展补充，消耗一次模型调用。','Not counted. One model call shares excerpts from up to 10 other sessions and your notes with your current model.')),
  !!data?.at&&h('p',null,new Date(data.at).toLocaleString(),' · ',t(`分析 ${data.checked} 个会话`,`Reviewed ${data.checked} conversations`)),
  data?.items.some(i=>i.partner)&&atlas?.state==='ready'&&h('button',{type:'button',disabled:busy,onClick:()=>perform('match')},t('重新核对星图','Check Atlas again')),
  message&&h('p',{role:'status'},message),data?.atlas?.state==='unavailable'&&h('p',null,t('星图暂无法核对，未确认业务关联。','Atlas verification unavailable.')),
  !!data?.at&&!visible.size&&h('p',null,t('暂无可见建议。','No visible suggestions.')),
  data?.items.map(item=>h(Suggestion,{key:item.id,ctx,t,item,busy,feedback,open,onAccess,link:links.find(l=>l.id===item.id)})));
}
export function failureText(t,code,details={}){
 const zh={
  model:t('模型未配置：请先打开一个有可用模型的普通会话，再返回工作台。','No model configured. Open a conversation with an available model first.'),
  model_error:t('模型服务异常，本次未更新；原建议已保留。','Model service error. Previous suggestions kept.'),
  model_empty:t('模型返回了空响应，本次未更新；原建议已保留。','The model returned an empty response. Previous suggestions kept.'),
  model_truncated:t('模型响应达到输出上限被截断，本次未更新；原建议已保留。','The response hit the output limit. Previous suggestions kept.'),
  timeout:t('模型请求超时，本次未更新；原建议已保留。','The model request timed out. Previous suggestions kept.'),
  format:t('模型返回的结果格式不符，本次未更新；原建议已保留。','The model returned malformed output. Previous suggestions kept.'),
  evidence:t('未能核对模型依据，已保留原建议。','Evidence check failed. Previous suggestions kept.'),
  empty:t('本次没有合适的会话，未覆盖原建议。','No eligible conversations. Previous suggestions kept.'),
  cancelled:t('请求已取消或权限已变化，未更新；原建议已保留。','Cancelled or access changed. Previous suggestions kept.'),
  access:t('身份、模型或来源权限变化，请重新打开工作台。','Access changed. Reopen Workbench.'),
  catalog:t('会话目录或历史暂不可读取。','History unavailable.'),
  storage:t('建议存储暂不可用。','Storage unavailable.'),
  conflict:t('建议已更新，请重新读取。','Suggestions changed. Reload.'),
  busy:t('另一窗口正在更新，请稍后重试。','Another window is updating.'),
 };
 let text=zh[code]||t('本次未能更新，请稍后重试。','Could not update. Retry later.');
 if(['model_error','model_empty','model_truncated','timeout','format','cancelled'].includes(code)){
  const d=details||{},parts=[];
  if(typeof d.code==='string'&&/^[A-Za-z][A-Za-z0-9_.-]{0,47}$/.test(d.code))parts.push(t(`错误码 ${d.code}`,`code ${d.code}`));
  if(typeof d.providerCode==='string'&&/^[a-z][a-z0-9_]{0,47}$/.test(d.providerCode))parts.push(t(`服务错误码 ${d.providerCode}`,`provider code ${d.providerCode}`));
  if(typeof d.reason==='string'&&/^[a-z][a-z-]{0,31}$/.test(d.reason))parts.push(t(`终结原因 ${d.reason}`,`finish ${d.reason}`));
  if(Number.isInteger(d.status)&&d.status>=100&&d.status<=599)parts.push(`HTTP ${d.status}`);
  if(typeof d.requestId==='string'&&/^[\w.:-]{1,128}$/.test(d.requestId))parts.push(t(`请求 ID ${d.requestId}`,`request ${d.requestId}`));
  if(typeof d.traceId==='string'&&/^[\w.:-]{1,128}$/.test(d.traceId))parts.push(t(`追踪 ID ${d.traceId}`,`trace ${d.traceId}`));
  if(parts.length)text+=' '+t(`（${parts.join(' · ')}）`,`(${parts.join(' · ')})`);
 }
 return text;
}
