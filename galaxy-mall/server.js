import {pending,init,fileAsset} from './assets-loader.js'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {mkdirSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {mediaDirectory,mediaLimits,mediaType,htmlType,videoDuration,streamMedia} from './media.js'
import {cinemaStore,cinemaNaturalSlots} from './cinema.js'
import {showcaseLimits,showcaseUses,projectShowcase} from './showcase.js'
import {placements,placement,orderState} from './placements.js'
import {game,start,newUser,week,day,check,str,migrateCreator,publicCreator} from './game.js'
import {normalizeGrant,allows,grantAction,permissionCatalog} from './permissions.js'
import {rules,ruleVersion,projectFilters} from './rules.js'
const env=process.env,port=+(env.PORT||3000),host=env.HOST||'127.0.0.1',folder=env.DATA_DIR||'./data',version=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version
const local=['127.0.0.1','localhost'].includes(host)
const origin=env.APP_ORIGIN||'http://127.0.0.1:'+port
if(!local&&!origin.startsWith('https://'))throw Error('请配置 HTTPS APP_ORIGIN')
if(new URL(origin).origin!==origin)throw Error('APP_ORIGIN 请勿带路径或尾斜线')
process.umask(0o077)
mkdirSync(folder,{recursive:true})
const mediaDir=mediaDirectory(folder)
const db=new DatabaseSync(folder+'/mall.sqlite')
db.exec(`
 PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;
 CREATE TABLE IF NOT EXISTS account(id INTEGER PRIMARY KEY,email TEXT UNIQUE,secret TEXT,enabled INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS token(hash TEXT PRIMARY KEY,uid INTEGER,expires INTEGER,grantData TEXT,used TEXT);
 CREATE TABLE IF NOT EXISTS password_reset(uid INTEGER PRIMARY KEY,proof TEXT NOT NULL,expires INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,issuer INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS auth_audit(id INTEGER PRIMARY KEY,uid INTEGER,grantId INTEGER,action TEXT,detail TEXT,at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS device_auth(id TEXT PRIMARY KEY,proof TEXT NOT NULL,userCode TEXT NOT NULL UNIQUE,harness TEXT NOT NULL,service TEXT NOT NULL,scopes TEXT NOT NULL,maxCoins INTEGER,credentialTtl INTEGER NOT NULL,expires INTEGER NOT NULL,status TEXT NOT NULL,uid INTEGER,grantId INTEGER,created INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS deviceAuthExpiry ON device_auth(expires);
 CREATE TABLE IF NOT EXISTS grant_spend(hash TEXT PRIMARY KEY,coins INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS project_draft(id TEXT PRIMARY KEY,owner INTEGER NOT NULL,status TEXT NOT NULL,rev INTEGER NOT NULL,body TEXT NOT NULL,projectId INTEGER,created INTEGER NOT NULL,updated INTEGER NOT NULL,source TEXT NOT NULL DEFAULT '本人');
 CREATE INDEX IF NOT EXISTS projectDraftOwner ON project_draft(owner,updated);
 CREATE TABLE IF NOT EXISTS project_draft_history(id INTEGER PRIMARY KEY,draftId TEXT NOT NULL,rev INTEGER NOT NULL,uid INTEGER NOT NULL,body TEXT NOT NULL,at INTEGER NOT NULL,UNIQUE(draftId,rev));
 CREATE TABLE IF NOT EXISTS world(id INTEGER PRIMARY KEY, json TEXT);
 CREATE TABLE IF NOT EXISTS receipt(uid INTEGER,k TEXT,hash TEXT,body TEXT,PRIMARY KEY(uid,k));
 CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,uid INTEGER NOT NULL,kind TEXT NOT NULL,mime TEXT NOT NULL,bytes INTEGER NOT NULL,title TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS feedback_item(id TEXT PRIMARY KEY,uid INTEGER NOT NULL,category TEXT NOT NULL,text TEXT NOT NULL,page TEXT NOT NULL,objectType TEXT,objectId TEXT,status TEXT NOT NULL,publicNote TEXT NOT NULL DEFAULT '',internalNote TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS feedback_media(feedbackId TEXT NOT NULL,mediaId TEXT NOT NULL UNIQUE,PRIMARY KEY(feedbackId,mediaId));
 CREATE INDEX IF NOT EXISTS feedbackAuditOwner ON auth_audit(uid,json_extract(detail,'$.feedback')) WHERE action='feedbackSubmit';
 CREATE INDEX IF NOT EXISTS feedbackOwner ON feedback_item(uid,created DESC);
 CREATE INDEX IF NOT EXISTS mediaOwner ON media(uid);
 CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY,ref TEXT,src TEXT,dest TEXT,details TEXT);
 CREATE INDEX IF NOT EXISTS bySource ON ledger(src);
 CREATE INDEX IF NOT EXISTS byDest ON ledger(dest);
`)
const run=(sql,...a)=>db.prepare(sql).run(...a),one=(sql,...a)=>db.prepare(sql).get(...a),all=(sql,...a)=>db.prepare(sql).all(...a)
if(!all('pragma table_info(media)').some(c=>c.name==='duration'))db.exec('alter table media add column duration REAL')
for(const [table,column,type] of [
 ['token','revokedAt','INTEGER'],['token','pending','INTEGER NOT NULL DEFAULT 0'],
 ['device_auth','issuedHash','TEXT'],['device_auth','config','TEXT'],['device_auth','previous','TEXT'],['device_auth','expectedUid','INTEGER']
]){
 if(!all('pragma table_info('+table+')').some(c=>c.name===column))db.exec('alter table '+table+' add column '+column+' '+type)
}
const feedbackColumns=all('pragma table_info(feedback_item)')
if(!feedbackColumns.some(c=>c.name==='source'))db.exec('alter table feedback_item add column source TEXT')
if(!feedbackColumns.some(c=>c.name==='harness'))db.exec('alter table feedback_item add column harness TEXT')
if(!all('pragma table_info(media)').some(c=>c.name==='purpose'))db.exec("alter table media add column purpose TEXT NOT NULL DEFAULT 'general'")
if(!all('pragma table_info(project_draft)').some(c=>c.name==='source'))db.exec("alter table project_draft add column source TEXT NOT NULL DEFAULT '本人'")
const encode=JSON.stringify,random=()=>randomBytes(32).toString('hex'),digest=s=>createHash('sha256').update(s).digest('hex')
const equalDigest=(a,b)=>typeof a==='string'&&typeof b==='string'&&/^[a-f0-9]{64}$/.test(a)&&/^[a-f0-9]{64}$/.test(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'))
const ownMedia=(uid,id)=>typeof id==='string'?one('select * from media where uid=? and id=?',uid,id):null
const cinema=cinemaStore(db,id=>typeof id==='string'?one('select * from media where id=?',id):null,showcaseUses,
 entry=>run('insert into ledger(ref,src,dest,details) values(?,?,?,?)',entry.ref||'',entry.from,entry.to,JSON.stringify(entry)),
 (id,excludeCinema,d)=>d.projects.some(p=>publicProject(p)&&showcaseUses(p,id))||d.orders.some(o=>orderState(o,Date.now())==='active'&&(o.creative?.id===id||o.creative?.poster===id)))
 const mediaList=uid=>all("select id,kind,mime,bytes,title,created,duration from media where uid=? and purpose='general' order by created desc",uid)
const mediaUses=(d,id)=>cinema.referenced(id)||!!one('select 1 from feedback_media where mediaId=?',id)||d.projects.some(p=>showcaseUses(p,id))||
 d.orders.some(o=>o.creative?.id===id||o.creative?.poster===id)
const canStream=(d,uid,item,now)=>item.uid===uid||d.projects.some(p=>showcaseUses(p,item.id))||
 d.orders.some(o=>(o.owner===uid||orderState(o,now)==='active')&&(o.creative?.id===item.id||o.creative?.poster===item.id))
const publicProject=p=>!!p&&p.public!==false&&p.visibility!=='private'&&!['draft','unpublished','withdrawn','blocked'].includes(p.status)
const publicProjectData=p=>({id:p.id,shopId:p.owner,name:p.name,tag:p.tag,desc:p.desc,version:p.version,s:p.s,c:p.c,f:p.f,aud:p.aud,facet:p.facet||'',url:p.url||'',repo:p.repo||'',tools:p.tools||'',model:p.model||'',duration:p.duration||'',change:p.change||'',rev:p.rev,history:(p.history||[]).map(h=>({name:h.name,version:h.version,tag:h.tag,aud:h.aud,desc:h.desc,s:h.s,c:h.c,f:h.f,facet:h.facet||'',url:h.url||'',repo:h.repo||'',tools:h.tools||'',model:h.model||'',duration:h.duration||'',change:h.change||'',agent:!!h.agent,time:h.time})),team:(p.team||[]).filter(t=>t.ok).map(t=>({id:t.id,pct:t.pct,ok:true})),phase:p.phase||'',target:p.target||0,promise:p.promise||'',deadline:p.deadline||0,delivery:p.delivery||0,showcase:projectShowcase(p),terms:{reason:'登录后可查看支持条件。',options:[],weight:p.s===0?1:p.s===1?1.5:2,begin:null,tried:false,member:false}})
function publicShare(d,type,id,includeTeam=false){
 if(type==='cinema'){
  const c=cinema.get(id);check(c?.status==='published','公开内容不存在或当前不可访问',404)
  if(c.visibility!=='public'&&!includeTeam)return {type:'cinema-private'}
  const {owner,...content}=c
  return {type,content:{...content,likes:one('select count(*) n from cinema_like where id=?',id).n,views:one('select count(*) n from cinema_view where id=?',id).n}}
 }
 if(type==='project'){
  const p=d.projects.find(x=>x.id===Number(id));check(publicProject(p),'公开项目不存在或当前不可访问',404)
  const relatedCinema=cinema.view(0,false).filter(c=>c.status==='published'&&c.visibility==='public'&&c.project===p.id).map(c=>({id:c.id,title:c.title,type:c.type}))
  return {type,project:publicProjectData(p),relatedCinema}
 }
 const u=d.people.find(x=>x.id===Number(id));check(u?.shop,'公开店铺不存在或当前不可访问',404)
 const projects=d.projects.filter(p=>publicProject(p)&&(p.owner===u.id||p.team?.some(t=>t.id===u.id&&t.ok))).map(publicProjectData)
 return {type,shop:{id:u.id,name:u.shop.name,tag:u.shop.tag,pos:u.shop.pos,mark:u.shop.mark},projects}
}
function publicMarket(d){
 const shops=d.people.filter(u=>u.shop).map(u=>({id:u.id,name:u.shop.name,tag:u.shop.tag,pos:u.shop.pos,mark:u.shop.mark}))
 const projects=d.projects.filter(publicProject).map(p=>({...publicProjectData(p),shopId:p.owner}))
 const publishedCinema=cinema.view(0,false).filter(c=>c.status==='published'&&c.visibility==='public').map(c=>({id:c.id,title:c.title,type:c.type,cover:c.cover||'',summary:c.summary||'',status:'published',owner:0,published:c.published||c.updated,updated:c.updated,views:one('select count(*) n from cinema_view where id=?',c.id).n,likes:one('select count(*) n from cinema_like where id=?',c.id).n}))
 const publicPitches=d.projects.filter(publicProject).flatMap(p=>p.pitches.filter(x=>x.chosen).map(x=>({...x,p:p.id,shop:p.owner,by:0})))
 const publicReputation=projects.map(p=>({id:p.id,score:new Set((d.projects.find(x=>x.id===p.id)?.reviews||[]).filter(r=>!r.machine).map(r=>r.by)).size})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score)
 const publicOrders=d.orders.filter(o=>[1,2,3].includes(o.type)&&orderState(o,Date.now())==='active').map(o=>({id:o.id,p:o.p,type:o.type,start:o.start,end:o.end,creative:o.creative,target:o.target,copy:o.copy}))
 const news={newest:projects.slice(-6).reverse().map(p=>p.id),pitches:publicPitches,wealth:[],ambassadors:[],reputation:publicReputation,opportunities:[],ads:publicOrders.filter(o=>o.type===3)}
 return {type:'market',service:origin,shops,projects,cinema:publishedCinema,orders:publicOrders,news,rules,ruleVersion,projectFilters,permissions:{tree:permissionCatalog.tree},promotions:{placements}}
}
function publicMediaAllowed(d,id){
 const item=one('select * from media where id=?',id);if(!item)return false
 return d.projects.some(p=>publicProject(p)&&showcaseUses(p,id))||cinema.view(0,false).some(c=>c.status==='published'&&c.visibility==='public'&&(c.cover===id||c.file===id||c.images?.includes(id)))
}
const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?
 Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value
const binding=a=>digest(encode(stable(Object.fromEntries(Object.entries(a).filter(([k])=>k!=='key')))))
const validKey=key=>typeof key==='string'&&/^[a-zA-Z0-9_-]{12,90}$/.test(key)
const secret=async(s,salt=random())=>salt+':'+(await promisify(scrypt)(s,salt,64)).toString('hex')
const equal=(a,b)=>timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)))
const resetProof=uid=>one('select * from password_reset where uid=?',uid)
const resetAudit=(actor,target,action,result)=>run('insert into auth_audit(uid,grantId,action,detail,at) values(?,NULL,?,?,?)',actor,action,encode({target,result}),Date.now())
function validNewPassword(pw,email){
 const value=str(pw,180)
 check(value.length>=10&&value.toLowerCase()!==email&&value===pw,'新密码至少 10 位，不可等于邮箱或首尾含空格')
 return value
}
function revokeGrant(row,reason){
 const now=Date.now()
 if(run('update token set revokedAt=? where hash=? and revokedAt is null',now,row.hash).changes)
  run("insert into auth_audit(uid,grantId,action,detail,at) values(?,?,'revoke',?,?)",row.uid,row.id,encode({reason}),now)
}
function revokeAccountTokens(uid){
 for(const row of all('select rowid as id,hash,uid from token where uid=? and grantData is not null and revokedAt is null',uid))
  revokeGrant(row,'account-change')
 run('delete from token where uid=? and grantData is null',uid)
 run("update device_auth set status='cancelled' where uid=? and status in ('approved','exchanged')",uid)
}
run('insert or ignore into world values(1,?)',encode(start()))
function tx(fn){
 db.exec('BEGIN IMMEDIATE')
 try{
  const before=one('select json from world').json,d=JSON.parse(before),v=fn(d)
  if(encode(d)!==before){d.rev++;run('update world set json=?',encode(d))}
  db.exec('COMMIT');return v
 }catch(e){db.exec('ROLLBACK');throw e}
}
function add(d,csv){
 const added=[]
 for(const line of str(csv,20000).split(/\r?\n/)){
  if(!line.trim()||/^email,name\s*$/i.test(line))continue
  const [email,name,...extra]=line.split(/[,，]/).map(s=>s.trim())
  check(!extra.length&&/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email)&&email.length<=160,'每行请填写 邮箱,昵称')
  const r=run('insert or ignore into account(email) values(?)',email.toLowerCase())
  if(r.changes){
   const u=newUser(Number(r.lastInsertRowid),str(name||email.split('@')[0],18),week(Date.now()))
   d.people.push(u);added.push(u.name)
  }
 }
 return added
}
const admin=(env.ADMIN_EMAIL||'').trim().toLowerCase()
const initialList=env.INITIAL_MEMBERS_B64 ? Buffer.from(env.INITIAL_MEMBERS_B64,'base64').toString('utf8') : ''
if(!one('select id from account limit 1')){
 if(!admin)throw Error('首次运行请设置 ADMIN_EMAIL 或执行本地启动脚本')
 const created=tx(d=>{
  add(d,admin+','+(env.ADMIN_NAME||'店长'))
  if(initialList)add(d,initialList)
  return d.people.length
 })
 console.log('New team initialized, accounts:',created)
}
if(!one('select id from account where email=?',admin))throw Error('请核对 ADMIN_EMAIL 与已有数据库')
console.log('Accounts on persistent volume:',one('select count(*) as n from account').n)
const lookup=hash=>one('select t.*,a.email,a.secret,a.enabled from token t join account a on t.uid=a.id where hash=? and expires>? and enabled=1 and revokedAt is null and pending=0',hash,Date.now())
function issue(uid,grant=null){
 const key=random()
 run('insert into token(hash,uid,expires,grantData) values(?,?,?,?)',digest(key),uid,Date.now()+(grant?1800000:7*day),grant?encode(grant):null)
 return key
}
const secure=origin.startsWith('https:'),name=secure?'__Host-gm':'gm'
function cookie(res,s){res.setHeader('Set-Cookie',name+'='+s+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(s?604800:0)+(secure?'; Secure':''))}
function send(res,data,code=200,type='application/json'){
 res.writeHead(code,{'Content-Type':type});res.end(type==='application/json'?encode(data):data)
}
const assets={'/grant-form.js':['grant-form.js','text/javascript; charset=utf-8'],'/grant-form.css':['grant-form.css','text/css; charset=utf-8'],'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/device-authorize.js':['device-authorize.js','text/javascript; charset=utf-8'],'/art.js':['art.js','text/javascript'],'/ui.css':['ui.css','text/css'],'/galaxy-mall.zip':['galaxy-mall.zip','application/zip']}
for(const [kind,count] of [['avatars',6],['shops',4]]){
 for(let i=0;i<count;i++){
  const file='assets/'+kind+'/'+i+'.png'
  assets['/'+file]=[file,'image/png']
 }
}
for(let i=0;i<6;i++)assets['/'+i+'.webp']=[i+'.webp','image/webp']
for(const [path,type] of [['round-two.js','text/javascript'],['round-two.css','text/css'],['assets/billboard-frame.png','image/png']])assets['/'+path]=[path,type]
for(const [path,type] of [['cinema-ui.js','text/javascript'],['cinema.css','text/css'],...['scene','building','article','web'].map(n=>['assets/cinema-'+n+'.svg','image/svg+xml'])])assets['/'+path]=[path,type]
const limits=new Map()
function rate(key,max){
 let l=limits.get(key)||{n:0,end:0}
 if(Date.now()>l.end)l={n:0,end:Date.now()+60000}
 limits.set(key,l);check(++l.n<=max,'操作频繁，请稍后再试',429)
}
// Issue #37：旧库惰性迁移——为 people[] 补齐创作者资料默认值。仅首次启动会改变 world（rev+1）。
tx(d=>{migrateCreator(d)})
function tick(){
 const now=Date.now(),ref='W-'+random().slice(0,14)
 tx(d=>game(d,0,now,logger(ref)).settle())
 run("update token set revokedAt=? where pending=1 and revokedAt is null and hash in (select issuedHash from device_auth where status='exchanged' and expires<=?)",now,now)
 run('delete from token where grantData is null and expires<=?',now)
 for(const [k,l] of limits)if(l.end<now)limits.delete(k)
}
function logger(ref){return entry=>run('insert into ledger(ref,src,dest,details) values(?,?,?,?)',ref,entry.from,entry.to,encode(entry))}
function records(uid){
 const a='人:'+uid,b='店:'+uid,c='待结:'+uid
 return all('select * from ledger where src in (?,?,?) or dest in (?,?,?) order by id desc',a,b,c,a,b,c).map(x=>({...JSON.parse(x.details),order:x.ref,id:x.id}))
}
let uploads=0
async function upload(req,res,uid,g,hash){
 const q=new URL(req.url,origin).searchParams,purpose=q.get('purpose')||'general'
 const kind=q.get('kind'),key=q.get('key'),title=str(q.get('title'),60)
 check(['image','video','html'].includes(kind)&&['general','feedback'].includes(purpose)&&validKey(key),'请填写有效的媒体类型、用途、标题和请求号')
 check(purpose!=='feedback'||kind==='image','反馈附件仅支持图片')
 const bytes=Number(req.headers['content-length'])
 check(Number.isSafeInteger(bytes)&&bytes>0&&bytes<=mediaLimits[kind],'文件大小超限或缺少长度',413)
 check(!g||(g.version===1?allows(g,'media','upload',{creating:true}):g.op==='upload'&&g.exact?.bytes===bytes&&g.exact?.kind===kind&&g.exact?.title===title),'委托超出范围',403)
 rate('upload:'+uid,12)
 check(uploads<3,'上传繁忙，请稍后重试',429)
 uploads++
 let file,committed=false
 try{
  const buffer=Buffer.alloc(bytes)
  let size=0
  for await(const part of req){
   check(size+part.length<=bytes,'文件超过声明长度',413)
   part.copy(buffer,size);size+=part.length
  }
  check(size===bytes,'文件长度不匹配')
  const a={op:'upload',title,kind,...(purpose==='general'?{}:{purpose}),bytes,sha:digest(buffer)}
  const mime=kind==='html'?htmlType(buffer):mediaType(buffer)
  check(kind==='html'?mime: mime?.startsWith(kind+'/'),'仅支持 UTF-8 HTML、PNG、JPEG、WebP 图片或含视频轨的 MP4',415)
  const result=tx(()=>{
   const t=lookup(hash)
   check(t&&t.secret,'登录或委托已过期',401)
   const h=digest(binding(a)+(g?hash:'web'))
   const prior=one('select * from receipt where uid=? and k=?',uid,key)
   if(prior){check(prior.hash===h,'同一请求号不可变更参数',409);return JSON.parse(prior.body)}
   if(g){
    if(g.version!==1){check(!t.used&&g.binding===binding(a),'委托已使用或文件与授权不符',403);run('update token set used=? where hash=?',key,hash)}
   }
   const stats=one('select count(*) as n,coalesce(sum(bytes),0) as bytes from media where uid=?',uid)
   check(stats.n<mediaLimits.count&&stats.bytes+bytes<=mediaLimits.library,'个人素材库已满，请清理未引用素材',409)
   const id=random(),created=Date.now()
   file=mediaDir+'/'+id
   writeFileSync(file,buffer,{flag:'wx',mode:0o600,flush:true})
   const duration=kind==='video'?videoDuration(buffer):null
   run('insert into media(id,uid,kind,mime,bytes,title,created,duration,purpose) values(?,?,?,?,?,?,?,?,?)',id,uid,kind,mime,bytes,title,created,duration,purpose)
   const item={id,kind,mime,bytes,title,created,duration,purpose,agent:!!g,key}
   run('insert into receipt values(?,?,?,?)',uid,key,h,encode(item))
   if(g?.version===1)run('insert into auth_audit(uid,grantId,action,detail,at) values(?,(select rowid from token where hash=?),\'mediaUpload\',?,?)',uid,hash,JSON.stringify({key,media:id,bytes,kind}),created)
   return item
  })
  committed=true
  send(res,result)
 }finally{
  uploads--
  if(file&&!committed){try{unlinkSync(file)}catch(e){if(e.code!=='ENOENT')console.error(e)}}
 }
}
function grantHistory(uid,now){
 const current=all('select rowid as id,grantData,expires,used,revokedAt,coalesce((select coins from grant_spend where hash=token.hash),0) as spent from token where uid=? and grantData is not null and pending=0 order by rowid desc',uid)
  .map(row=>{
   const grantData=JSON.parse(row.grantData)
   return {...row,spent:grantData.version===1?row.spent:null,status:row.revokedAt?'revoked':row.expires<=now?'expired':'active',grantData}
  })
 const old=all(`select issue.id,issue.detail,issue.at,
  (select min(at) from auth_audit where uid=issue.uid and grantId=issue.grantId and action='revoke' and at>=issue.at) as revokedAt
  from auth_audit issue where issue.uid=? and issue.action='issue'
  and not exists(select 1 from token where rowid=issue.grantId)
  and (select count(*) from auth_audit where uid=issue.uid and grantId=issue.grantId and action='issue')=1
  order by issue.at desc`,uid).flatMap(row=>{
   const detail=JSON.parse(row.detail)
   const expires=detail.channel==='device-auth'&&Number.isSafeInteger(detail.expires)?detail.expires:null
   if(!row.revokedAt&&!(expires&&expires<=now))return []
   return [{id:-row.id,status:row.revokedAt?'revoked':'expired',expires,spent:null,
    grantData:{scopes:detail.scopes,harness:detail.harness,createdAt:row.at}}]
  })
 return [...current,...old]
}
function resident(uid,d=JSON.parse(one('select json from world').json)){
 return {id:uid,name:d.people.find(person=>person.id===uid)?.name||'居民'}
}
function grantObjects(uid,d){
 return {
  projects:d.projects.filter(p=>p.owner===uid).map(p=>({id:p.id,name:p.name})).concat(
   all('select id,body from project_draft where owner=? and status=?',uid,'draft').map(p=>({id:p.id,name:JSON.parse(p.body).name+'（草稿）'}))),
  cinema:cinema.view(uid,false).filter(c=>c.owner===uid).map(c=>({id:c.id,name:c.title}))
 }
}
function deviceAuthorizePage(res,url,send){
 const code=new URL(url,'https://localhost').searchParams.get('code')||''
 if(!/^[A-Z2-9]{8}$/.test(code))return send(res,'授权链接无效，请回到宿主重新发起。',400,'text/plain; charset=utf-8')
 const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>银河助手安全连接</title><link rel="stylesheet" href="/ui.css"><link rel="stylesheet" href="/grant-form.css"></head><body class="device-authorize"><main class="device-layout"><h1>连接银河助手</h1><form id="login" class="grant-panel" hidden><h2>登录银河Mall</h2><label>邮箱<input id="email" type="email" autocomplete="username" required></label><label>密码<input id="password" type="password" autocomplete="current-password" required></label><button class="grant-primary">登录并返回授权</button> <a href="/">前往银河Mall</a></form><section id="approval" hidden><div class="grant-columns"><div><section class="grant-panel"><h2>授权居民</h2><dl class="grant-facts"><dt>当前账号</dt><dd id="account"></dd><dt>执行环境</dt><dd id="service"></dd><dt>助手</dt><dd id="harness"></dd><dt>请求截止</dt><dd id="expires"></dd></dl><button type="button" id="switch-account">切换账号</button><p id="requested"></p></section><div id="grant-fields"></div></div><aside class="grant-panel grant-summary"><h2>本次授权</h2><p id="summary" aria-live="polite"></p><p id="risk" class="grant-warning" hidden>已选择谨慎权限。请核对发布、下架或支出等操作的授权范围。</p><p>确认后，助手会自动交换、保存并验证凭证。</p><div class="grant-actions"><button id="approve" class="grant-primary">确认授权</button><button id="deny">取消</button></div><p id="approval-error" class="grant-error" role="alert"></p></aside></div></section><p id="message" class="grant-panel" role="status" hidden></p><p id="error" class="grant-error" role="alert"></p></main><script src="/grant-form.js" defer></script><script src="/device-authorize.js" defer></script></body></html>`

 return send(res,html,200,'text/html; charset=utf-8')
}
async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'self' https: http:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
 const path=req.url.split('?')[0],get=req.method==='GET'||req.method==='HEAD'
 if(get&&path==='/favicon.ico'){res.writeHead(204,{'Cache-Control':'public, max-age=86400'});return res.end()}
 if(get&&path==='/authorize')return deviceAuthorizePage(res,req.url,send)
 if(get&&path==='/health'){res.setHeader('X-Galaxy-Version',version);return send(res,{ok:!!one('select id from world'),ready:!pending()})}
 if(pending())return init(req,res,path,send,origin)
 if(get&&Object.hasOwn(assets,path)){
  const [file,type]=assets[path]
  if(type.startsWith('image'))res.setHeader('Cache-Control','private,max-age=3600')
  return send(res,readFileSync(fileAsset(file)),200,type)
 }
 const bearer=req.headers.authorization?.startsWith('Bearer ')
 const raw=path==='/api/media/upload'&&!get
 if(!get){
  check(req.method==='POST'&&req.headers['content-type']?.split(';')[0]===(raw?'application/octet-stream':'application/json'),'请求格式错误',415)
  if(!bearer){const deviceClient=['/api/device/request','/api/device/poll','/api/device/cancel','/api/device/activate'].includes(path);check(req.headers.origin===origin||local&&req.headers.origin==='http://localhost:'+port||deviceClient&&!req.headers.origin,'请求来源不一致，请核对 APP_ORIGIN',403)}
 }
 let a={}
 if(!get&&!raw){
  const chunks=[];let n=0
  for await(const part of req){n+=part.length;check(n<=65536,'请求过大',413);chunks.push(part)}
  try{a=JSON.parse(Buffer.concat(chunks).toString())}catch{check(false,'JSON 格式错误')}
  check(a&&typeof a==='object'&&!Array.isArray(a))
 }
 if(path==='/api/config'&&get)return send(res,{gate:false})
 if(path==='/api/permissions'&&get)return send(res,permissionCatalog)
 if(path==='/api/device/request'&&!get){
  rate('device-request:'+req.socket.remoteAddress,12)
  check(origin.startsWith('https://'),'设备授权只允许 HTTPS')
  check(['DSH','Codex','WorkBuddy','Other'].includes(a.harness),'无效宿主')
  const requested=a.scopes||permissionCatalog.presets.content.map(item=>{const [module,action]=item.split(':');return {module,actions:[action],range:'own'}})
  const credentialTtl=Number(a.credential_ttl_ms??7*day),normalized=normalizeGrant({scopes:requested,harness:a.harness,maxCoins:a.max_coins??null},0)
  check(Number.isSafeInteger(credentialTtl)&&credentialTtl>=60000&&credentialTtl<=30*day,'凭证有效期须为 1 分钟至 30 天')
  const scopes=normalized.scopes
  const prior=bearer?one('select uid,hash from token where hash=? and grantData is not null and pending=0',digest(req.headers.authorization.slice(7))):null
  check(a.account_id==null||Number.isSafeInteger(a.account_id)&&a.account_id>0,'无效账号')
  check(!prior||a.account_id==null||a.account_id===prior.uid,'原授权与指定账号不一致',403)
  check(scopes.length>0,'请选择至少一项权限')
  const device=random(),proof=random(),alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',userCode=Array.from(randomBytes(8),x=>alphabet[x&31]).join('')
  const expires=Date.now()+5*60*1000
  run("insert into device_auth(id,proof,userCode,harness,service,scopes,maxCoins,credentialTtl,expires,status,created,previous,expectedUid,config) values(?,?,?,?,?,?,?,?,?,'pending',?,?,?,?)",digest(device),digest(proof),userCode,a.harness,origin,encode(scopes),normalized.maxCoins,credentialTtl,expires,Date.now(),prior?.hash??null,prior?.uid??a.account_id??null,encode({staged:a.activate===true}))
  return send(res,{device_code:device,client_proof:proof,user_code:userCode,verification_uri:origin+'/authorize?code='+userCode,expires_in:300,interval:2})
 }
 if(path==='/api/device/poll'&&!get){
  rate('device-poll:'+req.socket.remoteAddress,90)
  check(/^[a-f0-9]{64}$/.test(a.device_code||'')&&/^[a-f0-9]{64}$/.test(a.client_proof||''),'授权请求无效',400)
  const row=one('select * from device_auth where id=?',digest(a.device_code))
  check(row&&row.expires>Date.now(),'授权请求已过期或不存在',410)
  if(['denied','cancelled','expired','consumed'].includes(row.status))return send(res,{error:row.status},410)
  check(equalDigest(row.proof,digest(a.client_proof)),'客户端证明不匹配',403)
  if(row.status==='pending')return send(res,{status:'authorization_pending'},202)
  if(row.status==='denied'||row.status==='cancelled'||row.status==='expired')return send(res,{error:row.status},410)
  check(row.status==='approved','授权状态无效',410)
  const config=row.config&&JSON.parse(row.config)
  const grant={...normalizeGrant({scopes:JSON.parse(row.scopes),harness:row.harness,maxCoins:row.maxCoins},row.uid),...config},expires=Date.now()+row.credentialTtl
  const staged=config?.staged===true
  delete grant.staged
  let token,grantId
  db.exec('BEGIN IMMEDIATE')
  try{
   check(one('select status from device_auth where id=?',row.id)?.status==='approved','授权已被使用',410)
   check(one('select 1 from account where id=? and enabled=1 and secret is not null',row.uid),'授权账号不可用',403)
   token=issue(row.uid,grant);run('update token set expires=?,pending=? where hash=?',expires,Number(staged),digest(token))
   grantId=one('select rowid from token where hash=?',digest(token)).rowid
   run("insert into auth_audit(uid,grantId,action,detail,at) values(?,?,'issue',?,?)",row.uid,grantId,encode({scopes:grant.scopes,expires,harness:row.harness,channel:'device-auth'}),Date.now())
   run("update device_auth set status=?,grantId=?,issuedHash=? where id=? and status='approved'",staged?'exchanged':'consumed',grantId,digest(token),row.id)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return send(res,{access_token:token,token_type:'Bearer',expires_at:expires,service:row.service,grant,activation_required:staged,user:resident(row.uid)})
 }
 if(path==='/api/device/activate'&&!get){
  rate('device-activate:'+req.socket.remoteAddress,90)
  check(bearer&&typeof a.device_code==='string'&&typeof a.client_proof==='string','需要连接证明',403)
  return send(res,tx(()=>{
   const row=one('select * from device_auth where id=?',digest(a.device_code))
   check(row&&['exchanged','verified'].includes(row.status)&&equalDigest(row.proof,digest(a.client_proof)),'连接请求不可用',403)
   const token=one('select rowid as id,* from token where rowid=? and hash=? and uid=? and revokedAt is null and expires>?',row.grantId,digest(req.headers.authorization.slice(7)),row.uid,Date.now())
   check(token&&one('select 1 from account where id=? and enabled=1 and secret is not null',row.uid),'新凭证已失效',403)
   if(row.status==='exchanged'){
    check(row.expires>Date.now(),'安全连接请求已过期',410)
    const prior=row.previous&&one('select rowid as id,uid,hash,revokedAt from token where hash=? and uid=?',row.previous,row.uid)
    if(prior){
     check(!one("select 1 from device_auth where previous=? and status='verified'",prior.hash),'此授权已被另一连接替换',409)
     const spent=one('select coins from grant_spend where hash=?',prior.hash)?.coins??0
     if(spent)run('insert into grant_spend(hash,coins) values(?,?)',token.hash,spent)
     revokeGrant(prior,'device-replacement')
    }
    run('update token set pending=0 where hash=?',token.hash)
    run("update device_auth set status='verified' where id=?",row.id)
   }
   return {user:resident(row.uid),grant:JSON.parse(token.grantData),expires:token.expires,service:row.service,spent:one('select coins from grant_spend where hash=?',token.hash)?.coins??0}
  }))
 }
 if(path==='/api/device/cancel'&&!get){
  tx(()=>{
   const row=one('select * from device_auth where id=?',digest(typeof a.device_code==='string'?a.device_code:''))
   if(!row||!equalDigest(row.proof,typeof a.client_proof==='string'?digest(a.client_proof):''))return
   if(['exchanged','consumed'].includes(row.status)&&row.grantId){
    const token=one('select rowid as id,hash,uid from token where rowid=? and uid=? and hash=?',row.grantId,row.uid,row.issuedHash)
    if(token)revokeGrant(token,'device-client-cleanup')
   }
   run("update device_auth set status='cancelled' where id=? and status in ('pending','approved','exchanged','consumed')",row.id)
  })
  return send(res,{ok:true})
 }
 if(path==='/api/password-reset/complete'&&!get){
  check(!bearer,'此操作仅供本人使用',403)
  rate('password-reset-complete',60)
  const email=str(a.email,160).toLowerCase(),code=typeof a.code==='string'?a.code:''
  rate('password-reset-email:'+email,10)
  const acct=one('select * from account where email=? and enabled=1',email)
  const proof=acct&&acct.email!==admin?resetProof(acct.id):null
  const invalid='重置证明无效、已过期或尝试次数过多，请联系管理员'
  if(!proof||proof.expires<=Date.now()||proof.attempts>=5){
   if(acct&&proof)resetAudit(null,acct.id,'passwordResetComplete','rejected')
   check(false,invalid,401)
  }
  if(!/^[a-f0-9]{32}$/.test(code)||!equal(digest(code),proof.proof)){
   run('update password_reset set attempts=attempts+1 where uid=? and proof=?',acct.id,proof.proof)
   resetAudit(null,acct.id,'passwordResetComplete','rejected')
   check(false,invalid,401)
  }
  const pw=validNewPassword(a.password,email),next=await secret(pw)
  tx(()=>{
   const current=resetProof(acct.id),target=one('select * from account where id=? and enabled=1',acct.id)
   // Recheck after asynchronous hashing: a newer issuance or password change invalidates this attempt.
   check(target&&target.email!==admin&&target.secret===acct.secret&&current?.proof===proof.proof&&current.expires>Date.now()&&current.attempts<5,invalid,401)
   run('update account set secret=? where id=?',next,acct.id)
   run('delete from password_reset where uid=?',acct.id)
   revokeAccountTokens(acct.id)
   resetAudit(acct.id,acct.id,'passwordResetComplete','success')
  })
  // No login session is granted by reset. Sign in with the new password separately.
  return send(res,{ok:true})
 }
 if(path==='/api/login'&&!get&&!bearer){
  rate('logins',90)
  const email=str(a.email,160).toLowerCase(),pw=str(a.password,180)
  rate('login:'+email,12)
  const acct=one('select * from account where email=? and enabled=1',email)
  const valid=acct?.secret?equal(await secret(pw,acct.secret.split(':')[0]),acct.secret):equal(pw,email)
  check(acct&&valid&&(acct.secret||!resetProof(acct.id)),'账号或密码有误',401)
  check(one('select id from account where id=? and enabled=1 and secret is ?',acct.id,acct.secret),'账号已变更',401)
  cookie(res,issue(acct.id));return send(res,{reset:!acct.secret})
 }
 const hash=digest(bearer?req.headers.authorization.slice(7):req.headers.cookie?.split('; ').find(k=>k.startsWith(name+'='))?.slice(name.length+1)||'')
 const t=lookup(hash)
 if(get&&path==='/api/public/market'&&!bearer)return send(res,publicMarket(JSON.parse(one('select json from world').json)))
 const profileMatch=get&&!bearer?/^\/api\/public\/profile\/(\d+)$/.exec(path):null
 if(profileMatch){
  // Issue #37：游客公开读取创作者资料。白名单投影；未公开返回 {creator:null}，不含任何内容。
  const u=JSON.parse(one('select json from world').json).people.find(x=>x.id===+profileMatch[1])
  check(u,'居民不存在',404)
  return send(res,{id:u.id,name:u.name,face:u.face,xp:u.xp,shop:u.shop?{name:u.shop.name,tag:u.shop.tag,pos:u.shop.pos,mark:u.shop.mark}:null,creator:publicCreator(u)})
 }
 const publicMatch=get&&/^\/api\/public\/(cinema|project|shop)\/([a-f0-9-]+|\d+)$/.exec(path)
 if(publicMatch&&!bearer&&!t)return send(res,publicShare(JSON.parse(one('select json from world').json),publicMatch[1],publicMatch[2]))
 if(publicMatch&&!bearer&&t){
  check(t.secret,'请先修改初始密码',403)
  return send(res,publicShare(JSON.parse(one('select json from world').json),publicMatch[1],publicMatch[2],true))
 }
 if(get&&path.startsWith('/media/')&&!bearer&&(!t||!t.secret)){
  const id=path.slice(7),item=/^[a-f0-9]{64}$/.test(id)?one('select * from media where id=?',id):null
  const d=JSON.parse(one('select json from world').json)
  if(item&&publicMediaAllowed(d,id)){
   if(item.kind==='html')res.setHeader('Content-Security-Policy',"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'")
   return streamMedia(req,res,mediaDir+'/'+id,item)
  }
  check(false,'素材不可访问',404)
 }
 check(t&&!!t.grantData===!!bearer,'请重新登录',401)
 const uid=t.uid,isAdmin=!bearer&&t.email===admin,g=bearer?JSON.parse(t.grantData):null
 if(path==='/api/connection'&&get){
  check(bearer&&t.secret,'需要有效的 Agent 凭证',403)
  return send(res,{user:resident(uid),grant:g.version===1?g:{op:g.op},expires:t.expires,service:origin,spent:one('select coins from grant_spend where hash=?',hash)?.coins??0})
 }
 if(['/api/device/info','/api/device/approve','/api/device/deny'].includes(path)&&!get){
  check(!bearer,'请用本人浏览器会话确认',401)
  check(t.secret,'请先在银河Mall完成账号初始化',403)
  rate(path+':'+uid,path.endsWith('/info')?60:20)
  const code=str(a.user_code,8).toUpperCase(),row=one('select * from device_auth where userCode=?',code)
  check(row,'请求不存在，请从助手重新发起',410)
  check((row.uid??row.expectedUid)==null||(row.uid??row.expectedUid)===uid,'请切换到发起连接的银河居民账号',403)
  if(path.endsWith('/info')){
   const status=row.expires<=Date.now()&&['pending','approved','exchanged'].includes(row.status)?'expired':row.status
   const data=JSON.parse(one('select json from world').json)
   const prior=row.previous&&one('select grantData,hash from token where hash=? and uid=?',row.previous,uid)
   return send(res,{status,user:resident(uid,data),harness:row.harness,service:row.service,scopes:JSON.parse(row.scopes),expires:row.expires,
    previous:prior?JSON.parse(prior.grantData):null,spent:prior?one('select coins from grant_spend where hash=?',prior.hash)?.coins??0:0,
    objects:grantObjects(uid,data)})
  }
  check(row.expires>Date.now()&&row.status==='pending','请求已取消或过期，请重新发起',410)
  tx(d=>{
   check(one("select 1 from device_auth where id=? and status='pending' and expires>?",row.id,Date.now()),'请求已取消或过期',410)
   if(path.endsWith('/deny')){
    run("update device_auth set status='denied',uid=? where id=?",uid,row.id)
    return
   }
   check(a.confirm===true,'需要明确确认授权')
   const input=a.config
   const staged=JSON.parse(row.config||'{}').staged===true
   check(lookup(hash)?.uid===uid,'请重新登录',401)
   if(input||staged)check(a.account_id===uid,'浏览器账号已变化，请重新核对授权居民',403)
   check(!staged||input&&typeof input==='object','请提交已确认的授权配置')
   const grant=normalizeGrant({scopes:input?.scopes??JSON.parse(row.scopes),harness:row.harness,maxCoins:input?input.maxCoins:row.maxCoins??0},uid)
   const ttl=input?.ttlMs??row.credentialTtl
   const choice=input?.durationChoice??null
   check(Number.isSafeInteger(ttl)&&ttl>=60000&&ttl<=30*day,'凭证有效期须为 1 分钟至 30 天')
   if(input){
    check(Array.isArray(input.scopes)&&Number.isSafeInteger(input.maxCoins)&&Number.isSafeInteger(input.ttlMs),'请填写完整的权限、有效期和累计额度')
    check(choice==='custom'||['1','24','168','720'].includes(choice)&&Number(choice)*3600000===ttl,'无效有效期选项')
    check(!grant.maxCoins||grant.scopes.some(scope=>scope.actions.some(action=>permissionCatalog.spending.includes(scope.module+':'+action))),'累计额度需要支出权限')
    check(grant.risk!=='cautious'||input.confirmCautious===true,'需要确认谨慎权限')
   }else check(!row.previous&&grant.risk!=='cautious','请刷新授权页并确认完整配置')
   const objects=grantObjects(uid,d),selected={}
   for(const scope of grant.scopes){
    if(scope.range==='own')continue
    check(!scope.actions.includes('create')&&objects[scope.module],'请使用本人范围授权此操作',403)
    const available=objects[scope.module]
    check(scope.ids.every(id=>available.some(item=>item.id===id)),'对象无效或不属于当前居民',403)
    selected[scope.module]=available.filter(item=>scope.ids.includes(item.id)||(selected[scope.module]||[]).some(old=>old.id===item.id))
   }
   const config={durationChoice:choice,ttlMs:ttl,objects:selected,staged}
   check(!row.previous||config.staged,'替换连接须完成安全存储验证')
   run("update device_auth set status='approved',uid=?,scopes=?,maxCoins=?,credentialTtl=?,config=? where id=?",uid,encode(grant.scopes),grant.maxCoins,ttl,encode(config),row.id)
   run("insert into auth_audit(uid,grantId,action,detail,at) values(?,NULL,'deviceApprove',?,?)",uid,encode({harness:row.harness,scopes:grant.scopes,service:row.service}),Date.now())
  })
  return send(res,{ok:true})
 }
 if(publicMatch&&bearer){
  const d=JSON.parse(one('select json from world').json),type=publicMatch[1],id=publicMatch[2],owner=type==='cinema'?cinema.get(id)?.owner:type==='project'?d.projects.find(p=>p.id===Number(id))?.owner:type==='shop'?Number(id):null
  const allowed=type!=='shop'&&g?.version===1&&g.scopes.some(s=>s.module===(type==='cinema'?'cinema':'projects')&&s.actions.includes('read')&&(s.range==='own'?owner===uid:s.ids.includes(type==='cinema'?id:Number(id))))
  check(allowed,'委托未包含此公开对象的读取范围',403)
  return send(res,publicShare(d,type,id,true))
 }
 if(g?.op==='ledger'){
  check(t.email===admin&&get&&path==='/api/ledger','仅可读取运营流水',403)
  const q=new URL(req.url,origin).searchParams
  const before=Number(q.get('before')??Number.MAX_SAFE_INTEGER)
  check(Number.isSafeInteger(before)&&before>0,'无效流水游标')
  const rows=all('select * from ledger where id < ? order by id desc limit 101',before)
  const entries=rows.slice(0,100).map(x=>({...JSON.parse(x.details),order:x.ref,id:x.id}))
  return send(res,{entries,next:rows.length>100?entries.at(-1).id:null})
 }
 if(!bearer&&!get&&path==='/api/logout'){run('delete from token where hash=?',hash);cookie(res,'');return send(res,{})}
 if(!bearer&&!get&&path==='/api/password'){
  rate('change:'+uid,8)
  const pw=validNewPassword(a.password,t.email)
  check(t.secret||!resetProof(uid),'请通过重置证明设置新密码',403)
  if(t.secret)check(equal(t.secret,await secret(str(a.old,180),t.secret.split(':')[0])),'原密码不正确')
  const next=await secret(pw)
  const token=tx(()=>{
   check(lookup(hash)?.secret===t.secret&&(t.secret||!resetProof(uid)),'登录已过期',401)
   run('update account set secret=? where id=?',next,uid)
   run('delete from password_reset where uid=?',uid)
   revokeAccountTokens(uid);return issue(uid)
  })
  cookie(res,token);return send(res,{})
 }
 if(!t.secret){if(get&&path==='/api/state')return send(res,{reset:true});check(false,'请先修改初始密码',403)}
 if(path==='/api/admin/password-reset'&&!get){
  check(isAdmin,'仅管理员本人可重置普通成员密码',403)
  rate('password-reset-issue:'+uid,12)
  check(Number.isSafeInteger(a.id)&&a.id>0,'无效账号')
  const target=one('select id,email,enabled,secret from account where id=?',a.id)
  if(!target||target.id===uid||target.email===admin||!target.enabled){
   resetAudit(uid,a.id,'passwordResetIssue','rejected')
   check(false,'仅可重置已启用的普通成员账号',403)
  }
  const code=randomBytes(16).toString('hex'),expires=Date.now()+15*60000
  tx(()=>{
   run('insert into password_reset(uid,proof,expires,attempts,issuer) values(?,?,?,0,?) on conflict(uid) do update set proof=excluded.proof,expires=excluded.expires,attempts=0,issuer=excluded.issuer',target.id,digest(code),expires,uid)
   // An unactivated account must not retain its email-only first-login session after issuance.
   if(!target.secret)revokeAccountTokens(target.id)
   resetAudit(uid,target.id,'passwordResetIssue','success')
  })
  return send(res,{email:target.email,code,expires})
 }
 if(raw)return upload(req,res,uid,g,hash)
 if(get&&path==='/api/project-drafts'){
  check(!g||g.version===1&&g.scopes.some(s=>s.module==='projects'&&s.actions.some(a=>['read','create','edit'].includes(a)))||g.op==='read'||g.op==='publish','委托未包含项目草稿读取',403)
  const rows=all('select id,owner,status,rev,body,projectId,created,updated,source from project_draft where owner=? order by updated desc',uid)
  const items=rows.filter(row=>!g||g.version!==1||g.scopes.some(s=>s.module==='projects'&&s.actions.some(a=>['read','edit','publish'].includes(a))&&(s.range==='own'||s.ids.includes(row.id)||row.projectId!=null&&s.ids.includes(row.projectId))))
  return send(res,{items:items.map(row=>({...row,body:JSON.parse(row.body),url:origin+'/#live/project-draft/'+row.id}))})
 }
 if(get&&path.startsWith('/api/project-drafts/')){
  const id=path.slice('/api/project-drafts/'.length),row=one('select * from project_draft where id=? and owner=?',id,uid)
  check(row,'草稿不存在或无权访问',404)
  check(!g||g.version===1&&g.scopes.some(s=>s.module==='projects'&&s.actions.some(a=>['read','edit','publish'].includes(a))&&(s.range==='own'||s.ids.includes(row.id)||row.projectId!=null&&s.ids.includes(row.projectId)))||g.op==='read'||g.op==='publish','委托未包含项目草稿读取',403)
  return send(res,{...row,body:JSON.parse(row.body),url:origin+'/#live/project-draft/'+row.id})
 }
 if(get&&path==='/api/drafts'){
  const can=(module,...actions)=>!g||g.version===1&&g.scopes.some(s=>s.module===module&&actions.some(x=>s.actions.includes(x))&&s.range==='own')
  check(!g||g.version===1,'此旧式凭证不能查询草稿箱',403)
  const projects=can('projects','read','edit','create','publish')?all("select id,owner,status,rev,body,created,updated,source from project_draft where owner=? and status='draft'",uid).map(r=>({...r,type:'project',title:JSON.parse(r.body).name||'未命名项目草稿',cover:JSON.parse(r.body).showcase?.cover||null,editUrl:origin+'/#live/project-draft/'+r.id,previewUrl:origin+'/#live/project-draft/'+r.id})):[]
  const cinemaRows=can('cinema','read','edit','create','publish')?all("select id,body,owner from cinema where owner=?",uid).map(r=>JSON.parse(r.body)).filter(c=>c.status==='draft').map(c=>({...c,type:'cinema',title:c.title||'未命名影院草稿',editUrl:origin+'/#live/cinema-edit/'+c.id,previewUrl:origin+'/#live/cinema/'+c.id,source:one('select agent from cinema_audit where content=? order by at asc limit 1',c.id)?.agent?'Agent':'本人'})):[]
  const items=[...projects,...cinemaRows].sort((a,b)=>(b.updated||0)-(a.updated||0))
  return send(res,{items})
 }
 if(path==='/api/drafts/delete'&&!get){
  check(!g||g.version===1,'此旧式凭证不能删除草稿',403)
  check(['project','cinema'].includes(a.type)&&typeof a.id==='string'&&validKey(a.key),'无效草稿删除请求')
  if(g)check(a.type==='project'?allows(g,'projects','edit',{id:a.id,owner:uid}):allows(g,'cinema','edit',{id:a.id,owner:uid}),'委托未包含草稿编辑权限',403)
  const id=a.id
  if(a.type==='project'){
   const row=one("select id from project_draft where id=? and owner=? and status='draft'",id,uid);check(row,'草稿不存在或不可删除',404)
   run('delete from project_draft_history where draftId=?',id);run('delete from project_draft where id=? and owner=?',id,uid)
  }else{
   const row=one("select body from cinema where id=? and owner=?",id,uid),body=row&&JSON.parse(row.body);check(body?.status==='draft','草稿不存在或不可删除',404)
   run('delete from cinema_audit where content=?',id);run('delete from cinema_like where id=?',id);run('delete from cinema_view where id=?',id);run('delete from cinema where id=? and owner=?',id,uid)
  }
  return send(res,{id,type:a.type,deleted:true,mediaPreserved:true})
 }
 if(get&&path==='/api/feedback'){
  check(!g||g.version===1&&g.scopes.some(s=>s.module==='feedback'&&s.actions.includes('read')),'委托未包含反馈查询',403)
  const rows=all(isAdmin?'select * from feedback_item order by created desc':'select * from feedback_item where uid=? order by created desc',...(isAdmin?[]:[uid]))
  return send(res,{items:rows.map(item=>({...item,source:item.source??(one("select 1 from auth_audit where uid=? and action='feedbackSubmit' and json_extract(detail,'$.feedback')=?",item.uid,item.id)?'agent':null),internalNote:isAdmin?item.internalNote:undefined,attachments:all('select m.id,m.kind,m.title,m.mime,m.bytes,m.created from feedback_media f join media m on m.id=f.mediaId where f.feedbackId=?',item.id)}))})
 }
 if(path==='/api/feedback'&&!get){
  check(!Object.hasOwn(a,'uid'),'反馈提交人由认证账号确定',400)
  if(g)check(g.version===1&&allows(g,'feedback','submit',{creating:true}),'委托未包含反馈提交',403)
  const category=a.category,text=str(a.text,3000),pageName=str(a.page||'',300,false),objectType=str(a.objectType||'',40,false),objectId=str(a.objectId||'',100,false)
  check(['问题反馈','体验优化','功能建议'].includes(category),'请选择反馈类型')
  check(text.trim().length>0,'请填写反馈内容')
  check(Array.isArray(a.attachments||[])&&(a.attachments||[]).length<=5,'最多添加 5 张图片')
  const attachments=[...new Set(a.attachments||[])]
  check(attachments.length===(a.attachments||[]).length,'反馈图片不能重复')
  check(validKey(a.key),'需要唯一请求号')
  const h=digest(encode(g?.binding?stable(a):a)+(bearer?hash:'web'))
  const prior=one('select * from receipt where uid=? and k=?',uid,a.key)
  if(prior){check(prior.hash===h,'同一请求号不可变更参数',409);return send(res,JSON.parse(prior.body))}
  const id=randomUUID(),now=Date.now(),source=bearer?'agent':'web',harness=g?.harness??null
  db.exec('BEGIN IMMEDIATE')
  try{
   const receipt=one('select * from receipt where uid=? and k=?',uid,a.key)
   if(receipt){check(receipt.hash===h,'同一请求号不可变更参数',409);db.exec('COMMIT');return send(res,JSON.parse(receipt.body))}
   for(const mediaId of attachments){const media=ownMedia(uid,mediaId);check(media&&media.kind==='image'&&media.purpose==='feedback','反馈图片不存在或用途不符',403)}
   run('insert into feedback_item(id,uid,category,text,page,objectType,objectId,status,created,updated,source,harness) values(?,?,?,?,?,?,?,\'待处理\',?,?,?,?)',id,uid,category,text,pageName,objectType||null,objectId||null,now,now,source,harness)
   for(const mediaId of attachments)run('insert into feedback_media(feedbackId,mediaId) values(?,?)',id,mediaId)
   const out={id,uid,category,text,page:pageName,objectType:objectType||null,objectId:objectId||null,status:'待处理',publicNote:'',created:now,updated:now,attachments,source,harness}
   run('insert into receipt values(?,?,?,?)',uid,a.key,h,encode(out))
   if(g?.version===1)run("insert into auth_audit(uid,grantId,action,detail,at) values(?,(select rowid from token where hash=?),'feedbackSubmit',?,?)",uid,hash,JSON.stringify({key:a.key,feedback:id,attachments:attachments.length}),now)
   db.exec('COMMIT');return send(res,out)
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 const feedbackMatch=!get&&/^\/api\/feedback\/([a-f0-9-]+)$/.exec(path)
 if(feedbackMatch){
  check(isAdmin,'仅管理员可处理反馈',403)
  check(!Object.hasOwn(a,'uid'),'处理反馈时不可更改提交人',400)
  const item=one('select * from feedback_item where id=?',feedbackMatch[1]);check(item,'反馈不存在',404)
  check(['待处理','处理中','已完成','暂不处理'].includes(a.status),'无效处理状态')
  const publicNote=a.publicNote===undefined?item.publicNote:str(a.publicNote,2000,false)
  const internalNote=a.internalNote===undefined?item.internalNote:str(a.internalNote,4000,false)
  const now=Date.now()
  run('update feedback_item set status=?,publicNote=?,internalNote=?,updated=? where id=?',a.status,publicNote,internalNote,now,item.id)
  return send(res,{id:item.id,status:a.status,publicNote,internalNote,updated:now})
 }
 if(get&&path.startsWith('/media/')){
  const id=path.slice(7)
  const item=/^[a-f0-9]{64}$/.test(id)?one('select * from media where id=?',id):null
  const mediaGrantAllowed=mediaItem=>!g||g.version!==1||g.scopes.some(s=>s.module==='media'&&s.actions.includes('read')&&(s.range==='own'?mediaItem.uid===uid:s.ids.includes(mediaItem.id)))
  const cinemaGrantAllowed=c=>!g||g.version!==1?true:g.scopes.some(s=>s.module==='cinema'&&s.actions.includes('read')&&(s.range==='own'?c.owner===uid:s.ids.includes(c.id)))
  check(item&&(item.purpose==='feedback'?isAdmin||item.uid===uid&&(!g||allows(g,'feedback','read',{owner:uid})):canStream(JSON.parse(one('select json from world').json),uid,item,Date.now())&&mediaGrantAllowed(item)||cinema.canStream(uid,id,isAdmin,cinemaGrantAllowed)),'素材不可访问',404)
  if(item.kind==='html')res.setHeader('Content-Security-Policy',"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'")
  return streamMedia(req,res,mediaDir+'/'+id,item)
 }
 tick()
 let removed
 const result=tx(d=>{
  const now=Date.now(),x=game(d,uid,now,logger(a.key||''),bearer,id=>ownMedia(uid,id))
  const promotions={placements:placements.map(slot=>{
   const queueEnd=d.orders.filter(o=>o.type===slot.id).reduce((end,o)=>Math.max(end,o.end),0)
   return {...slot,orderable:slot.orderable!==false,queueEnd,next:Math.max(now,queueEnd)}
  }),mediaLimits,showcaseLimits}
  if(get&&path==='/api/media'){
   check(!g||(g.version===1?g.scopes.some(s=>s.module==='media'&&s.actions.some(a=>['read','upload'].includes(a))):['read','upload','mediaDelete','showcase','publish','ad'].includes(g.op)),'委托未包含素材读取',403)
   const items=mediaList(uid).filter(item=>!g||g.version!==1||g.scopes.some(s=>s.module==='media'&&s.actions.includes('read')&&(s.range==='own'||s.ids.includes(item.id))))
   return {items,limits:mediaLimits}
  }
  if(get&&path==='/api/ads'){
   check(!g||allows(g,'ads','read',{owner:uid})||['read','ad','cancel'].includes(g.op),'委托未包含广告查询',403)
   return {...promotions,orders:d.orders.filter(o=>o.owner===uid).map(o=>({...o,status:orderState(o,now),route:o.type===4?'#live/cinema/'+o.cid:placement(o.type)?.route}))}
  }
  if(get&&path==='/api/news')return x.news(!g||g.op==='read')
  if(get&&path==='/api/opportunities'){
   const scopes=g?.version===1?g.scopes.filter(s=>s.module==='projects'&&s.actions.includes('read')):[]
   check(!g || (g.version===1 ? scopes.length>0 : g.op==='read'),'委托未包含项目查询权限',403)
   const visible=d.projects.filter(p=>!g||g.version!==1||scopes.some(s=>s.range==='own'?p.owner===uid:s.ids.includes(p.id)))
   return {items:visible.flatMap(p=>p.leads.filter(item=>item.by===uid||p.owner===uid).map(item=>({...item,p:p.id}))).sort((a,b)=>(b.time||0)-(a.time||0))}
  }
  if(get&&path==='/api/cinema'){
   check(!g||(g.version===1?g.scopes.some(s=>s.module==='cinema'&&s.actions.some(a=>['read','create','edit'].includes(a))):g.op==='read'||g.op?.startsWith('cinema')),'委托未包含影院查询',403)
   const items=cinema.view(uid,isAdmin).filter(item=>!g||g.version!==1||g.scopes.some(s=>s.module==='cinema'&&s.actions.some(a=>['read','edit','publish','withdraw','like','promote','cancel'].includes(a))&&(s.range==='own'?item.owner===uid:s.ids.includes(item.id))))
   return {items,orders:d.orders.filter(o=>o.type===4&&o.owner===uid)}
  }
  if(!get&&path==='/api/cinema/preview'){
   check(!g||allows(g,'cinema','promote',{id:a.cid,owner:cinema.get(a.cid)?.owner})||g.op==='read'||g.op==='cinemaPromote','委托未包含推广预览',403)
   return cinema.quote(a,uid,d,now)
  }
  if(!get&&path==='/api/ads/preview'){
   check(!g||allows(g,'ads','promote',{owner:uid})||g.op==='read'||g.op==='ad','委托未包含广告预览',403)
   const quote=x.adQuote(a)
   const {p,rev,type,creative,target,useBudget}=quote
   const params=new URLSearchParams({draft:encode({p,rev,type,creative,target,useBudget})})
   return {...quote,at:now,reviewUrl:origin+'/#live/ad?'+params}
  }
  if(get&&path==='/api/state'){
   check(!g||g.version!==1||g.scopes.some(s=>s.actions.includes('read')),'委托未包含查询权限',403)
  const v={...x.view(),promotions,version,service:origin,cinemaConfig:{naturalSlots:cinemaNaturalSlots},cinema:cinema.view(uid,isAdmin),permissions:permissionCatalog}
   if(bearer){
    if(g.version===1){
     const permits=(module,...actions)=>g.scopes.some(s=>s.module===module&&actions.some(a=>s.actions.includes(a)))
     const projectScopes=g.scopes.filter(s=>s.module==='projects'&&s.actions.some(a=>['read','create','edit','publish'].includes(a)))
     const cinemaScopes=g.scopes.filter(s=>s.module==='cinema'&&s.actions.some(a=>['read','create','edit','publish'].includes(a)))
     const allowed=(scopes,id,owner)=>scopes.some(s=>s.range==='own'?owner===uid:s.ids.includes(id))
     v.projects=projectScopes.length?v.projects.filter(p=>allowed(projectScopes,p.id,p.owner)):[]
     const visibleOwnerIds=new Set(v.projects.map(p=>p.owner).concat(uid))
     v.people=v.people.filter(p=>visibleOwnerIds.has(p.id))
     v.cinema=cinemaScopes.length?v.cinema.filter(c=>allowed(cinemaScopes,c.id,c.owner)):[]
     if(!permits('ads','read'))delete v.promotions
     if(!permits('economy','read')){delete v.invest;delete v.self.coins;delete v.self.cash}
     if(!projectScopes.length)delete v.news
    }
    return {...v,grant:g,used:!!t.used,expires:t.expires}
   }
   const grants=grantHistory(uid,now)
   return {...v,log:records(uid),grants,admin:isAdmin,accounts:isAdmin?all('select id,email,enabled,secret is not null as active from account'):[],debts:isAdmin?d.debts:undefined}
  }
  if(get&&path==='/api/rules'){
   const {rules,ruleVersion,issued,projectFilters}=x.view();return {rules,ruleVersion,issued,projectFilters,...promotions,url:origin+'/#rules'}
  }
  check(!get,'没有此接口',404)
  if(!bearer&&path==='/api/revoke'){
   const row=one('select rowid as id,hash,uid from token where uid=? and rowid=? and grantData is not null',uid,+a.id)
   if(row)revokeGrant(row,'user')
   return {}
  }
  if(isAdmin&&path==='/api/users'){
   if(a.csv)return {added:add(d,a.csv)}
   check(+a.id!==uid&&typeof a.enabled==='boolean','不能停用自己')
   run('update account set enabled=? where id=?',+a.enabled,+a.id)
   run('update password_reset set expires=0 where uid=?',+a.id)
   revokeAccountTokens(+a.id);return {}
  }
  check(path==='/api/action','无效接口',404)
  const key=a.key
  check(validKey(key),'需要唯一请求号')
  const h=digest(encode(g?.binding?stable(a):a)+(bearer?hash:'web'))
  const prior=one('select * from receipt where uid=? and k=?',uid,key)
  if(prior){check(prior.hash===h,'同一请求号不可变更参数',409);return JSON.parse(prior.body)}
  if(g){
   if(g.version===1){
    const permission=grantAction(a)
    check(permission,'此操作未开放给多权限 Agent 凭证',403)
    const {module,action}=permission
    const id=a.op==='cinemaCancel'?d.orders.find(order=>order.type===4&&order.id===a.id&&order.owner===uid)?.cid:a.id??a.p??a.cid,owner=a.op?.startsWith('projectDraft')?(id==null?undefined:one('select owner from project_draft where id=?',id)?.owner):module==='cinema'?cinema.get(id)?.owner:module==='projects'?d.projects.find(p=>p.id===id)?.owner:uid
    check(allows(g,module,action,{id,owner,creating:!id&&['create','publish'].includes(action)}),'委托超出范围',403)
   }else{
    check(!t.used&&(g.binding?g.binding===binding(a):a.op===g.op&&g.op!=='read'&&(a.p??null)===g.p&&(!g.p||a.rev===g.rev)&&!a.showcase?.images?.length&&!a.showcase?.videos?.length&&!a.showcase?.cover&&
     (g.op!=='support'||a.v===g.v&&a.stage===g.stage)),'委托已使用或超出范围',403)
    run('update token set used=? where hash=?',key,hash)
   }
  }
  const amount=g?.version===1?(a.op==='support'?Number(a.v):a.op==='ad'?Number(x.adQuote(a,true).n)/100:a.op==='cinemaPromote'?Number(a.quote?.n)/100:0):0
  if(g?.version===1&&amount>0&&g.maxCoins!==null){
   const spent=one('select coins from grant_spend where hash=?',hash)?.coins??0
   check(spent+amount<=g.maxCoins,'已达到此凭证累计金额上限',403)
  }
  rate('actions:'+uid,100)
  let out
  if(a.op==='projectDraftSave'){
   let current=a.id?one('select * from project_draft where id=?',a.id):null
   check(!a.id||current?.owner===uid,'仅可编辑本人草稿',403)
   check(!current||current.status==='draft','已发布草稿不能修改',409)
   check(!current||a.rev===current.rev,'项目草稿已变化，请刷新',409)
   check(a.data&&typeof a.data==='object'&&!Array.isArray(a.data),'请提供项目字段')
   const probe=structuredClone(d),px=game(probe,uid,now,()=>{},bearer,id=>ownMedia(uid,id))
   px.write('publish',{...a.data,op:'publish'},key)
   const id=current?.id??randomUUID(),rev=(current?.rev??0)+1,at=now
   run('insert into project_draft(id,owner,status,rev,body,projectId,created,updated,source) values(?,?,?,?,?,NULL,?,?,?) on conflict(id) do update set rev=excluded.rev,body=excluded.body,updated=excluded.updated',id,uid,'draft',rev,encode(a.data),current?.created??at,at,current?.source||(g?'Agent':'本人'))
   run('insert into project_draft_history(draftId,rev,uid,body,at) values(?,?,?,?,?)',id,rev,uid,encode(a.data),at)
   out={id,owner:uid,status:'draft',rev,body:a.data,created:current?.created??at,updated:at,source:current?.source||(g?'Agent':'本人'),url:origin+'/#live/project-draft/'+id}
  }else if(a.op==='projectDraftPublish'){
   const current=one('select * from project_draft where id=? and owner=?',a.id,uid)
   check(current,'草稿不存在或无权发布',404)
   check(current.status==='draft'&&current.rev===a.rev,'草稿已变化或已发布',409)
   const saved=JSON.parse(current.body),published=x.write('publish',{...saved,op:'publish'},key)
   run("update project_draft set status='published',projectId=?,updated=? where id=? and owner=? and rev=?",published.p,now,a.id,uid,a.rev)
   out={...published,id:a.id,status:'published',url:origin+'/#live/project/'+published.p}
  }else if(['cinemaSave','cinemaWithdraw','cinemaModerate','cinemaLike','cinemaView','cinemaPromote','cinemaCancel'].includes(a.op)){
   out=['cinemaPromote','cinemaCancel'].includes(a.op)?cinema.promote(a,uid,d,now,key,!!g):cinema.write(a,uid,isAdmin,!!g,d,now)
   d.cinemaRev=(d.cinemaRev||0)+1
  }else if(a.op==='mediaDelete'){
   check(ownMedia(uid,a.id),'素材不存在或无权操作',403)
   check(!mediaUses(d,a.id),'该素材仍被项目或广告订单引用，请先移除引用',409)
   run('delete from media where id=? and uid=?',a.id,uid)
   removed=a.id;out={id:a.id,deleted:true}
  }else out=x.write(a.op,a,key)
  const r={...out,key,uid,agent:!!g,at:now,op:a.op}
  if(g?.version===1&&amount>0)run('insert into grant_spend(hash,coins) values(?,?) on conflict(hash) do update set coins=coins+excluded.coins',hash,amount)
  if(g?.version===1)run('insert into auth_audit(uid,grantId,action,detail,at) values(?,(select rowid from token where hash=?),?,?,?)',uid,hash,a.op,JSON.stringify({key,object:a.id??a.p??a.cid??null,ok:true}),now)
  run('insert into receipt values(?,?,?,?)',uid,key,h,encode(r))
  return r
 })
 if(removed){try{unlinkSync(mediaDir+'/'+removed)}catch(e){if(e.code!=='ENOENT')console.error(e)}}
 send(res,result)
}
setInterval(tick,60000).unref()
createServer((req,res)=>handler(req,res).catch(e=>{
 if(!e.status)console.error(e)
 if(!res.headersSent)send(res,{error:e.status?e.message:'服务异常，请保留原请求并联系管理员'},e.status||500)
})).listen(port,host,()=>console.log('银河Mall · '+origin))
