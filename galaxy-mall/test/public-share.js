import {existingGrant} from './fixtures-grant.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

const key=()=>randomUUID()
test('Issue #33 public share is read-only, status-gated, media-scoped and preserves Agent scopes',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'galaxy-public-share-')),port=50000+Math.floor(Math.random()*10000)
 const origin='http://127.0.0.1:'+port,env={...process.env,DATA_DIR:dir,ADMIN_EMAIL:'share-owner@example.test',HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin}
 let child
 async function stop(){if(child&&child.exitCode===null&&child.signalCode===null){child.kill();await once(child,'exit')}}
 async function boot(){
  child=spawn(process.execPath,['server.js'],{env,stdio:['ignore','pipe','inherit']})
  for await(const line of createInterface({input:child.stdout}))if(line.startsWith('银河Mall · '))return
  throw Error('服务启动失败')
 }
 t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
 await boot()
 function client(token=''){
  let cookie=''
  async function call(path,body,status=200){
   const binary=Buffer.isBuffer(body),headers={Origin:origin,'Content-Type':binary?'application/octet-stream':'application/json',...(cookie?{Cookie:cookie}:{}),...(token?{Authorization:'Bearer '+token}:{})}
   const r=await fetch(origin+path,{method:body===undefined?'GET':'POST',headers,body:binary?body:body===undefined?undefined:JSON.stringify(body)})
   cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
   const json=r.headers.get('content-type')?.startsWith('application/json')?await r.json():null
   assert.equal(r.status,status,path+' '+(json?.error||''))
   return json??r
  }
  return {call,api:(p,b,s)=>call('/api/'+p,b,s),action:(a,s)=>call('/api/action',{key:key(),...a},s),
   async open(email){await this.api('login',{email,password:email});await this.api('password',{password:'share-test-password'})},
   upload:(name,file)=>call('/api/media/upload?'+new URLSearchParams({kind:'image',title:name,key:key()}),file)}
 }
 const owner=client(),other=client(),anon=client()
 await owner.open('share-owner@example.test')
 await owner.api('users',{csv:'share-reader@example.test,只读测试成员'})
 await other.open('share-reader@example.test')
 await owner.action({op:'rent',pos:0,name:'分享测试铺',tag:'仅隔离测试'})
 const projectImage=await owner.upload('公开项目图',readFileSync('web/assets/avatars/0.png'))
 const cinemaImage=await owner.upload('公开影院图',readFileSync('web/assets/avatars/1.png'))
 const draftImage=await owner.upload('仅草稿图',readFileSync('web/assets/avatars/2.png'))
 const project=await owner.action({op:'publish',s:1,c:0,name:'公开分享项目',aud:'测试成员',tag:'公开演示',desc:'公开说明',version:'1.0',url:'https://example.org/demo',repo:'https://example.org/repo',showcase:{pages:[],videos:[],images:[{id:projectImage.id,title:'项目图'}],cover:projectImage.id}})
 const cinema=await owner.action({op:'cinemaSave',status:'published',visibility:'public',type:'article',title:'公开图文内容',summary:'公开简介',body:'# 正文\n\n公开正文内容',recommendation:'公开推荐理由',cover:cinemaImage.id,images:[],links:[{name:'公开报告',url:'https://example.org/report',type:'报告'}]})
 const privateCinema=await owner.action({op:'cinemaSave',status:'draft',type:'article',title:'私有影院草稿',body:'不可公开',cover:draftImage.id})
 const privateProject=await owner.api('action',{op:'projectDraftSave',data:{name:'私有项目草稿',version:'0.1',aud:'测试成员',tag:'草稿内容',desc:'未发布项目内容',s:1,c:0},key:key()})
 const guestCinema=await anon.api('public/cinema/'+cinema.id)
 assert.equal(guestCinema.content.title,'公开图文内容');assert(!('owner' in guestCinema.content));assert(!('email' in guestCinema.content))
 const market=await anon.api('public/market')
 assert.equal(market.shops[0].name,'分享测试铺');assert.deepEqual(market.projects.map(x=>x.name),['公开分享项目']);assert.equal(market.cinema[0].title,'公开图文内容')
 assert.deepEqual(market.promotions.placements.map(x=>x.price),[5,10,5,15]);assert(!('orders' in market.promotions))
 assert(!('email' in market.shops[0]));assert(!('owner' in market.projects[0]));assert(!('ownerName' in market.shops[0]))
 assert(!('funds' in market.projects[0]));assert(!('reviews' in market.projects[0]));assert(!('pitches' in market.projects[0]))
 const cinemaUi=readFileSync('web/cinema-ui.js','utf8'),appUi=readFileSync('web/app.js','utf8'),roundUi=readFileSync('web/round-two.js','utf8')
 assert.match(cinemaUi,/btn\('cinema-like:'\+c\.id/);assert.doesNotMatch(cinemaUi,/登录后点赞/)
 assert.match(appUi,/guestMode&&a==='cinema-like'[\s\S]*?loginRequired\('点赞'\)/)
 assert.match(appUi,/hash==='#live\/news'/);assert.match(appUi,/hash==='#live\/ad'/);assert.match(appUi,/hash==='#live\/screen'/)
 assert.match(roundUi,/function advertising\(db,me,items,P,guest=false\)/);assert.match(roundUi,/guest\|\|items\.length/)
 const skillEnv={...process.env,GALAXY_URL:origin};delete skillEnv.GALAXY_TOKEN
 const skillRead=JSON.parse(execFileSync('python3',['../skills/galaxy-mall/scripts/mall.py','public-read','cinema',cinema.id],{cwd:process.cwd(),env:skillEnv,encoding:'utf8'}))
 assert.equal(skillRead.content.id,cinema.id)
 const skillMarket=JSON.parse(execFileSync('python3',['../skills/galaxy-mall/scripts/mall.py','public-market'],{cwd:process.cwd(),env:skillEnv,encoding:'utf8'}))
 assert.equal(skillMarket.shops[0].name,'分享测试铺');assert.equal(skillMarket.projects[0].name,'公开分享项目')
 const guestProject=await anon.api('public/project/'+project.p)
 assert.equal(guestProject.project.name,'公开分享项目');assert(!('owner' in guestProject.project));assert(!('funds' in guestProject.project));assert(!('reviews' in guestProject.project))
 const guestShop=await anon.api('public/shop/1')
 assert.equal(guestShop.shop.name,'分享测试铺');assert.deepEqual(guestShop.projects.map(x=>x.id),[project.p]);assert(!('ownerName' in guestShop.shop));assert(!('wear' in guestShop.shop))
 await anon.api('public/cinema/'+privateCinema.id,undefined,404)
 await anon.api('public/project/999999',undefined,404)
 await anon.api('project-drafts/'+privateProject.id,undefined,401)
 await anon.api('cinema',undefined,401)
 await anon.action({op:'cinemaLike',id:cinema.id,liked:true},401)
 const publicImage=await anon.call('/media/'+projectImage.id)
 assert.equal(publicImage.status,200)
 await anon.call('/media/'+draftImage.id,undefined,404)
 assert.equal((await other.api('public/project/'+project.p)).project.name,'公开分享项目')
 await other.api('project-drafts/'+privateProject.id,undefined,404)
 await other.api('cinema',undefined,200)
 const scoped=(existingGrant(dir,(await owner.api('state')).pid,{scopes:[{module:'cinema',actions:['read'],range:'selected',ids:[cinema.id]}]})).token
 const agent=client(scoped)
 assert.equal((await agent.api('public/cinema/'+cinema.id)).content.id,cinema.id)
 await agent.api('public/cinema/'+privateCinema.id,undefined,403)
 await agent.api('public/project/'+project.p,undefined,403)
 await agent.action({op:'cinemaLike',id:cinema.id,liked:true},403)
 const viewsBefore=(await owner.api('cinema')).items.find(c=>c.id===cinema.id).views
 await anon.api('public/cinema/'+cinema.id);await anon.api('public/cinema/'+cinema.id)
 assert.equal((await owner.api('cinema')).items.find(c=>c.id===cinema.id).views,viewsBefore)
 await owner.action({op:'cinemaWithdraw',id:cinema.id,rev:cinema.rev})
 await anon.api('public/cinema/'+cinema.id,undefined,404)
 await anon.call('/media/'+cinemaImage.id,undefined,404)
})
