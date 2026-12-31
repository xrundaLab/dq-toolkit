import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apply} from './index.js';
import {available,launch,openBusiness,taskOptions} from './actions.mjs';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const keys=['xruns-knowledge-settings','xruns-creator-templates','conversation','xruns-workbench'];
function client(){
 const calls=[],panels=[];
 return {calls,panels,slots:{entriesOfSlot:n=>n==='main'?keys.map(key=>({options:{key}})):[]},
  layout:{selectPanel:k=>panels.push(k)},uiWorkspace:{startSession:(...args)=>calls.push(args)}};
}
function host(t){
 const tools=new Map(),effects=[];let rpc,notify;
 const peer={principal:{kind:'owner'},signal:new AbortController().signal};
 const x={login:{tenantId:1,userId:1},tools,peer};
 apply({tools:{register:tool=>tools.set(tool.name,tool)},effect:start=>effects.push(start()),
  connection:{rpc:{handle:(path,fn)=>{assert.equal(path,'/xwb-todos');rpc=fn}}},
  xrunsIdentity:{resolveSession:()=>x.login,sessionForModel:id=>id==='owned'?x.login:null,
   sessionIsActive:s=>!!s&&s===x.login,onSessionsChanged:f=>{notify=f;return ()=>{}}}});
 x.call=(op,b={},p=peer)=>rpc(op,b,new AbortController().signal,p);
 x.invoke=(name,args,id='owned')=>tools.get(name).execute(args,{agent:{session:{id}}});
 x.logout=()=>{x.login=null;notify()};t.after(()=>effects.forEach(fn=>fn()));return x;
}
test('native destinations only; removed panels disable navigation',()=>{
 const c=client();assert(openBusiness(c,'knowledge'));assert(openBusiness(c,'templates'));assert(!openBusiness(c,'https://example.invalid'));
 c.slots.entriesOfSlot=()=>[];assert(!available(c,'knowledge'));assert(!openBusiness(c,'knowledge'));
 assert.throws(()=>launch(c,'meeting',false));assert.deepEqual(c.panels,keys.slice(0,2));assert.equal(c.calls.length,0);
});
test('DSH draft contains scene, user intent and constraints; no auto-send or overwrite',()=>{
 const c=client();launch(c,'general',true,'  梳理学习计划  ');launch(c,'meeting',false);launch(c,'partner',false);
 for(const [id,opts] of c.calls){assert.equal(id,undefined);assert.equal(opts.whenDraftExists,'append');assert.match(opts.prompt,/不执行正式写入/)}
 assert.match(c.calls[0][1].prompt,/个人工作台.*\n任务：梳理学习计划/);assert.equal(c.calls[1][1].agentPreset,'xruns-knowledge');
 assert.match(c.calls[2][1].prompt,/demo:partner:a/);assert.throws(()=>taskOptions('general',true,'  '));assert.throws(()=>taskOptions('other',false));
});
test('task references are selected locally and only one todo is included',()=>{
 const opts=taskOptions('todo',true,'',{id:'alpha',text:'准备学习笔记',private:'hidden'});
 assert.match(opts.prompt,/local:todo:alpha/);assert.match(opts.prompt,/准备学习笔记/);assert(!opts.prompt.includes('hidden'));
 assert.match(taskOptions('report',false,'测试日报').prompt,/demo:brief:team/);
});
test('temporary personal todo add, date validation, toggle, remove',async t=>{
 const x=host(t),{scope}= (await x.call('read')).value;
 const b={scope,text:'学习笔记',area:'learning',due:'2027-02-30'};
 assert(!(await x.call('add',b)).ok);b.due='2028-02-29';
 const [item]=(await x.call('add',b)).value.items;assert.equal(item.area,'learning');
 assert((await x.call('set',{scope,id:item.id,done:true})).value.items[0].done);
 assert.deepEqual((await x.call('remove',{scope,id:item.id})).value.items,[]);
});
test('identity changes reject stale writes, unbound and non-owner requests',async t=>{
 const x=host(t),{scope}=(await x.call('read')).value;
 const b={scope,text:'A',area:'work',due:''};assert((await x.call('add',b)).ok);
 assert(!(await x.call('read',{userId:1})).ok);assert(!(await x.call('read',{}, {...x.peer,principal:{kind:'guest'}})).ok);
 x.login.tenantId=2;assert(!(await x.call('add',b)).ok);assert.deepEqual((await x.call('read')).value.items,[]);
 x.logout();assert(!(await x.call('read')).ok);x.login={userId:1,tenantId:1};assert(!(await x.call('add',b)).ok);
});
test('native four-tool registry: scope and date checks; draft never submitted',async t=>{
 const x=host(t);assert.deepEqual([...x.tools.keys()],['list_partners','partner_detail','my_followups','prepare_followup']);
 assert.match(await x.invoke('list_partners',{},'other'),/未授权/);
 assert.match(await x.invoke('my_followups',{userId:1}),/参数/);
 assert.match(await x.invoke('partner_detail',{}),/明确/);
 const args={partner:'示例伙伴 A',title:'核对清单'};
 assert.match(await x.invoke('prepare_followup',{...args,due:'2027-02-30'}),/日期/);
 const v=JSON.parse(await x.invoke('prepare_followup',args));assert.equal(v.result.status,'pending');assert.equal(v.result.submitted,false);
});
test('release contains no private shell, model transport or second conversation',()=>{
 const script=read('client.js');assert.match(script,/sidebar\.panellist/);assert.match(script,/name:'main',key/);
 assert.doesNotMatch(script,/iframe|showModal|attachShadow|innerHTML|\.llm\.|localStorage|\/api\/conversation|wb-native|\.session\.prompt/);
 assert.doesNotMatch(read('panel.css'),/100vw|100vh|position:\s*fixed|#[A-Fa-f0-9]{3,8}/);
 assert.equal(read('shared/tools.mjs'),read('../tools.mjs'));assert.equal(read('shared/date.mjs'),read('../date.mjs'));
 const data=JSON.parse(read('demo.json'));assert.equal(data.report.length,5);assert.equal(data.metrics.length,4);assert.equal(Object.keys(data.ranks).length,4);
});
