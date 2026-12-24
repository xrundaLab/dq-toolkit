const modules=new Set(['projects','cinema','media','ads','economy','feedback','profile'])
const actions=new Set(['read','create','edit','upload','publish','withdraw','like','support','promote','cancel','delete','submit','manage'])
const cautious=new Set(['publish','withdraw','like','support','promote','cancel','delete'])
const highRisk=new Set(['manage'])

export function normalizeGrant(input,uid){
 if(!input||!Array.isArray(input.scopes)||!input.scopes.length)throw Object.assign(Error('至少选择一项权限'),{status:400})
 const scopes=input.scopes.map(s=>{
  if(!modules.has(s.module)||!Array.isArray(s.actions)||!s.actions.length||s.actions.some(a=>!actions.has(a)))throw Object.assign(Error('无效权限范围'),{status:400})
  if(s.actions.some(a=>highRisk.has(a)))throw Object.assign(Error('此操作不支持 Agent 授权'),{status:403})
  const range=s.range??'own',ids=[...new Set(s.ids??[])]
  if(!['own','selected'].includes(range)||range==='selected'&&(!ids.length||ids.some(id=>typeof id!=='string'&& !Number.isSafeInteger(id))))throw Object.assign(Error('无效对象范围'),{status:400})
  if(range==='own'&&ids.length)throw Object.assign(Error('本人全部范围不能带对象 ID'),{status:400})
  return {module:s.module,actions:[...new Set(s.actions)],range,ids}
 })
 const maxCoins=input.maxCoins==null?null:Number(input.maxCoins)
 if(maxCoins!==null&&(!Number.isSafeInteger(maxCoins)||maxCoins<0||maxCoins>100000))throw Object.assign(Error('累计金额上限无效'),{status:400})
 return {version:1,uid,scopes,maxCoins,createdAt:Date.now(),risk:scopes.some(s=>s.actions.some(a=>cautious.has(a)))?'cautious':'ordinary'}
}

export function allows(grant,module,action,{id,owner,creating=false}={}){
 if(!grant||grant.version!==1||grant.revokedAt)return false
 return grant.scopes.some(s=>s.module===module&&s.actions.includes(action)&&(
  s.range==='own'&&(creating||owner===grant.uid)||s.range==='selected'&&id!=null&&s.ids.includes(id)
 ))
}

export const permissionCatalog=Object.freeze({modules:[...modules],actions:[...actions],cautious:[...cautious],highRisk:[...highRisk]})
