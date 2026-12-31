// Optional explicit, server-side OpenAI-compatible text model. No plugin data included.
export function createModel({url,key,name}={}){
  const target=url?new URL(url):null;
  if(target&&(target.username||target.password||target.hash||!(target.protocol==='https:'||(target.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(target.hostname)))))throw Error('MODEL_URL must be HTTPS or loopback HTTP');
  return {enabled:!!(target&&key&&name),async reply(prompt,history=[]){
    if(!this.enabled)return null;
    const res=await fetch(target,{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify({model:name,messages:[{role:'system',content:'你是 xRunS 工作台助手。用简洁中文回答。你没有业务工具权限，不得声称已经查询或修改业务系统。'},...history.slice(-6).flatMap(t=>[{role:'user',content:t.p},{role:'assistant',content:t.text}]),{role:'user',content:prompt}],max_tokens:800}),redirect:'error',signal:AbortSignal.timeout(25000)});
    if(!res.ok)throw Error('模型调用失败');
    const value=(await res.json()).choices?.[0]?.message?.content;
    if(typeof value!=='string'||!value.trim())throw Error('模型返回为空');return value.slice(0,10000);
  }};
}
