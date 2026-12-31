// No external request by default. Never load Atlas configuration or a disk database.
import {readFileSync,mkdtempSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createApp} from '../server.mjs';
import {createModel} from '../model.mjs';
const cases=JSON.parse(readFileSync(new URL('./model-cases.json',import.meta.url),'utf8'));
if(process.argv.length===2){
 for(const [i,[label,prompt,expected]] of cases.entries())console.log(i+1,label,prompt,'→',expected);
 console.log('仅预览，未请求模型。');
}else if(process.argv.length===3&&process.argv[2]==='--authorized'){
 const {MODEL_URL:url,MODEL_NAME:name,MODEL_KEY:key}=process.env;
 if(!url||!name||!key)throw Error('缺少明确授权的模型配置，停止测试');
 let metrics;
 const model=createModel({url,key,name,toolMode:true,onUsage:usage=>{metrics=usage}});
 const report=join(mkdtempSync(join(tmpdir(),'wb-eval-')),'review.jsonl');
 console.log('仅本机语义复核记录：',report);
 const passwords={dq:randomUUID(),colleague:randomUUID()};
 const app=createApp({model,passwords,dbPath:':memory:'});
 await new Promise(r=>app.listen(0,'127.0.0.1',r));
 try{
  let cookie='';
  async function post(path,data){
   const r=await fetch(`http://127.0.0.1:${app.address().port}/api/${path}`,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)});
   if(!r.ok)throw Error('本地服务请求失败：'+r.status);
   cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return r.json();
  }
  await post('login',{user:'dq',password:passwords.dq});
  for(const [i,[label,prompt,expected,partner,due]] of cases.entries()){
   metrics=null;const start=performance.now();
   const result=await post('conversation',{prompt});
   const elapsedMs=Math.round(performance.now()-start);
   const turn=result.tasks.find(t=>t.id===result.selected).turns[0];
   const manual=['clarify','decline','text'].includes(expected);
   const ok=turn.kind===(manual?'text':expected)&&(!partner||turn.partner===partner)&&(!due||turn.draft?.due===due)&&
    (expected!=='draft'||turn.status==='pending')&&(!manual||turn.modelResponse===true)&&
    result.atlas.mode==='mock'&&!turn.remoteDraft&&!result.todos.some(x=>x.category==='app');
   const record={number:i+1,label,model:name,prompt,expected,kind:turn.kind,tool:turn.tool||null,
    partner:turn.partner||null,answer:turn.text||turn.draft?.text||'',due:turn.draft?.due||null,
    structure:ok,semantic:'pending',elapsedMs,metrics};
   appendFileSync(report,JSON.stringify(record)+'\n',{mode:0o600});
   console.log(label,turn.kind,turn.tool||'-',elapsedMs+'ms',metrics?.reportedCost??'费用未提供',metrics?.currency??'',ok?'结构符合，语义待审':'需复核');
   if(!ok)process.exitCode=1;
   if(turn.kind==='text'&&!turn.modelResponse&&!turn.tool){console.log('模型异常或调用格式无效，提前停止。');process.exitCode=1;break}
  }
 }finally{app.close()}
}else throw Error('仅支持无参数预览或 --authorized');
