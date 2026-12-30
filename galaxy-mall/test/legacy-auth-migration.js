import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'

const root=resolve(import.meta.dirname,'..')

test('old SQLite schema adds device authorization without changing existing account or token rows',async()=>{
 const folder=mkdtempSync(join(tmpdir(),'galaxy-legacy-auth-'))
 const portServer=createServer(); await new Promise(resolve=>portServer.listen(0,'127.0.0.1',resolve))
 const port=portServer.address().port; await new Promise(resolve=>portServer.close(resolve))
 const db=new DatabaseSync(join(folder,'mall.sqlite'))
 db.exec(`
  CREATE TABLE account(id INTEGER PRIMARY KEY,email TEXT UNIQUE,secret TEXT,enabled INTEGER DEFAULT 1);
  CREATE TABLE token(hash TEXT PRIMARY KEY,uid INTEGER,expires INTEGER,grantData TEXT,used TEXT);
  CREATE TABLE media(id TEXT PRIMARY KEY,uid INTEGER NOT NULL,kind TEXT NOT NULL,mime TEXT NOT NULL,bytes INTEGER NOT NULL,title TEXT NOT NULL,created INTEGER NOT NULL);
  CREATE TABLE project_draft(id TEXT PRIMARY KEY,owner INTEGER NOT NULL,status TEXT NOT NULL,rev INTEGER NOT NULL,body TEXT NOT NULL,projectId INTEGER,created INTEGER NOT NULL,updated INTEGER NOT NULL);
  CREATE TABLE world(id INTEGER PRIMARY KEY,json TEXT);
 `)
 db.prepare('INSERT INTO account VALUES(?,?,?,1)').run(71,'member@example.test','old-secret-hash')
 const tokenExpiry=Date.now()+86400000,tokenGrant=JSON.stringify({version:1,harness:'Other',scopes:[]})
 db.prepare('INSERT INTO token VALUES(?,?,?,?,NULL)').run('existing-token-hash',71,tokenExpiry,tokenGrant)
 db.prepare('INSERT INTO project_draft VALUES(?,?,?,?,?,?,?,?)').run('old-draft',71,'draft',1,'{}',null,1,1)
 db.prepare('INSERT INTO world VALUES(1,?)').run(JSON.stringify({people:[{id:71}],projects:[{id:9}]}))
 db.close()
 const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,DATA_DIR:folder,HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:`http://127.0.0.1:${port}`,GALAXY_BUNDLED_ASSETS:'1',ADMIN_EMAIL:'member@example.test',ADMIN_NAME:'Owner'},stdio:['ignore','pipe','pipe']})
 let serverOutput=''; child.stdout.on('data',data=>serverOutput+=data); child.stderr.on('data',data=>serverOutput+=data)
 try{
  let response
  for(let attempt=0;attempt<80;attempt++){
   if(child.exitCode!==null)throw new Error('server exited before migration check: '+serverOutput)
   try{response=await fetch(`http://127.0.0.1:${port}/health`,{signal:AbortSignal.timeout(500)});break}catch{await new Promise(resolve=>setTimeout(resolve,50))}
  }
  assert.equal(response?.status,200)
  assert.equal(response.headers.get('x-galaxy-version'),'0.6.1')
  assert.deepEqual(await response.json(),{ok:true,ready:true})
  if(child.exitCode===null&&child.signalCode===null){const stopped=once(child,'exit');child.kill('SIGTERM');await stopped}
  const migrated=new DatabaseSync(join(folder,'mall.sqlite'),{readOnly:true})
  try{
   assert.equal(migrated.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
   assert.deepEqual({...migrated.prepare('SELECT id,email FROM account').get()},{id:71,email:'member@example.test'})
   assert.deepEqual({...migrated.prepare('SELECT hash,uid,expires,grantData,used FROM token').get()},{
    hash:'existing-token-hash',uid:71,expires:tokenExpiry,grantData:tokenGrant,used:null
   })
   for(const table of ['device_auth','auth_audit','grant_spend'])assert.ok(migrated.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table),table+' table exists')
   assert.ok(migrated.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='deviceAuthExpiry'").get())
   assert.deepEqual(migrated.prepare('PRAGMA table_info(media)').all().map(x=>x.name).filter(name=>['duration','purpose'].includes(name)).sort(),['duration','purpose'])
   assert.ok(migrated.prepare("SELECT 1 FROM pragma_table_info('project_draft') WHERE name='source'").get())
   assert.equal(JSON.parse(migrated.prepare('SELECT json FROM world WHERE id=1').get().json).projects[0].id,9)
  }finally{migrated.close()}
 }finally{
  if(child.exitCode===null&&child.signalCode===null){const stopped=once(child,'exit');child.kill('SIGTERM');await stopped}
  rmSync(folder,{recursive:true,force:true})
 }
})
