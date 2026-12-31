import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createAtlas} from '../atlas.mjs';
import {createApp} from '../server.mjs';
import {fixture,choose} from './model-fixture.mjs';
const source=process.env.ATLAS_SOURCE;
const start=async app=>{await new Promise(r=>app.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+app.address().port};
const close=app=>new Promise(r=>app.close(r));
function client(base){let cookie='';return async(path,body,method,token)=>{const r=await fetch(base+path,{method:method||(body===undefined?'GET':'POST'),headers:{cookie,'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()}}}
const ok=async p=>{const r=await p;assert(r.status>=200&&r.status<300,JSON.stringify(r));return r.data};
for(const useTools of [false,true])test(`${useTools?'model fixture':'rules'} + real Atlas source: draft, source confirmation, task refresh, revoke`, {skip:!source},async t=>{
 const {createApp:createStar}=await import(pathToFileURL(source));const starApp=createStar({dbPath:':memory:'}),star=starApp.server;
 let wb;try{
 const url=await start(star),a=client(url),b=client(url),c=client(url);
 await ok(a('/api/login',{login:'a',password:'atlas-demo-2026'}));await ok(b('/api/login',{login:'b',password:'atlas-demo-2026'}));await ok(c('/api/login',{login:'c',password:'atlas-demo-2026'}));
 const customer=await ok(a('/api/customers',{name:'独立联调示例伙伴',next_step:'核对示例需求'}));
  await ok(a('/api/customers/'+customer.id+'/collaborators',{login:'b',role:'editor'}));
  await ok(a('/api/customers/'+customer.id+'/opportunities',{title:'示例试点',stage:'proposal'}));
 async function token(client){const v=await ok(client('/api/atlas/v1/device/request',{activate:true,harness:'xRunS Workbench local test',scopes:[{module:'atlas',actions:['read','draft.create'],range:'own'}]}));await ok(client('/api/atlas/v1/device/approve',{device_code:v.device_code,approved:true}));const p=await ok(client('/api/atlas/v1/device/poll',{device_code:v.device_code,client_proof:v.client_proof}));await ok(client('/api/atlas/v1/device/activate',{},'POST',p.access_token));return p}
 const B=await token(b),C=await token(c);
 const atlas=createAtlas({base:url,accounts:{dq:{token:B.access_token,sourceUser:B.user.id},colleague:{token:C.access_token,sourceUser:C.user.id}}});
  const model=useTools?(await fixture(t,[choose('list_partners'),choose('partner_detail',{partner:'独立联调示例伙伴'}),choose('prepare_followup',{title:'联调草稿'}),choose('my_followups')])).model:undefined;
  wb=createApp({atlas,model,passwords:{dq:'local-dq-test-password',colleague:'local-colleague-test-password'}});const wURL=await start(wb),w=client(wURL),u=client(wURL);
 await ok(w('/api/login',{user:'dq',password:'local-dq-test-password'}));await ok(u('/api/login',{user:'colleague',password:'local-colleague-test-password'}));
 let x=await ok(w('/api/state'));assert.equal(x.atlas.mode,'real');assert(x.atlas.items.some(p=>p.name==='独立联调示例伙伴'));assert.equal((await u('/api/state')).data.atlas.items.length,0);
 assert.equal((await u('/api/partner/'+customer.id)).status,404);
 x=await ok(w('/api/conversation',{prompt:'查询最近有哪些伙伴值得跟进'}));const cid=x.selected;
  const partner=useTools?undefined:String(customer.id);
  x=await ok(w('/api/conversation',{id:cid,prompt:'查看独立联调示例伙伴的最新进展',partner}));assert.equal(x.tasks[0].turns.at(-1).kind,'detail');
   assert.equal(x.atlas.items[0].stage,'lead');
   assert.equal(x.atlas.items[0].project,'示例试点');
  assert.equal(x.atlas.items[0].opportunityStage,'proposal');
 x=await ok(w('/api/conversation',{id:cid,prompt:'为独立联调示例伙伴创建一条跟进待办',partner}));const draft=x.tasks[0].turns.at(-1);
 assert.equal(draft.status,'pending');assert.equal(draft.remoteDraft,undefined);
 assert.equal((await ok(b('/api/drafts?status=pending_confirmation'))).items.length,0);
 if(useTools)assert.equal(draft.tool,'prepare_followup');
  let form={conversation:cid,id:draft.id,action:'confirm',text:'真实契约联调任务',due:'2027-01-05'};
  assert.equal((await w('/api/draft',{...form,due:'2027-02-30'})).status,400);
  assert.equal((await ok(b('/api/drafts?status=pending_confirmation'))).items.length,0);
 x=await ok(w('/api/draft',form));let d=x.tasks[0].turns.at(-1);assert.equal(d.status,'remotePending');assert(d.remoteDraft);assert.equal(x.todos.filter(t=>t.category==='app').length,0);
 const first=d.remoteDraft;x=await ok(w('/api/draft',form));assert.equal(x.tasks[0].turns.at(-1).remoteDraft,first);
 assert.equal((await b('/api/atlas/v1/drafts/'+first+'/confirm',{request_key:'forbidden'},'POST',B.access_token)).status,403);
  const receipt=await ok(b('/api/drafts/'+first+'/confirm',{request_key:'human-confirm',assignee_id:B.user.id}));assert(receipt.task_id);
  const replay=await ok(b('/api/drafts/'+first+'/confirm',{request_key:'human-confirm',assignee_id:B.user.id}));assert.equal(replay.task_id,receipt.task_id);
  console.log('isolated fixture only: draft #%s, task #%s, replay #%s',first,receipt.task_id,replay.task_id);
  assert.equal((await atlas.tasks('dq')).length,1);
  await ok(w('/api/conversation',{prompt:'查看独立联调示例伙伴的最新进展',partner:String(customer.id)}));
  x=await ok(w('/api/state'));assert.equal(x.tasks[0].turns.at(-1).status,'confirmed');assert(x.todos.some(t=>t.id==='atlas-'+receipt.task_id&&!t.done));
  if(useTools){const followups=await ok(w('/api/conversation',{prompt:'我需要做什么'}));assert.equal(followups.tasks.at(-1).turns[0].kind,'followups')}
 await ok(b('/api/tasks/'+receipt.task_id,{result:'测试完成'},'PATCH'));x=await ok(w('/api/state'));assert(x.todos.some(t=>t.id==='atlas-'+receipt.task_id&&t.done));
 await ok(a('/api/customers/'+customer.id+'/collaborators/'+B.user.id,undefined,'DELETE'));x=await ok(w('/api/state'));assert(!x.atlas.items.some(t=>t.id===String(customer.id)));assert(!x.todos.some(t=>t.id==='atlas-'+receipt.task_id));assert.equal((await w('/api/partner/'+customer.id)).status,404);
  assert(!JSON.stringify(x.tasks).includes('独立联调示例伙伴'));
  await ok(b('/api/atlas/v1/revoke',{},'POST',B.access_token));x=await ok(w('/api/state'));assert(x.atlas.error);assert.equal(x.atlas.items.length,0);
  assert.equal((await b('/api/atlas/v1/connection',undefined,'GET',B.access_token)).status,401);
 }finally{if(wb)await close(wb);await close(star);starApp.db.close()}
});
