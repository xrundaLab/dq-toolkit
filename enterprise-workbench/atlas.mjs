// Partner Atlas thin adapter. Only existing documented own-scope API routes.
export function createAtlas({base, accounts={}, fetcher=fetch}={}){
  const root=base?new URL(base):null;
  if(root&&(root.username||root.password||root.search||root.hash||root.pathname!=='/'||!(root.protocol==='https:'||(root.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(root.hostname)))))throw Error('ATLAS_URL must be HTTPS or loopback HTTP origin');
  if(root){
    accounts=Object.fromEntries(Object.entries(accounts).map(([uid,a])=>[uid,{...a}]));
    const bindings=Object.values(accounts).filter(a=>a?.token&&a.sourceUser);
    for(const field of ['token','sourceUser'])if(new Set(bindings.map(a=>String(a[field]))).size!==bindings.length)throw Error('Atlas bindings must be unique per account');
  }
  const err=(status,msg)=>Object.assign(Error(msg),{status});
  const id=x=>{if(!/^\d+$/.test(String(x)))throw err(400,'无效星图记录 ID');return String(x)};
  async function request(user,path,method='GET',body){
    const a=accounts[user];if(!root||!a?.token||!a?.sourceUser)throw err(403,'星图账号尚未完成授权映射');
    const res=await fetcher(new URL('/api/atlas/v1'+path,root),{method,headers:{authorization:'Bearer '+a.token,'content-type':'application/json'},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw err(res.status===401||res.status===403||res.status===404?res.status:502,'星图请求未成功（'+res.status+'）');
    return res.json();
  }
  async function verify(user){const info=await request(user,'/connection');if(String(info.user?.id)!==String(accounts[user].sourceUser))throw err(403,'星图身份映射不匹配');return info}
  const normalize=c=>({id:id(c.id),name:String(c.name||''),type:'伙伴',project:'',stage:String(c.stage||'未登记'),next:String(c.next_step||'未安排'),timeline:[],asOf:c.updated_at||null});
  return {enabled:!!root,home:root?.href,
    sourceUserFor(uid){const value=accounts[uid]?.sourceUser;return value?String(value):null},
    async list(user){await verify(user);const x=await request(user,'/customers');if(!Array.isArray(x.items))throw err(502,'星图伙伴列表格式异常');return x.items.slice(0,100).map(normalize)},
    async detail(user,ref){
      await verify(user);
      const c=await request(user,'/customers/'+id(ref)),o=c.customer||c;
      const first=(c.opportunities||o.opportunities)?.[0];
      return {...normalize(o),project:String(first?.title||''),opportunityStage:String(first?.stage||''),
        timeline:(c.followups||o.followups||[]).slice(-30).map(f=>[String(f.created_at||''),String(f.body||f.summary||'')])};
    },
    async tasks(user){await verify(user);const x=await request(user,'/tasks?view=personal');if(!Array.isArray(x.items))throw err(502,'星图任务列表格式异常');return x.items.map(t=>({id:'atlas-'+id(t.id),text:String(t.title||''),source:'伙伴星图 · 实时来源',category:'app',done:t.status==='done',due:t.due_at||'',partner:id(t.customer_id),to:'atlasDetail:'+id(t.customer_id),atlasLocal:false}))},
    async draft(user,ref,form,key){const info=await verify(user);await request(user,'/customers/'+id(ref));const result=await request(user,'/drafts','POST',{schema:'partner-atlas.draft.v1',request_key:key,customer:{id:Number(ref)},todo:{title:form.text,assignee_id:info.user.id,due_at:form.due||null},...(form.notes?{private_note:{body:form.notes}}:{})});if(result.formal_written!==false||result.status!=='pending_confirmation')throw err(502,'星图草稿响应状态异常');return {id:id(result.id),status:result.status}},
    async draftStatus(user,ref){await verify(user);return request(user,'/drafts/'+id(ref))}
  };
}
