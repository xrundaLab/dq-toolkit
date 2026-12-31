import {createServer} from 'node:http';
import {createModel} from '../model.mjs';

export const call=(name,args={})=>({type:'function',id:'fixture',function:{name,arguments:JSON.stringify(args)}});
export const choose=(name,args)=>({tool_calls:[call(name,args)]});

export async function fixture(t,replies){
 const requests=[];
 const endpoint=createServer(async(req,res)=>{
  if(req.url!=='/v1/chat/completions'||req.headers.authorization!=='Bearer local-fixture'){
   res.writeHead(403);res.end();return;
  }
  let body='';for await(const chunk of req)body+=chunk;
  requests.push(JSON.parse(body));const message=replies.shift();
  if(!message){res.writeHead(503);res.end();return}
  res.end(JSON.stringify({choices:[{finish_reason:message.tool_calls?'tool_calls':'stop',message}]}));
 });
 await new Promise(r=>endpoint.listen(0,'127.0.0.1',r));t.after(()=>endpoint.close());
 const model=createModel({url:`http://127.0.0.1:${endpoint.address().port}/v1/chat/completions`,key:'local-fixture',name:'fixture',toolMode:true});
 return {model,requests};
}
