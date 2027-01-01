// Isolated Desktop contract test. Run with ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE".
// Real Host question service and shipped client plugins; no live account, transport or user input.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {nativeSource} from './native-tasks.mjs';
const req=createRequire(import.meta.url);
const load=name=>req(req.resolve('@deepseek-ai/'+name,{paths:[process.env.DSH_INSTALL_DIR]}));
function store(value){
 const listeners=new Set();
 return {getSnapshot:()=>value,set(next){value=next;for(const f of listeners)f()},subscribe(f){listeners.add(f);return ()=>listeners.delete(f)}};
}
function fixture(){
 const ids=['source','other'];const byId=Object.fromEntries(ids.map(id=>[id,{id,displayTitle:id,retainedBy:{}}]));
 const trace=[],events={},noop=()=>{},gate=(_id,_op,f)=>f();
 const ctx={get:key=>ctx[key],locale:{register:noop,bind:()=>s=>s},slots:{inject:noop,register:noop,registerFactory:noop,provideRoot:noop},
  inject:noop,contextMenus:{register:noop},reflect:{provide:noop},on:noop,shortcuts:{register:noop,registerFixed:noop},uiConversation:{events:{register:noop}},
  remote:{$on:(name,listener)=>{events[name]=listener}},remoteAccess:{whenResourceAccess:(_type,...args)=>gate(...args)},
  sessions:{list:store({ids,byId,phase:'ready',projectionsBySession:{}}),scopeOf:owner=>owner.id,binding:noop,subagentAddress:noop,
   retain:(id,opt)=>{if(opt.source==='mainView')trace.push(id);return {sessionId:id,release:noop}}},
  workspaces:{list:store({items:ids.map(id=>({title:id+' work',workspaceId:'w'+id,sessionIds:[id]})),archivedSessionIds:[],phase:'ready'})},
  layout:{selectPanel:id=>trace.push(id)},effect:(f,label)=>label==='ui-workspace: Workspace navigation policy'?noop:f()};
 const deps={'@deepseek-ai/dsh-client-ui-slots/client':{standardHookPropName:n=>'use'+n},'@deepseek-ai/cordis':{Service:class{constructor(c,name){this.ctx=c;c[name]=this}}},
  '@deepseek-ai/dsh-client-store':{createSnapshotStore:store,defineStore:()=>({create:()=>({actions:{}})}),notifySubscribers:set=>{for(const f of set)f()}},
  'react':{memo:x=>x,createContext:()=>({}),forwardRef:x=>x}};
 function client(name){
  let mod;
  globalThis.window={__ModuleLoader__:{load:({factory})=>{mod=factory(id=>deps[id]??{})}}};
  req(resolve(process.env.DSH_INSTALL_DIR,'../dsh-client-ui-'+name+'/lib/client.js'));
  return mod;
 }
 const {UiSession}=client('session');new UiSession(ctx,ctx.sessions);ctx.uiSession.sessionStatus=store(new Map());
 client('user-questions').apply(ctx);
 client('workspace').apply(ctx,{recentViewLimit:store(0)});
 const {Context}=load('cordis');const host=new Context();
 const {UserQuestionService}=load('dsh-user-questions');const service=new UserQuestionService(host);
 host.on('user-questions/request',(request,next)=>events['user-questions/request'].call({id:'source'},request,next));
 return {ctx,trace,service,host,events,client};
}
test('DSH ask → native composer → Workbench → openSession → answer and remove',{skip:!process.versions.electron},async()=>{
 const {ctx,trace,service,events,client}=fixture();
 const pending=ctx.uiSession.pendingInteractions;
 const waiting=service.ask({questions:[{id:'pick',question:'选择测试范围'}]});
 await new Promise(resolve=>setImmediate(resolve));
 const source=nativeSource(ctx);const stop=source.subscribe(()=>{});
 try{
  const [task]=source.getSnapshot().rows;assert.equal(task.kind,'question');assert.equal(task.workspace,'source work');
  assert(task.open());assert.deepEqual(trace,['source',null]);
  const reply={answers:[{id:'pick',selected:[],custom:'仅当前项目'}]};
  await pending.getSnapshot().get('source').answer(reply);
  assert.deepEqual(await waiting,reply);assert.equal(source.getSnapshot().rows.length,0);assert.equal(task.open(),false);

  client('approval').apply(ctx);
  const cancel=new AbortController();
  const decision=events['approval/request'].call({id:'other'},{toolName:'fixture',signal:cancel.signal},()=>assert.fail());
  const plan=service.ask({questions:[{id:'plan',question:'审核计划',detail:'测试方案',options:[{label:'通过'},{label:'调整'}],intent:{kind:'plan-review',approve:'通过'}}]});
  await new Promise(resolve=>setImmediate(resolve));
  const [a,b]=source.getSnapshot().rows;
  assert.deepEqual([a.kind,b.kind],['plan-review','approval']);
  assert(b.open());assert.deepEqual(trace.slice(-2),['other',null]);
  cancel.abort();await assert.rejects(decision);assert(!b.open());
  assert(a.open());await pending.getSnapshot().get('source').answer({answers:[{id:'plan',selected:['调整']}]});
  await plan;assert.deepEqual(source.getSnapshot().rows,[]);

  // The real Host deadline cancels the client's request; no decision is sent.
  ctx.remote.userQuestions={watchTimeout:async function*(){yield {held:true}}};
  const expired=service.ask({questions:[{id:'expire',question:'限时测试'}],timeoutMs:50});
  assert.equal(source.getSnapshot().rows.length,1);
  await assert.rejects(expired,/timed out/);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(source.getSnapshot().rows,[]);
 }finally{stop()}
});
