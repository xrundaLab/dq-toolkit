import test from 'node:test';
import assert from 'node:assert/strict';
import {requestKind,nativeSource} from './native-tasks.mjs';
import {filterTodos} from './contributions.mjs';
function feed(value){
 const listeners=new Set();
 return {getSnapshot:()=>value,subscribe(f){listeners.add(f);return ()=>listeners.delete(f)},set(next){value=next;for(const f of listeners)f()},size:()=>listeners.size};
}
function question(id){return {sessionId:id,key:id,kind:'question',...feed({closed:false,state:'open',channel:'waterfall'})}}
function fixture(t){
 const ids=['alpha','beta','unassigned','side','child','archived','blank','running'];
 const byId=Object.fromEntries([...ids,'stale'].map(id=>[id,{id,displayTitle:id,blank:id==='blank',running:true}]));
 byId.child.origin='subagent';byId.side.origin='side';
 const list=feed({phase:'ready',ids,byId});
 const spaces=feed({phase:'ready',state:'idle',archivedSessionIds:['archived'],items:[{workspaceId:'one',title:'设计',sessionIds:['alpha']},{workspaceId:'two',title:'开发',sessionIds:['beta']}]});
 const q=question('alpha'),approval={sessionId:'beta',key:'a',kind:'approval',answerable:true};
 const pending=feed(new Map([...['archived','side','child','blank','stale','unassigned'].map(id=>[id,question(id)]),['alpha',q],['beta',approval]]));
 const gates=new Map(),opened=[];
 function whenAccess(id,action,install){const key=id+'/'+action;let off=install();gates.set(key,yes=>{if(yes&&!off)off=install();if(!yes&&off){off();off=null}});return ()=>{gates.delete(key);off?.()}}
 const source=nativeSource({sessions:{list},workspaces:{list:spaces},uiSession:{pendingInteractions:pending,whenAccess},uiWorkspace:{whenAccess,openSession:id=>opened.push(id)}});
 const stop=source.subscribe(()=>{});t.after(stop);
 return {source,stop,list,spaces,q,approval,pending,gates,opened,rows:()=>source.getSnapshot().rows};
}
test('aggregate accessible workspaces and ungrouped, no side/child/archive/blank/local fallback or progress',t=>{
 const {rows,list,spaces,pending,q,stop,gates,opened}=fixture(t);
 assert.deepEqual(rows().map(x=>x.title),['alpha','beta','unassigned']);
 assert.deepEqual(rows().map(x=>x.workspace),['设计','开发',undefined]);
 const [old]=rows();assert(old.open());assert.deepEqual(opened,['alpha']);
 for(const key of ['one/workspace/follow','alpha/session/follow','alpha/userQuestions/answer']){
  gates.get(key)(false);assert.equal(rows().length,2);assert(!old.open());gates.get(key)(true);assert.equal(rows().length,3);
 }
 pending.set(new Map([['alpha',question('alpha')]]));assert(!old.open());assert.equal(q.size(),0);
 assert.equal(rows().length,1);spaces.set({...spaces.getSnapshot(),archivedSessionIds:['alpha']});assert.equal(rows().length,0);
 stop();assert.equal(gates.size+list.size()+pending.size()+spaces.size(),0);
});
test('question needs live channel, ignores history, closed cards, queued answers and foreign kinds',t=>{
 const {q,rows,approval,pending}=fixture(t);
 q.set({channel:'none'});assert.equal(rows().length,2);
 q.set({channel:'rpc',state:'continued'});assert.equal(rows().length,3);
 q.set({channel:'rpc',state:'continued',closed:true});assert.equal(rows().length,2);
 assert(!requestKind({...question('id'),review:[]}));
 assert(!requestKind({...question('id'),kind:'todo'}));
 assert.equal(requestKind({...question('id'),questions:[{intent:{kind:'approval'}}]}),'approval');
 const task=rows()[0];approval.answerable=false;assert(!task.open());pending.set(new Map());assert.equal(rows().length,0);
});
test('loading and failure do not become empty; recovery and removal without history',t=>{
 const {source,list,spaces,pending}=fixture(t);const a=list.getSnapshot(),b=spaces.getSnapshot();
 list.set({...a,phase:'pending'});assert.equal(source.getSnapshot().state,'loading');
 spaces.set({...b,state:'error'});assert.deepEqual(source.getSnapshot(),{state:'error',rows:[]});
 spaces.set(b);list.set(a);assert.equal(source.getSnapshot().rows.length,3);
 pending.set(new Map());assert.deepEqual(source.getSnapshot(),{state:'ready',rows:[]});
});
test('three sources coexist; no invented native area, deadline or completed rows',t=>{
 const {rows}=fixture(t);const view=(s,f='all',c='all')=>filterTodos([{id:'1',area:'learning',done:true}],[{state:'ready',panelId:'app1',items:[{id:'1',area:'work',done:false}]}],s,f,c,rows());
 assert.deepEqual(view('all').map(x=>x.source),['task','task','task','self','app']);
 assert(view('task').every(x=>!('due' in x)&&!('area' in x)&&!('priority' in x)));
 assert.equal(view('task','done').length,0);assert.equal(view('all','open','work').length,1);assert.equal(view('all','all','learning').length,1);
});
