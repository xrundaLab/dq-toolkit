const code = new URL(location.href).searchParams.get('code') || ''
const $ = selector => document.querySelector(selector)
let fields, timer, accountId, busy=false
const request = async (path, body) => {
 const response = await fetch('/api/' + path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
 })
 const data = await response.json()
 if(!response.ok)throw Object.assign(Error(data.error || '请求失败'),{status:response.status})
 return data
}
function message(text){
 $('#approval').hidden=true
 $('#login').hidden=true
 $('#message').hidden=false
 $('#message').textContent=text
}
function waitForConnection(data){
 message('已提交确认，等待宿主完成凭证交换、系统存储验证与连接检查。你可以回到 Agent 对话查看结果。')
 clearTimeout(timer)
 if(data.expires>Date.now())timer=setTimeout(loadRequest,2500)
}
async function loadRequest(){
 try{
  const data=await request('device/info',{user_code:code})
  $('#error').textContent=''
  if(['approved','exchanged','consumed'].includes(data.status))return waitForConnection(data)
  if(data.status==='verified')return message('已安全连接 '+data.user.name+'（#'+data.user.id+'）。可以回到 Agent 对话继续工作。')
  if(data.status!=='pending')return message(({denied:'已取消此次授权。',cancelled:'连接已取消或未能完成。',expired:'授权请求已过期，请回到 Agent 重新发起。'})[data.status]||'连接未完成，请回到 Agent 查看结果。')
  const response=await fetch('/api/permissions')
  if(!response.ok)throw Error('无法读取授权目录，请刷新重试。')
  const catalog=await response.json()
  accountId=data.user.id
  $('#account').textContent=data.user.name+'（#'+data.user.id+'）'
  $('#service').textContent=data.service
  $('#harness').textContent=data.harness
  $('#expires').textContent=grantForm.date(data.expires)
  $('#requested').textContent='任务请求 '+data.scopes.flatMap(scope=>scope.actions.map(action=>{
   const module=catalog.tree.find(module=>module.id===scope.module)
   return module?.actions.find(item=>item.id===action)?.label||action
  })).join('、')
  const previous=data.previous?.scopes||[], already=new Set(previous.flatMap(s=>s.actions.map(a=>s.module+':'+a)))
  const defaults=data.previous?[]:catalog.presets.content.map(key=>{
   const [module,action]=key.split(':')
   return {module,actions:[action],ids:[],range:'own'}
  })
  const defaultKeys=new Set(defaults.map(s=>s.module+':'+s.actions[0]))
  const recommended=data.scopes.flatMap(scope=>{
   const module=catalog.tree.find(item=>item.id===scope.module)
   const actions=scope.actions.filter(action=>{
    const key=scope.module+':'+action
    return !already.has(key)&&(!defaultKeys.has(key)||scope.range==='selected')&&module?.actions.some(item=>item.id===action&&item.risk!=='谨慎')
   })
   const existingRange=previous.find(item=>item.module===scope.module&&item.range==='selected')
   if(!actions.length)return []
   const create=actions.filter(action=>action==='create'),other=actions.filter(action=>action!=='create')
   return [...(create.length?[{module:scope.module,actions:create,ids:[],range:'own'}]:[]),
    ...(other.length?[{...scope,...existingRange,actions:other}]:[])]
  })
  const suggested=new Set(recommended.flatMap(s=>s.actions.map(a=>s.module+':'+a)))
  fields=grantForm.mount($('#grant-fields'),{catalog,objects:data.objects,initial:[...previous,...defaults.filter(s=>!suggested.has(s.module+':'+s.actions[0])),...recommended],requested:data.scopes,spent:data.spent,previousBudget:data.previous?.maxCoins??0,
   onUpdate:state=>{
    $('#summary').textContent='已选 '+state.count+' 项 · '+state.duration+' · '+(state.budget||'0')+' 银河币'
    $('#risk').hidden=!state.cautious
    $('#approve').disabled=!state.count
   }})
  $('#approval').hidden=false
  $('#login').hidden=true
  $('#message').hidden=true
  clearTimeout(timer)
  timer=setTimeout(loadRequest,Math.max(0,data.expires-Date.now()+50))
 }catch(error){
  $('#error').textContent=error.message
  if(error.status===401||error.message.includes('切换')){
   $('#login').hidden=false
   $('#approval').hidden=true
  }
 }
}
$('#switch-account').onclick=()=>{
 $('#approval').hidden=true
 $('#login').hidden=false
 $('#email').focus()
}
$('#login').onsubmit=async event=>{
 event.preventDefault()
 try{
  await request('login',{email:$('#email').value,password:$('#password').value})
  $('#password').value=''
  await loadRequest()
 }catch(error){$('#error').textContent=error.message}
}
async function submitApproval(path){
 if(busy)return
 busy=true
 try{
  const config=path==='approve'?fields.read():undefined
  await request('device/'+path,{user_code:code,account_id:accountId,confirm:true,config})
  if(path==='approve')message('已提交确认，等待宿主完成凭证交换与验证。你可以回到 Agent 对话查看结果。')
  else message('已取消此次授权。')
  await loadRequest()
 }catch(error){
  $('#approval-error').textContent=error.message
  if(error.status===410)await loadRequest()
 }finally{busy=false}
}
$('#approve').onclick=()=>submitApproval('approve')
$('#deny').onclick=()=>submitApproval('deny')
loadRequest()
