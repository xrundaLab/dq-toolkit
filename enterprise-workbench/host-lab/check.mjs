import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindModel} from './adapter.mjs';
import {runCase,apply} from './index.js';

// Optional: exercise the shipped pure identity resolver with synthetic principals only.
const resolver=process.env.WB_IDENTITY_MODULE
 ?(await import(process.env.WB_IDENTITY_MODULE)).createIdentitySessionAccess:null;
function harness(){
 const session={id:'fixture-session'},route={provider:'runsi-dev',model:'fixture'};
 const exec={agent:{session,model:{current:()=>route}},signal:new AbortController().signal};
 const owner={userId:'user-a',tenantId:'org-a',expiresAt:100};
 const desktop=[{session:owner}],listeners=new Set(),lifetime=new AbortController();
 const active=s=>s.expiresAt>10&&desktop.some(e=>e.session===s);
 const identity=resolver?resolver({peers:new Map(),desktopSessions:()=>desktop,now:()=>10,
  userWorkspaces:()=>[{sessionIds:['fixture-session']}]}) : {
  sessionIsActive:active,sessionForModel:id=>id==='fixture-session'&&desktop.length===1?desktop[0].session:undefined};
 identity.onSessionsChanged=fn=>{listeners.add(fn);return ()=>listeners.delete(fn)};
 const ctx={xrunsIdentity:identity,llm:{stream(){throw Error('unexpected request')}}};
 return {ctx,exec,route,session,owner,desktop,listeners,lifetime,notify:()=>listeners.forEach(fn=>fn())};
}
const end=kind=>({type:'finish',reason:{kind}});
test('assembled input is identical to V0.2',()=>{
 for(const file of ['tools.mjs','date.mjs','model-turn.mjs','qa/model-cases.json']){
  assert.deepEqual(readFileSync(new URL('../'+file,import.meta.url)),readFileSync(new URL('./shared/'+file.split('/').at(-1),import.meta.url)));
 }
});
test('no authorization, invalid owner, ambiguous identity, wrong provider or invalid case: zero requests',async()=>{
 for(const change of [h=>h.desktop.pop(),h=>h.owner.expiresAt=0,h=>h.desktop.push({session:{...h.owner,userId:'user-b'}}),
  h=>h.session.id='unknown',h=>h.route.provider='other',h=>h.exec.agent=null]){
  const h=harness();change(h);
  await assert.rejects(runCase(h.ctx,h.exec,h.lifetime.signal,1),/NOT_AUTHORIZED|NO_RUNSI_SESSION/);
 }
 const h=harness();await assert.rejects(runCase(h.ctx,h.exec,h.lifetime.signal,16),/INVALID_CASE/);
});
for(const [name,change] of Object.entries({
 logout:h=>h.desktop.pop(),switch:h=>h.desktop[0]={session:{...h.owner,userId:'user-b'}},
 tenant:h=>h.owner.tenantId='other',expiry:h=>h.owner.expiresAt=0,
 session:h=>h.session.id='other',model:h=>h.route.model='other',unload:h=>h.lifetime.abort()
}))test('discard in-flight output on '+name,async()=>{
 const h=harness(),chunks=[];let stopped=false;
 h.ctx.llm.stream=async function*({signal}){
  yield {type:'text-delta',text:'before'};change(h);h.notify();stopped=signal.aborted;
  yield {type:'text-delta',text:'late'};yield end('stop');
 };
 await assert.rejects(runCase(h.ctx,h.exec,h.lifetime.signal,1,x=>chunks.push(x)));
 assert(stopped);assert.deepEqual(chunks,['before']);assert.equal(h.listeners.size,0);
});
test('expiry without notification blocks dispatch and subsequent calls',async()=>{
 const h=harness();let calls=0;
 h.ctx.llm.stream=async function*(){calls++;yield {type:'block-end',block:{type:'tool-call',name:'list_partners',arguments:'{}'}};h.owner.expiresAt=0;yield end('tool-calls')};
 for(let i=0;i<2;i++)await assert.rejects(runCase(h.ctx,h.exec,h.lifetime.signal,3));assert.equal(calls,1);
});
test('streaming preserves deltas once; only model text history; no credential fields',async()=>{
 const h=harness(),parts=[];
 Object.defineProperty(h.owner,'token',{get(){throw Error('credential read')}});
 h.ctx.llm.stream=async function*(o){
  assert.equal(o.sessionId,h.session.id);assert.equal(o.model,h.route.model);assert.equal(o.tools.length,4);
  assert.deepEqual(o.messages.map(m=>m.content[0].text),['hi','ok','next']);
  yield {type:'text-delta',text:'a'};assert.deepEqual(parts,['a']);h.notify();
  yield {type:'text-delta',text:'b'};yield {type:'block-end',block:{type:'text',text:'ab'}};
  yield {type:'usage',usage:{inputTokens:5,outputTokens:2,totalTokens:7,private:'never'}};yield end('stop');
 };
 const m=bindModel(h.ctx,h.exec,h.lifetime.signal,x=>parts.push(x));
 try{
  assert.deepEqual(await m.decide('next',[{kind:'detail',text:'private'},{kind:'text',modelResponse:true,p:'hi',text:'ok'}]),{text:'ab'});
  assert.deepEqual(parts,['a','b']);assert.equal(m.metrics.usage.total,7);assert.equal(m.metrics.usage.cost,null);assert(!JSON.stringify(m.metrics).includes('never'));
 }finally{m.close()}
});
test('reject incomplete stream, extra calls, invalid arguments and confirmation',async()=>{
 const call=(name,args='{}')=>({type:'block-end',block:{type:'tool-call',name,arguments:args}});
 for(const events of [[end('max-tokens')],[{type:'text-delta',text:'partial'}],[call('confirm'),end('tool-calls')],
  [call('my_followups','{"user":"other"}'),end('tool-calls')],[call('list_partners'),call('list_partners'),end('tool-calls')],
  [call('prepare_followup','{"title":"x","due":"2027-02-30"}'),end('tool-calls')]]){
  const h=harness();h.ctx.llm.stream=async function*(){yield* events};
  await assert.rejects(runCase(h.ctx,h.exec,h.lifetime.signal,1));assert.equal(h.listeners.size,0);
 }
});
test('registration: tool accepts a case number only, errors are sanitized',async()=>{
 const h=harness();let def,dispose;
 apply({...h.ctx,tools:{register:d=>{def=d}},effect:f=>{dispose=f()}});
 assert.deepEqual(Object.keys(def.parameters.properties),['number']);assert.equal(def.parameters.additionalProperties,false);
 h.ctx.llm.stream=async function*(){throw Error('private host diagnostic')};
 assert.equal(JSON.parse(await def.execute({number:1},h.exec)).error,'CALL_STOPPED');dispose();
});
