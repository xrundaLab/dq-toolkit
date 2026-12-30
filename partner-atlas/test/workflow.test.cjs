// Data-model experiment with synthetic actors. No application authentication.
const test = require('node:test')
const {DatabaseSync}=require('node:sqlite')
const assert=require('node:assert/strict')
test('assignment retries, rollback, private notes and shared task views', t => {
const db=new DatabaseSync(':memory:')
t.after(() => db.close())
db.exec(`
CREATE TABLE customer(id PRIMARY KEY,owner,rev);
CREATE TABLE member(cid,uid,PRIMARY KEY(cid,uid));
CREATE TABLE note(cid,author,scope,body);
CREATE TABLE task(id INTEGER PRIMARY KEY,cid,assignee,state);
CREATE TABLE receipt(uid,k,payload,taskId,PRIMARY KEY(uid,k));
INSERT INTO customer VALUES(1,'A',0);
INSERT INTO member VALUES(1,'B');
INSERT INTO note VALUES(1,'A','private','底价讨论'),(1,'A','team','评估动效');`)
function eligible(u){
 return !!db.prepare('SELECT 1 FROM customer WHERE id=1 AND (owner=? OR EXISTS(SELECT 1 FROM member WHERE cid=1 AND uid=?))').get(u,u)
}
function dashboard(u,personal){
 if(!eligible(u)) return []
 return db.prepare('SELECT id FROM task WHERE cid=1 AND state=? AND (?=0 OR assignee=?)').all('open',+personal,u).map(t=>t.id)
}
function notes(u){
 if(!eligible(u)) return []
 return db.prepare("SELECT body FROM note WHERE cid=1 AND (scope='team' OR author=?)").all(u).map(n=>n.body)
}
function assign(u,key,target,rev,fail=false){
 db.exec('BEGIN IMMEDIATE')
 try{
  assert.equal(db.prepare('SELECT owner FROM customer WHERE id=1').get().owner,u)
  assert(eligible(target))
  const payload=JSON.stringify([target,rev])
  const old=db.prepare('SELECT * FROM receipt WHERE uid=? AND k=?').get(u,key)
  if(old){
   if(payload!==old.payload) throw Error('conflict')
   db.exec('COMMIT')
   return old.taskId
  }
  if(!db.prepare('UPDATE customer SET rev=rev+1 WHERE id=1 AND rev=?').run(rev).changes) throw Error('stale')
  const id=db.prepare("INSERT INTO task(cid,assignee,state) VALUES(1,?,'open')").run(target).lastInsertRowid
  if(fail) throw Error('interrupted')
  db.prepare('INSERT INTO receipt VALUES(?,?,?,?)').run(u,key,payload,id)
  db.exec('COMMIT')
  return id
 }catch(e){db.exec('ROLLBACK');throw e}
}
const id=assign('A','k','B',0)
assert.equal(assign('A','k','B',0),id)
assert.throws(()=>assign('A','k','A',0),/conflict/)
assert.throws(()=>assign('A','k2','B',0),/stale/)
assert.throws(()=>assign('A','k3','B',1,true),/interrupted/)
assert.equal(db.prepare('SELECT rev FROM customer').get().rev,1)
assert.deepEqual(dashboard('A',false),[id])
assert.deepEqual(dashboard('B',true),[id])
assert.deepEqual(dashboard('A',true),[])
assert.deepEqual(dashboard('C',false),[])
assert.deepEqual(notes('B'),['评估动效'])
assert.deepEqual(notes('C'),[])
db.prepare("UPDATE task SET state='done' WHERE id=? AND assignee=?").run(id,'B')
assert.deepEqual(dashboard('A',false),[])
assert.deepEqual(dashboard('B',true),[])
db.exec("DELETE FROM member WHERE uid='B'")
assert.deepEqual(notes('B'),[])
})
