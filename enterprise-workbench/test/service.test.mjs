import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const start=async app=>{await new Promise(r=>app.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+app.address().port};
const close=app=>new Promise(r=>app.close(r));
function client(base){let cookie='';return async(path,body,method)=>{const r=await fetch(base+path,{method:method|| (body===undefined?'GET':'POST'),headers:{cookie,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()}}}
test('independent server: identity, conversation, draft, source status, learning todo and restart',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'wb-test-')),dbPath=join(dir,'db.sqlite');let app=createApp({dbPath});try{
 let base=await start(app),a=client(base),b=client(base);
 assert.equal((await a('/api/state')).status,401);assert.equal((await a('/api/login',{user:'dq',password:'wrong'})).status,401);
 await a('/api/login',{user:'dq',password:'xruns-local-demo'});await b('/api/login',{user:'colleague',password:'xruns-local-demo'});
 let state=(await a('/api/state')).data;assert.equal(state.atlas.items.length,2);assert.equal((await b('/api/state')).data.atlas.items.length,1);
 assert.equal((await b('/api/partner/a')).status,404);
 state=(await a('/api/conversation',{prompt:'查询最近有哪些伙伴值得跟进'})).data;const cid=state.selected;assert.equal(state.tasks[0].turns[0].kind,'list');
 assert.equal((await b('/api/conversation',{id:cid,prompt:'越权'})).status,404);
 state=(await a('/api/conversation',{id:cid,prompt:'查看示例伙伴 A 的最新进展',partner:'a'})).data;assert.equal(state.tasks[0].panel.partner,'a');
 state=(await a('/api/conversation',{id:cid,prompt:'为示例伙伴 A 创建一条跟进待办',partner:'a'})).data;let draft=state.tasks[0].turns.at(-1);assert.equal(draft.status,'pending');assert.equal(state.todos.filter(x=>x.category==='app').length,0);
 const req={conversation:cid,id:draft.id,action:'confirm',text:'验收任务',due:'2027-01-04'};assert.equal((await b('/api/draft',req)).status,404);
 state=(await a('/api/draft',req)).data;const task=state.todos.find(x=>x.category==='app');assert(task);assert.equal(state.tasks[0].turns.at(-1).status,'confirmed');
 state=(await a('/api/draft',req)).data;assert.equal(state.todos.filter(x=>x.category==='app').length,1);
 assert.equal((await a('/api/todo',{action:'toggle',id:task.id,done:true})).status,404);assert.equal((await b('/api/mock-complete',{id:task.id})).status,404);
 state=(await a('/api/mock-complete',{id:task.id})).data;assert.equal(state.todos.find(x=>x.id===task.id).done,true);
 state=(await a('/api/todo',{action:'create',text:'学习笔记',area:'learning',due:'2027-01-03'})).data;const learning=state.todos.find(x=>x.text==='学习笔记');assert.equal(learning.area,'learning');
 await a('/api/todo',{action:'toggle',id:learning.id,done:true});await a('/api/prefs',{workbench:'personal',fav:['crm']});
 await close(app);app=createApp({dbPath});base=await start(app);a=client(base);await a('/api/login',{user:'dq',password:'xruns-local-demo'});state=(await a('/api/state')).data;
 assert.equal(state.tasks[0].id,cid);assert.equal(state.todos.find(x=>x.id===learning.id).done,true);assert.equal(state.todos.find(x=>x.id===task.id).done,true);assert.equal(state.prefs.workbench,'personal');assert.deepEqual(state.prefs.fav,['crm']);
 const res=await fetch(base+'/');assert.equal(res.status,200);assert((await res.text()).includes('loginForm'));assert.equal((await fetch(base+'/app.js')).status,200);
 }finally{await close(app);rmSync(dir,{recursive:true,force:true})}
});
