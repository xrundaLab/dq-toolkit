import test from 'node:test';import assert from 'node:assert/strict';
import {candidates,extract,sample} from './sample.mjs';
const ids=['current','test','older','recent','child','archived','blank'];
const sessions={phase:'ready',ids,byId:Object.fromEntries(ids.map((id,i)=>[id,{title:id==='test'?'使用原生提问工具二选一':id,updatedAt:i,blank:id==='blank',origin:id==='child'?'subagent':'user'}]))};
const spaces={phase:'ready',items:[{workspaceId:'dev',title:'开发',sessionIds:ids}],archivedSessionIds:['archived']};
const record=(type,kind,text,seq)=>{const msg={source:{kind},content:[{type:'text',text},{type:'reasoning',text:'hidden'}]};return {event:{type,seq,surfaceOp:'append',data:type==='user/message'?msg:{message:msg}}}};
const records=[record('user/message','user','需求',1),record('tool/result','tool','hidden',2),record('user/message','context','hidden',3),record('assistant/message','model','交付\n密码 123456',4)];
test('exclude unrelated and preserve source anchors',()=>{
 assert.deepEqual(candidates(sessions,spaces,'current').map(x=>x.id),['recent','older']);const data=extract(records);assert.deepEqual(data.map(x=>x.seq),[1,4]);assert.doesNotMatch(JSON.stringify(data),/hidden|123456/);
 assert.deepEqual(extract(records,['需求']).map(x=>x.seq),[1]);
});
test('passive window and permission denial',async()=>{
 let reads=0;const gate={whenAccess:(_,op,f)=>f()};const ctx={sessions:{list:{getSnapshot:()=>sessions}},workspaces:{list:{getSnapshot:()=>spaces}},uiWorkspace:gate,uiSession:gate,remote:{session:{events:async r=>{reads++;assert.equal(r.address.sessionId,'recent');return {ok:true,value:{cursor:5,records,hasMore:false}}}}}};
 const run=()=>sample(ctx,candidates(sessions,spaces,'current')[0],'current',new AbortController().signal);
 assert.equal((await run()).messages.length,2);ctx.uiSession={whenAccess:()=>()=>{}};assert.equal((await run()).error,'not-visible');assert.equal(reads,1);
});
