// No external request by default. Never load Atlas configuration or a disk database.
import {readFileSync} from 'node:fs';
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
 const model=createModel({url,key,name,toolMode:true});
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
  for(const [label,prompt,expected,partner,due] of cases){
   const result=await post('conversation',{prompt});
   const turn=result.tasks.find(t=>t.id===result.selected).turns[0];
   const manual=['clarify','decline','text'].includes(expected);
   const ok=turn.kind===(manual?'text':expected)&&(!partner||turn.partner===partner)&&(!due||turn.draft?.due===due)&&
    (expected!=='draft'||turn.status==='pending')&&(expected!=='text'||turn.modelResponse)&&
    result.atlas.mode==='mock'&&!turn.remoteDraft&&!result.todos.some(x=>x.category==='app');
   console.log(label,turn.kind,turn.tool||'-',ok?'结构符合，语义待审':'需复核');
   if(!ok)process.exitCode=1;
   if(turn.kind==='text'&&!turn.modelResponse&&!turn.tool){console.log('模型异常或调用格式无效，提前停止。');process.exitCode=1;break}
  }
 }finally{app.close()}
}else throw Error('仅支持无参数预览或 --authorized');
