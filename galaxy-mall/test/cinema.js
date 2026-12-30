import {existingGrant} from './fixtures-grant.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFile} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {promisify} from 'node:util'
import {randomUUID,createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {cinemaStore} from '../cinema.js'

const exec=promisify(execFile),key=()=>randomUUID()
function box(type,...parts){
 const b=Buffer.concat(parts),h=Buffer.alloc(8)
 h.writeUInt32BE(b.length+8);h.write(type,4);return Buffer.concat([h,b])
}
const mp4=Buffer.concat([box('ftyp',Buffer.from('isom0000')),box('moov',box('trak',box('mdia',
 box('hdlr',Buffer.from('00000000vide'))))),box('mdat',Buffer.from('video'))])
test('已结束展映不可退款，生效订单按原价退款',()=>{
 const db=new DatabaseSync(':memory:'),entries=[]
 try{
  const cinema=cinemaStore(db,()=>null,()=>false,e=>entries.push(e))
  const d={people:[{id:1,cash:0}],orders:[{id:'old',type:4,owner:1,n:500,end:100},{id:'active',type:4,owner:1,n:500,end:200}]}
  assert.throws(()=>cinema.promote({op:'cinemaCancel',id:'old'},1,d,100,'x',false),{status:409})
  assert.equal(d.people[0].cash,0)
  assert.equal(cinema.promote({op:'cinemaCancel',id:'active'},1,d,100,'y',false).refunded,5)
  assert.equal(d.people[0].cash,500)
  assert.equal(entries.length,1)
 }finally{db.close()}
})
test('可见范围兼容旧发布与旧草稿',()=>{
 const db=new DatabaseSync(':memory:')
 try{
  const cinema=cinemaStore(db,()=>null,()=>false,()=>{})
  const insert=db.prepare('insert into cinema values(?,?,?)')
  insert.run('legacy-public',7,JSON.stringify({id:'legacy-public',owner:7,status:'published',type:'article',title:'旧公开内容',rev:1}))
  insert.run('legacy-draft',7,JSON.stringify({id:'legacy-draft',owner:7,status:'draft',type:'article',title:'旧草稿',rev:1}))
  assert.equal(cinema.get('legacy-public').visibility,'public')
  assert.equal(cinema.get('legacy-draft').visibility,'team')
  assert.deepEqual(cinema.view(0,false).map(c=>c.id),['legacy-public'])
 }finally{db.close()}
})
test('影院：旧库升级、Skill 发布、权限、订单、媒体与恢复',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'galaxy-cinema-')),port=49000+Math.floor(Math.random()*8000)
 const origin='http://127.0.0.1:'+port,env={...process.env,DATA_DIR:dir,ADMIN_EMAIL:'owner@example.test',HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin}
 let child
 async function stop(){if(child&&child.exitCode===null&&child.signalCode===null){child.kill();await once(child,'exit')}}
 async function boot(data=dir){
  child=spawn(process.execPath,['server.js'],{env:{...env,DATA_DIR:data},stdio:['ignore','pipe','inherit']})
  for await(const line of createInterface({input:child.stdout}))if(line.startsWith('银河Mall · '))return
  throw Error('服务启动失败')
 }
 t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
 // An existing V0.4 database has no cinema tables.
 await boot();await stop()
 const old=new DatabaseSync(join(dir,'mall.sqlite'))
 old.exec('drop table cinema; drop table cinema_like; drop table cinema_view; drop table cinema_audit; alter table media drop column duration')
 old.close();await boot()
 function client(token){
  let cookie=''
  async function call(path,body,status=200){
   const binary=Buffer.isBuffer(body)
   const r=await fetch(origin+path,{method:body===undefined?'GET':'POST',
    headers:{Origin:origin,Cookie:cookie,'Content-Type':binary?'application/octet-stream':'application/json',
     ...(token?{Authorization:'Bearer '+token}:{})},body:binary?body:body===undefined?undefined:JSON.stringify(body)})
   cookie=r.headers.get('set-cookie')?.split(';')[0]??cookie
   assert.equal(r.status,status,path+' '+((await r.clone().json().catch(()=>({}))).error||''))
   return r.headers.get('content-type')?.startsWith('application/json')?r.json():r
  }
  return {call,api:(p,b,s)=>call('/api/'+p,b,s),action:(a,s)=>call('/api/action',{key:key(),...a},s),mediaRequest:(id,method='GET',range)=>fetch(origin+'/media/'+id,{method,headers:{Cookie:cookie,...(token?{Authorization:'Bearer '+token}:{}),...(range?{Range:range}:{})}}),
   async open(email){await this.api('login',{email,password:email});await this.api('password',{password:'cinema-test-password'})},
   upload:(kind,b)=>call('/api/media/upload?'+new URLSearchParams({kind,title:kind,key:key()}),b),
   grant:async exact=>existingGrant(dir,(await call('/api/state')).pid,{op:exact.op,exact}).token}
 }
 async function cli(token,...args){
  const r=await exec('python3',['../skills/galaxy-mall/scripts/mall.py',...args],{env:{...env,GALAXY_URL:origin,GALAXY_TOKEN:token}})
  return JSON.parse(r.stdout)
 }
 const owner=client(),guest=client()
 await owner.open('owner@example.test')
 await owner.api('users',{csv:'guest@example.test,访客'})
 await guest.open('guest@example.test')
 await owner.action({op:'rent',pos:0,name:'影院工坊',tag:'作品展映'})
 const local=join(dir,'sample.mp4');writeFileSync(local,mp4)
 const upload={op:'upload',kind:'video',title:'本地视频',bytes:mp4.length,sha:createHash('sha256').update(mp4).digest('hex')}
 const token=await owner.grant(upload),uploadKey=key()
 assert.equal((await cli(token,'media-upload',local,'--key',uploadKey))['尚未提交'],true)
 const file=await cli(token,'media-upload',local,'--key',uploadKey,'--commit')
 const image=await owner.upload('image',readFileSync('web/assets/avatars/0.png'))
 await owner.call('/api/media/upload?'+new URLSearchParams({kind:'html',title:'非法',key:key()}),Buffer.from('not html'),415)
 await owner.call('/api/media/upload?'+new URLSearchParams({kind:'html',title:'超限',key:key()}),Buffer.alloc(2*1024*1024+1),413)
 const html=await owner.upload('html',Buffer.from('<!doctype html><html><body><button onclick="this.textContent=1">0</button></body></html>'))
 const ownerGrant=async input=>existingGrant(dir,(await owner.api('state')).pid,input)
 const workflow=await ownerGrant({expiresInMs:600000,scopes:[
  {module:'media',actions:['read','upload'],range:'own'},
  {module:'cinema',actions:['read','create','edit'],range:'own'}
 ]})
 const workflowClient=client(workflow.token)
 const workflowMedia=await workflowClient.upload('image',readFileSync('web/assets/avatars/1.png'))
 const workflowDraft=await workflowClient.action({op:'cinemaSave',status:'draft',type:'web',title:'Agent 线上草稿',summary:'首版',cover:workflowMedia.id,body:'网页内容的补充正文',recommendation:'推荐给需要验证网页工具的人',images:[image.id],links:[{name:'产品官网',url:'https://example.org','type':'官网'}],external:{name:'参考资料',url:'https://example.org',reason:'来源链接',rights:true}})
 assert.equal(workflowDraft.visibility,'team')
 const selectedCinema=await ownerGrant({scopes:[{module:'cinema',actions:['read'],range:'selected',ids:[workflowDraft.id]}]})
 assert.deepEqual((await client(selectedCinema.token).api('cinema')).items.map(c=>c.id),[workflowDraft.id])
 const selectedMedia=await ownerGrant({scopes:[{module:'media',actions:['read'],range:'selected',ids:[workflowMedia.id]}]})
 assert.deepEqual((await client(selectedMedia.token).api('media')).items.map(m=>m.id),[workflowMedia.id])
 const workflowEdited=await workflowClient.action({op:'cinemaSave',id:workflowDraft.id,rev:workflowDraft.rev,status:'draft',type:'video',title:'Agent 线上草稿已修改',summary:'二版',file:file.id})
 assert.equal(workflowEdited.rev,2)
 assert.equal(workflowEdited.body,'网页内容的补充正文');assert.equal(workflowEdited.recommendation,'推荐给需要验证网页工具的人');assert.deepEqual(workflowEdited.images,[image.id]);assert.equal(workflowEdited.links[0].name,'产品官网');assert.equal(workflowEdited.cover,workflowMedia.id)
 const agentImage=join(dir,'agent-cover.png');writeFileSync(agentImage,readFileSync('web/assets/avatars/2.png'))
 const multiUploadKey=key(),uploadedViaSkill=await cli(workflow.token,'media-upload',agentImage,'--key',multiUploadKey,'--commit')
 assert.deepEqual(await cli(workflow.token,'media-upload',agentImage,'--key',multiUploadKey,'--commit'),uploadedViaSkill)
 const onlineFile=join(dir,'cinema-draft.json');writeFileSync(onlineFile,JSON.stringify({status:'draft',type:'web',title:'Skill 线上草稿',summary:'通过正式 Skill CLI 保存',cover:uploadedViaSkill.id,url:'https://example.org/demo',links:[{name:'产品官网',url:'https://example.org/','type':'官网'}]}))
 const onlineSaveKey=key(),savedViaSkill=await cli(workflow.token,'cinema-save','--file',onlineFile,'--key',onlineSaveKey,'--commit')
 assert.deepEqual(await cli(workflow.token,'cinema-save','--file',onlineFile,'--key',onlineSaveKey,'--commit'),savedViaSkill)
 assert.match(savedViaSkill.previewUrl,/\/\#live\/cinema\//)
 assert.equal((await workflowClient.api('cinema')).items.find(c=>c.id===workflowDraft.id).cover,workflowMedia.id)
 const draftBox=await owner.api('drafts');assert(draftBox.items.some(c=>c.type==='cinema'&&c.id===workflowDraft.id&&c.cover===workflowMedia.id))
 const coveredVideo=await owner.action({op:'cinemaSave',status:'draft',type:'video',title:'独立视频封面',cover:image.id})
 const coveredArticle=await owner.action({op:'cinemaSave',status:'draft',type:'article',title:'独立图文封面',cover:image.id})
 assert.equal(coveredVideo.cover,image.id);assert.equal(coveredArticle.cover,image.id)
 await workflowClient.action({op:'cinemaSave',id:workflowDraft.id,rev:2,status:'published',type:'web',title:'越权发布',cover:workflowMedia.id,external:{name:'参考资料',url:'https://example.org',reason:'来源链接',rights:true}},403)
 const workflowId=(await owner.api('state')).grants.find(x=>x.grantData.scopes?.some(scope=>scope.module==='cinema'&&scope.actions.includes('create')))?.id
 assert(workflowId)
 assert((await ownerGrant({op:'read'})).token)
 const catalog=await owner.api('permissions')
 assert.equal(catalog.modules.includes('cinema'),true)
 assert.deepEqual(catalog.tree.map(m=>m.id),catalog.modules)
 const auditDb=new DatabaseSync(join(dir,'mall.sqlite'));assert.equal(auditDb.prepare('select count(*) n from auth_audit').get().n>=3,true);auditDb.close()
 await owner.api('revoke',{id:workflowId})
 await workflowClient.api('cinema',undefined,401)
 const expiring=await ownerGrant({expiresInMs:60000,scopes:[{module:'cinema',actions:['read'],range:'own'}]})
 const tokenHash=createHash('sha256').update(expiring.token).digest('hex'),expiryDb=new DatabaseSync(join(dir,'mall.sqlite'))
 assert.equal(expiryDb.prepare('update token set expires=? where hash=?').run(0,tokenHash).changes,1);expiryDb.close()
 await client(expiring.token).api('cinema',undefined,401)
 await owner.action({op:'publish',s:1,c:0,name:'项目',aud:'同事',tag:'展示',desc:'项目资料',version:'1'})
 await guest.action({op:'lead',p:1,rev:1,text:'希望团队试点使用'})
 assert.equal((await owner.api('opportunities')).items[0].text,'希望团队试点使用')
 assert.equal((await guest.api('opportunities')).items[0].text,'希望团队试点使用')
 const opportunityGrant=await ownerGrant({scopes:[{module:'projects',actions:['read'],range:'own'}]})
 const opportunityAgent=client(opportunityGrant.token)
 assert.equal((await opportunityAgent.api('opportunities')).items[0].p,1)
 assert.equal((await cli(opportunityGrant.token,'opportunities')).items[0].text,'希望团队试点使用')
 const unrelatedGrant=await ownerGrant({scopes:[{module:'projects',actions:['read'],range:'selected',ids:[999]}]})
 assert.deepEqual((await client(unrelatedGrant.token).api('opportunities')).items,[])
 await owner.action({op:'showcase',p:1,rev:1,editRev:0,showcase:{pages:[],images:[{id:image.id,title:'封面'}],videos:[{id:file.id,title:'视频'}]}})
 const base={op:'cinemaSave',status:'published',visibility:'public',title:'展映视频',summary:'视频介绍',type:'video',file:file.id}
 const saveToken=await owner.grant(base),saveKey=key()
 const movie=await cli(saveToken,'cinema-save','--key',saveKey,'--commit')
 assert.equal(movie.agent,true)
 assert.equal((await cli(saveToken,'cinema-save','--key',saveKey,'--commit')).id,movie.id)
 const viewGrant=await ownerGrant({scopes:[{module:'cinema',actions:['view'],range:'own'}]})
 await client(viewGrant.token).action({op:'cinemaView',id:movie.id})
 const article=await guest.action({op:'cinemaSave',status:'published',visibility:'public',type:'article',title:'图文',body:'# 内容'})
 await guest.action({op:'cinemaSave',status:'published',visibility:'public',type:'article',title:'外部分享',body:'介绍',
  external:{name:'开源工具',url:'https://example.org',reason:'便于协作',rights:false}},400)
 await guest.action({op:'cinemaSave',status:'published',type:'video',title:'越权素材',file:file.id},403)
 const web=await owner.action({op:'cinemaSave',status:'published',visibility:'public',type:'web',title:'互动网页',file:html.id})
 const privateImage=await owner.upload('image',readFileSync('web/assets/avatars/4.png'))
 const privateHtml=await owner.upload('html',Buffer.from('<!doctype html><html><body>团队资料</body></html>'))
 await owner.action({op:'cinemaSave',status:'published',type:'article',title:'不能共享公开素材',body:'内部内容',cover:image.id},409)
 const teamArticle=await owner.action({op:'cinemaSave',status:'published',type:'article',title:'客户内部方案',summary:'仅团队可见',body:'客户预算与方案正文',project:1,cover:privateImage.id,images:[privateImage.id]})
 const teamWeb=await owner.action({op:'cinemaSave',status:'published',type:'web',title:'团队 HTML',file:privateHtml.id})
 assert.equal(teamArticle.visibility,'team')
 assert.equal((await owner.api('cinema')).items.some(c=>c.id===teamArticle.id),true)
 assert.equal((await guest.api('cinema')).items.some(c=>c.id===teamArticle.id),true)
 assert.equal((await guest.api('cinema')).items.some(c=>c.id===teamWeb.id),true)
 const anonymous=client()
 const anonymousMarket=await anonymous.api('public/market')
 assert.equal(anonymousMarket.cinema.some(c=>c.id===teamArticle.id||c.title==='客户内部方案'),false)
 assert.equal((await anonymous.api('public/cinema/'+teamArticle.id)).type,'cinema-private')
 const related=await anonymous.api('public/project/1')
 assert.equal(related.relatedCinema.some(c=>c.id===teamArticle.id||c.title==='客户内部方案'),false)
 await anonymous.call('/media/'+privateImage.id,undefined,404)
 await anonymous.call('/media/'+privateHtml.id,undefined,404)
 await guest.call('/media/'+privateImage.id)
 assert.equal((await anonymous.mediaRequest(privateHtml.id,'HEAD')).status,404)
 assert.equal((await guest.mediaRequest(privateHtml.id,'HEAD')).status,200)
 const privateRange=await guest.mediaRequest(privateHtml.id,'GET','bytes=0-5')
 assert.equal(privateRange.status,206);assert.equal(await privateRange.text(),'<!doct')
 const teamRead=await ownerGrant({scopes:[{module:'cinema',actions:['read'],range:'selected',ids:[teamArticle.id]}]})
 assert.equal((await client(teamRead.token).mediaRequest(privateImage.id)).status,200)
 assert.equal((await client(teamRead.token).call('/api/public/cinema/'+teamArticle.id)).content.title,'客户内部方案')
 const wrongRead=await ownerGrant({scopes:[{module:'cinema',actions:['read'],range:'selected',ids:[web.id]}]})
 assert.equal((await client(wrongRead.token).mediaRequest(privateImage.id)).status,404)
 assert.equal((await anonymous.api('public/cinema/'+web.id)).content.visibility,'public')
 const edit={op:'cinemaSave',id:web.id,rev:web.rev,status:'published',type:'web',title:'更新互动网页',file:html.id}
 const editToken=await owner.grant(edit),editKey=key()
 assert.equal((await cli(editToken,'cinema-save','--key',editKey))['尚未提交'],true)
 await client(editToken).action({...edit,title:'擅自修改'},403)
 const edited=await cli(editToken,'cinema-save','--key',editKey,'--commit')
 assert.equal(edited.rev,2)
 const withdrawToken=await owner.grant({op:'cinemaWithdraw',id:web.id,rev:edited.rev})
 assert.equal((await cli(withdrawToken,'cinema-withdraw','--key',key(),'--commit')).status,'withdrawn')
 const republishToken=await owner.grant({...edit,rev:3})
 assert.equal((await cli(republishToken,'cinema-save','--key',key(),'--commit')).status,'published')
 const republishedWeb=(await owner.api('cinema')).items.find(c=>c.id===web.id)
 const privateAgain=await owner.action({op:'cinemaSave',id:web.id,rev:republishedWeb.rev,status:'published',visibility:'team',type:'web',title:'转团队网页',file:html.id})
 assert.equal(privateAgain.visibility,'team')
 assert.equal((await anonymous.api('public/cinema/'+web.id)).type,'cinema-private')
 await anonymous.call('/media/'+html.id,undefined,404)
 const likeToken=await guest.grant({op:'cinemaLike',id:movie.id,liked:true}),likeKey=key()
 assert.equal((await cli(likeToken,'cinema-like','--key',likeKey,'--commit')).likes,1)
 assert.equal((await cli(likeToken,'cinema-like','--key',likeKey,'--commit')).likes,1)
 const unlikeToken=await guest.grant({op:'cinemaLike',id:movie.id,liked:false})
 assert.equal((await cli(unlikeToken,'cinema-like','--key',key(),'--commit')).likes,0)
 const reused=await owner.action({...base,title:'项目素材展映',project:1,cover:image.id})
 await owner.action({op:'showcase',p:1,rev:1,editRev:1,showcase:{pages:[],images:[],videos:[]}})
 await owner.action({op:'mediaDelete',id:file.id},409)
 await guest.call('/media/'+file.id)
 await guest.action({...base,title:'盗用'},403)
 await guest.action({...base,id:movie.id,rev:1},403)
 await guest.action({op:'cinemaWithdraw',id:movie.id},403)
 await guest.action({op:'cinemaLike',id:movie.id,liked:true})
 assert.equal((await guest.action({op:'cinemaLike',id:movie.id,liked:true})).likes,1)
 assert.equal((await guest.action({op:'cinemaLike',id:movie.id,liked:false})).likes,0)
 await guest.action({op:'cinemaView',id:movie.id})
 assert.equal((await guest.action({op:'cinemaView',id:movie.id})).views,2)
 const response=await guest.call('/media/'+html.id)
 assert.match(response.headers.get('content-security-policy'),/sandbox allow-scripts/)
 assert.match(response.headers.get('content-security-policy'),/connect-src 'none'/)
 await owner.action({op:'mediaDelete',id:file.id},409)
 await owner.action({op:'mediaDelete',id:html.id},409)
 const promo={op:'cinemaPromote',cid:movie.id,rev:1}
 promo.quote=await owner.api('cinema/preview',promo)
 assert.equal(promo.quote.n,500)
 const cappedGrant=await ownerGrant({maxCoins:4,scopes:[{module:'cinema',actions:['promote'],range:'own'}]})
 await client(cappedGrant.token).action(promo,403)
 const promoToken=await owner.grant(promo),promoKey=key()
 const order=await cli(promoToken,'cinema-promote','--key',promoKey,'--commit')
 assert.equal(order.charged,5)
 assert.equal((await cli(promoToken,'cinema-promote','--key',promoKey,'--commit')).id,order.id)
 await owner.action({op:'cinemaWithdraw',id:movie.id,rev:1},409)
 await owner.action({...base,id:movie.id,rev:1,file:null},400)
 const cancelToken=await owner.grant({op:'cinemaCancel',id:order.id}),cancelKey=key()
 assert.equal((await cli(cancelToken,'cinema-cancel','--key',cancelKey,'--commit')).refunded,5)
 assert.equal((await cli(cancelToken,'cinema-cancel','--key',cancelKey,'--commit')).refunded,5)
 await owner.action({op:'cinemaWithdraw',id:movie.id,rev:1})
 const republished=await owner.action({...base,id:movie.id,rev:2})
 const again={op:'cinemaPromote',cid:movie.id,rev:republished.rev}
 again.quote=await owner.api('cinema/preview',again)
 const balance=(await owner.api('state')).people.find(p=>p.id===1).cash
 await owner.action(again)
 await owner.action({op:'cinemaModerate',id:movie.id,status:'blocked'})
 assert.equal((await owner.api('state')).people.find(p=>p.id===1).cash,balance)
 await owner.action({op:'cinemaModerate',id:movie.id,status:'published'})
 await guest.action({op:'cinemaModerate',id:article.id,status:'blocked'},403)
 await owner.action({op:'cinemaModerate',id:article.id,status:'blocked'})
 await guest.action({op:'cinemaSave',id:article.id,rev:2,type:'article',title:'图文',body:'正文',status:'published'},403)
 await owner.action({op:'cinemaModerate',id:article.id,status:'published'})
 const read=(await ownerGrant({op:'read'})).token
 assert.equal((await cli(read,'cinema')).length,10)
 assert.equal((await cli(read,'cinema-show',reused.id)).project,1)
 const {stdout}=await exec(process.execPath,['backup.js'],{env})
 const snapshot=stdout.trim(),db=new DatabaseSync(snapshot,{readOnly:true})
 assert.equal(db.prepare('select count(*) n from cinema').get().n,10)
 assert.equal(db.prepare('select count(*) n from cinema_visibility_audit where content=?').get(web.id).n>=2,true);db.close()
 await stop();await boot(dirname(snapshot))
 const restored=client()
 await restored.api('login',{email:'owner@example.test',password:'cinema-test-password'})
 assert.equal((await restored.api('cinema')).items.length,10)
 await restored.call('/media/'+file.id)
 await restored.call('/media/'+html.id)
 assert.equal((await restored.api('cinema')).items.find(c=>c.id===web.id).status,'published')
})
