import {randomUUID} from 'node:crypto';
import {nativeWorkspace} from './shared/server.mjs';
import {bindModel} from './adapter.mjs';

const schema={state:[],conversation:['prompt','partner','id'],draft:['id','conversation','action','text','due','notes','area'],
 todo:['action','text','id','done','area','due'],prefs:['workbench','fav'],'mock-complete':['id'],'partner/a':[],'partner/b':[]};
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>keys.includes(k));
const ok=value=>({ok:true,value});
const deny=()=>({ok:false,error:{code:'workbench/closed',message:'工作台连接已失效',details:{}}});
const error=text=>({kind:'error',text});
const success={kind:'success'};

// A view is minted on the authenticated owner Peer, then bound by a Remote
// command to the Agent resolved by the Host. Neither leg accepts identity fields.
export function channel(ctx,{timeout=45000,heartbeat=10000}={}){
 const views=new Map();
 function drop(v){
  if(!views.delete(v.key))return;
  v.lifetime.abort();v.peer.signal.removeEventListener('abort',v.close);
  clearInterval(v.timer);v.job?.abort.abort();v.wake?.();v.store?.close();
 }
 function valid(v){
  if(!views.has(v.key)||v.peer.signal.aborted)return false;
  if(!v.agent)return true;
  const {agent,owner,provider,model}=v;
  const live=ctx.xrunsIdentity.sessionForModel(String(agent.session.id));
  const route=agent.model.current();
  return agent.session.id===v.sid&&live===owner&&ctx.xrunsIdentity.resolveSession(undefined,v.peer)===owner&&ctx.xrunsIdentity.sessionIsActive(live)&&
   live.userId===v.user&&live.tenantId===v.tenant&&route?.provider===provider&&route?.model===model;
 }
 function verify(v){
  try{if(valid(v))return true}catch{}
  drop(v);return false;
 }
 const off=ctx.xrunsIdentity.onSessionsChanged(()=>{for(const v of views.values())verify(v)});
 function create(peer){
  if(views.size>=16)return deny();
  const v={key:randomUUID(),peer,lifetime:new AbortController(),seen:Date.now(),seq:0};
  v.close=()=>drop(v);views.set(v.key,v);peer.signal.addEventListener('abort',v.close,{once:true});
  v.timer=setInterval(()=>{if(Date.now()-v.seen>heartbeat*3)drop(v);else verify(v)},250);
  v.timer.unref?.();return ok(v.key);
 }
 function wait(v,signal){
  return new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);v.wake=null;resolve()};
   const timer=setTimeout(done,heartbeat);v.wake=done;signal.addEventListener('abort',done,{once:true});
   if(signal.aborted)done();
  });
 }
 async function rpc(endpoint,p,signal,peer){
  if(peer?.principal?.kind!=='owner'||peer.signal.aborted||signal.aborted)return deny();
  if(endpoint==='open'&&exact(p,[]))return create(peer);
  const v=views.get(p?.key);
  if(!v||peer!==v.peer||!verify(v))return deny();
  v.seen=Date.now();
  if(endpoint==='close'&&exact(p,['key'])){drop(v);return ok(true)}
  if(!v.agent)return deny();
  if(endpoint==='cancel'&&exact(p,['key','seq'])&&Number.isSafeInteger(p.seq)){
   if(v.job?.seq===p.seq)v.job.abort.abort();
   if(p.seq===v.seq+1)v.cancelNext=p.seq;
   return ok(true);
  }
  if(endpoint!=='next'||!exact(p,['key'])||v.wake)return deny();
  if(!v.frame)await wait(v,signal);
  if(signal.aborted||!verify(v))return deny();
  const value=v.frame??{kind:'alive'};v.frame=null;return ok(value);
 }
 async function command({agent,rawInput,signal}){
  let p;try{p=JSON.parse(rawInput)}catch{return error('INVALID')}
  const v=views.get(p?.key);
  if(!v||!verify(v)||signal.aborted)return error('CLOSED');
  if(p.op==='bind'&&exact(p,['op','key'])&&!v.agent){
   const sid=agent.session.id,identity=ctx.xrunsIdentity,owner=identity.sessionForModel(String(sid));
   const route=agent.model.current();
   if(!owner||owner.userId==null||owner.tenantId==null||!identity.sessionIsActive(owner)||
      identity.resolveSession(undefined,v.peer)!==owner||!['runsi-dev','runsi-prod','xruns'].includes(route?.provider)||!route.model){drop(v);return error('CLOSED')}
   Object.assign(v,{agent,sid,owner,user:owner.userId,tenant:owner.tenantId,provider:route.provider,model:route.model,store:nativeWorkspace()});
   return success;
  }
  if(agent!==v.agent||!exact(p,['op','key','seq','data'])||!Object.hasOwn(schema,p.op)||!exact(p.data,schema[p.op])||
     !Number.isSafeInteger(p.seq)||p.seq!==v.seq+1||JSON.stringify(p.data).length>16000)return error('INVALID');
  if(v.job)return error('BUSY');
  v.seq=p.seq;
  if(v.cancelNext===p.seq){v.frame={seq:p.seq,kind:'failure',reason:'cancelled'};v.wake?.();return success}
  const job=v.job={seq:p.seq,abort:new AbortController()};
  const deadline=AbortSignal.timeout(timeout);
  const stop=AbortSignal.any([signal,v.lifetime.signal,job.abort.signal,deadline]);
  let text='',adapter;
  function publish(frame){
   if(v.job!==job||!verify(v))return;
   v.frame={seq:p.seq,...frame};v.wake?.();
  }
  try{
   adapter=bindModel(ctx,{agent,signal:stop},v.lifetime.signal,delta=>{
    text+=delta;publish({kind:'preview',text});
   });
   const stopped=new Promise((_,reject)=>stop.addEventListener('abort',()=>reject(Error('STOP')),{once:true}));
   const value=await Promise.race([v.store.run('/api/'+p.op,p.data,{...adapter,native:true}),stopped]);
   if(value.user)value.user={id:'fixture',name:'示例用户'};
   adapter.check();publish({kind:'done',value});return success;
  }catch(e){
   publish({kind:'failure',reason:deadline.aborted||e.name==='TimeoutError'?'timeout':stop.aborted?'cancelled':e.status===400?'invalid':'failed'});
   return success;
  }finally{adapter?.close();v.job=null}
 }
 return {rpc,command,dispose(){off();for(const v of views.values())drop(v)}};
}
