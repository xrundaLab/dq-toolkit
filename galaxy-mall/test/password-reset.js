import {existingGrant} from './fixtures-grant.mjs'
import test,{mock} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {Readable} from 'node:stream'
import {DatabaseSync} from 'node:sqlite'

// Default runs actual HTTP. Optional Node module mock exercises the identical
// production request handler when sandbox policy forbids listening on localhost.
test('password reset: admin authorization, proof lifecycle, revocation, audit and asset preservation',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'galaxy-reset-test-')),port=20000+Math.floor(Math.random()*17000)
 const origin='http://127.0.0.1:'+port,admin='admin@example.test'
 const env={...process.env,DATA_DIR:folder,HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin,ADMIN_EMAIL:admin,GALAXY_BUNDLED_ASSETS:'1',INITIAL_MEMBERS_B64:''}
 let service,handler,db
 t.after(async()=>{db?.close();if(service?.exitCode===null&&service.signalCode===null){service.kill();await once(service,'exit')}rmSync(folder,{recursive:true,force:true})})
 const direct=process.execArgv.includes('--experimental-test-module-mocks')
 if(direct){
  Object.assign(process.env,env)
  mock.module('node:http',{namedExports:{createServer:fn=>{handler=fn;return {listen(_p,_h,cb){cb()}}}}})
  await import('../server.js')
 }else{
  service=spawn(process.execPath,['server.js'],{env,stdio:['ignore','pipe','inherit']})
  let ready=false
  for await(const line of createInterface({input:service.stdout})){if(line.startsWith('银河Mall · ')){ready=true;break}}
  assert(ready,'isolated server did not start')
 }
 db=new DatabaseSync(join(folder,'mall.sqlite'))
 async function transport(path,payload,headers){
  const method=payload===undefined?'GET':'POST',body=payload===undefined?undefined:JSON.stringify(payload)
  if(!direct){
   const r=await fetch(origin+'/api/'+path,{method,body,headers})
   return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')}
  }
  return new Promise((resolve,reject)=>{
   const req=Readable.from(body?[Buffer.from(body)]:[])
   Object.assign(req,{method,url:'/api/'+path,headers})
   const responseHeaders={}
   const res={headersSent:false,setHeader(k,v){responseHeaders[k.toLowerCase()]=v},writeHead(status){this.status=status;this.headersSent=true},end(data){try{resolve({status:this.status,body:JSON.parse(data),cookie:responseHeaders['set-cookie']??null})}catch(e){reject(e)}}}
   Promise.resolve(handler(req,res)).catch(reject)
  })
 }
 function client(token){
  let cookie=''
  return async(path,payload,expect=200)=>{
   const r=await transport(path,payload,{origin,'content-type':'application/json',cookie,...(token?{authorization:'Bearer '+token}:{})})
   assert.equal(r.status,expect,path)
   if(r.cookie)cookie=r.cookie.split(';')[0]
   return r
  }
 }
 const A=client(),B=client(),C=client(),D=client(),guest=client()
 const b='b@example.test',c='c@example.test',d='d@example.test',e='e@example.test'
 const old='old-password-test-01',next='new-password-test-02'
 async function activate(cl,email){await cl('login',{email,password:email});await cl('password',{password:old})}
 const state=async cl=>(await cl('state')).body
 const issue=async id=>(await A('admin/password-reset',{id})).body
 const complete=async(email,code,password=next,expect=200)=>guest('password-reset/complete',{email,code,password},expect)
 await activate(A,admin)
 await A('users',{csv:[b,c,d,e].map((email,i)=>email+',User'+i).join('\n')})
 await activate(B,b);await activate(C,c)
 await D('login',{email:d,password:d}) // existing first-login restricted session
 const accounts=(await state(A)).accounts, id=email=>accounts.find(a=>a.email===email).id
 const grant=existingGrant(folder,id(b),{scopes:[{module:'projects',actions:['read'],range:'own'}]}).token
 const otherGrant=existingGrant(folder,id(c),{scopes:[{module:'projects',actions:['read'],range:'own'}]}).token
 const otherAgent=client(otherGrant),agent=client(grant)
 await guest('admin/password-reset',{id:id(b)},401)
 await B('admin/password-reset',{id:id(c)},403)
 await agent('admin/password-reset',{id:id(c)},403)
 await A('admin/password-reset',{id:id(admin)},403)
 await A('admin/password-reset',{id:99999},403)
 const q1=await issue(id(b)),q2=await issue(id(b))
 assert(q1.code!==q2.code&&q2.code.length===32)
 const publicState=JSON.stringify(await state(A))
 assert(!publicState.includes(q2.code)&&!publicState.includes(q1.code))
 const stored=db.prepare('select proof from password_reset where uid=?').get(id(b)).proof
 assert(stored!==q2.code&&stored.length===64)
 await complete(b,q1.code,next,401)
 await complete(b,'',next,401)
 await complete(c,q2.code,next,401)
 await agent('password-reset/complete',{email:b,code:q2.code,password:next},403)
 await complete(b,q2.code,b,400)
 // Issuing a reset for an active account leaves the existing valid session until completion.
 await state(B);await state(agent)
 const before=db.prepare('select json from world').get().json
 const response=await complete(b,q2.code)
 assert.equal(response.cookie,null);assert.deepEqual(response.body,{ok:true})
 assert.equal(db.prepare('select json from world').get().json,before)
 await B('state',undefined,401);await agent('state',undefined,401)
 await guest('login',{email:b,password:old},401)
 await guest('login',{email:b,password:b},401)
 await complete(b,q2.code,next,401)
 await B('login',{email:b,password:next});assert.equal((await state(B)).pid,id(b))
 await state(C);await state(otherAgent)
 // Unactivated account cannot use email or an old restricted session after issuance.
 const q3=await issue(id(d))
 await D('password',{password:next},401);await guest('login',{email:d,password:d},401)
 db.prepare('update password_reset set expires=0 where uid=?').run(id(d))
 await complete(d,q3.code,next,401)
 await guest('login',{email:d,password:d},401)
 const q4=await issue(id(d));await complete(d,q4.code)
 await D('login',{email:d,password:next})
 // Persistent per-proof failed-attempt cap, recoverable only by new issuance.
 const q5=await issue(id(e))
 for(let i=0;i<5;i++)await complete(e,'0'.repeat(32),next,401)
 await complete(e,q5.code,next,401)
 const q6=await issue(id(e));await complete(e,q6.code)
 const audit=db.prepare("select uid,action,detail,at from auth_audit where action like 'passwordReset%'").all()
 assert(audit.some(r=>r.uid===id(admin)&&r.action==='passwordResetIssue'&&JSON.parse(r.detail).target===id(b)&&JSON.parse(r.detail).result==='success'))
 assert(audit.some(r=>r.uid===id(b)&&r.action==='passwordResetComplete'&&JSON.parse(r.detail).result==='success'))
 const auditText=JSON.stringify(audit)
 assert([q1,q2,q3,q4,q5,q6].every(q=>!auditText.includes(q.code))&&!auditText.includes(next)&&!auditText.includes(grant))
})
