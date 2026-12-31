import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFileSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {choose} from './model-fixture.mjs';

test('offline 15-case evaluator: timing, reported vs missing costs, manual semantic review',async t=>{
 const cases=JSON.parse(readFileSync(new URL('../qa/model-cases.json',import.meta.url)));
 let count=0;
 const server=createServer(async(req,res)=>{
  let body='';for await(const data of req)body+=data;
  const [,prompt,kind,id,due]=cases[count++];
  assert.equal(JSON.parse(body).messages.at(-1).content,prompt);
  const tool={list:'list_partners',detail:'partner_detail',followups:'my_followups',draft:'prepare_followup'}[kind];
  const message=tool?choose(tool,{partner:id?'示例伙伴 '+id.toUpperCase():undefined,title:kind==='draft'?'测试':undefined,due}):{content:'无关回答，不应自动通过'};
  const usage=count===1?{prompt_tokens:20,completion_tokens:4,cost:0.002,currency:'USD'}:undefined;
  res.end(JSON.stringify({choices:[{message}],usage}));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const {stdout}=await promisify(execFile)(process.execPath,[fileURLToPath(new URL('../qa/model-eval.mjs',import.meta.url)),'--authorized'],{
  env:{MODEL_URL:`http://127.0.0.1:${server.address().port}`,MODEL_NAME:'fixture',MODEL_KEY:'eval-fixture'}});
 assert.equal(count,15);assert.doesNotMatch(stdout,/无关回答|eval-fixture/);
 const path=stdout.split('\n')[0].split('：')[1].trim();
 if(process.platform!=='win32')assert.equal(statSync(path).mode&0o777,0o600);
 const rows=readFileSync(path,'utf8').trim().split('\n').map(x=>JSON.parse(x));
 assert.equal(rows.length,15);assert(rows.every(x=>x.semantic==='pending'&&x.elapsedMs>=0&&x.metrics.modelMs>=0));
 assert.equal(rows[0].metrics.reportedCost,0.002);assert.equal(rows[0].metrics.currency,'USD');
 assert.equal(rows[1].metrics.reportedCost,null);assert.match(rows[12].answer,/无关回答/);
});
