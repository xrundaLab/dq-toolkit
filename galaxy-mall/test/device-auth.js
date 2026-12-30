import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {spawn,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {randomUUID} from 'node:crypto'

test('真实 HTTP：账号绑定、最终配置、客户端证明、累计额度与跨账号隔离',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'galaxy-device-auth-')),adminEmail='owner@example.test'
 const port=32200+Math.floor(Math.random()*6000),transport='http://127.0.0.1:'+port,origin='https://mall.test'
 const env={...process.env,DATA_DIR:folder,HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin,ADMIN_EMAIL:adminEmail,GALAXY_BUNDLED_ASSETS:'1',INITIAL_MEMBERS_B64:''}
 const child=spawn(process.execPath,['server.js'],{env,stdio:['ignore','pipe','inherit']})
 let db
 t.after(async()=>{
  db?.close()
  if(child.exitCode===null&&child.signalCode===null){child.kill();await once(child,'exit')}
  rmSync(folder,{recursive:true,force:true})
 })
 const lines=createInterface({input:child.stdout})
 let ready=false
 for await(const line of lines)if(line.startsWith('银河Mall · ')){ready=true;break}
 assert(ready)
 db=new DatabaseSync(join(folder,'mall.sqlite'))
 function client(token){
  let cookie=''
  return async(path,payload,expected=200,headers={})=>{
   const binary=Buffer.isBuffer(payload)
   const response=await fetch(transport+(path.startsWith('/')?path:'/api/'+path),{
    method:payload===undefined?'GET':'POST',
    headers:{origin,cookie,'content-type':binary?'application/octet-stream':'application/json',...(token?{authorization:'Bearer '+token}:{}),...headers},
    body:payload===undefined?undefined:binary?payload:JSON.stringify(payload)
   })
   cookie=response.headers.get('set-cookie')?.split(';')[0]??cookie
   const body=response.headers.get('content-type')?.startsWith('application/json')?await response.json():await response.text()
   assert.equal(response.status,expected,path+' '+(body?.error||''))
   return {body,headers:response.headers}
  }
 }
 const admin=client(),a=client(),b=client(),guest=client()
 async function login(cl,email){
  await cl('login',{email,password:email})
  await cl('password',{password:'Isolated-Galaxy-Test-26'})
  return (await cl('state')).body.pid
 }
 await login(admin,adminEmail)
 await admin('users',{csv:'a@example.test,居民A\nb@example.test,居民B'})
 const uidA=await login(a,'a@example.test'),uidB=await login(b,'b@example.test')
 const make=async(token,params={})=>(await (token?client(token):guest)('device/request',{harness:'WorkBuddy',activate:true,...params})).body
 const proof=p=>({device_code:p.device_code,client_proof:p.client_proof})
 const scopes=[
  {module:'projects',actions:['read','create','edit'],range:'own'},
  {module:'cinema',actions:['read','create','edit'],range:'own'},
  {module:'feedback',actions:['read','submit'],range:'own'},
  {module:'media',actions:['read','upload'],range:'own'}
 ]
 const config=(changes={})=>({scopes,ttlMs:168*3600000,durationChoice:'168',maxCoins:0,confirmCautious:true,...changes})
 const approve=(cl,p,uid,settings=config(),expected=200,headers={})=>
  cl('device/approve',{user_code:p.user_code,account_id:uid,confirm:true,config:settings},expected,headers)
 async function exchange(p){
  const {body}=await guest('device/poll',proof(p))
  assert.equal(body.activation_required,true)
  await client(body.access_token)('connection',undefined,401)
  return body
 }
 const activate=async(p,token)=>(await client(token)('device/activate',proof(p))).body
 const spendScope={module:'economy',actions:['support'],range:'own'}
 const pa=await make(null,{account_id:uidA})
 assert.equal(pa.expires_in,300)
 const page=await guest('/authorize?code='+pa.user_code)
 assert.match(page.body,/<script src="\/grant-form\.js" defer>/)
 assert.match(page.headers.get('content-security-policy'),/default-src 'self'/)
 assert.doesNotMatch(page.body,/<script>/)
 await guest('device/info',{user_code:pa.user_code},401)
 await b('device/info',{user_code:pa.user_code},403)
 const info=(await a('device/info',{user_code:pa.user_code})).body
 assert.deepEqual(info.user,{name:'居民A',id:uidA})
 assert.equal(info.service,origin)
 await guest('device/poll',{...proof(pa),client_proof:'0'.repeat(64)},403)
 await guest('device/poll',proof(pa),202)
 await approve(guest,pa,uidA,config(),401)
 await approve(a,pa,uidA,config(),403,{origin:'https://different.test'})
 await approve(a,pa,uidB,config(),403)
 await approve(a,pa,uidA,config({ttlMs:59999,durationChoice:'custom'}),400)
 await approve(a,pa,uidA,config({ttlMs:31*86400000,durationChoice:'custom'}),400)
 await approve(a,pa,uidA,config({maxCoins:null}),400)
 await approve(a,pa,uidA,config({maxCoins:1}),400)
 await approve(a,pa,uidA,config({scopes:[{module:'projects',actions:['manage']}]}),403)
 await approve(a,pa,uidA,config({scopes:[{module:'cinema',actions:['read'],range:'selected',ids:['other']}]}),403)
 await approve(a,pa,uidA,config({scopes:[{module:'cinema',actions:['publish']}],confirmCautious:false}),400)
 await a('grant',{scopes},404)
 await approve(a,pa,uidA,config({scopes:[...scopes,spendScope]}))
 await approve(a,pa,uidA,config(),410)
 const first=await exchange(pa)
 await guest('device/poll',proof(pa),410)
 await guest('device/activate',proof(pa),403)
 const verified=await activate(pa,first.access_token)
 assert.equal(verified.user.id,uidA)
 assert.equal(verified.grant.maxCoins,0)
 assert(verified.expires-Date.now()>167*3600000)
 assert.equal((await a('device/info',{user_code:pa.user_code})).body.status,'verified')
 const aa=client(first.access_token)
 const pb=await make()
 await approve(aa,pb,uidA,config(),401)
 await approve(b,pb,uidB)
 const second=await exchange(pb)
 const bb=client(second.access_token)
 await activate(pb,second.access_token)
 assert.equal((await bb('connection')).body.user.id,uidB)
 const action=(cl,data,status=200)=>cl('action',{key:randomUUID(),...data},status)
 await action(a,{op:'rent',pos:3,name:'测试店A',tag:'隔离测试'})
 await action(b,{op:'rent',pos:2,name:'测试店B',tag:'隔离测试'})
 const feedback={category:'体验优化',text:'授权归属回归'}
 function submit(cl,extra={},status=200){return cl('feedback',{...feedback,...extra,key:randomUUID()},status)}
 const image=readFileSync('web/assets/avatars/0.png')
 const cli=async(token,...args)=>{
  const r=await promisify(execFile)('python3',['../skills/galaxy-mall/scripts/mall.py',...args],{env:{...env,GALAXY_URL:transport,GALAXY_TOKEN:token,GALAXY_ACCOUNT_ID:''}})
  return JSON.parse(r.stdout)
 }
 for(const [web,agent,token,uid] of [[a,aa,first.access_token,uidA],[b,bb,second.access_token,uidB]]){
  const byWeb=(await submit(web,{source:'agent',harness:'Codex'})).body
  const byAgent=await cli(token,'feedback-submit','体验优化','Skill 归属回归','--image','web/assets/avatars/0.png','--commit')
  assert.equal(byWeb.source,'web');assert.equal(byWeb.harness,null);assert.equal(byWeb.uid,uid)
  assert.equal(byAgent.uid,uid);assert.equal(byAgent.source,'agent');assert.equal(byAgent.harness,'WorkBuddy')
  const linked=db.prepare('select m.uid from feedback_media f join media m on m.id=f.mediaId where f.feedbackId=?').get(byAgent.id)
  const audit=db.prepare("select uid,grantId,json_extract(detail,'$.key') as k from auth_audit where action='feedbackSubmit' and json_extract(detail,'$.feedback')=?").get(byAgent.id)
  const receipt=db.prepare('select uid,body from receipt where uid=? and k=?').get(uid,audit.k)
  assert.equal(linked.uid,uid);assert.equal(audit.uid,uid);assert(audit.grantId);assert.equal(JSON.parse(receipt.body).id,byAgent.id)
  await (uid===uidA?bb:aa)('/media/'+byAgent.attachments[0],undefined,404)
  await submit(uid===uidA?bb:aa,{attachments:byAgent.attachments},403)
  await submit(agent,{uid:uid===uidA?uidB:uidA},400)
  await admin('feedback/'+byAgent.id,{status:'处理中',uid:1},400)
  await admin('feedback/'+byAgent.id,{status:'处理中',publicNote:'已收到',internalNote:'内部排查'})
  const visible=(await agent('feedback')).body.items
  assert.equal(visible.length,2);assert(visible.every(item=>item.uid===uid&&!('internalNote' in item)))
  assert.equal(visible.find(item=>item.id===byAgent.id).publicNote,'已收到')
  const cover=(await agent('/api/media/upload?'+new URLSearchParams({kind:'image',title:'测试封面',key:randomUUID()}),image)).body
  const draft=(await action(agent,{op:'projectDraftSave',data:{s:1,c:0,name:'隔离项目',aud:'团队',tag:'测试草稿',desc:'隔离检查',version:'1.0'}})).body
  const film=(await action(agent,{op:'cinemaSave',status:'draft',type:'article',title:'隔离影院',summary:'仅测试',body:'正文',cover:cover.id})).body
  assert.equal(draft.owner,uid)
  assert.equal((await agent('cinema')).body.items.find(item=>item.id===film.id).owner,uid)
  const opposite=uid===uidA?bb:aa
  await opposite('project-drafts/'+draft.id,undefined,404)
  await action(opposite,{op:'projectDraftSave',id:draft.id,rev:1,data:draft.body},403)
  await action(opposite,{op:'cinemaSave',id:film.id,rev:1,status:'draft',type:'article'},403)
  await opposite('/media/'+cover.id,undefined,404)
 }
 assert.equal((await admin('feedback')).body.items.length,4)
 const work=(await aa('drafts')).body.items
 const project=work.find(item=>item.type==='project')
 const selected={module:'projects',actions:['read','edit'],range:'selected',ids:[project.id]}
 const payable=config({scopes:[selected,spendScope],maxCoins:5,ttlMs:24*3600000,durationChoice:'24'})

 const offer=(await action(b,{op:'publish',s:0,c:0,name:'公开测试项目',aud:'测试',tag:'验收',desc:'回归专用',version:'1.0',url:'https://example.test'})).body
 await action(a,{op:'visit',p:offer.p,rev:1})
 await action(a,{op:'feedback',p:offer.p,rev:1,text:'体验后核对支持额度'})
 const support={op:'support',p:offer.p,rev:1,stage:0,v:5}
 await action(aa,support,403)

 const cancelled=await make(first.access_token)
 await approve(b,cancelled,uidB,payable,403)
 await approve(a,cancelled,uidA,payable)
 const abandoned=await exchange(cancelled)
 await guest('device/cancel',proof(cancelled))
 await client(abandoned.access_token)('connection',undefined,401)
 await aa('connection')

 const replacement=await make(first.access_token)
 await approve(a,replacement,uidA,payable)
 const newToken=await exchange(replacement)
 await aa('connection')
 await activate(replacement,newToken.access_token)
 await aa('connection',undefined,401)
 const spending=client(newToken.access_token)
 assert.equal((await spending('project-drafts/'+project.id)).body.id,project.id)
 await action(spending,support)
 assert.equal((await spending('connection')).body.spent,5)

 const renewal=await make(newToken.access_token)
 await approve(a,renewal,uidA,payable)
 const renewed=await exchange(renewal)
 assert.equal((await activate(renewal,renewed.access_token)).spent,5)
 const renewedClient=client(renewed.access_token)
 await action(renewedClient,support,403)
 const id=(await a('state')).body.grants.find(grant=>grant.status==='active').id
 await a('revoke',{id})
 await renewedClient('connection',undefined,401)
 const history=(await a('state')).body.grants
 assert(history.some(grant=>grant.spent===5&&grant.status==='revoked'&&grant.grantData.durationChoice==='24'))
 const expires=await make()
 db.prepare('update device_auth set expires=0 where userCode=?').run(expires.user_code)
 await guest('device/poll',proof(expires),410)
 const legacy=await make(null,{activate:false})
 await a('device/approve',{user_code:legacy.user_code,confirm:true})
 const {body:old} = await guest('device/poll',proof(legacy))
 assert.equal(old.activation_required,false)
 await client(old.access_token)('connection')
})
