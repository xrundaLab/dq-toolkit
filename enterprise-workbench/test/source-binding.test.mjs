import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAtlas} from '../atlas.mjs';
import {createApp} from '../server.mjs';

function database(t){
 const dir=mkdtempSync(join(tmpdir(),'wb-binding-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));return join(dir,'wb.sqlite');
}
const passwords={dq:'fixture-dq-only',colleague:'fixture-other-only'};
function source(base='https://one.invalid',sourceUser='7',token='fixture-v1'){
 const customer={id:1,name:new URL(base).hostname};
 return createAtlas({base,accounts:{dq:{sourceUser,token}},fetcher:async url=>{
  if(url.pathname.endsWith('/connection'))return Response.json({user:{id:sourceUser}});
  if(url.pathname.endsWith('/customers/1'))return Response.json({customer});
  return Response.json({items:url.pathname.endsWith('/customers')?[customer]:[]});
 }});
}
async function visit(app,create){
 await new Promise(r=>app.listen(0,'127.0.0.1',r));
 try{
  let cookie='';const call=async(path,data)=>{
   const res=await fetch('http://127.0.0.1:'+app.address().port+path,{method:data?'POST':'GET',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)});
   assert.equal(res.status,200);cookie=res.headers.get('set-cookie')?.split(';')[0]||cookie;return res.json();
  };
  await call('/api/login',{user:'dq',password:passwords.dq});
  return create?await call('/api/conversation',{prompt:'查看 one.invalid',partner:'1'}):await call('/api/state');
 }finally{await new Promise(r=>app.close(r))}
}
test('same customer ID: reject changed origin, user or mode; preserve on token renewal',async t=>{
 const dbPath=database(t),open=atlas=>createApp({dbPath,passwords,atlas});
 const first=await visit(open(source()),true);assert.equal(first.tasks[0].partner,'1');
 for(const other of [source('https://two.invalid'),source(undefined,'8'),createAtlas(),createAtlas({base:'https://one.invalid'})]){
  assert.throws(()=>open(other),/WB_DB/);
 }
 const next=await visit(open(source('https://ONE.invalid:443/',7,'fixture-v2')),false);
 assert.equal(next.tasks[0].id,first.selected);assert.equal(next.tasks[0].title,'查看 one.invalid');
});
test('populated legacy database without provenance cannot be silently claimed',t=>{
 const dbPath=database(t),db=new DatabaseSync(dbPath);
 db.exec(`CREATE TABLE workspace(uid TEXT PRIMARY KEY,data TEXT NOT NULL);INSERT INTO workspace VALUES('dq','{}')`);db.close();
 assert.throws(()=>createApp({dbPath}),/WB_DB/);
 assert.throws(()=>createApp({dbPath,passwords,atlas:source()}),/WB_DB/);
});
test('mock database cannot switch to Atlas or model-enabled mode',async t=>{
 const dbPath=database(t);
 await visit(createApp({dbPath,passwords}),false);
 assert.throws(()=>createApp({dbPath,passwords,atlas:source()}),/WB_DB/);
 assert.throws(()=>createApp({dbPath,passwords,model:{enabled:true}}),/WB_DB/);
});
