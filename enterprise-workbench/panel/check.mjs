import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apply} from './index.js';
import {discover,launch,openBusiness,taskOptions} from './actions.mjs';
import {webHref,webApps} from './preferences.mjs';
import {filterTodos,openCounts,rankBars} from './contributions.mjs';
test('open breakdown excludes suggestions, completed items and unavailable providers',()=>{
 const items=[{id:'1',done:false},{id:'2',done:true}];
 const providers=[{panelId:'a',state:'ready',items},{panelId:'b',state:'error',items}];
 const rows=filterTodos(items,providers,'all','open','all',[{source:'task',done:false}]);
 assert.deepEqual(openCounts([...rows,{source:'suggestion',done:false},{source:'app',done:true}]),{task:1,app:1,self:1,total:3});
});
test('rank bars use each category maximum, including ties and zero',()=>{
 for(const rows of Object.values(JSON.parse(read('demo.json')).ranks)){
  const max=Math.max(...rows.map(([,v])=>v));
  for(const [,v,width] of rankBars(rows))assert.ok(Math.abs(parseFloat(width)*max/100-v)<1e-8);
 }
 assert.deepEqual(rankBars([['a',0]]),[['a',0,'0%']]);
 assert.deepEqual(rankBars([['a',1],['b',2],['c',2]]).map(r=>r[2]),['50%','100%','100%']);
});
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const keys=['xruns-knowledge-settings','xruns-creator-templates','conversation','xruns-workbench'];
function client(){
 const calls=[],panels=[];
 return {calls,panels,slots:{entriesOfSlot:n=>n==='main'?keys.map(key=>({options:{key}})):[...keys,'orphan'].map(id=>({options:{id,label:()=>id}}))},
  layout:{selectPanel:k=>panels.push(k)},uiWorkspace:{startSession:(...args)=>calls.push(args)}};
}
function host(t){
 const tools=new Map(),effects=[];let rpc,notify;
 const peer={principal:{kind:'owner'},signal:new AbortController().signal};
 const x={login:{tenantId:1,userId:1},tools,peer};
  const records=new Map();
  apply({storageDomain:{open:async spec=>{
   assert.match(spec.name,/^[a-z][a-z0-9_]*$/);
   return {table:()=>({get:k=>records.get(k),put:(k,v)=>records.set(k,v)}),close(){}};
  }},tools:{register:tool=>tools.set(tool.name,tool)},effect:start=>effects.push(start()),
  connection:{rpc:{handle:(path,fn)=>{if(path==='/xwb-todos')rpc=fn;else assert.equal(path,'/xwb-insights')}}},
  xrunsIdentity:{resolveSession:()=>x.login,sessionForModel:id=>id==='owned'?x.login:null,
   sessionIsActive:s=>!!s&&s===x.login,onSessionsChanged:f=>{notify=f;return ()=>{}}}});
 x.call=(op,b={},p=peer)=>rpc(op,b,new AbortController().signal,p);
 x.logout=()=>{x.login=null;notify()};t.after(()=>effects.forEach(fn=>fn()));return x;
}
test('native destinations only; removed panels disable navigation',()=>{
 const c=client();assert.deepEqual(discover(c).map(x=>x.id),keys.slice(0,2));
 assert(openBusiness(c,keys[0]));assert(openBusiness(c,keys[1]));assert(!openBusiness(c,'https://example.invalid'));
 c.slots.entriesOfSlot=()=>[];assert(!openBusiness(c,keys[0]));assert.deepEqual(c.panels,keys.slice(0,2));
 assert(webHref(webApps[0].url));for(const u of ['javascript:x','http://x','https://u:p@x','https://x/?token=s'])assert.equal(webHref(u),null);
});
test('DSH draft contains scene, user intent and constraints; no auto-send or overwrite',()=>{
 const c=client();launch(c,'general',true,'  梳理学习计划  ');launch(c,'meeting',false);
 for(const [id,opts] of c.calls){assert.equal(id,undefined);assert.equal(opts.whenDraftExists,'append');assert.match(opts.prompt,/不执行正式写入/)}
 assert.match(c.calls[0][1].prompt,/个人工作台.*\n任务：梳理学习计划/);assert.equal(c.calls[1][1].agentPreset,'xruns-knowledge');
 assert.throws(()=>taskOptions('partner',false));assert.throws(()=>taskOptions('general',true,'  '));assert.throws(()=>taskOptions('other',false));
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
test('no demo tools; shortcut references follow tenant and user, not login',async t=>{
 const x=host(t);assert.equal(x.tools.size,0);
 const {scope}=(await x.call('read')).value,groups=[{name:'常用',refs:['app:future','web:mall']}];
 assert(!(await x.call('prefs',{scope,groups:[]})).ok);
 assert((await x.call('prefs',{scope,groups})).ok);
 x.logout();x.login={userId:1,tenantId:2};assert.equal((await x.call('read')).value.groups,null);
 x.login={userId:1,tenantId:1};assert.deepEqual((await x.call('read')).value.groups,groups);
});
test('release contains no private shell, model transport or second conversation',()=>{
 const script=read('client.js');assert.match(script,/sidebar\.panellist/);assert.match(script,/name:'main',key/);
 assert.doesNotMatch(script,/iframe|showModal|attachShadow|innerHTML|\.llm\.|localStorage|\/api\/conversation|wb-native|\.session\.prompt/);
 const css=read('panel.css');
 assert.match(css,/--xwb-brand:#7040D8;/);
 assert.doesNotMatch(css.replace('--xwb-brand:#7040D8;',''),/100vw|100vh|position:\s*fixed|#[A-Fa-f0-9]{3,8}/);
 assert.equal(read('shared/date.mjs'),read('../date.mjs'));
 const data=JSON.parse(read('demo.json'));assert.equal(data.report.length,5);assert.equal(data.metrics.length,4);assert.equal(Object.keys(data.ranks).length,4);
});
test('panel bundle: personal task defaults, separate suggestion count and native disclosure',()=>{
 const script=read('client.js');
 assert.match(script,/\[personal,set\]=R.useState\(true\)/);
 assert.match(script,/\[source,selectSource\]=R.useState\('task'\)/);
 assert.match(script,/const hasNative=source==='all'\|\|source==='task'/);
 assert.match(script,/show:hasNative&&areaFilter==='all'&&filter!=='done'/);
 assert.match(script,/source==='self'&&h\('form',\{className:'xwb-add'/);
 assert.match(script,/h\('details',\s*\{className:'xwb-insight'\}/);
 assert.match(script,/visible\.size/);
 assert.match(script,/valid\.current&&sourceInfo\(ctx,item\)\)ctx\.uiWorkspace\.openSession\(item.id\)/);
 assert.doesNotMatch(script,/个人资源 · 未接入|会话拟跟进/);
});
