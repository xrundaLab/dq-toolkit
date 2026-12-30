import {randomUUID} from 'node:crypto'
import {check,str,link} from './game.js'
export const cinemaNaturalSlots=Number(process.env.GALAXY_CINEMA_NATURAL_SLOTS??2)
check(Number.isInteger(cinemaNaturalSlots)&&cinemaNaturalSlots>=1&&cinemaNaturalSlots<=10,'无效影院自然展映数量')

// Content and engagement have their own tables; projects are optional references.
export function cinemaStore(db,media,projectUses,log,publicMediaReference=()=>false){
 const run=(s,...a)=>db.prepare(s).run(...a),one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a)
 db.exec(`
  CREATE TABLE IF NOT EXISTS cinema(id TEXT PRIMARY KEY,owner INTEGER NOT NULL,body TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS cinemaOwner ON cinema(owner);
  CREATE TABLE IF NOT EXISTS cinema_like(id TEXT,uid INTEGER,PRIMARY KEY(id,uid));
  CREATE TABLE IF NOT EXISTS cinema_view(id TEXT,uid INTEGER,PRIMARY KEY(id,uid));
  CREATE TABLE IF NOT EXISTS cinema_audit(id INTEGER PRIMARY KEY,content TEXT,uid INTEGER,op TEXT,agent INTEGER,at INTEGER,request TEXT);
  CREATE TABLE IF NOT EXISTS cinema_visibility_audit(id INTEGER PRIMARY KEY,content TEXT NOT NULL,uid INTEGER NOT NULL,agent INTEGER NOT NULL,before TEXT NOT NULL,after TEXT NOT NULL,at INTEGER NOT NULL);
 `)
 if(!all('pragma table_info(cinema_audit)').some(c=>c.name==='request'))db.exec('alter table cinema_audit add column request TEXT')
 const normalize=c=>c&&({...c,visibility:c.visibility??(c.status==='published'?'public':'team')})
 const get=id=>{const r=typeof id==='string'&&one('select body from cinema where id=?',id);return r?normalize(JSON.parse(r.body)):null}
 const list=()=>all('select body from cinema').map(r=>normalize(JSON.parse(r.body)))
 const save=c=>run('insert into cinema values(?,?,?) on conflict(id) do update set body=excluded.body',c.id,c.owner,JSON.stringify(c))
 const uses=(c,id)=>c.cover===id||c.file===id||c.images?.includes(id)
 const referenced=id=>list().some(c=>uses(c,id))
 const live=c=>c?.status==='published'
 const orders=(d,id)=>d.orders.filter(o=>o.type===4&&o.cid===id)
 const audit=(c,uid,op,agent,now,key)=>run('insert into cinema_audit(content,uid,op,agent,at,request) values(?,?,?,?,?,?)',c.id,uid,op,+agent,now,key)
 const visible=(c,uid,admin)=>live(c)&&(c.visibility==='public'||uid>0)||c.owner===uid||admin
 const decorate=(c,uid)=>({...c,likes:one('select count(*) n from cinema_like where id=?',c.id).n,
  liked:!!one('select 1 from cinema_like where id=? and uid=?',c.id,uid),
  views:one('select count(*) n from cinema_view where id=?',c.id).n})
 function view(uid,admin){
  return list().filter(c=>visible(c,uid,admin)).sort((a,b)=>(b.published||b.updated)-(a.published||a.updated)).map(c=>decorate(c,uid))
 }
 function canStream(uid,id,admin,permitted=()=>true){return list().some(c=>uses(c,id)&&visible(c,uid,admin)&&permitted(c))}
 function validate(a,uid,d){
  check(['video','article','web'].includes(a.type),'无效内容类型')
  const p=a.project==null||a.project===''?null:Number(a.project)
  if(p!==null){
   const project=d.projects.find(x=>x.id===p)
   check(project&&(project.owner===uid||project.team?.some(t=>t.id===uid&&t.ok)),'无权关联该项目',403)
  }
  // A project reference grants access only to media actually listed on that project.
  const file=(id,kind)=>{
   const m=media(id)
   check(m?.kind===kind&&(m.uid===uid||p!==null&&projectUses(d.projects.find(x=>x.id===p),id)),'素材不可用或无权引用',403)
   return id
  }
  check(a.visibility===undefined||['team','public'].includes(a.visibility),'无效可见范围')
  const c={type:a.type,title:str(a.title,80),summary:str(a.summary??'',300,false),project:p,
   visibility:a.visibility,
   cover:a.cover?file(a.cover,'image'):null,body:str(a.body??'',30000,false),recommendation:str(a.recommendation??'',1000,false),file:null,images:[],url:'',external:null}
  check(Array.isArray(a.images??[])&&(a.images??[]).length<=9,'图片最多 9 张')
  c.images=[...new Set((a.images??[]).map(id=>file(id,'image')))]
  check(Array.isArray(a.links??[])&&(a.links??[]).length<=5,'相关链接最多 5 个')
  c.links=(a.links??[]).map(x=>{
   check(x&&typeof x==='object','无效相关链接')
   const kind=str(x.type??'其他',20)
   check(['项目','官网','Demo','案例','报告','文档','其他'].includes(kind),'无效链接类型')
   const url=link(x.url);check(url,'请填写相关链接 URL')
   return {name:str(x.name,100),url,type:kind}
  })
  if(a.type==='video'){
   if(a.file)c.file=file(a.file,'video')
   check(c.file||a.status==='draft','请选择视频')
   c.duration=c.file?media(c.file)?.duration??null:null
  }
  if(a.type==='article'){
   check(c.body||c.images.length||a.status==='draft','请填写正文或图片')
  }
  if(a.type==='web'){
   check(!(a.file&&a.url)&&(a.file||a.url||a.status==='draft'),'请选择 HTML 或填写网页地址')
   if(a.file)c.file=file(a.file,'html')
   else c.url=link(a.url)
  }
  if(a.external){
   check(a.external.rights===true,'请确认第三方素材使用权限')
   c.external={name:str(a.external.name,100),url:link(a.external.url),reason:str(a.external.reason,500),
    author:str(a.external.author??'',100,false),license:str(a.external.license??'',100,false)}
   check(c.external.url,'请填写来源链接')
  }
  return c
 }
 function write(a,uid,admin,agent,d,now){
  let c=get(a.id)
  if(a.op==='cinemaSave'){
   const beforeVisibility=c?.visibility??null
   check(!a.id||c&&c.owner===uid,'仅可编辑本人内容',403)
   check(!c||c.status!=='blocked','管理员下架的内容仅管理员可恢复',403)
   check(!c||a.rev===c.rev,'内容已变更，请刷新',409)
   check(['draft','published'].includes(a.status),'无效发布状态')
   const v=validate(a,uid,d)
   // Content form selects only the main exhibit. Preserve common fields when
   // older clients omit them while changing type; explicit empty values clear.
   if(c)for(const key of ['summary','project','cover','body','recommendation','images','links','external'])if(!Object.hasOwn(a,key))v[key]=c[key]
   v.visibility=Object.hasOwn(a,'visibility')?a.visibility:c?.visibility??'team'
   if(v.visibility==='team'){
    const ids=[v.cover,v.file,...(v.images||[])].filter(Boolean)
    check(!ids.some(id=>list().some(other=>other.id!==c?.id&&live(other)&&other.visibility==='public'&&uses(other,id))||publicMediaReference(id,c?.id,d)),'所选素材仍被公开项目、影院内容或广告引用；请先撤除该公开引用或换用素材，再保存为团队共享',409)
   }
   if(c&&orders(d,c.id).some(o=>o.end>now)){
    check(c.status===a.status&&c.type===v.type&&c.file===v.file&&c.url===v.url&&c.visibility===v.visibility,'有有效推广订单，请先处理订单',409)
   }
   c={...c,...v,id:c?.id??randomUUID(),owner:uid,rev:(c?.rev??0)+1,updated:now,
    published:a.status==='published'?(c?.status==='published'?c.published:now):c?.published??null,status:a.status}
   save(c)
   if(beforeVisibility!==v.visibility)run('insert into cinema_visibility_audit(content,uid,agent,before,after,at) values(?,?,?,?,?,?)',c.id,uid,+agent,beforeVisibility??'',v.visibility,now)
  }else{
   check(c,'内容不存在',404)
   if(a.op==='cinemaWithdraw'){
    check(c.owner===uid&&c.status!=='blocked','仅可下架本人内容',403)
    check(a.rev===c.rev,'内容已变更，请刷新',409)
    check(!orders(d,c.id).some(o=>o.end>now),'有有效推广订单，请先处理订单',409)
    c.status='withdrawn';c.rev++;c.updated=now;save(c)
   }else if(a.op==='cinemaModerate'){
    check(admin&&!agent,'仅管理员可处理内容',403)
    check(['blocked','published'].includes(a.status),'无效状态')
    check(['published','blocked'].includes(c.status),'仅可处理已发布或审核下架的内容',409)
    if(a.status==='blocked'){
     for(const o of orders(d,c.id).filter(o=>o.end>now)){
      const u=d.people.find(u=>u.id===o.owner);u.cash+=o.n
      log({from:'广告公司',to:'店:'+u.id,cents:o.n,title:'影院推广退款',time:now,actor:uid,agent:false,ref:o.id})
     }
     d.orders=d.orders.filter(o=>!(o.type===4&&o.cid===c.id&&o.end>now))
    }else check(c.status==='blocked','仅可恢复已审核下架内容')
    c.status=a.status;c.rev++;c.updated=now;save(c)
   }else if(a.op==='cinemaLike'){
    check(live(c),'内容未发布',409)
    check(typeof a.liked==='boolean','无效点赞状态')
    if(a.liked)run('insert or ignore into cinema_like values(?,?)',c.id,uid)
    else run('delete from cinema_like where id=? and uid=?',c.id,uid)
   }else if(a.op==='cinemaView'){
    check(live(c),'内容未发布',409)
    run('insert or ignore into cinema_view values(?,?)',c.id,uid)
   }else check(false,'无效影院操作')
  }
  audit(c,uid,a.op,agent,now,a.key)
  return {id:c.id,rev:c.rev,status:c.status,...decorate(c,uid),previewUrl:'#live/cinema/'+c.id}
 }
 function quote(a,uid,d,now,confirm=false){
  const c=get(a.cid),u=d.people.find(u=>u.id===uid)
  check(u?.shop,'推广需要已开通的经营账户',403)
  check(c?.owner===uid&&live(c)&&c.visibility==='public'&&c.type==='video','仅可推广本人公开发布的视频',403)
  check(c.rev===a.rev,'内容已变更，请刷新',409)
  const n=500,start=now,end=now+86400000
  if(confirm)check(a.quote?.n===n&&a.quote.rev===c.rev&&Number.isSafeInteger(a.quote.at)&&now>=a.quote.at&&now-a.quote.at<=300000,'核价已过期',409)
  return {cid:c.id,rev:c.rev,n,start,end,at:now,available:u.cash,name:'影院大屏优先展映',route:'#live/cinema/'+c.id}
 }
 function promote(a,uid,d,now,ref,agent){
  if(a.op==='cinemaCancel'){
   const o=d.orders.find(o=>o.type===4&&o.id===a.id&&o.owner===uid)
   check(o,'推广订单不存在',404)
   check(o.end>now,'已结束的推广订单不可退款',409)
   const u=d.people.find(u=>u.id===uid)
   u.cash+=o.n;d.orders=d.orders.filter(x=>x!==o)
   log({from:'广告公司',to:'店:'+uid,cents:o.n,title:'影院推广退款',time:now,actor:uid,agent,ref:o.id})
   return {id:o.id,status:'cancelled',refunded:o.n/100}
  }
  const q=quote(a,uid,d,now,true),u=d.people.find(u=>u.id===uid)
  check(u.cash>=q.n,'余额不足')
  u.cash-=q.n
  log({from:'店:'+uid,to:'广告公司',cents:q.n,title:q.name,time:now,actor:uid,agent,ref})
  const o={id:ref,type:4,cid:q.cid,owner:uid,n:q.n,start:q.start,end:q.end}
  d.orders.push(o);return {...o,charged:q.n/100,status:'active',url:q.route}
 }
 return {view,get,referenced,canStream,write,quote,promote}
}
