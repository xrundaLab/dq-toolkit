import { createServer } from 'node:http'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const hash = value => createHash('sha256').update(value).digest('hex')
const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers })
  res.end(JSON.stringify(body))
}
const fail = (status, message) => Object.assign(new Error(message), { status })
const cookieName = 'atlas_session'

export function createApp({ dbPath = ':memory:', seed = true } = {}) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS user(id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL, password_hash TEXT NOT NULL, organization_id INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS session(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES user(id), expires_at INTEGER NOT NULL, revoked_at INTEGER);
    CREATE TABLE IF NOT EXISTS customer(id INTEGER PRIMARY KEY, name TEXT NOT NULL, owner_id INTEGER NOT NULL REFERENCES user(id), organization_id INTEGER NOT NULL, stage TEXT NOT NULL DEFAULT 'lead', next_step TEXT NOT NULL DEFAULT '', project_url TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, version INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS membership(customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES user(id), role TEXT NOT NULL CHECK(role IN ('manager','editor','viewer')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(customer_id,user_id));
    CREATE TABLE IF NOT EXISTS contact(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS tag(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS customer_tag(customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, tag_id INTEGER NOT NULL REFERENCES tag(id) ON DELETE CASCADE, PRIMARY KEY(customer_id,tag_id));
    CREATE TABLE IF NOT EXISTS opportunity(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, title TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'inquiry', amount REAL, next_step TEXT NOT NULL DEFAULT '', due_at TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS source(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, label TEXT NOT NULL, external_ref TEXT, created_by INTEGER NOT NULL REFERENCES user(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS followup(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, author_id INTEGER NOT NULL REFERENCES user(id), body TEXT NOT NULL, visibility TEXT NOT NULL CHECK(visibility IN ('private','team','org_summary')), summary TEXT, source_id INTEGER REFERENCES source(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS task(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, opportunity_id INTEGER REFERENCES opportunity(id), assignee_id INTEGER NOT NULL REFERENCES user(id), created_by INTEGER NOT NULL REFERENCES user(id), title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','done')), result TEXT, due_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS draft(id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES user(id), customer_id INTEGER REFERENCES customer(id), body TEXT NOT NULL, source_label TEXT NOT NULL, task_title TEXT, assignee_id INTEGER REFERENCES user(id), visibility TEXT NOT NULL DEFAULT 'team' CHECK(visibility IN ('private','team','org_summary')), summary TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, confirmed_at TEXT, task_id INTEGER);
    CREATE TABLE IF NOT EXISTS request_receipt(actor_id INTEGER NOT NULL REFERENCES user(id), request_key TEXT NOT NULL, payload_hash TEXT NOT NULL, response_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(actor_id,request_key));
    CREATE INDEX IF NOT EXISTS idx_customer_owner ON customer(owner_id);
    CREATE INDEX IF NOT EXISTS idx_membership_user ON membership(user_id,customer_id);
    CREATE INDEX IF NOT EXISTS idx_followup_customer ON followup(customer_id,created_at);
    CREATE INDEX IF NOT EXISTS idx_task_assignee ON task(assignee_id,status);
  `)
  if (seed && !db.prepare('SELECT 1 FROM user LIMIT 1').get()) {
    const add = db.prepare('INSERT INTO user(login,display_name,password_hash,organization_id) VALUES(?,?,?,1)')
    for (const [login, name] of [['a','Alex 负责人'],['b','Bailey 协作者'],['c','Casey 同组织成员']]) add.run(login, name, passwordHash('atlas-demo-2026'))
  }
  const app = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost')
      const path = url.pathname
      if (req.method === 'GET' && (path === '/' || path === '/index.html')) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(readFileSync(join(import.meta.dirname, 'public', 'index.html'))); return
      }
      if (req.method === 'GET' && path === '/api/health') return json(res, 200, { ok: true })
      if (req.method === 'POST' && path === '/api/login') {
        const body = await readBody(req)
        const user = db.prepare('SELECT * FROM user WHERE login=? AND active=1').get(String(body.login || ''))
        if (!user || !verifyPassword(String(body.password || ''), user.password_hash)) throw fail(401, '账号或密码不正确')
        const token = randomBytes(32).toString('hex')
        db.prepare('INSERT INTO session(token_hash,user_id,expires_at) VALUES(?,?,?)').run(hash(token), user.id, Date.now() + 7 * 86400000)
        return json(res, 200, { id: user.id, name: user.display_name, login: user.login }, { 'set-cookie': `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800` })
      }
      if (req.method === 'POST' && path === '/api/logout') {
        const token = readCookie(req, cookieName); if (token) db.prepare('UPDATE session SET revoked_at=? WHERE token_hash=?').run(Date.now(), hash(token))
        return json(res, 200, { ok: true }, { 'set-cookie': `${cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` })
      }
      const actor = requireActor(req, db)
      if (req.method === 'GET' && path === '/api/me') return json(res, 200, { id: actor.id, name: actor.display_name, login: actor.login })
      if (req.method === 'GET' && path === '/api/agent/authorization') return json(res, 200, { actor_id: actor.id, can_create_private_draft: true, can_query_customers: true, write_requires_user_confirmation: true })
      if (req.method === 'POST' && path === '/api/drafts') {
        const body = await readBody(req)
        const visibility = body.visibility || 'team'
        if (!['private','team','org_summary'].includes(visibility)) throw fail(400, '跟进范围不正确')
        if (body.customer_id && !canAccess(db, actor.id, Number(body.customer_id))) throw fail(404, '客户不存在')
        const result = db.prepare('INSERT INTO draft(owner_id,customer_id,body,source_label,task_title,assignee_id,visibility,summary) VALUES(?,?,?,?,?,?,?,?)').run(actor.id, body.customer_id || null, required(body.body,'草稿内容不能为空'), required(body.source_label || '手动粘贴','来源不能为空'), body.task_title || null, body.assignee_id || null, visibility, body.summary || null)
        return json(res, 201, { id: Number(result.lastInsertRowid), status: 'pending_confirmation' })
      }
      const confirmMatch = path.match(/^\/api\/drafts\/(\d+)\/confirm$/)
      if (req.method === 'POST' && confirmMatch) {
        const body = await readBody(req); const key = required(body.request_key, '缺少 request_key')
        const response = confirmDraft(db, actor.id, Number(confirmMatch[1]), key, body)
        return json(res, 200, response)
      }
      if (req.method === 'POST' && path === '/api/customers') {
        const body = await readBody(req)
        const result = db.prepare('INSERT INTO customer(name,owner_id,organization_id,stage,next_step) VALUES(?,?,?,?,?)').run(required(body.name,'客户名称不能为空'),actor.id,actor.organization_id,body.stage || 'lead',body.next_step || '')
        const id = Number(result.lastInsertRowid)
        if (body.contact_name) db.prepare('INSERT INTO contact(customer_id,name,role) VALUES(?,?,?)').run(id,body.contact_name,body.contact_role || '')
        if (Array.isArray(body.tags)) for (const tagName of body.tags) {
          db.prepare('INSERT INTO tag(name) VALUES(?) ON CONFLICT(name) DO NOTHING').run(String(tagName))
          const tag = db.prepare('SELECT id FROM tag WHERE name=?').get(String(tagName)); db.prepare('INSERT OR IGNORE INTO customer_tag VALUES(?,?)').run(id,tag.id)
        }
        return json(res,201,{id})
      }
      if (req.method === 'GET' && path === '/api/customers') {
        const q = `%${url.searchParams.get('q') || ''}%`
        const rows = db.prepare(`SELECT c.id,c.name,c.owner_id,c.stage,c.next_step,c.project_url,c.updated_at, u.display_name owner_name FROM customer c JOIN user u ON u.id=c.owner_id WHERE c.organization_id=? AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (c.name LIKE ? OR c.next_step LIKE ?) ORDER BY c.updated_at DESC`).all(actor.organization_id,actor.id,actor.id,q,q)
        return json(res,200,{items:rows,total:rows.length})
      }
      if (req.method === 'GET' && path === '/api/org-summaries') {
        const rows = db.prepare(`SELECT f.id,f.summary,f.created_at,u.display_name author_name FROM followup f JOIN customer c ON c.id=f.customer_id JOIN user u ON u.id=f.author_id WHERE c.organization_id=? AND f.visibility='org_summary' AND f.summary IS NOT NULL ORDER BY f.created_at DESC`).all(actor.organization_id)
        return json(res,200,{items:rows,total:rows.length})
      }
      const customerMatch = path.match(/^\/api\/customers\/(\d+)$/)
      if (req.method === 'GET' && customerMatch) return json(res,200,customerView(db,actor.id,Number(customerMatch[1])))
      const collabMatch = path.match(/^\/api\/customers\/(\d+)\/collaborators(?:\/(\d+))?$/)
      if (collabMatch && req.method === 'POST' && !collabMatch[2]) {
        const cid=Number(collabMatch[1]); requireOwner(db,actor.id,cid); const body=await readBody(req)
        const target=db.prepare('SELECT id FROM user WHERE login=? AND organization_id=? AND active=1').get(String(body.login || ''),actor.organization_id)
        if (!target || target.id===actor.id) throw fail(400,'协作者无效')
        const role=['manager','editor','viewer'].includes(body.role)?body.role:'editor'
        db.prepare('INSERT INTO membership(customer_id,user_id,role) VALUES(?,?,?) ON CONFLICT(customer_id,user_id) DO UPDATE SET role=excluded.role').run(cid,target.id,role)
        return json(res,200,{user_id:target.id,role})
      }
      if (collabMatch && req.method === 'DELETE' && collabMatch[2]) {
        const cid=Number(collabMatch[1]), uid=Number(collabMatch[2]); requireOwner(db,actor.id,cid)
        db.prepare('DELETE FROM membership WHERE customer_id=? AND user_id=?').run(cid,uid)
        return json(res,200,{revoked:true})
      }
      if (req.method === 'POST' && path === '/api/tasks') {
        const body=await readBody(req); const cid=Number(body.customer_id)
        if (!canEdit(db,actor.id,cid)) throw fail(403,'没有创建团队任务的权限')
        if (!isMember(db,cid,Number(body.assignee_id))) throw fail(400,'受派人必须是客户协作者')
        const r=db.prepare('INSERT INTO task(customer_id,opportunity_id,assignee_id,created_by,title,due_at) VALUES(?,?,?,?,?,?)').run(cid,body.opportunity_id || null,body.assignee_id,actor.id,required(body.title,'任务标题不能为空'),body.due_at || null)
        return json(res,201,{id:Number(r.lastInsertRowid)})
      }
      if (req.method === 'GET' && path === '/api/tasks') {
        const view=url.searchParams.get('view') || 'personal'
        if (view==='personal') {
          const items=db.prepare(`SELECT t.*,c.name customer_name,u.display_name assignee_name FROM task t JOIN customer c ON c.id=t.customer_id JOIN user u ON u.id=t.assignee_id WHERE t.assignee_id=? AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY t.status,t.id DESC`).all(actor.id,actor.id,actor.id)
          return json(res,200,{items,total:items.length})
        }
        if (view==='team') {
          const items=db.prepare(`SELECT t.*,c.name customer_name,u.display_name assignee_name FROM task t JOIN customer c ON c.id=t.customer_id JOIN user u ON u.id=t.assignee_id WHERE (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=? AND m.role IN ('manager','editor'))) ORDER BY t.status,t.id DESC`).all(actor.id,actor.id,actor.id,actor.id)
          return json(res,200,{items,total:items.length})
        }
        throw fail(400,'工作台视图不正确')
      }
      const taskMatch=path.match(/^\/api\/tasks\/(\d+)$/)
      if (taskMatch && req.method==='PATCH') {
        const body=await readBody(req); const task=db.prepare('SELECT * FROM task WHERE id=?').get(Number(taskMatch[1]))
        if (!task || (!isMember(db,task.customer_id,actor.id) && !isOwner(db,task.customer_id,actor.id))) throw fail(404,'任务不存在')
        if (task.assignee_id!==actor.id) throw fail(403,'只能提交分配给自己的任务结果')
        db.prepare("UPDATE task SET status='done',result=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(required(body.result,'请填写任务结果'),task.id)
        return json(res,200,{id:task.id,status:'done'})
      }
      const opportunityMatch=path.match(/^\/api\/customers\/(\d+)\/opportunities$/)
      if (opportunityMatch && req.method==='POST') {
        const cid=Number(opportunityMatch[1]); if(!canEdit(db,actor.id,cid)) throw fail(403,'没有编辑权限')
        const body=await readBody(req); const stage=body.stage || 'inquiry'
        if (!['inquiry','qualified','proposal','negotiation','won','lost'].includes(stage)) throw fail(400,'商机阶段不正确')
        const r=db.prepare('INSERT INTO opportunity(customer_id,title,stage,amount,next_step,due_at) VALUES(?,?,?,?,?,?)').run(cid,required(body.title,'商机名称不能为空'),stage,body.amount ?? null,body.next_step || '',body.due_at || null)
        return json(res,201,{id:Number(r.lastInsertRowid),stage})
      }
      if (req.method==='PATCH' && /^\/api\/opportunities\/\d+$/.test(path)) {
        const id=Number(path.split('/').at(-1)),opp=db.prepare('SELECT * FROM opportunity WHERE id=?').get(id)
        if(!opp || !canEdit(db,actor.id,opp.customer_id)) throw fail(404,'商机不存在')
        const body=await readBody(req); const stage=body.stage || opp.stage
        if (!['inquiry','qualified','proposal','negotiation','won','lost'].includes(stage)) throw fail(400,'商机阶段不正确')
        db.prepare('UPDATE opportunity SET stage=?,next_step=coalesce(?,next_step),updated_at=CURRENT_TIMESTAMP WHERE id=?').run(stage,body.next_step ?? null,id)
        if(stage==='won' && body.project_url) db.prepare('UPDATE customer SET project_url=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(body.project_url,opp.customer_id)
        return json(res,200,{id,stage,project_url:stage==='won'?body.project_url || null:null})
      }
      throw fail(404,'接口不存在')
    } catch (error) {
      json(res,error.status || 500,{error:error.status?error.message:'服务内部错误'})
    }
  })
  return { server: app, db, close: () => { app.close(); db.close() } }
}

function passwordHash(password) { const salt=randomBytes(16).toString('hex'); return `${salt}:${scryptSync(password,salt,64).toString('hex')}` }
function verifyPassword(password,stored) { try { const [salt,expected]=stored.split(':'); const actual=scryptSync(password,salt,64); const wanted=Buffer.from(expected,'hex'); return actual.length===wanted.length && timingSafeEqual(actual,wanted) } catch { return false } }
async function readBody(req) { let raw=''; for await (const chunk of req) { raw+=chunk; if(raw.length>1_000_000) throw fail(413,'请求过大') }; try{return raw?JSON.parse(raw):{}}catch{throw fail(400,'JSON 格式不正确')} }
function readCookie(req,name) { return (req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1) || '' }
function requireActor(req,db) { const token=readCookie(req,cookieName); if(!token) throw fail(401,'请先登录'); const session=db.prepare('SELECT user_id FROM session WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?').get(hash(token),Date.now()); if(!session) throw fail(401,'登录已失效，请重新登录'); const actor=db.prepare('SELECT * FROM user WHERE id=? AND active=1').get(session.user_id); if(!actor) throw fail(401,'登录已失效，请重新登录'); return actor }
function required(value,message) { if(typeof value!=='string' || !value.trim()) throw fail(400,message); return value.trim() }
const isOwner=(db,cid,uid)=>!!db.prepare('SELECT 1 FROM customer WHERE id=? AND owner_id=?').get(cid,uid)
const isMember=(db,cid,uid)=>!!db.prepare('SELECT 1 FROM membership WHERE customer_id=? AND user_id=?').get(cid,uid)
const canAccess=(db,uid,cid)=>isOwner(db,cid,uid)||isMember(db,cid,uid)
function canEdit(db,uid,cid) { return isOwner(db,cid,uid)||!!db.prepare("SELECT 1 FROM membership WHERE customer_id=? AND user_id=? AND role IN ('manager','editor')").get(cid,uid) }
function requireOwner(db,uid,cid) { if(!isOwner(db,cid,uid)) throw fail(403,'仅客户负责人可管理协作者') }
function customerView(db,uid,cid) {
  if(!canAccess(db,uid,cid)) throw fail(404,'客户不存在')
  const customer=db.prepare('SELECT c.*,u.display_name owner_name FROM customer c JOIN user u ON u.id=c.owner_id WHERE c.id=?').get(cid)
  customer.contacts=db.prepare('SELECT id,name,role FROM contact WHERE customer_id=? ORDER BY id').all(cid)
  customer.tags=db.prepare('SELECT t.name FROM tag t JOIN customer_tag ct ON ct.tag_id=t.id WHERE ct.customer_id=? ORDER BY t.name').all(cid).map(x=>x.name)
  customer.members=db.prepare('SELECT u.id,u.login,u.display_name,m.role FROM membership m JOIN user u ON u.id=m.user_id WHERE m.customer_id=? ORDER BY u.id').all(cid)
  customer.opportunities=db.prepare('SELECT * FROM opportunity WHERE customer_id=? ORDER BY id').all(cid)
  customer.followups=db.prepare("SELECT f.id,f.author_id,f.body,f.visibility,f.summary,f.source_id,f.created_at,u.display_name author_name,s.kind source_kind,s.label source_label FROM followup f JOIN user u ON u.id=f.author_id LEFT JOIN source s ON s.id=f.source_id WHERE f.customer_id=? AND (f.visibility='team' OR f.visibility='org_summary' OR f.author_id=?) ORDER BY f.id").all(cid,uid)
  customer.tasks=db.prepare('SELECT t.*,u.display_name assignee_name FROM task t JOIN user u ON u.id=t.assignee_id WHERE t.customer_id=? ORDER BY t.id').all(cid)
  return customer
}
function confirmDraft(db,actorId,draftId,key,confirmation) {
  const draft=db.prepare('SELECT * FROM draft WHERE id=? AND owner_id=?').get(draftId,actorId)
  if(!draft) throw fail(404,'草稿不存在')
  const payload=JSON.stringify({draftId,customer_id:confirmation.customer_id ?? draft.customer_id,visibility:confirmation.visibility ?? draft.visibility,summary:confirmation.summary ?? draft.summary,assignee_id:confirmation.assignee_id ?? draft.assignee_id,task_title:confirmation.task_title ?? draft.task_title})
  const payloadHash=hash(payload)
  db.exec('BEGIN IMMEDIATE')
  try {
    const previous=db.prepare('SELECT payload_hash,response_json FROM request_receipt WHERE actor_id=? AND request_key=?').get(actorId,key)
    if(previous) { if(previous.payload_hash!==payloadHash) throw fail(409,'同一 request_key 不能改变确认内容'); db.exec('COMMIT'); return JSON.parse(previous.response_json) }
    const current=db.prepare('SELECT * FROM draft WHERE id=? AND owner_id=?').get(draftId,actorId)
    if(!current) throw fail(404,'草稿不存在')
    if(current.confirmed_at) throw fail(409,'草稿已确认')
    const customerId=confirmation.customer_id ?? current.customer_id
    if(!customerId || !canEdit(db,actorId,Number(customerId))) throw fail(403,'请选择有编辑权限的客户')
    const visibility=confirmation.visibility ?? current.visibility
    if(!['private','team','org_summary'].includes(visibility)) throw fail(400,'跟进范围不正确')
    const assigneeId=confirmation.assignee_id ?? current.assignee_id
    if(assigneeId && !isMember(db,Number(customerId),Number(assigneeId))) throw fail(400,'任务受派人必须是客户协作者')
    const source=db.prepare('INSERT INTO source(kind,label,created_by) VALUES(?,?,?)').run('manual',current.source_label,actorId)
    const summary=visibility==='org_summary'?(confirmation.summary ?? current.summary):null
    const follow=db.prepare('INSERT INTO followup(customer_id,author_id,body,visibility,summary,source_id) VALUES(?,?,?,?,?,?)').run(Number(customerId),actorId,current.body,visibility,summary,Number(source.lastInsertRowid))
    let taskId=null
    const taskTitle=confirmation.task_title ?? current.task_title
    if(taskTitle && assigneeId) taskId=Number(db.prepare('INSERT INTO task(customer_id,assignee_id,created_by,title) VALUES(?,?,?,?)').run(Number(customerId),Number(assigneeId),actorId,taskTitle).lastInsertRowid)
    const response={draft_id:draftId,followup_id:Number(follow.lastInsertRowid),source_id:Number(source.lastInsertRowid),task_id:taskId}
    db.prepare('UPDATE draft SET confirmed_at=CURRENT_TIMESTAMP,task_id=? WHERE id=?').run(taskId,draftId)
    db.prepare('INSERT INTO request_receipt(actor_id,request_key,payload_hash,response_json) VALUES(?,?,?,?)').run(actorId,key,payloadHash,JSON.stringify(response))
    db.exec('COMMIT'); return response
  } catch(error) { db.exec('ROLLBACK'); throw error }
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const dbPath=process.env.ATLAS_DB || join(import.meta.dirname,'data','partner-atlas.sqlite')
  const {server}=createApp({dbPath}); const port=Number(process.env.PORT || 3030)
  server.listen(port,'127.0.0.1',()=>console.log(`伙伴星图本机服务已启动：http://127.0.0.1:${port}`))
}
