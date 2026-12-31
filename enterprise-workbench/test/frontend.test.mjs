import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createApp} from '../server.mjs';
test('frontend shell and backend integration (DOM harness, not visual browser)',async()=>{
 const app=createApp();await new Promise(r=>app.listen(0,'127.0.0.1',r));
 try{
 const base='http://127.0.0.1:'+app.address().port;
 let cookie='';const http=async(path,opts={})=>{const r=await fetch(base+path,{...opts,headers:{...opts.headers,cookie}});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return r};
 await http('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({user:'dq',password:'xruns-local-demo'})});
  const {run,get}=frontend(http);await new Promise(r=>setTimeout(r,80));
 assert.equal(run('account.id'),'dq');assert(get('#body').innerHTML.includes('团队日报'));assert(get('#body').innerHTML.includes('GitHub 活跃项目'));
 await run("runMutation('/api/prefs',{workbench:'personal'})");assert(get('#body').innerHTML.includes('学习与成长'));assert(get('#body').innerHTML.includes('我的待办'));
 run("$('#todoText').value='阅读学习材料';$('#personalArea').value='learning';$('#personalDue').value='2027-01-05';handle('addTodo')");await new Promise(r=>setTimeout(r,70));assert(get('#body').innerHTML.includes('阅读学习材料'));
 await run("sendTurn('查询最近有哪些伙伴值得跟进')");assert(get('#body').innerHTML.includes('result-table'));let id=run('state.tasks[state.current].id');
 await run("sendTurn('查看示例伙伴 A 的最新进展',state.tasks[state.current].id,'a')");assert(get('#body').innerHTML.includes('previewpane'));
 run("handle('atlasDetail:a')");await new Promise(r=>setTimeout(r,60));assert(get('#body').innerHTML.includes('返回原会话'));run("handle('backChat')");assert.equal(run('state.tasks[state.current].id'),id);
 await run("sendTurn('为示例伙伴 A 创建一条跟进待办',state.tasks[state.current].id,'a')");assert(get('#body').innerHTML.includes('确认创建'));
 run("handle('confirmDraft:'+state.tasks[state.current].turns.at(-1).id)");await new Promise(r=>setTimeout(r,70));assert(run("state.todoItems.some(x=>x.category==='app')"));
 }finally{await new Promise(r=>app.close(r))}
});

function frontend(http){
 const nodes=new Map();const get=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',textContent:'',value:'',hidden:false,classList:{add(){},remove(){},toggle(){}},focus(){},addEventListener(k,f){this[k]=f},close(){},showModal(){},insertAdjacentHTML(pos,html){if(s==='#sidebar .navlabel')get('#sidebar').innerHTML+=html;else this.innerHTML+=html},dataset:{}});return nodes.get(s)};
 const context=vm.createContext({console,document:{querySelector:get,querySelectorAll:()=>[],addEventListener(){}},fetch:http,window:{open(){}},setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:f=>f()});
 const run=x=>vm.runInContext(x,context);
 run(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'));
 return {run,get};
}

const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('partner table uses customer stage and Timeline labels opportunity separately',async()=>{
 const {run}=frontend(async()=>Response.json({error:'expired'},{status:401}));await settle();
 run("examples.push({id:'1',name:'测试伙伴',stage:'lead',project:'试点',opportunityStage:'proposal',timeline:[]})");
 const list=run('partnerTable()');assert.match(list,/客户阶段.*lead/);assert.doesNotMatch(list,/商机阶段|proposal/);
 assert.match(run('timeline(examples[0])'),/商机阶段：proposal/);
});
test('draft states: editable pending, read-only result, no unsupported creation claim',async()=>{
 const {run}=frontend(async()=>Response.json({error:'expired'},{status:401}));await settle();
 run("connection.mode='real'");
 const card=(status,remoteDraft)=>run(`draftHTML(${JSON.stringify({id:'turn',kind:'draft',status,remoteDraft,draft:{text:'<test>',notes:'note'}})})`);
 assert.match(card('pending'),/待确认.*data-field/);
 for(const [status,label] of Object.entries({remotePending:'待业务确认',confirmed:'星图已确认',failed:'业务处理失败',unavailable:'状态未核实',cancelled:'已取消'})){
  const html=card(status,'1');assert(html.includes(label));assert(html.includes('&lt;test&gt;'));
  assert.doesNotMatch(html,/<input|<textarea|confirmDraft:|任务已创建/);
 }
});
test('current session 401 still returns to login',async()=>{
 const {run,get}=frontend(async path=>path==='/api/state'
  ?Response.json({user:{id:'dq',name:'dq'},atlas:{items:[]},tasks:[],todos:[],prefs:{fav:[],workbench:'team'}})
  :Response.json({error:'expired'},{status:401}));
 await settle();assert.equal(run('account.id'),'dq');
 await run("runMutation('/api/todo',{})");
 assert.equal(run('account'),null);assert.equal(get('#loginPanel').hidden,false);
 assert.equal(run('inFlight'),false);
});
for(const outcome of ['success','failure','401','detail','detail401','network']){
 test('late A response after login B: '+outcome,async()=>{
  const a=Promise.withResolvers(),b=Promise.withResolvers();let user='dq';
  const snapshot=id=>({user:{id,name:id},atlas:{items:[],mode:'mock'},tasks:[],todos:[{text:id,category:'self'}],prefs:{fav:[],workbench:'team'}});
  const {run,get}=frontend(async path=>{
   if(path==='/api/state')return Response.json(snapshot(user));
   if(path==='/api/login'){user='colleague';return Response.json({})}
   if(path==='/api/logout')return Response.json({});
   return user==='dq'?a.promise:b.promise;
  });
  await settle();assert.equal(run('account.id'),'dq');
  const mutate="runMutation('/api/todo',{action:'create',text:'example'})";
  run(outcome.startsWith('detail')?"handle('atlasDetail:a')":mutate);
  run("handle('logout')");await settle();assert.equal(run('account'),null);
  get('#loginUser').value='colleague';await get('#loginForm').submit({preventDefault(){}});
  const before=get('#body').innerHTML;run(mutate);
  if(outcome==='network')a.reject(Error('old network error'));
  else if(outcome==='success')a.resolve(Response.json(snapshot('dq')));
  else if(outcome==='detail')a.resolve(Response.json({id:'a',name:'A',timeline:[]}));
  else a.resolve(Response.json({error:'old error'},{status:outcome.endsWith('401')?401:500}));
  await settle();assert.equal(run('account?.id'),'colleague');assert.equal(run('state.page'),'home');
  assert.equal(run('examples.length'),0);assert.equal(get('#body').innerHTML,before);
  assert.equal(get('#toast').textContent,'');assert.equal(run('inFlight'),true,'A cannot unlock B');
  b.resolve(Response.json(snapshot('colleague')));await settle();assert.equal(run('inFlight'),false);
 });
}
