import test from 'node:test';
import assert from 'node:assert/strict';
import {mountInsights,parseRecord,boundedRows} from './insight-host.mjs';
import {parseOutput,associate,safeFailure,ANALYSIS_MAX_TOKENS} from './insight-model.mjs';
import {extract} from './shared/sample.mjs';
import {watchSource,workContent,failureText} from './suggestions.mjs';
const anchor={id:'current',workspaceId:'w'};
const row={id:'source',workspaceId:'w',title:'虚拟示例',messages:[{seq:7,role:'user',text:'示例乙方官网资料还没有提交，图片可另行报价。'}]};
const item={source:0,seq:7,quote:'官网资料还没有提交',title:'核实官网资料',progress:'材料尚待提交',next:'先确认图片数量',state:'verify',partner:'示例乙方',opportunity:'官网',lead:'图片服务另行报价待核实'};
function rig(t){
 const login={userId:'u',tenantId:'t'},lists=new Map([[login,{scope:'s',user:'u',tenant:'t'}]]),records=new Map();
 const agent={session:{id:'current'},model:{current:()=>({provider:'fixture',model:'fixture'})}};
 const peer={principal:{kind:'owner'},signal:new AbortController().signal};
 const state={login,agent,peer,lists,records,calls:[],answers:[item],ids:['source','current'],tools:[]};
 const ctx={xrunsIdentity:{resolveSession:()=>state.login,sessionForModel:id=>state.ids.includes(id)?state.login:null,sessionIsActive:x=>x===state.login,onSessionsChanged:()=>()=>{}},
  workspaceRegistry:{get:id=>id==='w'?{sessionIds:state.ids}:null,archivedSessionIds:[]},agents:{get:id=>id==='current'?agent:null},
  connection:{rpc:{handle:(_,fn)=>{state.rpc=fn}}},effect:f=>t.after(f()),storageDomain:{open:async()=>({table:()=>({get:k=>records.get(k),put:(k,r)=>records.set(k,structuredClone(r))}),close(){}})},
  llm:{async *stream(opts){state.calls.push(opts);assert.deepEqual(opts.tools,[]);assert.equal(opts.maxTokens,ANALYSIS_MAX_TOKENS);state.mid?.();yield {type:'text-delta',text:JSON.stringify({items:state.answers})};yield {type:'finish',reason:{kind:'stop'}}}},
  tools:{execute:async({calls,agent:a,log})=>{assert.equal(a,agent);assert.equal(log,undefined);const name=calls[0].name;state.tools.push(name);
   const result={atlas_connection_status:{connected:true,identity_matches:true,user:{id:state.changed&&state.tools.length>1?10:9},scopes:['atlas.read']},atlas_search_partners:{items:[{id:11,name:'示例乙方'}]},atlas_search_opportunities:{items:[{id:12,customer_id:11,title:'官网制作'},{id:13,customer_id:20,title:'官网'}]}}[name];assert(result);return {results:[{result:{value:result,isError:false}}]}}}};
 mountInsights(ctx,lists);state.ctx=ctx;
 state.call=(op,b={},who=peer)=>state.rpc(op,{scope:'s',...b},new AbortController().signal,who);
 state.run=(version='',rows=[row])=>state.call('run',{anchor,rows,version,atlas:true});
 return state;
}
test('source, quote, name and opportunity are evidence-bound, no generated IDs or duplicates',()=>{
 const parsed=parseOutput(JSON.stringify({items:[item,item]}),[row]);assert.equal(parsed.length,1);assert.equal(parsed[0].id,'source');assert.equal(parsed[0].leadSeq,7);
 for(const mismatch of [{seq:4},{source:7},{quote:'杜撰的未完成任务'},{next:'https://invalid/'}])assert.throws(()=>parseOutput(JSON.stringify({items:[{...item,...mismatch}]}),[row]));
 assert.equal(parseOutput(JSON.stringify({items:[{...item,partner:'其他名字'}]}),[row])[0].partner,'');
 assert.throws(()=>boundedRows(Array(11).fill(row),[]));
});
test('manual single model call; authorized live association only, no persistent Atlas results',async t=>{
 const s=rig(t);assert.equal((await s.call('read')).value.items.length,0);assert.equal(s.calls.length,0);
 const r=await s.run();assert(r.ok);assert.equal(s.calls.length,1);assert.equal(r.value.atlas.links[0].opportunityId,'12');assert.equal(s.tools.length,4);
 assert(!JSON.stringify([...s.records.values()]).includes('opportunityId'));assert(!JSON.stringify([...s.records.values()]).includes('messages'));
 const rematch=await s.call('match',{anchor,version:r.value.version});assert.equal(rematch.value.atlas.links[0].partnerId,'11');assert.equal(s.calls.length,1);
 s.changed=true;s.tools=[];assert.equal((await associate(s.ctx,s.agent,[item],s.peer.signal,()=>{})).state,'unavailable');
});
test('feedback persists, older scans conflict, progress included, done and ignore cannot silently return',async t=>{
 for(const action of ['done','ignore']){
  const s=rig(t),r=await s.run();const saved=await s.call('feedback',{id:'source',version:r.value.version,action:'progress',note:'新版已交付，等待确认'});
  assert(saved.value.items[0].stale);assert.equal((await s.run(r.value.version)).error.code,'conflict');
  const next=await s.run(saved.value.version);assert.match(s.calls[1].messages[0].content[0].text,/新版已交付/);
  const feedback=await s.call('feedback',{version:next.value.version,id:'source',action,note:''});assert.deepEqual(feedback.value.items,[]);
  const stored=parseRecord([...s.records.values()][0]);assert.equal(stored.feedback[0].action,action);
  assert.equal((await s.run(stored.version)).error.code,'empty');assert.equal(s.calls.length,2);
 }
});
test('owner, scope, workspace, membership and mid-stream change fail closed',async t=>{
 const s=rig(t);assert(!(await s.call('read',{}, {...s.peer,principal:{kind:'guest'}})).ok);assert(!(await s.call('read',{scope:'other'})).ok);
 assert(!(await s.run('',[{...row,workspaceId:'unknown'}])).ok);assert.equal(s.calls.length,0);
 s.mid=()=>{s.ids=['current']};assert.equal((await s.run()).error.code,'access');assert.equal(s.records.size,0);
 s.login.tenantId='other';assert(!(await s.call('read')).ok);
});
test('failed model does not replace previous results; archived records hidden',async t=>{
 const s=rig(t),first=await s.run();s.answers=[{...item,seq:100}];assert.equal((await s.run(first.value.version)).error.code,'evidence');
 assert.equal((await s.call('read')).value.items.length,1);s.ctx.workspaceRegistry.archivedSessionIds=['source'];assert.deepEqual((await s.call('read')).value.items,[]);
});
test('preview filters history, long message keeps separate opportunity cue, access revocation hides item',()=>{
 const content=[{type:'text',text:'甲'.repeat(400)+'。其他图片服务费用另谈。'+'乙'.repeat(400)},{type:'reasoning',text:'hidden'}];
 const [m]=extract([{event:{type:'assistant/message',seq:8,surfaceOp:'append',data:{message:{source:{kind:'model'},content}}}}],false,true);
 assert.match(m.text,/另谈/);assert(!m.text.includes('hidden'));assert(!workContent({...row,title:'普通会话测试'}));
 const gates=[],service={whenAccess:(id,op,f)=>{const stop=f();gates.push(stop);return stop}};
 const list=v=>({list:{getSnapshot:()=>({phase:'ready',...v}),subscribe:()=>()=>{}}});let info;
 const published=[];
 const off=watchSource({sessions:list({ids:['source'],byId:{source:{title:'标题'}}}),workspaces:list({items:[{title:'名称',workspaceId:'w',sessionIds:['source']}],archivedSessionIds:[]}),uiSession:service,uiWorkspace:service},row,v=>{info=v;published.push(v)});
 assert.deepEqual(published,[info]);
 assert.equal(info.title,'标题');gates[1]();assert.equal(info,null);off();
});
const finish=(reason,text='part')=>({async *stream(){if(text)yield {type:'text-delta',text};yield {type:'finish',reason}}});
test('model failures are classified; only whitelisted identifiers leave the stream',async t=>{
 const s=rig(t),logs=[];s.ctx.logger={warn:m=>logs.push(m)};
 const original=s.agent.model.current;
 s.agent.model.current=()=>undefined;let r=await s.run();
 assert.equal(r.error.code,'model');assert.deepEqual(r.error.details,{});s.agent.model.current=original;
 s.ctx.llm.stream=finish({kind:'error',failure:{code:'INVALID_RESPONSE',message:'润思推理失败（provider_error，HTTP 502），请求 ID：req-abc123 token=sk-secret',status:502,traceId:'trace-9'}}).stream;
 r=await s.run();assert.equal(r.ok,false);assert.equal(r.error.code,'model_error');
 assert.deepEqual(r.error.details,{reason:'error',code:'INVALID_RESPONSE',status:502,traceId:'trace-9',providerCode:'provider_error',requestId:'req-abc123'});
 assert(!JSON.stringify(r).includes('润思推理失败'));assert(!JSON.stringify(r).includes('sk-secret'));
 assert.equal(logs.length,1);assert.match(logs[0],/model_error/);assert.match(logs[0],/req-abc123/);assert(!logs[0].includes('sk-secret'));
 s.ctx.llm.stream=finish({kind:'max-tokens'}).stream;r=await s.run();
 assert.equal(r.error.code,'model_truncated');assert.deepEqual(r.error.details,{reason:'max-tokens'});
 s.ctx.llm.stream=finish({kind:'aborted',failure:{code:'ABORTED',message:'aborted'}}).stream;r=await s.run();
 assert.equal(r.error.code,'cancelled');assert.equal(r.error.details.reason,'aborted');assert.equal(r.error.details.code,'ABORTED');
 s.ctx.llm.stream=finish({kind:'stop'},'').stream;r=await s.run();
 assert.equal(r.error.code,'model_empty');assert.deepEqual(r.error.details,{reason:'stop'});
 s.ctx.llm.stream=finish({kind:'error',failure:{code:'EMPTY_RESPONSE',message:'empty'}}).stream;r=await s.run();
 assert.equal(r.error.code,'model_empty');assert.equal(r.error.details.code,'EMPTY_RESPONSE');
 s.ctx.llm.stream=finish({kind:'stop'}).stream;
 s.ctx.llm.stream=async function*(){yield {type:'text-delta',text:'not json'};yield {type:'finish',reason:{kind:'stop'}}};
 r=await s.run();assert.equal(r.error.code,'format');assert.deepEqual(r.error.details,{});
 assert.equal((await s.call('read')).value.items.length,0);
});
test('safeFailure drops unsafe identifiers and ignores spoofed provider prose',()=>{
 const d=safeFailure({code:'INVALID_RESPONSE',status:99,requestId:'bad id',traceId:'x'.repeat(200),message:'x'},'max-tokens','api_key=sk-live-1234');
 assert.deepEqual(d,{reason:'max-tokens',code:'INVALID_RESPONSE'});
 const ok=safeFailure({},'error','润思推理失败（rate_limited，HTTP 429），请求 ID：req_01-ABC');
 assert.deepEqual(ok,{reason:'error',providerCode:'rate_limited',status:429,requestId:'req_01-ABC'});
});
test('a failed analysis keeps previous suggestions and feedback; success still suppresses done items',async t=>{
 const s=rig(t),first=await s.run();assert(first.ok);
 const saved=await s.call('feedback',{version:first.value.version,id:'source',action:'progress',note:''});assert(saved.ok);
 s.ctx.llm.stream=finish({kind:'error',failure:{code:'INVALID_RESPONSE',message:'river timeout',status:504}}).stream;
 const failed=await s.run(saved.value.version);assert.equal(failed.ok,false);assert.equal(failed.error.code,'model_error');assert.equal(failed.error.details.status,504);
 const kept=(await s.call('read')).value;assert.equal(kept.items.length,1);assert.equal(kept.items[0].stale,true);assert.equal(kept.version,saved.value.version);
 const stored=parseRecord([...s.records.values()][0]);assert.equal(stored.feedback[0].action,'progress');assert.equal(stored.checked,1);
 s.ctx.llm.stream=finish({kind:'stop'}).stream;
 const row2={id:'other',workspaceId:'w',title:'另一来源',messages:[{seq:9,role:'user',text:'示例乙方官网资料还没有提交，图片可另行报价。'}]};
 s.ctx.llm.stream=async function*(){yield {type:'text-delta',text:JSON.stringify({items:[{...item,seq:9}]})};yield {type:'finish',reason:{kind:'stop'}}};
 s.ids=['source','other','current'];
 const rec=await s.call('feedback',{version:kept.version,id:'source',action:'done',note:''});assert(rec.ok);assert.deepEqual(rec.value.items,[]);
 const again=await s.run(rec.value.version,[row2]);assert(again.ok);assert.deepEqual(again.value.items,[]);assert.equal(again.value.checked,1);
});
test('each failure class has its own user-facing message with safe diagnostics',()=>{
 const t=(zh)=>zh,messages=['model','model_error','model_empty','model_truncated','timeout','format','cancelled'].map(c=>failureText(t,c,{}));
 assert.equal(new Set(messages).size,messages.length);
 for(const m of messages)assert(!/请先打开一个有可用模型的普通会话/.test(m)||m===messages[0]);
 const withDetails=failureText(t,'model_error',{code:'INVALID_RESPONSE',providerCode:'provider_error',status:502,reason:'error',requestId:'req-abc'});
 assert.match(withDetails,/模型服务异常/);assert.match(withDetails,/错误码 INVALID_RESPONSE/);assert.match(withDetails,/服务错误码 provider_error/);assert.match(withDetails,/HTTP 502/);assert.match(withDetails,/请求 ID req-abc/);
 const unsafe=failureText(t,'model_error',{code:'<script>',reason:'bad reason',requestId:'a b',status:700});assert(!/script|bad reason|a b|HTTP 700/.test(unsafe));
});

test('analysis output budget leaves room for reasoning before the JSON answer',()=>{
 assert.equal(ANALYSIS_MAX_TOKENS,32000);assert(ANALYSIS_MAX_TOKENS>=16000);
});
