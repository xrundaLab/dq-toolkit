// Server-side Chat Completions. Tool results are rendered locally, not sent back.
import {tools,parseCall} from './tools.mjs';
export function createModel({url,key,name,toolMode=false,onUsage}={}){
  const target=url?new URL(url):null;
  if(target&&(target.username||target.password||target.hash||!(target.protocol==='https:'||(target.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(target.hostname)))))throw Error('MODEL_URL must be HTTPS or loopback HTTP');
  const enabled=!!(target&&key&&name);
  async function complete(prompt,history,useTools){
    const system='你是 xRunS 工作台助手。用简洁中文回答。不得声称已经查询、提交、确认或修改业务。'+(useTools?
      '普通对话直接回答。查询星图或拟定跟进时只调用一个提供的工具，结果由工作台展示。拒绝访问他人私有任务或代替真人正式写入。目标有歧义或日期无效时先追问，不猜测、不擅自修正。':'你没有业务工具权限。');
    const messages=[{role:'system',content:system},...history.filter(t=>t.kind==='text'&&t.modelResponse).slice(-6).flatMap(t=>[{role:'user',content:t.p},{role:'assistant',content:t.text}]),{role:'user',content:prompt}];
    const body={model:name,messages,max_tokens:800,...(useTools?{tools,tool_choice:'auto'}:{})};
    const start=performance.now();
    const res=await fetch(target,{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(25000)});
    if(!res.ok)throw Error('模型调用失败');
    const payload=await res.json();
    if(onUsage){
      const usage=payload.usage||{};
      const amount=usage.cost??payload.cost;
      const currency=usage.currency??payload.currency;
      const tokens=n=>Number.isSafeInteger(n)&&n>=0?n:null;
      onUsage({modelMs:Math.round(performance.now()-start),inputTokens:tokens(usage.prompt_tokens),outputTokens:tokens(usage.completion_tokens),
        reportedCost:typeof amount==='number'&&Number.isFinite(amount)&&amount>=0?amount:null,
        currency:typeof currency==='string'&&/^[A-Z]{3}$/.test(currency)?currency:null});
    }
    const choice=payload.choices?.[0],message=choice?.message;
    if(!message||message.function_call||message.refusal||!['stop','tool_calls',undefined,null].includes(choice.finish_reason))throw Error('模型响应不完整');
    if(message.tool_calls!=null&&!Array.isArray(message.tool_calls))throw Error('工具响应格式错误');
    if(message.tool_calls?.length||choice.finish_reason==='tool_calls'){
      if(!useTools)throw Error('工具未启用');
      return {call:parseCall(message.tool_calls)};
    }
    if(typeof message.content!=='string'||!message.content.trim())throw Error('模型返回为空');
    return {text:message.content.slice(0,10000)};
  }
  return {enabled,toolMode:enabled&&toolMode===true,
    async reply(prompt,history=[]){return enabled?(await complete(prompt,history,false)).text:null},
    async decide(prompt,history=[]){if(!this.toolMode)throw Error('工具未启用');return complete(prompt,history,true)}
  };
}
