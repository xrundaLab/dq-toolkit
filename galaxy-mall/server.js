import {pending,init,fileAsset} from './assets-loader.js'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {mkdirSync,readFileSync} from 'node:fs'
import {game,start,newUser,week,day,check,str} from './game.js'
const env=process.env,port=+(env.PORT||3000),host=env.HOST||'127.0.0.1',folder=env.DATA_DIR||'./data'
const local=['127.0.0.1','localhost'].includes(host)
const origin=env.APP_ORIGIN||'http://127.0.0.1:'+port
if(!local&&!origin.startsWith('https://'))throw Error('请配置 HTTPS APP_ORIGIN')
if(new URL(origin).origin!==origin)throw Error('APP_ORIGIN 请勿带路径或尾斜线')
process.umask(0o077)
mkdirSync(folder,{recursive:true})
const db=new DatabaseSync(folder+'/mall.sqlite')
db.exec(`
 PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;
 CREATE TABLE IF NOT EXISTS account(id INTEGER PRIMARY KEY,email TEXT UNIQUE,secret TEXT,enabled INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS token(hash TEXT PRIMARY KEY,uid INTEGER,expires INTEGER,grantData TEXT,used TEXT);
 CREATE TABLE IF NOT EXISTS world(id INTEGER PRIMARY KEY, json TEXT);
 CREATE TABLE IF NOT EXISTS receipt(uid INTEGER,k TEXT,hash TEXT,body TEXT,PRIMARY KEY(uid,k));
 CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY,ref TEXT,src TEXT,dest TEXT,details TEXT);
 CREATE INDEX IF NOT EXISTS bySource ON ledger(src);
 CREATE INDEX IF NOT EXISTS byDest ON ledger(dest);
`)
const run=(sql,...a)=>db.prepare(sql).run(...a),one=(sql,...a)=>db.prepare(sql).get(...a),all=(sql,...a)=>db.prepare(sql).all(...a)
const encode=JSON.stringify,random=()=>randomBytes(32).toString('hex'),digest=s=>createHash('sha256').update(s).digest('hex')
const secret=async(s,salt=random())=>salt+':'+(await promisify(scrypt)(s,salt,64)).toString('hex')
const equal=(a,b)=>timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)))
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
const lookup=hash=>one('select t.*,a.email,a.secret,a.enabled from token t join account a on t.uid=a.id where hash=? and expires>? and enabled=1',hash,Date.now())
function issue(uid,grant=null){
 const key=random()
 run('insert into token values(?,?,?,?,NULL)',digest(key),uid,Date.now()+(grant?1800000:7*day),grant?encode(grant):null)
 return key
}
const secure=origin.startsWith('https:'),name=secure?'__Host-gm':'gm'
function cookie(res,s){res.setHeader('Set-Cookie',name+'='+s+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(s?604800:0)+(secure?'; Secure':''))}
function send(res,data,code=200,type='application/json'){
 res.writeHead(code,{'Content-Type':type});res.end(type==='application/json'?encode(data):data)
}
const assets={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/art.js':['art.js','text/javascript'],'/ui.css':['ui.css','text/css'],'/galaxy-mall.zip':['galaxy-mall.zip','application/zip']}
for(const [kind,count] of [['avatars',6],['shops',4]]){
 for(let i=0;i<count;i++){
  const file='assets/'+kind+'/'+i+'.png'
  assets['/'+file]=[file,'image/png']
 }
}
for(let i=0;i<6;i++)assets['/'+i+'.webp']=[i+'.webp','image/webp']
const limits=new Map()
function rate(key,max){
 let l=limits.get(key)||{n:0,end:0}
 if(Date.now()>l.end)l={n:0,end:Date.now()+60000}
 limits.set(key,l);check(++l.n<=max,'操作频繁，请稍后再试',429)
}
function tick(){
 const now=Date.now(),ref='W-'+random().slice(0,14)
 tx(d=>game(d,0,now,logger(ref)).settle())
 run('delete from token where expires<=?',now)
 for(const [k,l] of limits)if(l.end<now)limits.delete(k)
}
function logger(ref){return entry=>run('insert into ledger(ref,src,dest,details) values(?,?,?,?)',ref,entry.from,entry.to,encode(entry))}
function records(uid){
 const a='人:'+uid,b='店:'+uid,c='待结:'+uid
 return all('select * from ledger where src in (?,?,?) or dest in (?,?,?) order by id desc',a,b,c,a,b,c).map(x=>({...JSON.parse(x.details),order:x.ref,id:x.id}))
}
function scope(d,uid,g,isAdmin){
 if(g.op==='ledger'){check(isAdmin,'仅管理员可授权运营流水',403);return {op:'ledger'}}
 check(['read','publish','support','feedback'].includes(g.op),'无效委托')
 const p=d.projects.find(p=>p.id===g.p)
 if(g.op==='read')return {op:'read'}
 if(g.op==='publish'&&!g.p)return {op:g.op,p:null}
 check(p&&p.rev===g.rev,'请刷新目标项目')
 if(g.op==='publish')check(p.owner===uid,'只可更新主创项目')
 if(g.op==='support')check(game(d,uid,Date.now()).terms(p).options.includes(g.v),'金额不符合项目规则')
 return {op:g.op,p:p.id,rev:p.rev,stage:p.s,v:g.op==='support'?g.v:null}
}
async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
 const path=req.url.split('?')[0],get=req.method==='GET'
 if(get&&path==='/health')return send(res,{ok:!!one('select id from world'),ready:!pending()})
 if(pending())return init(req,res,path,send,origin)
 if(get&&Object.hasOwn(assets,path)){
  const [file,type]=assets[path]
  if(type.startsWith('image'))res.setHeader('Cache-Control','private,max-age=3600')
  return send(res,readFileSync(fileAsset(file)),200,type)
 }
 const bearer=req.headers.authorization?.startsWith('Bearer ')
 if(!get){
  check(req.method==='POST'&&req.headers['content-type']?.split(';')[0]==='application/json','请提交 JSON',415)
  if(!bearer)check(req.headers.origin===origin||local&&req.headers.origin==='http://localhost:'+port,'请求来源不一致，请核对 APP_ORIGIN',403)
 }
 let a={}
 if(!get){
  const chunks=[];let n=0
  for await(const part of req){n+=part.length;check(n<=65536,'请求过大',413);chunks.push(part)}
  try{a=JSON.parse(Buffer.concat(chunks).toString())}catch{check(false,'JSON 格式错误')}
  check(a&&typeof a==='object'&&!Array.isArray(a))
 }
 if(path==='/api/config'&&get)return send(res,{gate:false})
 if(path==='/api/login'&&!get&&!bearer){
  rate('logins',90)
  const email=str(a.email,160).toLowerCase(),pw=str(a.password,180)
  rate('login:'+email,12)
  const acct=one('select * from account where email=? and enabled=1',email)
  const valid=acct?.secret?equal(await secret(pw,acct.secret.split(':')[0]),acct.secret):equal(pw,email)
  check(acct&&valid,'账号或密码有误',401)
  check(one('select id from account where id=? and enabled=1 and secret is ?',acct.id,acct.secret),'账号已变更',401)
  cookie(res,issue(acct.id));return send(res,{reset:!acct.secret})
 }
 const hash=digest(bearer?req.headers.authorization.slice(7):req.headers.cookie?.split('; ').find(k=>k.startsWith(name+'='))?.slice(name.length+1)||'')
 const t=lookup(hash)
 check(t&&!!t.grantData===!!bearer,'请重新登录',401)
 const uid=t.uid,isAdmin=!bearer&&t.email===admin,g=bearer?JSON.parse(t.grantData):null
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
  const pw=str(a.password,180)
  check(pw.length>=10&&pw.toLowerCase()!==t.email&&pw===a.password,'新密码至少 10 位，不可等于邮箱或首尾含空格')
  if(t.secret)check(equal(t.secret,await secret(str(a.old,180),t.secret.split(':')[0])),'原密码不正确')
  const next=await secret(pw)
  const token=tx(()=>{
   check(lookup(hash)?.secret===t.secret,'登录已过期',401)
   run('update account set secret=? where id=?',next,uid)
   run('delete from token where uid=?',uid);return issue(uid)
  })
  cookie(res,token);return send(res,{})
 }
 if(!t.secret){if(get&&path==='/api/state')return send(res,{reset:true});check(false,'请先修改初始密码',403)}
 tick()
 let result=tx(d=>{
  const now=Date.now(),x=game(d,uid,now,logger(a.key||''),bearer)
  if(get&&path==='/api/state'){
   const v=x.view()
   if(bearer)return {...v,grant:g,used:!!t.used,expires:t.expires}
   const grants=all('select rowid as id,grantData,expires,used from token where uid=? and grantData is not null',uid).map(r=>({...r,grantData:JSON.parse(r.grantData)}))
   return {...v,log:records(uid),grants,admin:isAdmin,accounts:isAdmin?all('select id,email,enabled,secret is not null as active from account'):[],debts:isAdmin?d.debts:undefined}
  }
  if(get&&path==='/api/rules'){
   const {rules,ruleVersion,issued}=x.view();return {rules,ruleVersion,issued,url:origin+'/#rules'}
  }
  check(!get,'没有此接口',404)
  if(!bearer&&path==='/api/grant'){
   rate('grants:'+uid,20)
   const grant=scope(d,uid,a,isAdmin);return {token:issue(uid,grant),grant}
  }
  if(!bearer&&path==='/api/revoke'){
   run('delete from token where uid=? and rowid=? and grantData is not null',uid,+a.id);return {}
  }
  if(isAdmin&&path==='/api/users'){
   if(a.csv)return {added:add(d,a.csv)}
   check(+a.id!==uid&&typeof a.enabled==='boolean','不能停用自己')
   run('update account set enabled=? where id=?',+a.enabled,+a.id)
   run('delete from token where uid=?',+a.id);return {}
  }
  check(path==='/api/action','无效接口',404)
  const key=str(a.key,90)
  check(/^[a-zA-Z0-9_-]{12,90}$/.test(key)&&key===a.key,'需要唯一请求号')
  const h=digest(encode(a)+(bearer?hash:'web'))
  const prior=one('select * from receipt where uid=? and k=?',uid,key)
  if(prior){check(prior.hash===h,'同一请求号不可变更参数',409);return JSON.parse(prior.body)}
  if(g){
   check(!t.used&&a.op===g.op&&g.op!=='read'&&(a.p??null)===g.p&&(!g.p||a.rev===g.rev)&&
    (g.op!=='support'||a.v===g.v&&a.stage===g.stage),'委托已使用或超出范围',403)
   run('update token set used=? where hash=?',key,hash)
  }
  rate('actions:'+uid,100)
  const r={...x.write(a.op,a,key),key,uid,agent:!!g,at:now,op:a.op}
  run('insert into receipt values(?,?,?,?)',uid,key,h,encode(r))
  return r
 })
 send(res,result)
}
setInterval(tick,60000).unref()
createServer((req,res)=>handler(req,res).catch(e=>{
 if(!e.status)console.error(e)
 if(!res.headersSent)send(res,{error:e.status?e.message:'服务异常，请保留原请求并联系管理员'},e.status||500)
})).listen(port,host,()=>console.log('银河Mall · '+origin))
