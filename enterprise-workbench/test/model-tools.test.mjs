import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {createAtlas} from '../atlas.mjs';
import {fixture,call,choose} from './model-fixture.mjs';

async function setup(t,replies,atlas){
 const {model,requests}=await fixture(t,replies);
 const passwords={dq:'fixture-dq-test',colleague:'fixture-colleague-test'};
 const app=createApp({model,passwords,atlas});
 await new Promise(r=>app.listen(0,'127.0.0.1',r));t.after(()=>app.close());
 async function login(user){
  let cookie='',id;
  async function post(path,data){
   const res=await fetch(`http://127.0.0.1:${app.address().port}/api/${path}`,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)});
   assert.equal(res.status,200);cookie=res.headers.get('set-cookie')?.split(';')[0]||cookie;return res.json();
  }
  await post('login',{user,password:passwords[user]});
  return async(prompt,partner)=>{
   const state=await post('conversation',{id,prompt,partner});id=state.selected;
   return {...state,last:state.tasks.at(-1).turns.at(-1)};
  };
 }
 return {login,requests};
}

test('model selects four tools without keyword routing; no automatic source data or writes',async t=>{
 const {login,requests}=await setup(t,[{content:'普通回答'},choose('list_partners'),choose('partner_detail',{partner:'示例伙伴 A'}),choose('prepare_followup',{title:'电话沟通',due:'2027-01-06'}),choose('my_followups'),{content:'继续回答'}]);
 const turn=await login('dq');
 assert.equal((await turn('解释商机这个词')).last.text,'普通回答');
 assert.equal((await turn('列出名单')).last.kind,'list');
 const detail=await turn('展开示例伙伴 A');assert.equal(detail.last.partner,'a');assert.equal(detail.tasks[0].panel.type,'timeline');
 const draft=await turn('给它拟一条电话沟通，截止 2027-01-06');
 assert.equal(draft.last.status,'pending');assert.equal(draft.last.draft.text,'电话沟通');assert.equal(draft.last.partner,'a');
 const tasks=await turn('我的下一步呢');assert.equal(tasks.last.kind,'followups');assert(!tasks.todos.some(x=>x.category==='app'));
 assert.equal((await turn('换个话题')).last.text,'继续回答');assert.equal(requests.length,6);
 assert.deepEqual(requests[0].tools.map(x=>x.function.name),['list_partners','partner_detail','my_followups','prepare_followup']);
 assert.equal(requests[0].tool_choice,'auto');assert.equal(requests[0].model,'fixture');
 assert.deepEqual(requests.at(-1).messages.slice(1).map(x=>x.content),['解释商机这个词','普通回答','换个话题']);
 assert.doesNotMatch(JSON.stringify(requests),/素材清单|首次沟通|示例伙伴 B|fixture-dq-test|local-fixture/);
 await turn('查看示例伙伴 A','a');assert.equal(requests.length,6);
});

test('reject unknown actions, injected scope, bad dates, invalid JSON, multiple calls and outages',async t=>{
 const replies=[choose('confirm'),choose('my_followups',{user:'dq'}),choose('list_partners',{url:'https://example.invalid'}),
  choose('partner_detail',{partner_id:'a'}),choose('prepare_followup',{title:'测试',due:'2027-02-30'}),choose('prepare_followup',{title:'  '}),
  {tool_calls:[{type:'function',function:{name:'list_partners',arguments:'{'}}]},
  {tool_calls:[call('list_partners'),call('prepare_followup',{title:'测试'})]},
  {tool_calls:{},content:'不可采信的结果'},null];
 const n=replies.length,{login}=await setup(t,replies),turn=await login('dq');
 for(let i=0;i<n;i++){
  const x=await turn('为示例伙伴 A 创建一条跟进待办');
  assert.match(x.last.text,/未执行/);assert(!x.last.draft);assert(!x.todos.some(y=>y.category==='app'));
 }
});

test('model cannot select invisible or invented targets, or inherit a different account selection',async t=>{
 const {login}=await setup(t,[choose('partner_detail',{partner:'示例伙伴 A'}),choose('prepare_followup',{title:'拟定'}),choose('partner_detail',{partner:'示例伙伴 C'}),choose('partner_detail',{partner:'示例伙伴 A'})]);
 const a=await login('dq'),b=await login('colleague');
 assert.equal((await a('展开示例伙伴 A')).last.kind,'detail');
 for(const prompt of ['给它拟一条','展开未指定对象','展开示例伙伴 A'])assert.match((await b(prompt)).last.text,/无法唯一定位/);
});

test('ambiguous request cannot silently target a model-selected partner',async t=>{
 const {login}=await setup(t,[choose('prepare_followup',{title:'核对',partner:'示例伙伴 A'})]);
 const x=await (await login('dq'))('示例伙伴 A 和示例伙伴 B 里选一家拟跟进，我还没决定是哪家。');
 assert.equal(x.last.kind,'text');assert.equal(x.last.draft,undefined);assert.match(x.last.text,/无法唯一定位/);
});

test('unbound Atlas is not a successful empty list or a mock result',async t=>{
 const {login}=await setup(t,[choose('my_followups')],createAtlas({base:'https://example.invalid'}));
 const x=await (await login('dq'))('今天应该干什么');
 assert.equal(x.atlas.mode,'real');assert.equal(x.atlas.error,true);assert.match(x.last.text,/未授权/);assert.deepEqual(x.atlas.items,[]);
});
