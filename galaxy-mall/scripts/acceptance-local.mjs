import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {request as httpRequest} from 'node:http'
import {createServer} from 'node:https'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const folder=mkdtempSync(join(tmpdir(),'galaxy-v062-acceptance-'))
const cert=join(folder,'localhost.pem'),key=join(folder,'localhost.key')
const port=Number(process.argv[2]||4562),backend=port+1,origin='https://127.0.0.1:'+port
let app,proxy
try{
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-noenc','-days','2','-subj','/CN=localhost',
  '-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'})
 proxy=createServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
  const upstream=httpRequest({hostname:'127.0.0.1',port:backend,method:req.method,path:req.url,headers:req.headers},incoming=>{
   res.writeHead(incoming.statusCode,incoming.headers)
   incoming.pipe(res)
  })
  upstream.on('error',()=>{res.writeHead(503);res.end('候选环境正在启动')})
  req.pipe(upstream)
 })
 proxy.listen(port,'127.0.0.1')
 await once(proxy,'listening')
 const members='acceptance-a@example.test,验收居民A\nacceptance-b@example.test,验收居民B'
 app=spawn(process.execPath,['server.js'],{
  cwd:fileURLToPath(new URL('..',import.meta.url)),
  env:{...process.env,DATA_DIR:folder,HOST:'127.0.0.1',PORT:String(backend),APP_ORIGIN:origin,
   ADMIN_EMAIL:'acceptance-admin@example.test',ADMIN_NAME:'验收管理员',INITIAL_MEMBERS_B64:Buffer.from(members).toString('base64'),GALAXY_BUNDLED_ASSETS:'1'},
  stdio:'inherit'
 })
 console.log('验收入口 '+origin+'/#live/agent')
 console.log('本次本地证书 '+cert)
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>app.kill('SIGTERM'))
 const [code]=await once(app,'exit')
 process.exitCode=code??0
}finally{
 proxy?.close()
 rmSync(folder,{recursive:true,force:true})
}
