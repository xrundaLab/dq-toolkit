import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createAtlas} from '../atlas.mjs';
import {createModel} from '../model.mjs';
import {createApp} from '../server.mjs';

test('Atlas refuses shared mappings, missing authorization and malformed results',async()=>{
 const base='https://example.invalid';
 const dq={token:'fixture',sourceUser:'1'};
 for(const colleague of [{...dq,token:'other'},{...dq,sourceUser:'2'}]){
  assert.throws(()=>createAtlas({base,accounts:{dq,colleague}}),/unique/);
 }
 const atlas=createAtlas({base,accounts:{dq},fetcher:async()=>Response.json({user:{id:1}})});
 await assert.rejects(atlas.list('colleague'),{status:403});
 await assert.rejects(atlas.tasks('dq'),{status:502});
});

test('text model: local contract, minimal history, no automatic business context, errors',async t=>{
 assert.equal(createModel().enabled,false);
 assert.throws(()=>createModel({url:'http://example.invalid'}));
 const calls=[];
 const endpoint=createServer(async(req,res)=>{
  let body='';for await(const chunk of req)body+=chunk;
  calls.push(JSON.parse(body));
  if(calls.length===3)res.writeHead(503);
  res.end(JSON.stringify({choices:[{message:{content:'测试回复'}}]}));
 });
 await new Promise(r=>endpoint.listen(0,'127.0.0.1',r));t.after(()=>endpoint.close());
 const model=createModel({url:`http://127.0.0.1:${endpoint.address().port}/chat/completions`,key:'fixture',name:'test'});
 assert.throws(()=>createApp({model}),/passwords/);
 const app=createApp({model,passwords:{dq:'local-test-one',colleague:'local-test-two'}});
 await new Promise(r=>app.listen(0,'127.0.0.1',r));t.after(()=>app.close());
 const base=`http://127.0.0.1:${app.address().port}`;
 let cookie='';const post=(path,data)=>fetch(base+path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)});
 cookie=(await post('/api/login',{user:'dq',password:'local-test-one'})).headers.get('set-cookie').split(';')[0];
 const turn=async(prompt,id)=>(await post('/api/conversation',{prompt,id})).json();
 const {selected:id}=await turn('查看示例伙伴 A 的最新进展');assert.equal(calls.length,0);
 await turn('你好',id);await turn('继续',id);
 assert.deepEqual(calls[1].messages.slice(1).map(x=>x.content),['你好','测试回复','继续']);
 assert(!JSON.stringify(calls).includes('示例伙伴'));assert(!calls[0].tools);
 assert.match((await turn('再试一次',id)).tasks[0].turns.at(-1).text,/模型调用失败/);
});
