import {existingGrant} from './fixtures-grant.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFile} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {createInterface} from 'node:readline'
import {promisify} from 'node:util'
import {DatabaseSync} from 'node:sqlite'

const exec=promisify(execFile)
const image=readFileSync('web/assets/avatars/0.png')
const key=()=>randomUUID()

test('宣传资料、媒体和广告端到端，含委托、退款及备份恢复',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'galaxy-promotion-'))
 const port=43000+Math.floor(Math.random()*5000),origin='http://127.0.0.1:'+port,admin='owner@example.test'
 const env={...process.env,DATA_DIR:folder,ADMIN_EMAIL:admin,HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin,GALAXY_IMAGE_MB:'1'}
 let child
 async function boot(data=folder){
  child=spawn(process.execPath,['server.js'],{env:{...env,DATA_DIR:data},stdio:['ignore','pipe','inherit']})
  for await(const line of createInterface({input:child.stdout}))if(line.startsWith('银河Mall · '))return
  throw Error('测试服务未就绪')
 }
 async function stop(){if(child?.exitCode===null&&child.signalCode===null){child.kill();await once(child,'exit')}}
 t.after(async()=>{await stop();rmSync(folder,{recursive:true,force:true})})
 await boot()
 assert.deepEqual(await (await fetch(origin+'/health')).json(),{ok:true,ready:true})
 const client=(token)=> {
  let cookie=''
  const call=async function(path,body,status=200,headers={}){
   const binary=Buffer.isBuffer(body),post=body!==undefined
   const response=await fetch(origin+path,{method:post?'POST':'GET',body:binary?body:post?JSON.stringify(body):undefined,headers:{
    Origin:origin,Cookie:cookie,'Content-Type':binary?'application/octet-stream':'application/json',
    ...(token?{Authorization:'Bearer '+token}:{}),...headers
   }})
   cookie=response.headers.get('set-cookie')?.split(';')[0]??cookie
   assert.equal(response.status,status,path)
   return (response.headers.get('content-type')||'').startsWith('application/json')?response.json():response
  }
  const api=(path,body,status)=>call('/api/'+path,body,status)
  return {
   call,api,action:(a,status)=>api('action',{key:key(),...a},status),
   async open(email){await api('login',{email,password:email});await api('password',{password:'preview-test-password'})},
   upload:(body,title,id=key(),status)=>call('/api/media/upload?'+new URLSearchParams({title,kind:'image',key:id}),body,status),
   grant:async exact=>existingGrant(folder,(await api('state')).pid,{op:exact.op,exact}).token
  }
 }
 const cli=async(token,...args)=>{
  const output=await exec('python3',['../skills/galaxy-mall/scripts/mall.py',...args],{env:{...env,GALAXY_URL:origin,GALAXY_TOKEN:token}})
  return JSON.parse(output.stdout)
 }
 const owner=client(),guest=client()
 await owner.open(admin)
 await owner.api('users',{csv:'guest@example.test,邻居'})
 await guest.open('guest@example.test')
 await owner.action({op:'rent',pos:0,name:'银河工坊',tag:'让创意开张'})
 await owner.action({op:'publish',s:0,c:0,name:'星图',aud:'居民',tag:'给灵感找同行者',desc:'介绍',version:'1.0',url:'https://example.org/demo'})
 await owner.upload(Buffer.from('<html>bad</html>'),'假图片',key(),415)
 await owner.upload(Buffer.alloc(1024*1024+1),'超限',key(),413)
 const upload={op:'upload',title:'封面',kind:'image',bytes:image.length,sha:createHash('sha256').update(image).digest('hex')}
 const uploadToken=await owner.grant(upload),uploader=client(uploadToken),upKey=key()
 const localImage=join(folder,'upload.png')
 writeFileSync(localImage,image)
 assert.equal((await cli(uploadToken,'media-upload',localImage,'--key',upKey))['尚未提交'],true)
 const stored=await cli(uploadToken,'media-upload',localImage,'--key',upKey,'--commit')
 assert.equal(stored.agent,true)
 assert.deepEqual(await uploader.upload(image,upload.title,upKey),stored)
 await uploader.upload(image,upload.title,key(),403)
 await guest.call('/media/'+stored.id,undefined,404)
 const media=(await owner.api('media')).items
 assert.deepEqual(media.map(x=>x.id),[stored.id])
 const project=()=>owner.api('state').then(d=>d.projects[0])
 const showcase={cover:stored.id,pages:[{title:'宣传页',url:'https://example.org/intro'}],images:[{id:stored.id,title:'封面'}],videos:[]}
 const edit={op:'showcase',p:1,rev:1,editRev:0,showcase}
 await guest.action(edit,403)
 await owner.action({...edit,showcase:{...showcase,pages:Array(6).fill(showcase.pages[0])}},400)
 const editor=client(await owner.grant(edit)),editKey=key()
 await editor.action({...edit,editRev:1},403)
 const edited=await editor.action({...edit,key:editKey})
 assert.deepEqual(await editor.action({...edit,key:editKey}),edited)
 assert.equal((await project()).rev,1)
 assert.equal((await project()).showcase.cover,stored.id)
 const second=await owner.upload(readFileSync('web/assets/avatars/1.png'),'替换封面')
 await owner.action({...edit,editRev:1,showcase:{...showcase,cover:second.id}})
 assert.equal((await project()).showcase.cover,second.id)
 await owner.action({op:'mediaDelete',id:second.id},409)
 const range=await guest.call('/media/'+stored.id,undefined,206,{Range:'bytes=0-7'})
 assert.equal(range.headers.get('content-range'),'bytes 0-7/'+image.length)
 assert.equal(Buffer.from(await range.arrayBuffer()).toString('hex'),'89504e470d0a1a0a')
 await owner.action({op:'mediaDelete',id:stored.id},409)
 const ad={op:'ad',p:1,rev:1,type:2,creative:{kind:'image',id:stored.id},useBudget:false}
 const requestAd=async(type)=>{const a={...ad,type};return {...a,quote:await owner.api('ads/preview',a)}}
 const first=await requestAd(2)
 assert.equal(first.quote.target.url,'https://example.org/intro')
 assert.equal(first.quote.n,500)
 const slots=(await owner.api('ads')).placements
 assert.deepEqual(slots.map(({price,orderable})=>[price,orderable]),[[5,true],[10,true],[5,true],[15,false]])
 await owner.api('ads/preview',{...ad,type:1},409)
 await owner.action({...ad,type:1},409)
 const previewFile=join(folder,'preview.json')
 writeFileSync(previewFile,JSON.stringify(ad))
 const ownerGrant=async input=>existingGrant(folder,(await owner.api('state')).pid,input)
 const previewToken=(await ownerGrant({op:'read'})).token
 const preview=await cli(previewToken,'ad-preview',previewFile)
 const review=new URL(preview.reviewUrl)
 assert.equal(review.origin,origin)
 const handoff=JSON.parse(new URLSearchParams(review.hash.split('?')[1]).get('draft'))
 assert.equal(handoff.creative.id,stored.id)
 assert.equal(handoff.target.url,first.quote.target.url)
 assert.equal(handoff.useBudget,false)
 await guest.api('ads/preview',handoff,403)
 assert.equal((await owner.api('ads/preview',handoff)).n,500)
 await owner.api('grant',{op:'ad',exact:{...first,quote:{...first.quote,n:2000}}},404)
 const buyerToken=await owner.grant(first),buyer=client(buyerToken),adKey=key()
 await buyer.action({...first,key:adKey,target:{kind:'shop'}},403)
 assert.equal((await cli(buyerToken,'ad-place','--key',adKey))['尚未提交'],true)
 const {url:orderUrl,...order}=await cli(buyerToken,'ad-place','--key',adKey,'--commit')
 assert.equal(orderUrl,origin+'/#live/screen')
 assert.equal(order.status,'active')
 assert.equal(order.charged,5)
 assert.equal(order.route,'#live/screen')
 assert.deepEqual(await buyer.action({...first,key:adKey}),order)
 await owner.action(first,409)
 const paperPayload={...await requestAd(3),key:key()}
 const [paper,doubleClick]=await Promise.all([owner.action(paperPayload),owner.action(paperPayload)])
 assert.deepEqual(doubleClick,paper)
 assert.equal(paper.charged,10)
 await owner.action({...paperPayload,useBudget:true},409)
 assert.equal((await guest.api('news')).ads[0].id,paper.id)
 const queued=await owner.action(await requestAd(2))
 assert.equal(queued.status,'queued')
 assert.equal(queued.start,order.end)
 const cancel={op:'cancel',p:1,rev:1,id:queued.id}
 const canceller=client(await owner.grant(cancel))
 assert.equal((await canceller.action(cancel)).refunded,5)
 const queuedV1=await owner.action(await requestAd(2))
 const v1CancelGrant=await ownerGrant({scopes:[{module:'ads',actions:['cancel'],range:'own'}]})
 const v1Canceller=client(v1CancelGrant.token)
 assert.equal((await v1Canceller.action({op:'cancel',p:1,rev:1,id:queuedV1.id})).refunded,5)
 assert.equal((await owner.api('ads')).orders.length,2)
 const webState=await owner.api('state')
 assert.deepEqual(webState.log.filter(x=>x.title==='商业街大屏').map(x=>x.cents),[500,500,500])
 assert.deepEqual(webState.log.filter(x=>x.title==='银河商报').map(x=>x.cents),[1000])
 assert.equal(webState.log.filter(x=>x.title==='广告退款')[0].to,'店:1')
 await owner.action({...edit,editRev:2,showcase:{cover:second.id,pages:[],images:[],videos:[]}})
 await owner.action({op:'mediaDelete',id:stored.id},409)
 assert.equal((await owner.api('ads')).orders[0].target.url,'https://example.org/intro')
 await guest.action({op:'pitch',p:1,rev:1,text:'给团队一个找灵感的地方',aud:'同事'})
 await owner.action({op:'adopt',p:1,rev:1,id:1})
 await guest.action({op:'lead',p:1,rev:1,text:'编辑团队试用'})
 assert.equal((await owner.api('news')).pitches.length,1)
 assert.equal((await owner.api('news')).opportunities.length,1)
 const {stdout}=await exec(process.execPath,['backup.js'],{env})
 const sqlite=stdout.trim(),snapshot=new DatabaseSync(sqlite,{readOnly:true})
 assert.equal(snapshot.prepare('select count(*) as n from token').get().n,0)
 assert.equal(snapshot.prepare('select count(*) as n from media').get().n,2)
 assert.deepEqual(readFileSync(join(dirname(sqlite),'media',stored.id)),image)
 snapshot.close()
 await stop();await boot()
 assert.equal((await owner.api('ads')).orders.length,2)
 assert.equal((await project()).showcase.cover,second.id)
 await guest.call('/media/'+second.id,undefined,200)
 await guest.call('/media/'+stored.id,undefined,200)
 const grant=(await owner.api('state')).grants.find(g=>g.grantData.op==='ad')
 await owner.api('revoke',{id:grant.id})
 await buyer.api('ads',undefined,401)
 const readToken=(await ownerGrant({op:'read'})).token
 assert.equal((await cli(readToken,'ads')).orders.length,2)
 assert.equal((await cli(readToken,'news')).opportunities.length,1)
 await stop();await boot(dirname(sqlite))
 const restored=client()
 await restored.api('login',{email:admin,password:'preview-test-password'})
 assert.equal((await restored.api('ads')).orders.length,2)
 assert.equal((await restored.api('state')).projects[0].showcase.cover,second.id)
 await restored.call('/media/'+second.id,undefined,200)
 await restored.call('/media/'+stored.id,undefined,200)
})
