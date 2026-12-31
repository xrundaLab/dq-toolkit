import {parseCall,tools} from './shared/tools.mjs';
import {instructions} from './shared/model-turn.mjs';

const count=x=>Number.isSafeInteger(x)&&x>=0?x:null;
function measure(u){
 return {input:count(u.inputTokens),output:count(u.outputTokens),cached:count(u.cacheReadTokens),total:count(u.totalTokens),
  cost:Number.isFinite(u.cost)&&u.cost>=0?u.cost:null,currency:typeof u.currency==='string'&&/^[A-Z]{3}$/.test(u.currency)?u.currency:null};
}

// No browser-supplied route, credential, account, session or tool registry.
export function bindModel(ctx,exec,lifetime,onText=()=>{}){
 const agent=exec?.agent,identity=ctx.xrunsIdentity;
 const sessionId=agent?.session?.id,route=agent?.model?.current?.();
 if(!sessionId||!route?.model||!['runsi-dev','runsi-prod','xruns'].includes(route.provider))throw Error('NO_RUNSI_SESSION');
 const {provider,model}=route;
 const owner=identity.sessionForModel(String(sessionId));
 if(!owner||!identity.sessionIsActive(owner))throw Error('NOT_AUTHORIZED');
 const {userId,tenantId}=owner;
 if(userId==null||tenantId==null)throw Error('NO_OWNER');
 const invalid=new AbortController();
 const signal=AbortSignal.any([invalid.signal,lifetime,exec.signal,AbortSignal.timeout(45000)].filter(Boolean));
 function check(){
  signal.throwIfAborted();
  const current=agent.model.current();
  if(agent.session.id!==sessionId||current?.provider!==provider||current?.model!==model||
   identity.sessionForModel(String(sessionId))!==owner||!identity.sessionIsActive(owner)||
   owner.userId!==userId||owner.tenantId!==tenantId){
   invalid.abort();throw Error('SESSION_CHANGED');
  }
 }
 check();
 const unsubscribe=identity.onSessionsChanged(()=>{try{check()}catch{invalid.abort()}});
 const metrics={provider,model,usage:null,firstTextMs:null,deltas:0,elapsedMs:null};
 async function decide(prompt,history=[]){
  check();
  const start=performance.now(),elapsed=()=>Math.round(performance.now()-start);
  const messages=history.filter(x=>x.modelResponse&&x.kind==='text').slice(-6).flatMap(x=>[
   {role:'user',content:[{type:'text',text:x.p}]},{role:'assistant',content:[{type:'text',text:x.text}]}]);
  messages.push({role:'user',content:[{type:'text',text:prompt}]});
  const options={sessionId,provider,model,signal,system:instructions,messages,maxTokens:800,
   tools:structuredClone(tools.map(t=>t.function))};
  let text='',blocks='',finish;const calls=[];
  try{
   for await(const chunk of ctx.llm.stream(options)){
    check();if(finish)throw Error('TRAILING_EVENT');
    if(chunk.type==='text-delta'){
     if(typeof chunk.text!=='string'||text.length+chunk.text.length>10000)throw Error('INVALID_TEXT');
     metrics.firstTextMs??=elapsed();metrics.deltas++;text+=chunk.text;onText(chunk.text);
    }else if(chunk.type==='usage')metrics.usage=measure(chunk.usage);
    else if(chunk.type==='block-end'){
     const b=chunk.block;
     if(b.type==='text')blocks+=b.text;
     if(b.type==='tool-call')calls.push({type:'function',function:{name:b.name,arguments:b.arguments}});
    }else if(chunk.type==='finish')finish=chunk.reason?.kind??chunk.reason;
   }
   check();
   if(finish==='tool-calls')return {call:parseCall(calls)};
   if(finish!=='stop'||calls.length||!(text||blocks).trim()||blocks.length>10000)throw Error('INCOMPLETE');
   if(!text)onText(blocks);
   return {text:text||blocks};
  }finally{metrics.elapsedMs=elapsed()}
 }
 return {enabled:true,toolMode:true,decide,check,metrics,close(){invalid.abort();unsubscribe?.()}};
}
