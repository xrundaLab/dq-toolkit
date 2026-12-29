import test,{mock} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Readable} from 'node:stream'
import {DatabaseSync} from 'node:sqlite'

// Run with `node --experimental-test-module-mocks --test test/device-auth.js`.
test('device authorization binds browser approval, client proof and one-time exchange',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'galaxy-device-auth-')),admin='owner@example.test',origin='https://mall.test'
 let handler,db
 const old={...process.env}
 t.after(()=>{db?.close();rmSync(folder,{recursive:true,force:true});for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];Object.assign(process.env,old)})
 Object.assign(process.env,{DATA_DIR:folder,HOST:'127.0.0.1',PORT:'32123',APP_ORIGIN:origin,ADMIN_EMAIL:admin,GALAXY_BUNDLED_ASSETS:'1',INITIAL_MEMBERS_B64:''})
 mock.module('node:http',{namedExports:{createServer:fn=>({listen(_p,_h,cb){handler=fn;cb()}})}})
 await import('../server.js')
 db=new DatabaseSync(join(folder,'mall.sqlite'))
 async function request(path,payload,extra={}){
  const method=payload===undefined?'GET':'POST',body=payload===undefined?undefined:JSON.stringify(payload)
  return new Promise((resolve,reject)=>{
   const req=Readable.from(body?[Buffer.from(body)]:[])
   Object.assign(req,{method,url:path.startsWith('/')?path:'/api/'+path,headers:{...(body?{'content-type':'application/json'}:{}),...extra},socket:{remoteAddress:'127.0.0.1'}})
   const hs={};const res={headersSent:false,setHeader(k,v){hs[k.toLowerCase()]=v},writeHead(status){this.status=status;this.headersSent=true},end(data){let value;try{value=JSON.parse(data)}catch{value=String(data)}resolve({status:this.status,body:value,headers:hs})}}
   Promise.resolve(handler(req,res)).catch(reject)
  })
 }
 const login=await request('login',{email:admin,password:admin},{origin})
 assert.equal(login.status,200)
 let cookie=login.headers['set-cookie'].split(';')[0]
 const activated=await request('password',{password:'Secure-test-pass-26'},{origin,cookie})
 assert.equal(activated.status,200)
 cookie=activated.headers['set-cookie'].split(';')[0]
 const browser=(path,body,expect=200)=>request('device/'+path,body,{origin,cookie}).then(r=>{assert.equal(r.status,expect,path);return r})
 const make=async()=>{
  const r=await request('device/request',{harness:'Codex'})
  assert.equal(r.status,200);assert.equal(r.body.expires_in,300)
  assert.equal(JSON.stringify(r.body).includes('access_token'),false)
  return r.body
 }
 const p=await make()
 const page=await request('/authorize?code='+p.user_code)
 assert.equal(page.status,200)
 assert.match(page.body,/<script src="\/device-authorize\.js" defer><\/script>/)
 assert.doesNotMatch(page.body,/<script>[^<]+<\/script>/)
 assert.match(page.headers['content-security-policy'],/default-src 'self'/)
 assert.doesNotMatch(page.headers['content-security-policy'],/script-src[^;]*unsafe-inline/)
 const script=await request('/device-authorize.js')
 assert.equal(script.status,200);assert.match(script.body,/已提交确认，等待宿主完成凭证交换/)
 assert.equal((await request('/favicon.ico')).status,204)
 assert.equal((await request('device/poll',{device_code:p.device_code,client_proof:'0'.repeat(64)})).status,403)
 assert.equal((await request('device/poll',{device_code:p.device_code,client_proof:p.client_proof})).status,202)
 const info=await browser('info',{user_code:p.user_code})
 assert.equal(info.body.user.name,admin);assert.equal(info.body.harness,'Codex')
 assert.equal(info.body.scopes.some(s=>s.actions.includes('publish')),false)
 assert.equal(JSON.stringify(info.body).includes('access_token'),false)
 await browser('approve',{user_code:p.user_code,confirm:true})
 const exchanged=await request('device/poll',{device_code:p.device_code,client_proof:p.client_proof})
 assert.equal(exchanged.status,200);assert.equal(exchanged.body.grant.uid,1)
 assert.equal(exchanged.body.service,origin)
 assert.equal((await request('state',undefined,{authorization:'Bearer '+exchanged.body.access_token})).status,200)
 assert.equal((await request('device/poll',{device_code:p.device_code,client_proof:p.client_proof})).status,410)
 await request('device/cancel',{device_code:p.device_code,client_proof:p.client_proof})
 assert.equal((await request('state',undefined,{authorization:'Bearer '+exchanged.body.access_token})).status,401)
 const denied=await make();await browser('deny',{user_code:denied.user_code})
 assert.equal((await request('device/poll',{device_code:denied.device_code,client_proof:denied.client_proof})).status,410)
 const expired=await make();db.prepare('update device_auth set expires=0 where id=?').run((await import('node:crypto')).createHash('sha256').update(expired.device_code).digest('hex'))
 assert.equal((await request('device/poll',{device_code:expired.device_code,client_proof:expired.client_proof})).status,410)
 const replay=await make();await browser('approve',{user_code:replay.user_code,confirm:true})
 const wrong=await request('device/poll',{device_code:replay.device_code,client_proof:'f'.repeat(64)})
 assert.equal(wrong.status,403)
})
