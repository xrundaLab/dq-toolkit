import {existingGrant} from './fixtures-grant.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFile} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {promisify} from 'node:util'
import {join} from 'node:path'
import vm from 'node:vm'
import {placements} from '../placements.js'
import {DatabaseSync} from 'node:sqlite'
import {start,week,monday,newUser,split,game,day} from '../game.js'
import {permissionCatalog} from '../permissions.js'
import {categories,projectFilters} from '../rules.js'
const exec=promisify(execFile)
const base={op:'publish',s:1,c:0,name:'会议助手',aud:'编辑',tag:'自动分工',desc:'行动项',version:'1.0'}
const now=monday(week(Date.now()))+day
test('项目筛选分类独立于历史项目分类字段',()=>{
 assert.deepEqual(categories,['效率工具','创意设计','内容创作','趣味游戏'])
 assert.deepEqual(projectFilters.map(item=>item.label),['效率工具','团队协作','开发工具','创意设计','内容创作','数据分析','教育学习','行业应用','趣味游戏','其他'])
 assert(projectFilters.every(item=>item.help&&Array.isArray(item.keywords)))
 assert(!projectFilters.some(item=>item.label==='AI'))
 const {d,play}=fixture()
 play(1).write('publish',{...base,facet:'development'})
 assert.equal(d.projects[0].facet,'development')
 assert.equal(categories[d.projects[0].c],'效率工具')
 assert.throws(()=>play(1).write('publish',{...base,facet:'unknown'}))
})
function fixture(){
 const d=start(),lines=[]
 for(let i=1;i<=6;i++)d.people.push(newUser(i,'用户'+i,week(now)))
 const play=(uid,time=now)=>game(d,uid,time,x=>lines.push(x))
 play(1).settle();play(1).write('rent',{pos:11,name:'猫',tag:'喵'})
 const support=(id,v,time=now)=>play(id,time).write('support',{p:1,v,rev:1,stage:d.projects[0].s},'support'+id)
 return {d,play,lines,support}
}
test('北京周一、结算去重、分润精度及过期',()=>{
 const {d,play,support}=fixture()
 assert.equal(new Date(monday(week(now))+8*3600000).getUTCDay(),1)
 assert.deepEqual(split(5,[1,1,1]),[2,2,1])
 play(1).write('publish',base)
 play(1).write('invite',{p:1,rev:1,id:4,pct:40})
 play(4).write('accept',{p:1,rev:1})
 assert.throws(()=>support(4,10))
 support(2,5)
 const next=now+7*day
 play(1,next).settle();play(1,next).settle()
 assert.equal(d.people[0].cash,5100)
 support(3,30,next);support(5,30,next)
 assert.equal(d.invest[0].earned,1000)
 assert.equal(d.pending.reduce((s,x)=>s+x.n,0),6000)
 play(1,now+42*day).settle()
 assert.equal(d.people[1].cash,1000)
 support(6,30,now+42*day)
 assert.equal(d.pending.length,2)
})
test('众筹门槛、半款、验收、退款',()=>{
 const {d,play,support}=fixture()
 play(1).write('publish',{...base,s:2,promise:'交付',target:50})
 support(2,30);assert.throws(()=>support(3,20));support(3,10);support(4,10)
 let p=d.projects[0];assert.equal(p.budget,2500)
 play(1).write('publish',{...base,p:1,rev:1,s:0,version:'2',url:'https://example.org'})
 for(let id of [2,3]){
  for(let op of ['visit','feedback','verify'])play(id).write(op,{p:1,rev:2,text:'试用了'})
 }
 assert.equal(p.budget,5000);assert.equal(p.hold,0);assert.equal(p.phase,'已交付')
 assert.equal(d.invest[0].begin,week(now)+1)
 const f=fixture();f.play(1).write('publish',{...base,s:2,promise:'交付',target:50});f.support(2,10)
 f.play(2,now+8*day).settle();assert.equal(f.play(2,now+8*day).view().self.coins,110)
 f.play(2,now+16*day).settle();assert.equal(f.play(2,now+16*day).view().self.coins,100)
})
test('店铺装修、投放、撤单、话术奖励和渠道隔离',()=>{
 const {d,play}=fixture()
 play(1).write('publish',base)
 play(1).write('decor',{wear:[0],total:10})
 const a={p:1,rev:1,copy:'上新',type:0}
 play(1).write('ad',a,'first');play(1).write('ad',a,'next')
 assert.throws(()=>play(1).write('cancel',{...a,id:'first'}))
 play(1).write('cancel',{...a,id:'next'})
 assert.equal(d.people[0].cash,3500)
 play(2).write('pitch',{...a,aud:'项目经理',text:'散会即有行动项'})
 play(1).write('adopt',{...a,id:1})
 assert.throws(()=>play(1).write('adopt',{...a,id:1}))
 assert.equal(d.people[1].cash,500)
 play(2).write('lead',{...a,text:'内部试点'})
 assert.equal(play(3).view().projects[0].leads.length,0)
})
test('旺铺暂停新购，已有订单按原价退款和展示',()=>{
 const {d,play}=fixture()
 play(1).write('publish',base)
 const active={id:'legacy-active',p:1,owner:1,type:1,n:5000,useBudget:false,copy:'旧旺铺',start:now-day,end:now+day}
 const queued={...active,id:'legacy-queued',start:now+day,end:now+3*day}
 d.orders.push(active,queued)
 const ad={p:1,rev:1,type:1,copy:'暂停购买'}
 assert.throws(()=>play(1).adQuote(ad),/暂停新购/)
 assert.throws(()=>play(1).write('ad',ad),/暂停新购/)
 assert.equal(play(2).view().orders[0].n,5000)
 assert.equal(play(1).write('cancel',{p:1,rev:1,id:queued.id}).refunded,50)
 assert.equal(d.people[0].cash,10000)
 assert.deepEqual(d.orders,[active])
})
test('16 间铺、289 条路径和主要页面可生成',()=>{
 const {play}=fixture()
 play(1).write('publish',base)
 const elem={classList:{toggle(){},remove(){}},close(){},showModal(){},addEventListener(){}}
 const ctx={window:{addEventListener(){}},document:{querySelector:()=>elem,querySelectorAll:()=>[],addEventListener(){},body:elem},location:{origin:'http://localhost'},setInterval(){},localStorage:{getItem(){}},assert,view:{...play(1).view(),grants:[],log:[],permissions:permissionCatalog,promotions:{placements}}}
 const source=readFileSync('web/art.js','utf8')+';\n'+readFileSync('web/round-two.js','utf8')+';\n'+readFileSync('web/cinema-ui.js','utf8')+';\n'+readFileSync('web/app.js','utf8').split('\nboot().catch')[0]
 vm.runInNewContext(source+`
 load(view)
 assert.equal((world().match(/id="house/g)||[]).length,16)
 assert(world().includes("招财猫"))
 assert.match(screen(),/等你的项目登上大屏/)
 assert.match(screen(),/暂无生效广告/)
 assert(!screen().includes("查看广告 ·"))
 assert(!market().includes('market-ad-carousel'))
 const active={id:'a',p:1,type:0,copy:'同一推广',start:0,end:Date.now()+60000}
 const legacy={...active,id:'b',type:1,n:5000}
 view.orders=[active,legacy,{...legacy,id:'ended',end:0},{...legacy,id:'queued',start:Date.now()+30000}]
 const marketPage=market()
 assert.equal(marketPage.match(/同一推广/g).length,1)
 assert.equal(marketPage.match(/>广告</g).length,1)
 assert(!marketPage.includes('广场旺铺'))
 assert(!marketPage.includes('广告轮播控制'))
 assert.equal(marketAdItems().length,1)
 assert.equal(legacy.n,5000)
 view.orders[1]={...legacy,target:{kind:'shop',url:'#live/shop/1'}}
 assert.equal(marketAdItems().length,2)
 assert(market().includes('广告轮播控制'))
 assert(marketPromotion(marketAdItems()[1]).includes('href="#live/shop/1"'))
 view.orders=[legacy]
 assert.equal(marketAdItems()[0].id,'b')
 assert(!market().includes('广告轮播控制'))
 for(let i=0;i<17;i++)for(let j=0;j<17;j++)assert.equal(routeTo(i,j).at(-1),j)
 for(let f of [market,()=>shop(me),publish,decor,advertising,agent,bank,news,()=>proj(P(1))])assert(f().length>80)
 projectDraft={id:'123e4567-e89b-42d3-a456-426614174000',status:'draft',rev:1,url:'http://localhost/#live/project-draft/123e4567-e89b-42d3-a456-426614174000',body:{name:'线上草稿',version:'1.0',aud:'同事',tag:'介绍',desc:'完整说明',s:1,c:0}}
 assert.match(projectDraftPage(),/项目草稿编号/);assert.match(projectDraftPage(),/保存并发布/)
 projectDraft.body.showcase={pages:[{title:'产品官网',url:'https://example.org',type:'官网'},{title:'Demo',url:'https://example.org/demo',type:'Demo'}]};projectLinkRows=[];projectLinkDraftId=''
 const projectHtml=projectDraftPage();assert(projectHtml.includes('<small>官网</small> 产品官网'));assert(!projectHtml.includes('&lt;small&gt;'));assert(projectHtml.includes('project-link-up:1'));assert(projectHtml.includes('project-link-down:0'))
 const feedbackHtml=feedbackPage();assert(feedbackHtml.includes('问题反馈'));assert(feedbackHtml.includes('image/png,image/jpeg,image/webp'))
 const permissionPage=agent()
 assert(permissionPage.includes('复制安装指令'));assert(permissionPage.includes('下载 Skill ZIP'))
 assert(permissionPage.includes('我的授权'));assert(!permissionPage.includes('grantScope'))
 assert.equal(livePath('#live/project-draft/123e4567-e89b-42d3-a456-426614174000')[0],'projectDraft')
 for(tab=0;tab<5;tab++){news();if(tab<4)proj(P(1));if(tab<3)bank()}
 loginPage(false,true);loginPage(true)
 `,ctx)
})
test('多人 HTTP、抢铺、权限、幂等、Skill、停用与重启',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'galaxytest-')),port=20000+Math.floor(Math.random()*17000)
 const origin='http://127.0.0.1:'+port,admin='admin@example.test'
 const env={...process.env,DATA_DIR:folder,HOST:'127.0.0.1',TEAM_KEY:'obsolete-test-setting',PORT:String(port),APP_ORIGIN:origin,ADMIN_EMAIL:admin}
 let service
 async function boot(){
  service=spawn(process.execPath,['server.js'],{env,stdio:['ignore','pipe','inherit']})
  for await (const line of createInterface({input:service.stdout})){
   if(line.startsWith('银河Mall · '))return
  }
  throw Error('服务未启动')
 }
 async function stop(){if(service?.exitCode===null&&service.signalCode===null){service.kill();await once(service,'exit')}}
 t.after(async()=>{await stop();rmSync(folder,{recursive:true,force:true})})
 await boot()
 function client(token){
  let cookie=''
  return async(path,payload,code=200)=>{
   const r=await fetch(origin+'/api/'+path,{method:payload?'POST':'GET',body:payload?JSON.stringify(payload):undefined,headers:{origin,'Content-Type':'application/json',cookie,...(token?{authorization:'Bearer '+token}:{})}})
   const v=await r.json()
   assert.equal(r.status,code,path+' '+(v.error||''))
   if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
   return v
  }
 }
 const A=client(),B=client(),C=client(),key=()=>crypto.randomUUID()
 async function activate(c,email){
  await c('login',{email,password:email})
  assert((await c('state')).reset)
  await c('password',{password:key()})
  await client()('login',{email,password:email},401)
 }
 await activate(A,admin)
 await A('users',{csv:'a@demo.test,甲\nb@demo.test,乙'})
 await activate(B,'a@demo.test');await activate(C,'b@demo.test')
 const lot={op:'rent',pos:11,name:'小店',tag:'第一家'}
 const race=await Promise.allSettled([A,B].map(c=>c('action',{...lot,key:key()})))
 assert.equal(race.filter(r=>r.status==='fulfilled').length,1)
 const [owner,buyer]=race[0].status==='fulfilled'?[A,B]:[B,A]
 const ownerGrant=input=>fixtureGrant(owner,input),buyerGrant=input=>fixtureGrant(buyer,input)
 const fixtureGrant=async(cl,input)=>{const state=await cl('state');return existingGrant(folder,state.pid,input,state.projects.find(p=>p.id===input.p)?.s)}
 await owner('action',{...base,key:key(),s:0,url:'https://example.org/'})
 const pr={p:1,rev:1}
 await buyer('action',{...lot,pos:3,name:'另一家',key:key()})
 await buyer('action',{...base,...pr,key:key(),version:'2'},403)
 await buyer('action',{...pr,key:key(),op:'support',stage:0,v:5},400)
 await buyer('action',{...pr,key:key(),op:'visit'})
 const fb=(await buyerGrant({...pr,op:'feedback'})).token
 await client(fb)('action',{...pr,key:key(),op:'feedback',text:'按钮不清晰',machine:true})
 assert.deepEqual((await buyer('state')).projects[0].terms.options,[])
 const cli=async(token,...args)=>{
  const out=await exec('python3',[join(folder,'galaxy-mall/scripts/mall.py'),...args],{env:{...env,GALAXY_URL:origin,GALAXY_TOKEN:token}})
  return JSON.parse(out.stdout)
 }
 await exec('python3',['-m','zipfile','-e','web/galaxy-mall.zip',folder])
 const projectWorkflow=await ownerGrant({harness:'Codex',expiresInMs:3600000,scopes:[
  {module:'projects',actions:['read','create','edit'],range:'own'},
  {module:'media',actions:['read','upload'],range:'own'}
 ]})
 const preflight=await cli(projectWorkflow.token,'connection-check','--need','projects.create','--need','media.upload')
 assert.equal(preflight.connected,true);assert.equal(preflight.harness,'Codex');assert.deepEqual(preflight.missing,[])
 assert(!JSON.stringify(preflight).includes(projectWorkflow.token))
 const another=await ownerGrant({harness:'WorkBuddy',scopes:[{module:'projects',actions:['read'],range:'own'}]})
 const otherId=(await owner('state')).grants.find(g=>g.grantData.harness==='WorkBuddy').id
 await owner('revoke',{id:otherId})
 await client(another.token)('state',undefined,401)
 assert.equal((await cli(projectWorkflow.token,'connection-check')).connected,true)
 await client(projectWorkflow.token)('action',{op:'feedback',p:1,rev:1,text:'这项能力未授权到权限目录',key:key()},403)
 const projectImage=join(folder,'project-cover.png');writeFileSync(projectImage,readFileSync('web/assets/avatars/3.png'))
 const projectCover=await cli(projectWorkflow.token,'media-upload',projectImage,'--key',key(),'--commit')
 const projectFile=join(folder,'project-draft.json'),candidate={'项目名称':'线上项目草稿','当前版本':'1.0','目标用户':'团队成员','一句话广告词':'线上编辑测试','核心能力':['项目说明'],'项目阶段':'制作中','项目分类':'效率工具','仓库地址':'https://example.org/repo','宣传资料':{cover:projectCover.id,pages:[{title:'产品官网',url:'https://example.org/project','type':'官网'}],videos:[],images:[]}}
 writeFileSync(projectFile,JSON.stringify(candidate))
 const onlineDraft=await cli(projectWorkflow.token,'project-draft-save',projectFile,'--key',key(),'--commit')
 assert.equal(onlineDraft.status,'draft');assert.equal(onlineDraft.owner,(await owner('state')).pid);assert.match(onlineDraft.url,/project-draft/)
 assert.equal(onlineDraft.body.showcase.cover,projectCover.id);assert.equal(onlineDraft.body.showcase.pages[0].type,'官网')
 assert((await client(projectWorkflow.token)('media')).items.some(item=>item.id===projectCover.id))
 assert.equal((await client(projectWorkflow.token)('project-drafts/'+onlineDraft.id)).body.name,candidate['项目名称'])
 assert((await cli(projectWorkflow.token,'drafts')).some(d=>d.type==='project'&&d.id===onlineDraft.id))
 assert.equal((await cli(projectWorkflow.token,'draft-show','project',onlineDraft.id)).previewUrl,onlineDraft.url)
 const disposable=await cli(projectWorkflow.token,'project-draft-save',projectFile,'--key',key(),'--commit')
 await cli(projectWorkflow.token,'draft-delete','project',disposable.id,'--key',key(),'--commit')
 assert.equal((await cli(projectWorkflow.token,'drafts')).some(d=>d.id===disposable.id),false)
 assert((await client(projectWorkflow.token)('media')).items.some(item=>item.id===projectCover.id))
 writeFileSync(projectFile,JSON.stringify({...candidate,'一句话广告词':'已经在线修改'}))
 const updatedDraft=await cli(projectWorkflow.token,'project-draft-save',projectFile,'--id',onlineDraft.id,'--rev','1','--key',key(),'--commit')
 assert.equal(updatedDraft.rev,2)
 await client(projectWorkflow.token)('action',{op:'projectDraftPublish',id:onlineDraft.id,rev:updatedDraft.rev,key:key()},403)
 const publishWorkflow=await ownerGrant({scopes:[{module:'projects',actions:['read','publish'],range:'own'}]})
 const publishedDraft=await cli(publishWorkflow.token,'project-draft-publish',onlineDraft.id,'--rev','2','--key',key(),'--commit')
 assert.equal(publishedDraft.status,'published');assert.equal(publishedDraft.version,'1.0')
 const fb2=(await buyerGrant({...pr,op:'feedback'})).token
 assert((await cli(fb2,'feedback','1','导出成功，建议增加撤销','--key',key(),'--commit')).agent)
 const token=(await buyerGrant({...pr,op:'support',v:5})).token
 const D=client(token)
 await D('action',{...pr,key:key(),op:'support',stage:0,v:10},403)
 const args=['support','1','5','--key',key(),'--commit']
 const paid=await cli(token,...args);assert.equal(paid.balance,95);assert.deepEqual(await cli(token,...args),paid)
 await D('action',{...pr,key:key(),op:'support',stage:0,v:5},403)
 const b=await buyer('state');assert.equal(b.self.coins,95)
 assert.equal(b.log.filter(x=>x.title==='支持项目').length,1)
 const beforeEdit=(await owner('state')).projects[0]
 await buyer('action',{...base,...pr,save:true,key:key()},403)
 await owner('action',{...base,...pr,s:0,url:'https://example.org/new',save:true,desc:'资料修订',key:key()})
 const afterEdit=(await owner('state')).projects[0]
 assert.equal(afterEdit.version,beforeEdit.version)
 assert.deepEqual(afterEdit.history,beforeEdit.history)
 assert.deepEqual(afterEdit.reviews,beforeEdit.reviews)
 assert.deepEqual(afterEdit.terms.member,beforeEdit.terms.member)
 assert.equal(afterEdit.funds,beforeEdit.funds)
 await owner('action',{...base,...pr,save:true,key:key()},409)
 const ownerState=await owner('state'),shop=ownerState.people.find(u=>u.id===ownerState.pid).shop
 await owner('action',{op:'profile',name:'新昵称',avatar:2,key:key()})
 await owner('action',{op:'edit',name:shop.name,tag:shop.tag,mark:3,key:key()})
 const updated=(await buyer('state')).people.find(u=>u.id===ownerState.pid)
 assert.equal(updated.name,'新昵称')
 assert.equal(updated.avatar,2)
 assert.equal(updated.shop.mark,3)
 await B('grant',{op:'ledger'},404)
 const ledger=(await fixtureGrant(A,{op:'ledger'})).token
 const ops=client(ledger)
 assert((await cli(ledger,'ledger')).entries.some(x=>x.title==='支持项目'))
 await ops('state',undefined,403)
 await ops('action',{op:'profile',key:key(),name:'不应写入',avatar:1},403)
 assert((await buyer('state')).log.every(x=>[x.from,x.to].some(a=>['人','店','待结'].some(k=>a===k+':'+b.pid))))
 const grant=(await ownerGrant({op:'publish'})).token
 const file=join(folder,'test.json')
 const doc=await cli(grant,'draft','.')
 const demo='https://kikisunny-galaxy.labs.xrunda.com/#live/home/0/0'
 assert.equal((await cli(grant,'draft','--text','内部工具','--demo',demo)).项目阶段,'可体验')
 assert.equal((await cli(grant,'draft','https://example.org/project')).项目阶段,'制作中')
 assert.equal(doc.Demo地址,demo)
 writeFileSync(file,JSON.stringify({...doc,项目名称:'测试工具',目标用户:'同事',核心能力:['搜索'],一句话广告词:'找得到'}))
 assert((await cli(grant,'publish',file,'--key',key()))['尚未提交'])
 assert.equal((await cli(grant,'publish',file,'--key',key(),'--commit')).p,3)
 const grantId=(await owner('state')).grants.find(g=>g.grantData.op==='publish').id
 await owner('revoke',{id:grantId});await client(grant)('state',undefined,401)
 await A('users',{id:3,enabled:false});await C('state',undefined,401)
 const saved=await exec(process.execPath,['backup.js'],{env})
 const restored=new DatabaseSync(saved.stdout.trim(),{readOnly:true})
 assert.equal(restored.prepare('select count(*) n from project_draft_history').get().n,2)
 assert.equal(restored.prepare('select count(*) as n from token').get().n,0)
 assert.equal(JSON.parse(restored.prepare('select json from world').get().json).projects.length,3)
 restored.close()
 await stop();await boot()
 const reread=await buyer('state')
 assert.equal(reread.projects.length,3);assert.equal(reread.self.coins,95);assert.equal(reread.people.filter(u=>u.shop).length,2)
})
