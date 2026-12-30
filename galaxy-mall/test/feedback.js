import {existingGrant} from './fixtures-grant.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

const key=()=>randomUUID()
test('用户反馈：Agent 多权限提交/查询、附件隔离、管理员处理备注分权与幂等',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'galaxy-feedback-')),port=51000+Math.floor(Math.random()*8000),origin='http://127.0.0.1:'+port
 const env={...process.env,DATA_DIR:dir,ADMIN_EMAIL:'owner@example.test',HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin}
 let child
 const stop=async()=>{if(child&&child.exitCode===null&&child.signalCode===null){child.kill();await once(child,'exit')}}
 t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
 child=spawn(process.execPath,['server.js'],{env,stdio:['ignore','pipe','inherit']})
 for await(const line of createInterface({input:child.stdout}))if(line.startsWith('银河Mall · '))break
 function client(token=''){
  let cookie=''
  async function call(path,body,status=200,binary=false){
   const r=await fetch(origin+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':binary?'application/octet-stream':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:binary?body:JSON.stringify(body)})
   cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
   const out=await r.json().catch(()=>({}));assert.equal(r.status,status,path+' '+(out.error||''));return out
  }
  return {call,api:(p,b,s)=>call('/api/'+p,b,s),login:async email=>{await call('/api/login',{email,password:email});await call('/api/password',{password:'feedback-test-password'})},upload:(content,purpose='feedback')=>call('/api/media/upload?'+new URLSearchParams({kind:'image',title:'反馈截图',purpose,key:key()}),content,200,true)}
 }
 const admin=client(),user=client(),other=client();await admin.login('owner@example.test');await admin.api('users',{csv:'user@example.test,普通用户\nother@example.test,另一个普通用户'});await user.login('user@example.test');await other.login('other@example.test')
 const image=readFileSync('web/assets/avatars/0.png'),uploaded=await user.upload(image)
 assert.equal(uploaded.purpose,'feedback')
 assert.equal((await user.api('media')).items.some(x=>x.id===uploaded.id),false)
 await admin.call('/media/'+uploaded.id,undefined,200)
 await client().call('/media/'+uploaded.id,undefined,404)
 await other.call('/media/'+uploaded.id,undefined,404)
 await user.api('feedback',{category:'问题反馈',text:'登录后草稿页面有一处文字重叠',page:'#live/project-draft/example',objectType:'project-draft',objectId:'example',attachments:[uploaded.id],key:'feedback-idempotency-01'})
 const grant=existingGrant(dir,(await admin.api('state')).pid,{expiresInMs:3600000,scopes:[{module:'feedback',actions:['submit','read'],range:'own'},{module:'media',actions:['upload'],range:'own'}]})
 const agent=client(grant.token),agentImage=await agent.upload(image)
 const payload={category:'体验优化',text:'希望助手授权区提供对象搜索',page:'#live/agent',attachments:[agentImage.id],key:'feedback-agent-0001'}
 const submitted=await agent.api('feedback',payload),replayed=await agent.api('feedback',payload)
 assert.equal(submitted.id,replayed.id)
 assert.equal((await agent.api('feedback')).items.length,1)
 await agent.api('feedback',{...payload,key:'feedback-agent-deny1',attachments:[uploaded.id]},403)
 const own=await user.api('feedback');assert.equal(own.items.length,1);assert.equal(own.items[0].attachments[0].id,uploaded.id)
 await user.api('feedback/'+own.items[0].id,{status:'已完成'},403)
 const all=await admin.api('feedback');assert.equal(all.items.length,2);assert.equal(all.items.some(x=>x.uid===userTokenUid(own)),true)
 const target=all.items.find(x=>x.id===submitted.id)
 await admin.api('feedback/'+target.id,{status:'处理中',publicNote:'已收到，我们正在复现。',internalNote:'浏览器缩放 125% 时重点检查。'})
 const visible=await agent.api('feedback'),publicItem=visible.items.find(x=>x.id===target.id)
 assert.equal(publicItem.status,'处理中');assert.equal(publicItem.publicNote,'已收到，我们正在复现。');assert.equal('internalNote' in publicItem,false)
 assert.equal((await admin.api('feedback')).items.find(x=>x.id===target.id).internalNote,'浏览器缩放 125% 时重点检查。')
 await t.test('处理状态和两种备注可以独立保存，越权与超长请求不落库',async()=>{
  const path='feedback/'+own.items[0].id
  async function verify(status,publicNote,internalNote){
   const saved=(await admin.api('feedback')).items.find(item=>item.id===own.items[0].id)
   assert.deepEqual([saved.uid,saved.status,saved.publicNote,saved.internalNote],
    [own.items[0].uid,status,publicNote,internalNote])
   const member=(await user.api('feedback')).items.find(item=>item.id===saved.id)
   assert.equal(member.status,status)
   assert.equal(member.publicNote,publicNote)
   assert.equal(Object.hasOwn(member,'internalNote'),false)
  }
  await admin.api(path,{status:'处理中',publicNote:'',internalNote:''})
  await verify('处理中','','')
  await admin.api(path,{status:'已完成'})
  await verify('已完成','','')
  const publicLimit='说'.repeat(2000),internalLimit='注'.repeat(4000)
  const publicUpdate=await admin.api(path,{status:'处理中',publicNote:publicLimit})
  assert.equal(publicUpdate.publicNote,publicLimit)
  await verify('处理中',publicLimit,'')
  const internalUpdate=await admin.api(path,{status:'已完成',internalNote:internalLimit})
  assert.equal(internalUpdate.internalNote,internalLimit)
  await verify('已完成',publicLimit,internalLimit)
  await admin.api(path,{status:'暂不处理'})
  await verify('暂不处理',publicLimit,internalLimit)
  await admin.api(path,{status:'已完成',publicNote:publicLimit+'明'},400)
  await admin.api(path,{status:'已完成',internalNote:internalLimit+'记'},400)
  await admin.api(path,{status:'已完成',uid:target.uid},400)
  await user.api(path,{status:'已完成',publicNote:''},403)
  await other.api(path,{status:'已完成',internalNote:''},403)
  await agent.api('feedback/'+submitted.id,{status:'已完成'},403)
  await client().api(path,{status:'已完成'},401)
  await verify('暂不处理',publicLimit,internalLimit)
  await admin.api(path,{status:'暂不处理',publicNote:''})
  await verify('暂不处理','',internalLimit)
  await admin.api(path,{status:'暂不处理',publicNote:'补充说明',internalNote:'更新内部备注'})
  await admin.api(path,{status:'已完成',internalNote:'   '})
  await verify('已完成','补充说明','')
 })
 assert.equal((await admin.api('permissions')).tree.some(x=>x.id==='feedback'),true)
 function userTokenUid(list){return list.items[0].uid}
})
