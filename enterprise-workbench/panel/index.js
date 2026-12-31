import {randomUUID} from 'node:crypto';
import {tools,parseCall,dispatch} from './shared/tools.mjs';
import {calendarDate} from './shared/date.mjs';
export const name='xruns-workbench-panel';
export const inject=['tools','connection','xrunsIdentity','webServer'];
const sample={mode:'mock',items:[
 {id:'a',name:'示例伙伴 A',next:'核对素材清单',timeline:[['12-29','核对需求']]},
 {id:'b',name:'示例伙伴 B',next:'预约演示',timeline:[['12-30','预约演示']]}
],todos:[]};
const denied=()=>({ok:false,error:{code:'workbench/unavailable',message:'当前待办不可用',details:{}}});
export function apply(ctx){
 const identity=ctx.xrunsIdentity;
 // No browser identity keys. Each live login owns its own temporary task list.
 const lists=new Map();
 const prune=()=>{for(const login of lists.keys())if(!identity.sessionIsActive(login))lists.delete(login)};
 ctx.effect(()=>{const off=identity.onSessionsChanged(prune);return ()=>{off();lists.clear()}});
 ctx.connection.rpc.handle('/xwb-todos',async(op,b,signal,peer)=>{
  if(signal.aborted||peer.signal.aborted||peer.principal.kind!=='owner')return denied();
  const login=identity.resolveSession(undefined,peer);
  if(!login||!identity.sessionIsActive(login)||login.userId==null||login.tenantId==null)return denied();
  const fields={read:[],add:['text','due','area','scope'],set:['id','done','scope'],remove:['id','scope']};
  if(!Object.hasOwn(fields,op)||!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!fields[op].includes(k)))return denied();
  let list=lists.get(login);
  if(!list||list.user!==login.userId||list.tenant!==login.tenantId){
   list={user:login.userId,tenant:login.tenantId,scope:randomUUID(),items:[]};lists.set(login,list);
  }
  if(op!=='read'&&list.scope!==b.scope)return denied();
  if(op==='add'){
   if(typeof b.text!=='string'||!b.text.trim()||b.text.length>500||!['work','learning'].includes(b.area)||
      (b.due!==''&&!calendarDate(b.due))||list.items.length>=200)return denied();
   list.items.unshift({id:randomUUID(),text:b.text.trim(),due:b.due,area:b.area,done:false});
  }else if(op!=='read'){
   const i=list.items.findIndex(x=>x.id===b.id);if(i<0)return denied();
   if(op==='remove')list.items.splice(i,1);
   else if(typeof b.done==='boolean')list.items[i].done=b.done;else return denied();
  }
  return {ok:true,value:{scope:list.scope,items:structuredClone(list.items)}};
 });
 // The host owns the loop and guard pipeline. Only synthetic, read/draft-only tools.
 for(const {function:spec} of tools){
  ctx.tools.register({...spec,description:'仅在明确要求工作台虚构星图示例时使用，不访问真实客户。'+spec.description,
   output:{schema:{type:'string'},render:(_,value)=>[{type:'text',text:value}]},
   async execute(args,exec){
    const sid=exec.agent?.session?.id,owner=sid&&identity.sessionForModel(String(sid));
    if(exec.signal?.aborted||!owner||!identity.sessionIsActive(owner))return '会话未授权';
    try{
     const call=parseCall([{type:'function',function:{name:spec.name,arguments:JSON.stringify(args)}}]);
     // Host tools have no access to other messages. Require an explicit fixture name;
     // never infer a selection from a different turn or an employee identity.
     if(['partner_detail','prepare_followup'].includes(call.name)&&!call.args.partner)return '请明确指定示例伙伴 A 或 B。';
     const turn={p:call.args.partner||'',kind:'text'};
     dispatch(call,sample,{},turn);
     const result=turn.kind==='detail'?sample.items.find(x=>x.id===turn.partner):turn.kind==='list'?sample.items:
      turn.kind==='followups'?sample.todos:turn.kind==='draft'?{partner:turn.partner,draft:turn.draft,status:'pending',submitted:false}:turn.text;
     return JSON.stringify({source:'虚构星图 · 未接入正式业务',result});
    }catch{return '参数或日期无效，未执行操作'}
   }});
 }
}
