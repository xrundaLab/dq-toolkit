import test from 'node:test';
import assert from 'node:assert/strict';
import {channel} from './channel.mjs';
import {connect} from './transport.mjs';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';

function setup(t,timeout=1000){
 const owner={userId:'fixture',tenantId:'one'},route={provider:'runsi-dev',model:'fixture'};
 const agent={session:{id:'slot'},model:{current:()=>({...route})}};
 const peer={principal:{kind:'owner'},signal:new AbortController().signal};
 const changes=new Set(),generations=new Set();
 const s={owner,route,agent,peer,current:owner,views:[],calls:0,generation:1,closed:[],notice(){changes.forEach(f=>f())}};
 const host=channel({xrunsIdentity:{sessionForModel:id=>id==='slot'?s.current:null,sessionIsActive:x=>x===s.current,
  resolveSession:(_,p)=>p===peer?s.current:null,onSessionsChanged(fn){changes.add(fn);return ()=>changes.delete(fn)}},
  llm:{stream(o){s.calls++;assert.deepEqual(o.tools.map(x=>x.name),['list_partners','partner_detail','my_followups','prepare_followup']);return s.stream(o)}}},{timeout});
 const client={connection:{generation:{getSnapshot:()=>s.generation,subscribe(f){generations.add(f);return ()=>generations.delete(f)}},
  rpc:{call:(ch,op,p,signal=new AbortController().signal)=>{assert.equal(ch,'/wb-native');return host.rpc(op,p,signal,peer)}}},
  remote:{commands:{async execute(id,line,attachments,signal){
   assert.equal(id,agent.session.id);assert.deepEqual(attachments,[]);assert(line.startsWith('/wb-native '));
   const rawInput=line.slice(10);assert(!/"(?:sessionId|userId|tenantId)":/.test(rawInput));
   return {ok:true,value:{result:await host.command({agent,rawInput,signal})}};
  }}}};
 s.host=host;s.open=async()=>{const view=await connect(client,'slot',r=>s.closed.push(r));if(view)s.views.push(view);return view};
 s.disconnect=()=>{s.generation++;generations.forEach(f=>f())};
 t.after(()=>{s.views.forEach(v=>v.close());host.dispose();assert.equal(changes.size,0)});return s;
}
const done=kind=>({type:'finish',reason:{kind}});
const delta=text=>({type:'text-delta',text});
const tool=(name,args)=>({type:'block-end',block:{type:'tool-call',name,arguments:JSON.stringify(args)}});
const ask=(v,prompt,id,preview)=>v.request('/api/conversation',{prompt,id},preview);

test('real transport functions: preview arrives before completion, four controlled results, mock confirmation only',async t=>{
 const s=setup(t),v=await s.open(),frames=[];
 assert.equal((await v.request('/api/state')).atlas.mode,'mock');
 const replies=[['list_partners',{}],['partner_detail',{partner:'示例伙伴 A'}],['prepare_followup',{title:'核对素材'}],['my_followups',{}]];
 s.stream=async function*(){
  if(s.calls===1){yield delta('你');await delay(10);assert.deepEqual(frames,['你']);yield delta('好');yield {type:'block-end',block:{type:'text',text:'你好'}};yield done('stop');return}
  yield delta('过渡语');await delay(3);yield tool(...replies.shift());yield done('tool-calls');
 };
 const x=await ask(v,'你好',undefined,a=>frames.push(a));const id=x.selected;
 assert.equal(x.tasks[0].turns[0].text,'你好');
 for(const [prompt,kind] of [['名单','list'],['展开示例伙伴 A','detail'],['给它拟稿','draft'],['本人任务','followups']]){
  const r=await ask(v,prompt,id),turn=r.tasks[0].turns.at(-1);assert.equal(turn.kind,kind);assert(!JSON.stringify(r).includes('过渡语'));
  if(kind==='detail'){assert.equal(r.tasks[0].panel.partner,'a');assert(r.atlas.items[0].timeline.length)}
  if(kind==='draft'){
   const form={id:turn.id,conversation:id,action:'confirm',text:'测试',due:'2027-02-30'};
   await assert.rejects(v.request('/api/draft',form),/截止日期/);form.due='2027-02-28';await v.request('/api/draft',form);
  }
  if(kind==='followups')assert.equal(r.todos.filter(x=>x.category==='app').length,1);
 }
 assert.equal(s.calls,5);assert.equal((await (await s.open()).request('/api/state')).tasks.length,0);
});
test('reject non-owner, caller identity fields, foreign Agent and spoofed route',async t=>{
 const s=setup(t),signal=new AbortController().signal;
 assert.equal((await s.host.rpc('open',{},signal,{...s.peer,principal:{kind:'other'}})).ok,false);
 const key=(await s.host.rpc('open',{},signal,s.peer)).value;
 const cmd=(p,agent=s.agent)=>s.host.command({agent,signal,rawInput:JSON.stringify({key,...p})});
 assert.equal((await cmd({op:'bind',sessionId:'claimed'})).kind,'error');
 assert.equal((await cmd({op:'bind'})).kind,'success');
 for(const data of [{user:'x'},{tenantId:'x'},{sessionId:'x'},{url:'https://example.invalid'},{model:'other'},{tools:[]}] ){
  assert.equal((await cmd({op:'conversation',seq:1,data})).kind,'error');
 }
 assert.equal((await cmd({op:'state',seq:1,data:{}},{...s.agent})).kind,'error');assert.equal(s.calls,0);
});
for(const mode of ['logout','account','tenant','model','disconnect','expired'])test('clear view and discard late frame: '+mode,async t=>{
 const s=setup(t),v=await s.open(),frames=[];
 s.stream=async function*(){yield delta('旧');await delay(5);
  if(mode==='logout')s.current=null;
  if(mode==='account')s.current={...s.owner,userId:'other'};
  if(mode==='tenant')s.owner.tenantId='other';
  if(mode==='model')s.route.model='other';
  if(mode==='disconnect')s.disconnect();
  if(mode==='expired')s.current=undefined;else s.notice();
  yield delta('迟到');yield done('stop');
 };
 await assert.rejects(ask(v,'问题',undefined,x=>frames.push(x)));assert.equal(s.closed.length,1);assert.deepEqual(frames,['旧']);
 await assert.rejects(v.request('/api/state'));
});
for(const action of ['cancel','timeout','failure'])test(action+' and safe retry',async t=>{
 const s=setup(t,40),v=await s.open();
 s.stream=async function*({signal}){
  if(s.calls===1){if(action==='failure')throw Error('do not expose');yield delta('partial');await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));return}
  yield delta('ok');yield done('stop');
 };
 await assert.rejects(ask(v,'重试',undefined,()=>{if(action==='cancel')v.cancel()}),action==='timeout'?/超时/:action==='cancel'?/取消/:/失败/);
 assert.equal((await v.request('/api/state')).tasks.length,0);
 const r=await ask(v,'重试');assert.equal(r.tasks.length,1);assert.equal(r.tasks[0].turns[0].text,'ok');
});
test('native package uses exact adapter and workbench UI, no remote fetch fallback',()=>{
 const read=n=>readFileSync(new URL(n,import.meta.url),'utf8');
 assert.equal(read('adapter.mjs'),read('../host-lab/adapter.mjs'));assert(read('client.js').includes(read('../public/app.js')));
 for(const n of ['server.mjs','tools.mjs','date.mjs','model-turn.mjs'])assert.equal(read('shared/'+n),read('../'+n));
});
