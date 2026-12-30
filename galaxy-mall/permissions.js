const definitions=[
 {id:'projects',label:'项目集市',actions:[['read','查询本人项目'],['create','创建项目草稿'],['edit','编辑本人项目'],['publish','发布或更新项目','谨慎']]},
 {id:'cinema',label:'银河影院',actions:[['read','查询本人内容'],['create','创建影院草稿'],['edit','编辑本人内容'],['publish','发布内容','谨慎'],['withdraw','下架内容','谨慎'],['like','点赞','谨慎'],['view','记录内容查看'],['promote','投放影院推广','谨慎'],['cancel','取消影院推广','谨慎']]},
 {id:'media',label:'个人素材库',actions:[['read','查询素材'],['upload','上传素材'],['delete','删除未引用素材','谨慎']]},
 {id:'ads',label:'广告',actions:[['read','查询本人广告'],['promote','投放广告','谨慎'],['cancel','取消广告','谨慎']]},
 {id:'economy',label:'经营与银河币',actions:[['read','查询本人账目'],['support','支持项目','谨慎']]},
 {id:'profile',label:'个人资料',actions:[['read','查询资料'],['edit','修改本人资料']]},
 {id:'feedback',label:'用户反馈',actions:[['read','查询本人反馈'],['submit','提交反馈']]}
]
const moduleActions=Object.assign(Object.create(null),Object.fromEntries(definitions.map(m=>[m.id,new Set(m.actions.map(a=>a[0]))])))
const actionSet=new Set(definitions.flatMap(m=>m.actions.map(a=>a[0])))
const cautious=new Set(['publish','withdraw','like','support','promote','cancel','delete'])
const highRisk=new Set(['manage'])
const harnesses=['DSH','Codex','WorkBuddy','Other']
const contentPreset=['projects:read','projects:create','projects:edit','cinema:read','cinema:create','cinema:edit','media:read','media:upload']

export function normalizeGrant(input,uid){
 if(!input||!Array.isArray(input.scopes)||!input.scopes.length)throw Object.assign(Error('至少选择一项权限'),{status:400})
 const scopes=input.scopes.map(s=>{
  if(Array.isArray(s?.actions)&&s.actions.some(a=>highRisk.has(a)))throw Object.assign(Error('此操作不支持 Agent 授权'),{status:403})
  if(!moduleActions[s?.module]||!Array.isArray(s.actions)||!s.actions.length||s.actions.some(a=>!actionSet.has(a)||!moduleActions[s.module].has(a)))throw Object.assign(Error('权限模块与动作不匹配'),{status:400})
  if(s.ids!=null&&!Array.isArray(s.ids))throw Object.assign(Error('无效对象列表'),{status:400})
  const range=s.range??'own',ids=[...new Set(s.ids??[])]
  if(!['own','selected'].includes(range)||range==='selected'&&(!ids.length||ids.some(id=>typeof id!=='string'&& !Number.isSafeInteger(id))))throw Object.assign(Error('无效对象范围'),{status:400})
  if(range==='own'&&ids.length)throw Object.assign(Error('本人全部范围不能带对象 ID'),{status:400})
  return {module:s.module,actions:[...new Set(s.actions)],range,ids}
 })
 const maxCoins=input.maxCoins==null?null:Number(input.maxCoins)
 if(maxCoins!==null&&(!Number.isSafeInteger(maxCoins)||maxCoins<0||maxCoins>100000))throw Object.assign(Error('累计金额上限无效'),{status:400})
 const harness=input.harness??null
 if(harness!==null&&!harnesses.includes(harness))throw Object.assign(Error('无效宿主标记'),{status:400})
 // A display label only; never grants scope or proves caller identity.
 return {version:1,uid,scopes,maxCoins,...(harness?{harness}:{}),createdAt:Date.now(),risk:scopes.some(s=>s.actions.some(a=>cautious.has(a)))?'cautious':'ordinary'}
}

export function allows(grant,module,action,{id,owner,creating=false}={}){
 if(!grant||grant.version!==1||grant.revokedAt||!moduleActions[module]?.has(action))return false
 return grant.scopes.some(s=>s.module===module&&s.actions.includes(action)&&(
  s.range==='own'&&(creating||owner===grant.uid)||s.range==='selected'&&id!=null&&s.ids.includes(id)
 ))
}

// Only expose operations that the current server routes can execute. Unknown
// operations must never inherit projects.edit as a fallback permission.
export function grantAction(a){
 if(a.op==='projectDraftSave')return {module:'projects',action:a.id?'edit':'create'}
 if(a.op==='projectDraftPublish'||a.op==='publish')return {module:'projects',action:'publish'}
 if(a.op==='showcase')return {module:'projects',action:'edit'}
 if(a.op==='cinemaSave')return {module:'cinema',action:a.status==='published'?'publish':a.id?'edit':'create'}
 if(a.op==='cinemaWithdraw')return {module:'cinema',action:'withdraw'}
 if(a.op==='cinemaLike')return {module:'cinema',action:'like'}
 if(a.op==='cinemaView')return {module:'cinema',action:'view'}
 if(a.op==='cinemaPromote')return {module:'cinema',action:'promote'}
 if(a.op==='cinemaCancel')return {module:'cinema',action:'cancel'}
 if(a.op==='mediaDelete')return {module:'media',action:'delete'}
 if(a.op==='ad')return {module:'ads',action:'promote'}
 if(a.op==='cancel')return {module:'ads',action:'cancel'}
 if(a.op==='support')return {module:'economy',action:'support'}
 if(a.op==='profile')return {module:'profile',action:'edit'}
 if(a.op==='creatorProfile')return {module:'profile',action:'edit'}
 if(a.op==='feedbackSubmit')return {module:'feedback',action:'submit'}
 return null
}

export const permissionCatalog=Object.freeze({
 modules:definitions.map(m=>m.id),
 actions:[...actionSet],
 tree:definitions.map(m=>({id:m.id,label:m.label,actions:m.actions.map(([id,label,risk])=>({id,label,risk:risk??'普通'}))})),
 spending:['ads:promote','cinema:promote','economy:support'],cautious:[...cautious],highRisk:[...highRisk],harnesses:[...harnesses],presets:{content:[...contentPreset]}
})
