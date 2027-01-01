import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasProvider,filterTodos,createContributions,observeProvider} from './contributions.mjs';
import {launch,openBusiness} from './actions.mjs';
const grant={connected:true,user:{id:9},identity_matches:true,scopes:[{module:'atlas',actions:['read']}]};
const tasks={user_id:9,items:[{id:1,title:'A',status:'open',due_at:'2027-02-04',private_note:'omit'},{id:2,title:'B',status:'done'}]};
const ok=value=>({ok:true,value});
function provider(status=grant,result=ok(tasks),after=status){
 const calls=[];
 const p=atlasProvider({connection:{rpc:{call:async(path,op,body,signal)=>{
  assert.equal(path,'/partner-atlas');assert.deepEqual(body,{});assert(!signal.aborted);calls.push(op);
  return op==='status'?ok(calls.length===1?status:after):result;
 }}}});
 return {calls,p,read:()=>p.read(new AbortController().signal)};
}
test('only own items and source fields; independent source, status and category filters',async()=>{
 const x=provider(),snapshot=await x.read();assert.deepEqual(x.calls,['status','my-tasks','status']);
 assert.equal(snapshot.state,'ready');assert(!JSON.stringify(snapshot).includes('omit'));
 const sources=[{...snapshot,panelId:x.p.panelId,label:'Source'}];
 const filter=(s,f='all',a='all')=>filterTodos([{id:'1',area:'learning',done:false}],sources,s,f,a);
 assert.equal(filter('all').length,3);assert.equal(filter('app','open','work')[0].due,'2027-02-04');
 assert.equal(filter('app','open')[0].sourceId,'1');
 assert.equal(filter('app','done')[0].text,'B');assert.equal(filter('all','open','learning').length,1);
 assert.equal(filter('task').length,0);assert.equal(filter('self').length,1);
});
test('missing grant, expired, service failure, identity mismatch and scope denial do not query',async()=>{
 for(const [s,state] of [[{reason:'not_connected'},'connect'],[{reason:'authorization_expired_or_revoked'},'connect'],[{reason:'service_unavailable'},'error'],[{...grant,identity_matches:false},'identity'],[{...grant,scopes:[]},'denied']]){
  const x=provider(s);assert.deepEqual(await x.read(),{state,items:[]});assert.deepEqual(x.calls,['status']);
 }
});
test('old interface, changed account, unknown status and legitimate empty are distinct',async()=>{
 for(const [r,state] of [[{ok:false,error:{code:'unsupported_operation'}},'upgrade'],[ok({...tasks,user_id:2}),'identity'],[ok({user_id:9,items:[{id:2,title:'B',status:'???'}]}),'error'],[ok({user_id:9,items:[]}),'ready']])assert.deepEqual(await provider(grant,r).read(),{state,items:[],...(state==='ready'?{owner:'9'}:{})});
});
test('grant, read scope and owner must still match after a pending query completes',async()=>{
 for(const [after,state] of [[{...grant,user:{id:10}},'identity'],[{...grant,scopes:[]},'denied'],[{connected:false,reason:'authorization_expired_or_revoked'},'connect']]){
  const x=provider(grant,ok(tasks),after);
  assert.deepEqual(await x.read(),{state,items:[]});
 }
});
test('provider lifecycle: duplicate IDs rejected, revoke and unmount discard late responses',async()=>{
 const hub=createContributions(),doc=new EventTarget(),out=[],calls=[];let notify;
 const p={panelId:'test',subscribe:f=>{notify=f;return ()=>{notify=null}},read:signal=>new Promise(resolve=>calls.push({resolve,signal}))};
 const off=hub.register(p);assert.throws(()=>hub.register(p));const stop=observeProvider(p,s=>out.push(s),doc);
 await Promise.resolve();notify();await Promise.resolve();assert(calls[0].signal.aborted);
 stop();off();off();assert.equal(notify,null);assert.equal(hub.getSnapshot().length,0);
 for(const c of calls)c.resolve({state:'ready',items:[{}]});await new Promise(r=>setImmediate(r));assert.deepEqual(out,[{state:'loading',items:[]}]);
});
test('hidden-at-mount still loads; focus rechecks status, hide clears and disposal detaches',async t=>{
 const doc=Object.assign(new EventTarget(),{hidden:true,defaultView:new EventTarget()});
 const out=[];let done=false;
 const stop=observeProvider({read:async()=>({state:'ready',items:[{id:'1',done}]})},v=>out.push(v),doc);
 t.after(stop);
 const tick=()=>new Promise(r=>setImmediate(r));
 await tick();assert.equal(out.at(-1).items[0].done,false);
 doc.dispatchEvent(new Event('visibilitychange'));assert.deepEqual(out.at(-1),{state:'paused',items:[]});
 done=true;doc.hidden=false;doc.defaultView.dispatchEvent(new Event('focus'));await tick();
 assert.equal(out.at(-1).items[0].done,true);stop();const n=out.length;
 doc.defaultView.dispatchEvent(new Event('focus'));await tick();assert.equal(out.length,n);
});
test('0.3.2 scope forms, authorization errors, native source and draft handoff',async()=>{
 assert.equal((await provider({...grant,scopes:['atlas.read']}).read()).state,'ready');
 for(const [code,state] of [['permission_denied','denied'],['host_identity_unavailable','identity'],['service_unavailable','error']]){
  assert.deepEqual(await provider(grant,{ok:false,error:{code}}).read(),{state,items:[]});
 }
 const {panelId,scene}=provider().p;let selected,draft;
 const ctx={slots:{entriesOfSlot:()=>[{options:{id:panelId,key:panelId}}]},layout:{selectPanel:id=>selected=id},uiWorkspace:{startSession:(_,opts)=>draft=opts}};
 assert(openBusiness(ctx,panelId));assert.equal(selected,panelId);
 launch(ctx,scene,true,'测试伙伴，核对清单');assert.equal(draft.whenDraftExists,'append');
 for(const text of ['测试伙伴，核对清单','atlas_create_followup_draft','不要代为确认','atlas_my_tasks'])assert(draft.prompt.includes(text));
});
