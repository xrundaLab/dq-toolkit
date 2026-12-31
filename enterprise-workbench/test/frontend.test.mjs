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
 const nodes=new Map();const get=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',textContent:'',value:'',hidden:false,classList:{add(){},remove(){},toggle(){}},focus(){},addEventListener(){},close(){},showModal(){},insertAdjacentHTML(pos,html){if(s==='#sidebar .navlabel')get('#sidebar').innerHTML+=html;else this.innerHTML+=html},dataset:{}});return nodes.get(s)};
 const context=vm.createContext({console,document:{querySelector:get,querySelectorAll:()=>[],addEventListener(){}},fetch:http,window:{open(){}},setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:f=>f()});
 vm.runInContext(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),context);
 await new Promise(r=>setTimeout(r,80));const run=x=>vm.runInContext(x,context);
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
