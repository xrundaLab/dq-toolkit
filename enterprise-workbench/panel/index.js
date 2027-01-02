import {randomUUID} from 'node:crypto';
import {parseGroups} from './preferences.mjs';
import {calendarDate} from './shared/date.mjs';
import {mountInsights} from './insight-host.mjs';
export const name='xruns-workbench-panel';
export const inject=['storageDomain','connection','xrunsIdentity','webServer','workspaceRegistry','agents','llm','tools'];
const denied=()=>({ok:false,error:{code:'workbench/unavailable',message:'当前待办不可用',details:{}}});
export function apply(ctx){
 const identity=ctx.xrunsIdentity;
 const domain=ctx.storageDomain.open({name:'xruns_workbench',version:1,
  tables:{shortcuts:{valueSchema:{parse:parseGroups}}}}).catch(()=>null);
 ctx.effect(()=>async()=>{await (await domain)?.close()});
 // No browser identity keys. Each live login owns its own temporary task list.
 const lists=new Map();
 mountInsights(ctx,lists);
 const prune=()=>{for(const login of lists.keys())if(!identity.sessionIsActive(login))lists.delete(login)};
 ctx.effect(()=>{const off=identity.onSessionsChanged(prune);return ()=>{off();lists.clear()}});
 ctx.connection.rpc.handle('/xwb-todos',async(op,b,signal,peer)=>{
  if(signal.aborted||peer.signal.aborted||peer.principal.kind!=='owner')return denied();
  const login=identity.resolveSession(undefined,peer);
  if(!login||!identity.sessionIsActive(login)||login.userId==null||login.tenantId==null)return denied();
  const fields={read:[],prefs:['groups','scope'],add:['text','due','area','scope'],set:['id','done','scope'],remove:['id','scope']};
  if(!Object.hasOwn(fields,op)||!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!fields[op].includes(k)))return denied();
  let list=lists.get(login);
  if(!list||list.user!==login.userId||list.tenant!==login.tenantId){
   list={user:login.userId,tenant:login.tenantId,scope:randomUUID(),items:[]};lists.set(login,list);
  }
  if(op!=='read'&&list.scope!==b.scope)return denied();
  const table=(await domain)?.table('shortcuts');
  const key=Buffer.from(JSON.stringify([list.tenant,list.user])).toString('base64url');
  const live=()=>!signal.aborted&&!peer.signal.aborted&&identity.sessionIsActive(login)&&login.userId===list.user&&login.tenantId===list.tenant&&lists.get(login)===list;
  if(!live())return denied();
  if(op==='prefs'){
   if(!table)return denied();
   try{await table.put(key,parseGroups(b.groups))}catch{return denied()}
   if(!live())return denied();
  }else if(op==='add'){
   if(typeof b.text!=='string'||!b.text.trim()||b.text.length>500||!['work','learning'].includes(b.area)||
      (b.due!==''&&!calendarDate(b.due))||list.items.length>=200)return denied();
   list.items.unshift({id:randomUUID(),text:b.text.trim(),due:b.due,area:b.area,done:false});
  }else if(op!=='read'){
   const i=list.items.findIndex(x=>x.id===b.id);if(i<0)return denied();
   if(op==='remove')list.items.splice(i,1);
   else if(typeof b.done==='boolean')list.items[i].done=b.done;else return denied();
  }
  return {ok:true,value:{scope:list.scope,items:structuredClone(list.items),groups:table?.get(key)??null,canSave:!!table}};
 });
}
