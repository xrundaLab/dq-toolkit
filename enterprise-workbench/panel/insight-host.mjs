import {randomUUID} from 'node:crypto';
import {analyze,associate,normalize} from './insight-model.mjs';
import {excerpt} from './shared/sample.mjs';

const fail=(code,details={})=>({ok:false,error:{code,message:code,details}});
const modelCodes=['model_error','model_empty','model_truncated'];
const text=(x,n)=>typeof x==='string'&&x.length<=n&&x.trim().length>0;
const ref=x=>text(x?.id,160)&&text(x.workspaceId,160);
const same=(a,b)=>a.id===b.id&&a.workspaceId===b.workspaceId;
const blank=()=>({version:'',items:[],feedback:[],checked:0,at:0});
export function parseRecord(r){
 if(!text(r?.version,64)||!Array.isArray(r.items)||r.items.length>10||!Array.isArray(r.feedback)||r.feedback.length>500||
  !r.items.every(x=>ref(x)&&text(x.title,60)&&text(x.progress,160)&&text(x.next,160)&&text(x.quote,80)&&Number.isSafeInteger(x.seq))||
  !r.feedback.every(x=>ref(x)&&['done','ignore','progress'].includes(x.action)&&typeof x.note==='string'&&x.note.length<=240))throw Error('record');
 return r;
}
export function feedback(record,b){
 const item=record.items.find(i=>i.id===b.id);
 if(!item||!['done','ignore','progress'].includes(b.action)||typeof b.note!=='string'||b.note.length>240)throw Error('invalid');
 const note=excerpt(b.note,240).slice(0,240);
 const entry={id:item.id,workspaceId:item.workspaceId,action:b.action,note,key:normalize(item.title),at:Date.now()};
 const history=record.feedback.filter(x=>!same(x,item));
 if(history.length>=500)throw Error('capacity');
 return {...record,version:randomUUID(),feedback:[entry,...history],items:record.items.flatMap(x=>x!==item?[x]:b.action==='progress'?[{...x,stale:true,note}]:[])};
}
export function boundedRows(input,history){
 if(!Array.isArray(input)||input.length>10||JSON.stringify(input).length>48000)throw Error('budget');
 const seen=new Set();
 return input.flatMap(x=>{
  if(!ref(x)||seen.has(x.id)||!Array.isArray(x.messages)||x.messages.length>6||!text(x.title,100))throw Error('invalid');
  seen.add(x.id);
  const prior=history.find(h=>same(h,x));
  if(prior&&prior.action!=='progress')return [];
  const messages=x.messages.map(m=>{
   if(!['user','assistant'].includes(m.role)||!Number.isSafeInteger(m.seq)||m.seq<0||!text(m.text,2400))throw Error('invalid');
   return {seq:m.seq,role:m.role,text:excerpt(m.text,m.role==='user'?340:590)};
  }).slice(-4);
  if(!messages.some(m=>m.role==='user'))return [];
  return [{id:x.id,workspaceId:x.workspaceId,title:excerpt(x.title,90),messages,note:prior?.note}];
 });
}
export function mountInsights(ctx,lists){
 const identity=ctx.xrunsIdentity,work=ctx.workspaceRegistry;
 const lifetime=new AbortController(),busy=new Set(),running=new Map();
 ctx.effect(()=>identity.onSessionsChanged(()=>{
  for(const [login,controller] of running)if(!identity.sessionIsActive(login))controller.abort();
 }));
 const db=ctx.storageDomain.open({name:'xruns_workbench_insights',version:1,tables:{personal:{valueSchema:{parse:parseRecord}}}}).catch(()=>null);
 ctx.effect(()=>async()=>{lifetime.abort();await (await db)?.close()});
 ctx.connection.rpc.handle('/xwb-insights',async(op,b,abort,peer)=>{
  if(peer?.principal?.kind!=='owner'||!b||!['read','run','feedback','match'].includes(op))return fail('access');
  const login=identity.resolveSession(undefined,peer),list=lists.get(login);
  if(!login||!list||list.scope!==b.scope)return fail('access');
  const key=Buffer.from(JSON.stringify([list.tenant,list.user])).toString('base64url');
  const cancel=new AbortController();
  const signal=AbortSignal.any([abort,peer.signal,lifetime.signal,cancel.signal,AbortSignal.timeout(100000)]);
  const live=()=>!signal.aborted&&identity.resolveSession(undefined,peer)===login&&identity.sessionIsActive(login)&&login.userId===list.user&&login.tenantId===list.tenant&&lists.get(login)===list;
  const allowed=x=>ref(x)&&identity.sessionForModel(x.id)===login&&work.get(x.workspaceId)?.sessionIds.includes(x.id)&&!work.archivedSessionIds.includes(x.id);
  if(!live())return fail('access');
  const writing=op!=='read';
  if(writing&&busy.has(key))return fail('busy');
  if(writing){busy.add(key);running.set(login,cancel)}
  let routeInfo;
  try{
   const table=(await db)?.table('personal');if(!table)return fail('storage');
   if(!live())return fail('access');
   let record=table.get(key)??blank();
   const present=(atlas)=>({ok:true,value:{version:record.version,at:record.at,checked:record.checked,items:record.items.filter(allowed),
    progress:record.feedback.filter(x=>x.action==='progress'&&allowed(x)).map(x=>x.id),
    suppressed:record.feedback.filter(x=>x.action!=='progress'&&allowed(x)).map(({id})=>id),...(atlas?{atlas}:{})}});
   if(!writing)return present();
   if(record.version!==b.version)return fail('conflict');
   let atlas;
   if(op==='feedback'){
    if(!record.items.some(x=>x.id===b.id&&allowed(x)))return fail('access');
    record=feedback(record,b);
   }else{
    if(!allowed(b.anchor))return fail('access');
    const agent=ctx.agents.get(b.anchor.id),route=agent?.model?.current();
    if(!agent||!route?.model||!route.provider)return fail('model');
    routeInfo={provider:route.provider,model:route.model};
    const rows=op==='match'?record.items.filter(allowed):boundedRows(b.rows,record.feedback.filter(allowed));
    const check=()=>{
     const now=agent.model.current();
     if(!live()||!allowed(b.anchor)||ctx.agents.get(b.anchor.id)!==agent||now?.model!==route.model||now?.provider!==route.provider||!rows.every(allowed))throw Error('access');
    };
    check();if(!rows.length)return fail('empty');
    if(op==='match'){
     atlas=await associate(ctx,agent,rows,AbortSignal.any([signal,AbortSignal.timeout(18000)]),check);
     check();return present(atlas);
    }
    const recognized=await analyze(ctx,agent,rows,signal,check);
    const items=recognized.filter(x=>!record.feedback.some(h=>h.action!=='progress'&&h.key===normalize(x.title)&&h.workspaceId===x.workspaceId)).map(x=>{
     const note=rows.find(r=>same(r,x))?.note;
     return note?{...x,note,state:'verify'}:x;
    });
    check();
    if(b.atlas===true)atlas=await associate(ctx,agent,items,AbortSignal.any([signal,AbortSignal.timeout(18000)]),check);
    check();
    record={version:randomUUID(),items,feedback:record.feedback,checked:rows.length,at:Date.now()};
   }
   if(!live())return fail('access');
   await table.put(key,parseRecord(record));
   return live()?present(atlas):fail('access');
  }catch(e){
   const timedOut=signal.aborted&&signal.reason?.name==='TimeoutError';
   const code=timedOut?'timeout':signal.aborted?'cancelled':['format','evidence','model','model_error','model_empty','model_truncated','cancelled','access','capacity','budget'].includes(e.message)?e.message:'unavailable';
   const details=modelCodes.includes(code)||code==='cancelled'?e.details&&typeof e.details==='object'?e.details:{}:{};
   if(modelCodes.includes(code)||['format','timeout','cancelled'].includes(code))
    ctx.logger?.warn?.('[xruns-workbench] insight model call failed '+JSON.stringify({kind:code,stage:op,...routeInfo,...details}));
   else if(['access','capacity','budget','unavailable'].includes(code))
    ctx.logger?.warn?.('[xruns-workbench] insight request failed '+JSON.stringify({code,stage:op}));
   return fail(code,details);
  }
  finally{if(writing){busy.delete(key);running.delete(login)}}
 });
}
