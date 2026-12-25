import {prices,types,categories,projectFilters,ruleVersion,rules} from './rules.js'
import {projectShowcase,validateShowcase} from './showcase.js'
import {placement,orderState} from './placements.js'
export const day=86400000
export const week=t=>Math.floor((t+3*day+8*3600000)/(7*day))
export const monday=w=>w*7*day-3*day-8*3600000
export function check(ok,msg='参数错误',code=400){if(!ok)throw Object.assign(Error(msg),{status:code})}
export function str(s,max=150,required=true){
 check(typeof s==='string'&&s.trim().length<=max&&(!required||s.trim()),'请检查必填项和长度，最长 '+max+' 字')
 return s.trim()
}
export function link(s){
 if(!s)return ''
 let u
 try{u=new URL(str(s,1000))}catch{}
 check(u&&['http:','https:'].includes(u.protocol)&&!u.username&&!u.password,'只接受不含账号密码的网页链接')
 return u.href
}
export const start=()=>({people:[],projects:[],orders:[],invest:[],pending:[],fund:1000000,rev:0,issued:Date.now()})
export const newUser=(id,name,w)=>({id,name,face:id%9,shop:null,wear:[],owns:[],cash:0,coins:0,refunds:[],xp:0,week:w-1,tasks:{},bio:'',creatorPublic:false,links:[],creatorUpdatedAt:0})
// Issue #37：创作者资料默认值与惰性回填。旧库 people[] 没有这些字段，加载时补齐；仅首次补齐会改变 world。
// Issue #37 规格：主页 URL 原始输入最长 500 字符（与前端 maxlength=500 一致）。
// 两个数据契约要分清：
//  - 新输入：按原始长度校验 ≤500，再经 link() 规范化（可能补尾斜杠，使结果达 501 字符）。
//  - 已规范化值（首次保存后从库里回填、再次提交）：必须是 link() 对自身的幂等结果，才算合法，直接放行。
// 这样规范化过程幂等，首次保存后再次编辑/保存不会失败；新输入也不可能借此绕过 500 的限制。
// 主页 URL 原始输入上限 500（Issue #37 规格 / 前端 maxlength=500）。
// 历史规范值例外：首次保存的 500 字符无尾斜杠 URL 经 link() 补 '/' 后以 501 字符存库，回填后再次提交必须仍可保存。
// 是否属于历史规范值**只能由服务端依据当前用户自己的持久化 me.links 判定**（提交 URL 与本人原有链接完全相等）；
// 客户端传入的任何标记一律不信任，否则可伪造绕过长度限制（PR39-R4-S1）。
export const creatorUrl=(s,ownedUrls=[])=>{
 if(!s)return ''
 const raw=String(s)
 if(ownedUrls.includes(raw)){const normalized=link(raw);check(normalized===raw,'主页 URL 不是已保存的规范值');return normalized}
 check(raw.length<=500,'主页 URL 最长 500 字符')
 return link(raw)
}
export function migrateCreator(d){
 let changed=false
 for(const u of d.people){
  if(typeof u.bio!=='string'){u.bio='';changed=true}
  if(typeof u.creatorPublic!=='boolean'){u.creatorPublic=false;changed=true}
  if(!Array.isArray(u.links)){u.links=[];changed=true}
  if(!Number.isInteger(u.creatorUpdatedAt)){u.creatorUpdatedAt=0;changed=true}
 }
 return changed
}
// 公开投影使用白名单：只输出允许公开的字段，未公开时返回 public:false 且不含内容。
export function publicCreator(u){
 if(!u||u.creatorPublic!==true)return null
 return {bio:u.bio||'',links:(u.links||[]).filter(l=>l&&l.public===true&&/^https?:\/\//i.test(l.url||'')).map(l=>({name:l.name,url:l.url}))}
}
const weights=[1,1.5,2],costs=[10,20,30],thresholds={50:3,100:4,150:5,200:7}
export function split(total,weights){
 const sum=weights.reduce((a,b)=>a+b,0)
 const parts=weights.map(w=>Math.floor(total*w/sum))
 const order=weights.map((w,i)=>[i,total*w%sum]).sort((a,b)=>b[1]-a[1])
 const remainder=total-parts.reduce((a,b)=>a+b,0)
 for(let i=0;i<remainder;i++)parts[order[i][0]]++
 return parts
}
export function game(d,uid,now,log,agent=false,findMedia=()=>null){
 const w=week(now),person=id=>d.people.find(u=>u.id===id),me=person(uid),project=id=>d.projects.find(p=>p.id===id)
 const amount=u=>u.coins+u.refunds.reduce((s,v)=>s+v.cents,0)
 const member=(p,id)=>p.owner===id||p.team.some(t=>t.id===id&&t.ok)
 const lots=p=>d.invest.filter(a=>a.p===p.id)
 const book=(from,to,v,title,p,ref='')=>{
  if(!v)return
  check(Number.isSafeInteger(v)&&v>0,'流水金额异常')
  log({from,to,cents:v,title,p:p?.id,ref,time:now,week:w,ruleVersion,actor:uid,agent})
 }
 function credit(u,v,title,p,from='银河银行',ref=''){
  u.cash+=v;book(from,'店:'+u.id,v,title,p,ref)
 }
 function bank(u,v,title,p,divide=false){
  if(d.fund<v){d.debts??=[];d.debts.push({id:u.id,v,title,p:p?.id,divide});return}
  d.fund-=v
  if(divide)income(p,v,null,title,'扶持基金')
  else credit(u,v,title,p,'扶持基金')
 }
 function income(p,v,payer,title,source){
  const pot='分账:'+p.id
  book(source,pot,v,title,p)
  const due=(id,n,why)=>{
   if(!n)return
   d.pending.push({id,n,w,p:p.id,why});book(pot,'待结:'+id,n,why,p)
  }
  const eligible=lots(p).filter(a=>a.begin!=null&&w>=a.begin&&w<a.begin+4&&a.by!==payer&&!member(p,a.by)&&a.earned<2*a.cents)
  let left=v
  if(eligible.length){
   const cut=split(Math.floor(v/5),eligible.map(x=>x.shares*2))
   eligible.forEach((a,i)=>{
    const n=Math.min(cut[i],2*a.cents-a.earned)
    a.earned+=n;left-=n;due(a.by,n,'支持分润')
   })
  }
  const team=p.team.filter(t=>t.ok)
  const shares=split(left,[100-team.reduce((s,t)=>s+t.pct,0),...team.map(t=>t.pct)])
  ;[p.owner,...team.map(t=>t.id)].forEach((id,i)=>due(id,shares[i],'创作分成'))
 }
 function refund(p){
  const pool=p.hold+p.budget
  const a=lots(p).filter(x=>x.crowd)
  if(p.budget)book('经费:'+p.id,'托管:'+p.id,p.budget,'收回剩余经费',p)
  const parts=split(pool,a.map(x=>x.cents))
  a.forEach((x,i)=>{
   let u=person(x.by),n=parts[i];x.refunded=n;x.cancelled=true
   if(x.week===w)u.coins+=n
   else if(n)u.refunds.push({cents:n,until:now+7*day})
   book('托管:'+p.id,'人:'+u.id,n,'众筹退款',p,x.ref)
   p.funds=Math.round(p.funds*100-n)/100
  })
  p.phase='已终止';p.hold=p.budget=0
 }
 function settle(){
  for(const x of d.pending)if(x.w<w)credit(person(x.id),x.n,x.why,project(x.p),'待结:'+x.id)
  d.pending=d.pending.filter(x=>x.w>=w)
  for(const u of d.people){
   if(u.week<w){
    let wallet='人:'+u.id
    book(wallet,'银河银行',u.coins,'上周额度回收');u.coins=10000
    book('银河银行',wallet,10000,'本周津贴')
    if(u.shop){
     const charge=Math.min(u.cash,prices[u.shop.pos]*100*(w-u.week))
     u.cash-=charge;book('店:'+u.id,'街区租金',charge,'铺位周租')
    }
    u.week=w;u.tasks={}
   }
   u.refunds=u.refunds.filter(a=>{if(now<a.until)return true;book('人:'+u.id,'银河银行',a.cents,'退款额度到期');return false})
  }
  for(const p of d.projects)if(p.phase==='募集中'&&now>=p.deadline)refund(p)
 }
 function task(k,p){
  if(agent&&k!=='support'||member(p,uid))return
  let t=me.tasks,ids=t[k]??=[]
  if(ids.includes(p.id))return
  ids.push(p.id)
  if(k!=='support'&&ids.length<=5)me.xp+=5
  if(ids.length===(k==='pitch'?2:3))credit(me,k==='support'?500:1000,'周任务奖励',p)
  if(!t.all&&t.feedback?.length>=3&&t.pitch?.length>=2&&t.support?.length>=3){t.all=true;credit(me,500,'全部周任务完成',p)}
 }
 function terms(p){
  const own=member(p,uid)
  const tried=p.reviews.some(r=>r.by===uid&&!r.machine&&r.rev===p.rev)
  let max=Math.min(3000-lots(p).filter(a=>a.by===uid&&a.week===w&&!a.cancelled).reduce((s,a)=>s+a.cents,0),amount(me))/100
  if(p.phase==='募集中'){
   const n=new Set([...lots(p).map(x=>x.by),uid]).size
   max=Math.min(max,p.target-p.hold/100-5*Math.max(0,thresholds[p.target]-n))
  }
  const reason=own?'项目成员不可自投':p.phase==='已终止'?'众筹已终止':p.s===0&&!tried?'请先体验当前版本并提交反馈':max<5?'余额或剩余额度不足':''
  return {reason,options:reason?[]:[5,10,20,30].filter(v=>v<=max),weight:weights[p.s],begin:p.s===2?null:monday(w+1),tried,member:own}
 }
 function registry(a){
  const s=Number(a.s),c=Number(a.c),f=Number(a.f??1)
  check(types[s]&&categories[c]&&Number.isInteger(f)&&f>=0&&f<=9,'请选择分类、阶段和图标')
  const facet=str(a.facet??'',32,false)
  check(!facet||projectFilters.some(item=>item.id===facet),'请选择有效的项目筛选方向')
  const out={name:str(a.name,26),version:str(a.version,16),tag:str(a.tag,80),aud:str(a.aud,60),desc:str(a.desc,2500),s,c,f,facet,url:s===0?link(a.url):'',repo:link(a.repo)}
  if(s===0)check(out.url,'可体验版必须提供 Demo 地址')
  for(const k of ['model','tools','duration','change'])out[k]=str(a[k]??'',360,false)
  if(s===2){
   out.target=Number(a.target);check(thresholds[out.target],'目标应为 50、100、150 或 200')
   out.promise=str(a.promise,180)
  }
  return out
 }
 function markReady(obj,fields){
   if(fields.s===0){
    if(['制作中','待验收'].includes(obj.phase)){obj.phase='待验收';obj.votes=[]}
    if(!obj.ready){me.xp+=30;obj.ready=true}
    if(!me.ready){me.ready=true;bank(me,3000,'首件可体验补贴',obj)}
   }
 }
 function adQuote(a,confirm=false){
  const p=project(+a.p),slot=placement(+a.type),useBudget=a.useBudget===true
  check(p?.owner===uid,'仅主创可投放广告',403)
  check(p.rev===a.rev,'请刷新项目版本',409)
  check(slot,'无效广告位')
  check(slot.orderable!==false,'广场旺铺已暂停新购，已有订单继续履行',409)
  const n=slot.price*100
  const queueEnd=d.orders.filter(o=>o.type===slot.id).reduce((end,o)=>Math.max(end,o.end),0)
  const start=Math.max(now,queueEnd)
  check(start<=now+day*7,'排队已超过 7 天')
  const resources=projectShowcase(p),selection=a.creative??{kind:'copy',text:a.copy}
  const kind=selection.kind
  let creative
  if(kind==='copy')creative={kind,text:str(selection.text,80)}
  else if(kind==='page'){
   const page=resources.pages.find(x=>x.url===selection.url)
   check(page,'该宣传页已变更，请刷新',409)
   creative={kind,...page,url:link(page.url)}
  }else{
   check(['image','video'].includes(kind),'无效广告素材')
   const item=resources[kind==='image'?'images':'videos'].find(x=>x.id===selection.id)
   check(item&&findMedia(item.id)?.kind===kind,'素材未关联此项目或不可用',409)
   creative={kind,...item}
  }
  const dest=a.target??(resources.pages[0]?{kind:'page',url:resources.pages[0].url}:{kind:'project'})
  let target
  if(dest.kind==='project')target={kind:dest.kind,url:'#live/project/'+p.id}
  else if(dest.kind==='shop')target={kind:dest.kind,url:'#live/shop/'+p.owner}
  else{
   const page=resources.pages.find(x=>x.url===dest.url)
   check(dest.kind==='page'&&page,'请选择该项目已配置的介绍网页')
   target={kind:'page',title:page.title,url:link(page.url)}
  }
  if(confirm)check(a.quote?.n===n&&a.quote.queueEnd===queueEnd&&a.quote.useBudget===useBudget&&
   Object.entries(creative).every(([k,v])=>a.quote.creative?.[k]===v)&&Object.entries(target).every(([k,v])=>a.quote.target?.[k]===v)&&
   Number.isSafeInteger(a.quote.at)&&now-a.quote.at>=0&&now-a.quote.at<=5*60000,'价格、排期或素材已变化，请重新预览',409)
  return {p:p.id,rev:p.rev,type:slot.id,useBudget,n,start,end:start+slot.hours*3600000,
   name:slot.name,route:slot.route,creative,target,queueEnd,available:useBudget?p.budget:me.cash}
 }
 function write(op,a,ref){
  const p=project(+a.p),boss=p&&p.owner===uid
  const record={by:uid,time:now,agent,rev:p?.rev}
  if(op==='profile'){
   const avatar=Number(a.avatar)
   check(Number.isInteger(avatar)&&avatar>=0&&avatar<6,'请选择头像')
   me.name=str(a.name,18);me.avatar=avatar
   return {profile:uid}
  }
  if(op==='creatorProfile'){
   // Issue #37：本人写入创作者资料。uid 由会话/凭证决定，调用方无法指定他人。
   check(a.public===undefined||typeof a.public==='boolean','公开状态无效')
   const bio=str(a.bio??'',120,false)
   const links=Array.isArray(a.links)?a.links:[]
   check(links.length<=5,'外部主页最多 5 条')
   // 写入前快照本人原有 URL（仅本人持久化数据，用于识别未修改的历史规范值）
   const ownedUrls=me.links.map(l=>l.url)
   const next=links.map(l=>({name:str(l?.name??'',40,false),url:l?.url?creatorUrl(l.url,ownedUrls):'',public:l?.public===true}))
   check(next.every(l=>!l.url||l.name),'请填写主页名称')
   me.bio=bio;me.creatorPublic=a.public===true;me.links=next;me.creatorUpdatedAt=now
   return {profile:uid,creator:{bio:me.bio,public:me.creatorPublic,links:me.links,updatedAt:me.creatorUpdatedAt}}
  }
  if(op==='rent'||op==='edit'){
   let pos=op==='edit'?me.shop?.pos:Number(a.pos)
   check(prices[pos]&&(op==='edit'||(!me.shop&&!d.people.some(x=>x.shop?.pos===pos))),'铺位已占用或无效，请刷新地图',409)
   const mark=a.mark==null?me.shop?.mark:Number(a.mark)
   check(mark==null||Number.isInteger(mark)&&mark>=0&&mark<4,'请选择店铺标识')
   me.shop={pos,name:str(a.name,12),tag:str(a.tag,42),mark}
   if(op==='rent'){me.xp+=20;bank(me,5000,'开店补贴')}
   return {shop:pos}
  }
  if(op==='decor'){
   check(me.shop&&Array.isArray(a.wear)&&a.wear.every(i=>[0,1,2].includes(i)),'请检查店铺和装修')
   const wear=[...new Set(a.wear)],sum=wear.filter(x=>!me.owns.includes(x)).reduce((s,i)=>s+costs[i]*100,0)
   check(sum===a.total*100&&me.cash>=sum,'价格已变或余额不足')
   me.cash-=sum;book('店:'+uid,'装修城',sum,'装修购买')
   me.owns=[...new Set([...me.owns,...wear])];me.wear=wear;return {total:sum/100}
  }
  if(op==='showcase'){
   check(boss,'仅主创可维护宣传资料',403)
   check(p.rev===a.rev&&(p.editRev??0)===a.editRev,'资料已变更，请刷新',409)
   p.showcase=validateShowcase(a.showcase,findMedia)
   p.editRev=(p.editRev??0)+1
   return {p:p.id,rev:p.rev,editRev:p.editRev,showcase:p.showcase}
  }
  if(op==='publish'){
   check(me.shop,'请先开店')
   const fields=registry(a)
   const showcase=a.showcase===undefined?undefined:validateShowcase(a.showcase,findMedia)
   if(p&&a.f==null)fields.f=p.f
   let obj=p
   if(a.p!=null){
    check(boss,'仅主创可更新',403);check(!d.projects.some(q=>q!==p&&q.owner===uid&&q.name===fields.name),'店内已有同名项目');check(a.rev===p.rev,'版本已变化，请先刷新',409)
    if(a.editRev!=null)check(a.editRev===(p.editRev??0),'资料已变更，请刷新',409)
    if(a.save===true){
     check(!agent,'请在网页保存资料',403)
     check(fields.version===p.version,'保存资料需沿用当前版本')
     check((a.editRev??0)===(p.editRev??0),'资料已变更，请刷新',409)
     check((fields.s===2)===(p.s===2)&&(!['募集中','待验收','已交付','已终止'].includes(p.phase)||fields.s===p.s),'不能用资料编辑变更众筹流程')
     if(p.s===2)check(fields.target===p.target&&fields.promise===p.promise,'众筹内容不可修改')
     if(fields.url!==p.url) p.visits=[]
     Object.assign(p,fields);if(showcase)p.showcase=showcase;p.editRev=(p.editRev??0)+1
     markReady(p,fields)
     return {p:p.id,version:p.version,rev:p.rev}
    }
    check(!p.history.some(h=>h.version===fields.version),'请使用新的版本号')
    check(p.phase!=='募集中'&&p.phase!=='已终止'&&fields.s!==2,'众筹期间不能改约或重复发起')
    if(p.phase==='待验收'||p.phase==='已交付')check(fields.s===0,'请保留交付链接')
   }else{
    check(!d.projects.some(x=>x.owner===uid&&x.name===fields.name),'店内已有同名项目，请选择更新')
    obj={id:d.projects.length+1,owner:uid,rev:0,history:[],reviews:[],pitches:[],visits:[],team:[],funds:0,hold:0,budget:0,votes:[],leads:[]}
    if(fields.s===2)Object.assign(obj,{phase:'募集中',deadline:now+7*day})
    d.projects.push(obj)
   }
   Object.assign(obj,fields);if(showcase)obj.showcase=showcase;obj.rev++;obj.visits=[];obj.history.unshift({...fields,agent,time:now})
   markReady(obj,fields)
   return {p:obj.id,version:fields.version,rev:obj.rev}
  }
  check(p,'没有这个项目',404)
  check(a.rev===p.rev,'项目版本已变化，请刷新后重试',409)
  if(op==='invite'){
   const id=Number(a.id),pct=Number(a.pct)
   check(boss&&id!==uid&&person(id)&&!p.team.some(t=>t.id===id)&&!lots(p).some(x=>x.by===id&&!x.cancelled),'仅主创可邀请未出资、未加入的其他居民')
   check(Number.isInteger(pct)&&pct>0&&pct+p.team.reduce((s,t)=>s+t.pct,0)<100,'请为主创保留至少 1%')
   p.team.push({id,pct,ok:false})
  }else if(op==='accept'||op==='decline'){
   const t=p.team.find(t=>t.id===uid&&!t.ok)
   check(t,'没有待处理的邀请');if(op==='accept'){check(!lots(p).some(x=>x.by===uid&&!x.cancelled),'已支持过该项目');t.ok=true;t.time=now}
   else p.team=p.team.filter(x=>x!==t)
  }else if(op==='visit'){
   check(p.s===0,'尚未开放体验');if(!p.visits.includes(uid))p.visits.push(uid)
  }else if(op==='feedback'){
   const machine=agent&&a.machine===true
   check(machine||p.visits.includes(uid),'请本人先打开当前版本 Demo')
   const first=!p.reviews.some(x=>x.by===uid&&!x.machine)
   p.reviews.unshift({...record,machine,text:str(a.text,1000)})
   if(!machine&&!member(p,uid)){
    task('feedback',p)
    if(first&&(p.bonus?.week!==w||p.bonus.n<20)){
     if(p.bonus?.week!==w)p.bonus={week:w,n:0}
     p.bonus.n++;bank(person(p.owner),500,'首次试用',p,true)
    }
   }
  }else if(op==='pitch'){
   p.pitches.unshift({...record,id:p.pitches.length+1,text:str(a.text,240),aud:str(a.aud,60)});task('pitch',p)
  }else if(op==='adopt'){
   const x=p.pitches.find(r=>r.id===+a.id)
   check(boss&&x&&!x.chosen&&!member(p,x.by),'仅主创可采纳其他居民未采用的话术')
   x.chosen=true;const u=person(x.by);u.xp+=20
   if((u.tasks.paid||0)<3){u.tasks.paid=(u.tasks.paid||0)+1;credit(u,500,'话术采纳',p)}
  }else if(op==='support'){
   const v=Number(a.v),t=terms(p)
   check(t.options.includes(v),t.reason||'不在可支持额度内')
   check(a.stage===p.s,'项目阶段变化，请重新确认')
   let left=v*100
   for(const a of me.refunds){let use=Math.min(left,a.cents);a.cents-=use;left-=use}
   me.coins-=left
   const crowd=p.s===2,x={by:uid,p:p.id,cents:v*100,shares:v/5*t.weight,week:w,begin:crowd?null:w+1,earned:0,crowd,ref}
   if(!p.funds)person(p.owner).xp+=10
   p.funds+=v
   if(crowd){
    p.hold+=x.cents;book('人:'+uid,'托管:'+p.id,x.cents,'众筹出资',p)
    if(p.hold===p.target*100){
     p.phase='制作中';p.s=1;p.delivery=now+14*day;person(p.owner).xp+=30
     p.hold/=2;p.budget=p.hold;book('托管:'+p.id,'经费:'+p.id,p.hold,'众筹首款',p)
    }
   }else income(p,x.cents,uid,'支持项目','人:'+uid)
   d.invest.push(x);task('support',p)
   return {p:p.id,amount:v,shares:x.shares,balance:amount(me)/100,effective:t.begin}
  }else if(op==='terminate'){
   check(boss&&['募集中','制作中','待验收'].includes(p.phase),'不可终止')
   check(!d.orders.some(o=>o.p===p.id&&o.useBudget&&o.start>now),'请先取消排队中的经费广告')
   refund(p)
  }else if(op==='verify'){
   check(p.phase==='待验收'&&terms(p).tried&&lots(p).some(x=>x.crowd&&x.by===uid)&&!p.votes.includes(uid),'需要本轮出资、试用、反馈且不能重复验收')
   p.votes.push(uid)
   if(p.votes.length>=2){
    p.phase='已交付';person(p.owner).xp+=50
    book('托管:'+p.id,'经费:'+p.id,p.hold,'众筹尾款',p);p.budget+=p.hold;p.hold=0
    for(let a of lots(p))if(a.crowd)a.begin=w+1
    bank(person(p.owner),3000,'众筹交付',p,true)
   }
  }else if(op==='ad'){
   const quote=adQuote(a,!!a.creative||+a.type>=2)
   const {p:projectId,type,useBudget,n,start,end,name,creative,target,route,available}=quote
   check(available>=n,'余额不足')
   if(useBudget)p.budget-=n;else me.cash-=n
   book(useBudget?'经费:'+p.id:'店:'+uid,'广告公司',n,name,p,ref)
   const order={id:ref,type,useBudget,n,owner:uid,p:projectId,copy:creative.text??p.tag,start,end,creative,target}
   d.orders.push(order)
   return {...order,route,status:orderState(order,now),charged:n/100}
  }else if(op==='cancel'){
   const o=d.orders.find(o=>o.id===a.id&&o.p===p.id)
   check(boss&&o&&o.start>now,'仅可取消尚未开始的订单')
   if(o.useBudget)p.budget+=o.n;else me.cash+=o.n
   book('广告公司',o.useBudget?'经费:'+p.id:'店:'+uid,o.n,'广告退款',p,o.id)
   d.orders=d.orders.filter(x=>x!==o)
   return {p:p.id,rev:p.rev,id:o.id,refunded:o.n/100,useBudget:o.useBudget,status:'cancelled'}
  }else if(op==='lead'){
   p.leads.unshift({...record,id:p.leads.length+1,text:str(a.text,400),state:'待跟进'})
  }else if(op==='progress'){
   const l=p.leads.find(l=>l.id===+a.id)
   check(boss&&l&&['沟通中','内部试用','客户试点','已采用','暂缓'].includes(a.state),'无效的跟进')
   l.state=a.state
  }else check(false,'不支持此操作')
  return {p:p.id,rev:p.rev}
 }
 function news(includeOpportunities=!agent){
  const pitches=d.projects.flatMap(p=>p.pitches.map(x=>({...x,p:p.id,shop:p.owner}))).filter(x=>x.chosen)
  const rank=(items,id,score)=>items.map(x=>({id:id(x),score:score(x)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score)
  return {
   newest:d.projects.slice(-6).reverse().map(p=>p.id),
   pitches:pitches.sort((a,b)=>b.time-a.time),
   wealth:rank(d.people,u=>u.id,u=>u.cash/100),
   ambassadors:rank(d.people,u=>u.id,u=>pitches.filter(x=>x.by===u.id).length),
   reputation:rank(d.projects,p=>p.id,p=>new Set(p.reviews.filter(r=>!r.machine&&!member(p,r.by)).map(r=>r.by)).size),
   opportunities:includeOpportunities?d.projects.flatMap(p=>p.leads.filter(x=>x.by===uid||p.owner===uid).map(x=>({...x,p:p.id}))):[],
   ads:d.orders.filter(o=>o.type===3&&orderState(o,now)==='active')
  }
 }
 function view(){
  const people=d.people.map(u=>({id:u.id,name:u.name,shop:u.shop,face:u.face,avatar:u.avatar,wear:u.wear,xp:u.xp,cash:u.cash/100,creator:publicCreator(u)}))
  const projects=d.projects.map(p=>({...p,showcase:projectShowcase(p),terms:terms(p),leads:agent?[]:p.leads.filter(x=>x.by===uid||p.owner===uid)}))
  return {people,projects,orders:d.orders.filter(o=>o.owner===uid||orderState(o,now)==='active'),news:news(),projectFilters,rev:d.rev,pid:uid,week:w,next:monday(w+1),fund:d.fund/100,rules,ruleVersion,issued:d.issued,invest:d.invest.filter(x=>x.by===uid),pending:d.pending.filter(x=>x.id===uid),self:{coins:amount(me)/100,owns:me.owns,tasks:me.tasks,refunds:me.refunds,creator:{bio:me.bio||'',public:me.creatorPublic===true,links:(me.links||[]).map(l=>({name:l.name,url:l.url,public:l.public===true})),updatedAt:me.creatorUpdatedAt||0}}}
 }
 return {write,settle,view,terms,adQuote,news}
}
