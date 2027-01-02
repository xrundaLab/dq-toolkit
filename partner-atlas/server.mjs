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
const fail = (status, message, code) => Object.assign(new Error(message), { status, code: code || ({401:'unauthorized',403:'forbidden',404:'not_found',409:'conflict'}[status] || 'invalid_request') })
const cookieName = 'atlas_session'
const APP_VERSION = '0.4.6-rc.1'
const statusName=value=>({inquiry:'待了解',qualified:'需求沟通',proposal:'方案准备',quoted:'已报价',negotiation:'商务确认',won:'已成交',paused:'暂缓',lost:'丢单',cancelled:'已取消',unsigned:'未签署',signing:'签署中',signed:'已签署',not_applicable:'不涉及',uninvoiced:'未开票',partial:'部分完成',complete:'全部完成',unpaid:'未回款',not_started:'待启动',in_progress:'实施中',acceptance:'待验收',delivered:'已交付',ended:'已结束'}[value]||value||'未安排')

export function createApp({ dbPath = ':memory:', seed = process.env.NODE_ENV !== 'production' } = {}) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS user(id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL, password_hash TEXT NOT NULL, organization_id INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, is_admin INTEGER NOT NULL DEFAULT 0, must_change_password INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS session(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES user(id), expires_at INTEGER NOT NULL, revoked_at INTEGER);
    CREATE TABLE IF NOT EXISTS customer(id INTEGER PRIMARY KEY, name TEXT NOT NULL, owner_id INTEGER NOT NULL REFERENCES user(id), organization_id INTEGER NOT NULL, stage TEXT NOT NULL DEFAULT 'lead', next_step TEXT NOT NULL DEFAULT '', project_url TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, version INTEGER NOT NULL DEFAULT 0, types_json TEXT NOT NULL DEFAULT '["customer"]', aliases TEXT NOT NULL DEFAULT '', industry TEXT NOT NULL DEFAULT '', region TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', relationship_source TEXT NOT NULL DEFAULT '', relationship_status TEXT NOT NULL DEFAULT 'contact_pending', notes TEXT NOT NULL DEFAULT '', archived_at TEXT);
    CREATE TABLE IF NOT EXISTS membership(customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES user(id), role TEXT NOT NULL CHECK(role IN ('manager','editor','viewer')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(customer_id,user_id));
    CREATE TABLE IF NOT EXISTS contact(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', wechat TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', other TEXT NOT NULL DEFAULT '', maintainer_id INTEGER REFERENCES user(id), visibility TEXT NOT NULL DEFAULT 'private', notes TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS tag(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS customer_tag(customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, tag_id INTEGER NOT NULL REFERENCES tag(id) ON DELETE CASCADE, PRIMARY KEY(customer_id,tag_id));
    CREATE TABLE IF NOT EXISTS opportunity(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, title TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'inquiry', amount REAL, next_step TEXT NOT NULL DEFAULT '', due_at TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, owner_id INTEGER REFERENCES user(id), requirement TEXT NOT NULL DEFAULT '', contract_status TEXT NOT NULL DEFAULT 'unsigned', invoice_status TEXT NOT NULL DEFAULT 'uninvoiced', payment_status TEXT NOT NULL DEFAULT 'unpaid', contract_next TEXT NOT NULL DEFAULT '', invoice_next TEXT NOT NULL DEFAULT '', payment_next TEXT NOT NULL DEFAULT '', contract_due_at TEXT, invoice_due_at TEXT, payment_due_at TEXT, notes TEXT NOT NULL DEFAULT '', closed_reason TEXT, archived_at TEXT, version INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS project(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id), opportunity_id INTEGER UNIQUE REFERENCES opportunity(id), title TEXT NOT NULL, owner_id INTEGER NOT NULL REFERENCES user(id), status TEXT NOT NULL DEFAULT 'not_started', goal TEXT NOT NULL DEFAULT '', planned_delivery_at TEXT, next_step TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, archived_at TEXT);
    CREATE TABLE IF NOT EXISTS project_member(project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,user_id INTEGER NOT NULL REFERENCES user(id),role TEXT NOT NULL DEFAULT 'delivery',PRIMARY KEY(project_id,user_id));
    CREATE TABLE IF NOT EXISTS partner_relation(id INTEGER PRIMARY KEY,from_customer_id INTEGER NOT NULL REFERENCES customer(id),to_customer_id INTEGER NOT NULL REFERENCES customer(id),kind TEXT NOT NULL,notes TEXT NOT NULL DEFAULT '',created_by INTEGER NOT NULL REFERENCES user(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,CHECK(from_customer_id<>to_customer_id));
    CREATE TABLE IF NOT EXISTS business_event(id TEXT PRIMARY KEY,customer_id INTEGER NOT NULL REFERENCES customer(id),opportunity_id INTEGER REFERENCES opportunity(id),project_id INTEGER REFERENCES project(id),actor_id INTEGER NOT NULL REFERENCES user(id),kind TEXT NOT NULL,summary TEXT NOT NULL,visibility TEXT NOT NULL DEFAULT 'team',event_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS business_asset(id INTEGER PRIMARY KEY,customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE,opportunity_id INTEGER REFERENCES opportunity(id),project_id INTEGER REFERENCES project(id),title TEXT NOT NULL,url TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',visibility TEXT NOT NULL DEFAULT 'team' CHECK(visibility IN ('private','team','org')),created_by INTEGER NOT NULL REFERENCES user(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS source(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, label TEXT NOT NULL, external_ref TEXT, created_by INTEGER NOT NULL REFERENCES user(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS private_note(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, author_id INTEGER NOT NULL REFERENCES user(id), body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS followup(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, author_id INTEGER NOT NULL REFERENCES user(id), body TEXT NOT NULL, visibility TEXT NOT NULL CHECK(visibility IN ('private','team','org_summary')), summary TEXT, source_id INTEGER REFERENCES source(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS task(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE, opportunity_id INTEGER REFERENCES opportunity(id), assignee_id INTEGER NOT NULL REFERENCES user(id), created_by INTEGER NOT NULL REFERENCES user(id), title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','done')), result TEXT, due_at TEXT, due_hint TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS draft(id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES user(id), customer_id INTEGER REFERENCES customer(id), body TEXT NOT NULL, source_label TEXT NOT NULL, task_title TEXT, assignee_id INTEGER REFERENCES user(id), visibility TEXT NOT NULL DEFAULT 'team' CHECK(visibility IN ('private','team','org_summary')), summary TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, confirmed_at TEXT, task_id INTEGER, schema_json TEXT, status TEXT NOT NULL DEFAULT 'pending_confirmation', revision INTEGER NOT NULL DEFAULT 1, confirm_request_key TEXT, confirm_response_json TEXT);
    CREATE TABLE IF NOT EXISTS security_audit(id INTEGER PRIMARY KEY,actor_id INTEGER,action TEXT NOT NULL,target TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS request_receipt(actor_id INTEGER NOT NULL REFERENCES user(id), request_key TEXT NOT NULL, payload_hash TEXT NOT NULL, response_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(actor_id,request_key));
    CREATE TABLE IF NOT EXISTS idempotency_receipt(actor_id INTEGER NOT NULL REFERENCES user(id), operation TEXT NOT NULL, request_key TEXT NOT NULL, payload_hash TEXT NOT NULL, response_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(actor_id,operation,request_key));
    CREATE TABLE IF NOT EXISTS device_auth(device_hash TEXT PRIMARY KEY, proof_hash TEXT NOT NULL, harness TEXT NOT NULL, scopes_json TEXT NOT NULL, credential_ttl INTEGER NOT NULL, expires_at INTEGER NOT NULL, status TEXT NOT NULL, user_id INTEGER REFERENCES user(id), exchange_token TEXT, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS agent_token(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES user(id), harness TEXT NOT NULL, scopes_json TEXT NOT NULL, expires_at INTEGER NOT NULL, activated_at INTEGER, revoked_at INTEGER, created_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_customer_owner ON customer(owner_id);
    CREATE INDEX IF NOT EXISTS idx_membership_user ON membership(user_id,customer_id);
    CREATE INDEX IF NOT EXISTS idx_followup_customer ON followup(customer_id,created_at);
    CREATE INDEX IF NOT EXISTS idx_task_assignee ON task(assignee_id,status);
  `)
  ensureColumn(db, 'task', 'due_hint', 'TEXT')
  for (const [name,definition] of Object.entries({types_json:`TEXT NOT NULL DEFAULT '["customer"]'`,aliases:"TEXT NOT NULL DEFAULT ''",industry:"TEXT NOT NULL DEFAULT ''",region:"TEXT NOT NULL DEFAULT ''",website:"TEXT NOT NULL DEFAULT ''",description:"TEXT NOT NULL DEFAULT ''",relationship_source:"TEXT NOT NULL DEFAULT ''",relationship_status:"TEXT NOT NULL DEFAULT 'contact_pending'",notes:"TEXT NOT NULL DEFAULT ''",next_due_at:'TEXT',archived_at:'TEXT'})) ensureColumn(db,'customer',name,definition)
  for (const [name,definition] of Object.entries({phone:"TEXT NOT NULL DEFAULT ''",wechat:"TEXT NOT NULL DEFAULT ''",email:"TEXT NOT NULL DEFAULT ''",other:"TEXT NOT NULL DEFAULT ''",maintainer_id:'INTEGER REFERENCES user(id)',visibility:"TEXT NOT NULL DEFAULT 'private'",notes:"TEXT NOT NULL DEFAULT ''"})) ensureColumn(db,'contact',name,definition)
  for (const [name,definition] of Object.entries({owner_id:'INTEGER REFERENCES user(id)',requirement:"TEXT NOT NULL DEFAULT ''",contract_status:"TEXT NOT NULL DEFAULT 'unsigned'",invoice_status:"TEXT NOT NULL DEFAULT 'uninvoiced'",payment_status:"TEXT NOT NULL DEFAULT 'unpaid'",contract_next:"TEXT NOT NULL DEFAULT ''",invoice_next:"TEXT NOT NULL DEFAULT ''",payment_next:"TEXT NOT NULL DEFAULT ''",contract_due_at:'TEXT',invoice_due_at:'TEXT',payment_due_at:'TEXT',notes:"TEXT NOT NULL DEFAULT ''",closed_reason:'TEXT',archived_at:'TEXT',version:'INTEGER NOT NULL DEFAULT 0'})) ensureColumn(db,'opportunity',name,definition)
  ensureColumn(db, 'draft', 'schema_json', 'TEXT')
  ensureColumn(db, 'draft', 'status', "TEXT NOT NULL DEFAULT 'pending_confirmation'")
  ensureColumn(db, 'draft', 'revision', 'INTEGER NOT NULL DEFAULT 1')
  ensureColumn(db, 'draft', 'confirm_request_key', 'TEXT')
  ensureColumn(db, 'draft', 'confirm_response_json', 'TEXT')
  ensureColumn(db, 'device_auth', 'expected_user_id', 'INTEGER REFERENCES user(id)')
  ensureColumn(db, 'source', 'raw_text', 'TEXT')
  ensureColumn(db, 'user', 'is_admin', 'INTEGER NOT NULL DEFAULT 0')
  ensureColumn(db, 'user', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0')
  db.exec('CREATE INDEX IF NOT EXISTS idx_draft_owner ON draft(owner_id,status,created_at); CREATE INDEX IF NOT EXISTS idx_private_note_customer ON private_note(customer_id,created_at);')
  if (!db.prepare('SELECT 1 FROM user LIMIT 1').get() && process.env.ATLAS_BOOTSTRAP_LOGIN && process.env.ATLAS_BOOTSTRAP_PASSWORD) {
    if(process.env.ATLAS_BOOTSTRAP_PASSWORD.length<12)throw new Error('ATLAS_BOOTSTRAP_PASSWORD must be at least 12 characters')
    const login=String(process.env.ATLAS_BOOTSTRAP_LOGIN).trim()
    if(!login)throw new Error('ATLAS_BOOTSTRAP_LOGIN cannot be empty')
    db.prepare('INSERT INTO user(login,display_name,password_hash,organization_id,is_admin,must_change_password) VALUES(?,?,?,1,1,1)').run(login,login,passwordHash(process.env.ATLAS_BOOTSTRAP_PASSWORD))
  }
  if (seed && !db.prepare('SELECT 1 FROM user LIMIT 1').get()) {
    const add = db.prepare('INSERT INTO user(login,display_name,password_hash,organization_id,is_admin,must_change_password) VALUES(?,?,?,1,?,0)')
    for (const [login, name] of [['a','Alex 负责人'],['b','Bailey 协作者'],['c','Casey 同组织成员']]) add.run(login, name, passwordHash('atlas-demo-2026'),login==='a'?1:0)
  }
  if(seed)db.prepare("UPDATE user SET is_admin=1 WHERE login='a' AND organization_id=1").run()
  const app = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost')
      const path = url.pathname
      if((['POST','PATCH','PUT','DELETE'].includes(req.method)&&readCookie(req,cookieName))||(req.method==='POST'&&path==='/api/login')){const origin=req.headers.origin;if(!origin)throw fail(403,'缺少同源请求来源校验','csrf_origin_required');let same=false;try{same=new URL(origin).host===req.headers.host&&['http:','https:'].includes(new URL(origin).protocol)}catch{}if(!same)throw fail(403,'跨站请求已拒绝','csrf_origin_mismatch')}
      if (req.method === 'GET' && (path === '/' || path === '/index.html')) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(readFileSync(join(import.meta.dirname, 'public', 'index.html'))); return
      }
      if (req.method === 'GET' && path.startsWith('/app/')) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(readFileSync(join(import.meta.dirname, 'public', 'index.html'))); return
      }
      if (req.method === 'GET' && path === '/authorize') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(readFileSync(join(import.meta.dirname, 'public', 'authorize.html'))); return
      }
      if (req.method === 'GET' && path === '/api/health') return json(res, 200, { ok: true })
      if (req.method === 'GET' && path === '/api/version') return json(res, 200, { product: 'partner-atlas', version: APP_VERSION })
      if (req.method === 'POST' && path === '/api/login') {
        const body = await readBody(req)
        const user = db.prepare('SELECT * FROM user WHERE login=? AND active=1').get(String(body.login || ''))
        if (!user || !verifyPassword(String(body.password || ''), user.password_hash)) throw fail(401, '账号或密码不正确')
        const token = randomBytes(32).toString('hex')
        db.prepare('INSERT INTO session(token_hash,user_id,expires_at) VALUES(?,?,?)').run(hash(token), user.id, Date.now() + 7 * 86400000)
        return json(res, 200, { id: user.id, name: user.display_name, login: user.login, is_admin: !!user.is_admin, must_change_password: !!user.must_change_password }, { 'set-cookie': `${cookieName}=${token}; HttpOnly; SameSite=None; Secure; Path=/; Max-Age=604800` })
      }
      if (req.method === 'POST' && path === '/api/logout') {
        const token = readCookie(req, cookieName); if (token) db.prepare('UPDATE session SET revoked_at=? WHERE token_hash=?').run(Date.now(), hash(token))
        return json(res, 200, { ok: true }, { 'set-cookie': `${cookieName}=; HttpOnly; SameSite=None; Secure; Path=/; Max-Age=0` })
      }
      const apiV1Aliases=new Set(['/api/permissions','/api/device/request','/api/device/poll','/api/device/approve','/api/device/inspect','/api/device/activate','/api/connection','/api/revoke'])
      const prefixedV1=path==='/api/atlas/v1'||path.startsWith('/api/atlas/v1/')
      const v1 = prefixedV1 || apiV1Aliases.has(path)
      const route = prefixedV1 ? path.slice('/api/atlas/v1'.length) || '/' : v1 ? path.slice('/api'.length) : path
      if (v1 && req.method === 'GET' && route === '/permissions') return json(res,200,{modules:[{module:'atlas',actions:['read','draft.create'],ranges:['own']}]})
      if (v1 && req.method === 'POST' && route === '/device/request') {
        const body=await readBody(req), scopes=normalizeScopes(body.scopes)
        if(body.activate!==true) throw fail(400,'activate must be true')
        if(!scopes) throw fail(400,'unsupported_scope')
        const expectedUserId=body.expected_user_id==null?null:Number(body.expected_user_id)
        if(expectedUserId!==null&&(!Number.isInteger(expectedUserId)||!db.prepare('SELECT 1 FROM user WHERE id=? AND active=1').get(expectedUserId)))throw fail(400,'invalid_expected_user')
        const ttl=Math.min(Math.max(Number(body.credential_ttl_ms)||1800000,60000),86400000)
        const device= randomBytes(24).toString('base64url'), proof=randomBytes(32).toString('base64url'), now=Date.now()
        db.prepare('INSERT INTO device_auth(device_hash,proof_hash,harness,scopes_json,credential_ttl,expires_at,status,expected_user_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(hash(device),hash(proof),String(body.harness||'WorkBuddy'),JSON.stringify(scopes),ttl,now+600000,'pending',expectedUserId,now)
        return json(res,201,{device_code:device,client_proof:proof,verification_uri:`${String(process.env.ATLAS_PUBLIC_URL||`http://127.0.0.1:${app.address?.()?.port || process.env.PORT || 3030}`).replace(/\/$/,'')}/authorize?device_code=${encodeURIComponent(device)}`,expires_in:600,interval:2})
      }
      if (v1 && req.method === 'POST' && route === '/device/poll') {
        const body=await readBody(req),deviceHash=hash(String(body.device_code||''));db.exec('BEGIN IMMEDIATE')
        try{
          const device=db.prepare('SELECT * FROM device_auth WHERE device_hash=?').get(deviceHash)
          if(!device||device.expires_at<Date.now()||device.proof_hash!==hash(String(body.client_proof||'')))throw fail(401,'invalid_device_authorization','invalid_device_authorization')
          if(device.status==='denied')throw fail(403,'authorization_denied','authorization_denied')
          if(device.status==='pending'){db.exec('COMMIT');return json(res,200,{status:'pending',interval:2})}
          if(device.status!=='approved')throw fail(401,'device_authorization_consumed')
          const token=randomBytes(32).toString('base64url'),expires=Date.now()+device.credential_ttl
          db.prepare('INSERT INTO agent_token(token_hash,user_id,harness,scopes_json,expires_at,created_at) VALUES(?,?,?,?,?,?)').run(hash(token),device.user_id,device.harness,device.scopes_json,expires,Date.now())
          db.prepare("UPDATE device_auth SET status='consumed',exchange_token=NULL WHERE device_hash=? AND status='approved'").run(deviceHash)
          const user=db.prepare('SELECT id,login,display_name FROM user WHERE id=?').get(device.user_id);db.exec('COMMIT')
          return json(res,200,{access_token:token,token_type:'Bearer',service:'partner-atlas',user,scopes:JSON.parse(device.scopes_json),expires_at:expires,activation_required:true})
        }catch(error){db.exec('ROLLBACK');throw error}
      }
      if (v1 && req.method === 'POST' && route === '/device/approve') {
        const actor=requireActor(req,db),body=await readBody(req),device=db.prepare('SELECT * FROM device_auth WHERE device_hash=?').get(hash(String(body.device_code||'')))
        if(actor.must_change_password)throw fail(403,'首次登录请先修改密码','password_change_required')
        if(!device||device.expires_at<Date.now()||device.status!=='pending') throw fail(404,'device request not found')
        if(body.approved!==false&&device.expected_user_id!=null&&Number(device.expected_user_id)!==Number(actor.id))throw fail(409,'此授权申请指定了其他星图账号。请切换到指定账号后重新检查授权。','authorization_identity_mismatch')
        db.prepare('UPDATE device_auth SET user_id=?,status=? WHERE device_hash=?').run(actor.id,body.approved===false?'denied':'approved',device.device_hash);db.prepare('INSERT INTO security_audit(actor_id,action,target) VALUES(?,?,?)').run(actor.id,body.approved===false?'agent.authorization.denied':'agent.authorization.approved',device.harness)
        return json(res,200,{approved:body.approved!==false,user:{id:actor.id,name:actor.display_name},scopes:JSON.parse(device.scopes_json)})
      }
      if (v1 && req.method === 'GET' && route === '/device/inspect') {
        const device=db.prepare('SELECT harness,scopes_json,expires_at,status,expected_user_id FROM device_auth WHERE device_hash=?').get(hash(String(url.searchParams.get('device_code')||'')))
        if(!device||device.expires_at<Date.now()||device.status!=='pending')throw fail(404,'device request expired or unavailable')
        const expected_user=device.expected_user_id==null?null:db.prepare('SELECT id,display_name FROM user WHERE id=?').get(device.expected_user_id)
        return json(res,200,{harness:device.harness,scopes:JSON.parse(device.scopes_json),expires_at:device.expires_at,expected_user})
      }
      if (v1 && req.method === 'POST' && route === '/device/activate') {
        const token=readBearer(req),row=token&&db.prepare('SELECT * FROM agent_token WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?').get(hash(token),Date.now())
        if(!row) throw fail(401,'credential_invalid_or_revoked')
        db.prepare('UPDATE agent_token SET activated_at=coalesce(activated_at,?) WHERE token_hash=?').run(Date.now(),hash(token))
        return json(res,200,{activated:true,expires_at:row.expires_at})
      }
      if (v1 && req.method === 'GET' && route === '/connection') {
        const token=readBearer(req),row=token&&db.prepare('SELECT * FROM agent_token WHERE token_hash=? AND revoked_at IS NULL AND expires_at>? AND activated_at IS NOT NULL').get(hash(token),Date.now())
        if(!row) throw fail(401,'credential_invalid_or_revoked')
        const user=db.prepare('SELECT id,login,display_name FROM user WHERE id=?').get(row.user_id)
        return json(res,200,{connected:true,service:'partner-atlas',user,harness:row.harness,scopes:JSON.parse(row.scopes_json),expires_at:row.expires_at})
      }
      if (v1 && req.method === 'POST' && route === '/revoke') {
        const token=readBearer(req)
        if(token){const result=db.prepare('UPDATE agent_token SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL').run(Date.now(),hash(token));if(!result.changes)throw fail(401,'credential_invalid_or_revoked');const revoked=db.prepare('SELECT user_id,harness FROM agent_token WHERE token_hash=?').get(hash(token));db.prepare('INSERT INTO security_audit(actor_id,action,target) VALUES(?,?,?)').run(revoked.user_id,'agent.revoked',revoked.harness);return json(res,200,{revoked:true})}
        const actor=requireActor(req,db),body=await readBody(req)
        const result=db.prepare('UPDATE agent_token SET revoked_at=? WHERE user_id=? AND token_hash=? AND revoked_at IS NULL').run(Date.now(),actor.id,hash(String(body.access_token||'')))
        if(!result.changes)throw fail(404,'credential not found');return json(res,200,{revoked:true})
      }
      if (v1 && (route==='/customers' || /^\/customers\/\d+$/.test(route) || route==='/tasks' || route==='/opportunities' || /^\/opportunities\/\d+$/.test(route) || route==='/projects' || /^\/projects\/\d+$/.test(route) || route==='/workspace')) {
        const context=agentContext(req,db,'read')
        if(req.method==='GET'&&route==='/workspace'){
          const uid=context.actor.id
          const drafts=db.prepare("SELECT id,customer_id,status,revision,created_at FROM draft WHERE owner_id=? AND status='pending_confirmation' ORDER BY id DESC").all(uid).map(d=>({...d,confirm_url:`/app/draft/${d.id}`}))
          const tasks=db.prepare("SELECT t.id,t.title,t.status,t.due_at,t.result,t.customer_id,c.name customer_name,t.opportunity_id,o.title opportunity_title,p.id project_id,p.title project_title FROM task t JOIN customer c ON c.id=t.customer_id LEFT JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id AND o.archived_at IS NULL LEFT JOIN project p ON p.opportunity_id=o.id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE t.assignee_id=? AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY t.updated_at DESC,t.id").all(uid,uid,uid)
          return json(res,200,{app:{app_id:'partner-atlas',home_url:'/'},drafts,tasks,total:drafts.length+tasks.length})
        }
        if(req.method==='GET'&&route==='/customers'){
          const q=`%${url.searchParams.get('q')||''}%`,rows=db.prepare(`SELECT c.id,c.name,c.owner_id,c.stage,c.next_step,c.version,c.updated_at,u.display_name owner_name FROM customer c JOIN user u ON u.id=c.owner_id WHERE c.organization_id=? AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (c.name LIKE ? OR c.next_step LIKE ?) ORDER BY c.updated_at DESC`).all(context.actor.organization_id,context.actor.id,context.actor.id,q,q)
          return json(res,200,{items:rows,total:rows.length})
        }
        const oppDetail=route.match(/^\/opportunities\/(\d+)$/)
        if(req.method==='GET'&&oppDetail){const row=db.prepare(`SELECT o.*,c.name customer_name FROM opportunity o JOIN customer c ON c.id=o.customer_id WHERE o.id=? AND o.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?))`).get(Number(oppDetail[1]),context.actor.id,context.actor.id);if(!row)throw fail(404,'商机不存在');row.assets=db.prepare("SELECT id,title,url,description,visibility,created_by,created_at FROM business_asset WHERE opportunity_id=? AND (visibility IN ('team','org') OR created_by=?) ORDER BY created_at,id").all(row.id,context.actor.id);return json(res,200,row)}
        if(req.method==='GET'&&route==='/opportunities'){
          const q=`%${url.searchParams.get('q')||''}%`,items=db.prepare(`SELECT o.id,o.customer_id,c.name customer_name,o.title,o.stage,o.next_step,o.due_at,o.updated_at,o.owner_id FROM opportunity o JOIN customer c ON c.id=o.customer_id WHERE c.organization_id=? AND o.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (o.title LIKE ? OR o.next_step LIKE ? OR c.name LIKE ?) ORDER BY o.updated_at DESC`).all(context.actor.organization_id,context.actor.id,context.actor.id,q,q,q)
          return json(res,200,{items,total:items.length})
        }
        const projectDetail=route.match(/^\/projects\/(\d+)$/)
        if(req.method==='GET'&&projectDetail){const row=db.prepare(`SELECT p.*,c.name customer_name FROM project p JOIN customer c ON c.id=p.customer_id WHERE p.id=? AND p.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?))`).get(Number(projectDetail[1]),context.actor.id,context.actor.id);if(!row)throw fail(404,'项目不存在');row.opportunity=row.opportunity_id?db.prepare('SELECT id,title,stage,contract_status,invoice_status,payment_status,next_step FROM opportunity WHERE id=? AND customer_id=?').get(row.opportunity_id,row.customer_id):null;row.assets=db.prepare("SELECT id,title,url,description,visibility,created_by,created_at FROM business_asset WHERE project_id=? AND (visibility IN ('team','org') OR created_by=?) ORDER BY created_at,id").all(row.id,context.actor.id);return json(res,200,row)}
        if(req.method==='GET'&&route==='/projects'){
          const q=`%${url.searchParams.get('q')||''}%`,items=db.prepare(`SELECT p.id,p.customer_id,c.name customer_name,p.opportunity_id,p.title,p.status,p.next_step,p.planned_delivery_at,p.updated_at,p.owner_id FROM project p JOIN customer c ON c.id=p.customer_id WHERE c.organization_id=? AND p.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (p.title LIKE ? OR p.next_step LIKE ? OR c.name LIKE ?) ORDER BY p.updated_at DESC`).all(context.actor.organization_id,context.actor.id,context.actor.id,q,q,q)
          return json(res,200,{items,total:items.length})
        }
        if(req.method==='GET'&&route==='/tasks'){
          const view=url.searchParams.get('view')||'personal',sql=view==='personal'?`SELECT t.*,c.name customer_name,o.title opportunity_title,p.id project_id,p.title project_title FROM task t JOIN customer c ON c.id=t.customer_id LEFT JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id AND o.archived_at IS NULL LEFT JOIN project p ON p.opportunity_id=o.id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE t.assignee_id=? AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY t.id DESC`:`SELECT t.*,c.name customer_name,o.title opportunity_title,p.id project_id,p.title project_title FROM task t JOIN customer c ON c.id=t.customer_id LEFT JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id AND o.archived_at IS NULL LEFT JOIN project p ON p.opportunity_id=o.id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=? AND m.role IN ('manager','editor')) ORDER BY t.id DESC`,args=view==='personal'?[context.actor.id,context.actor.id,context.actor.id]:[context.actor.id,context.actor.id]
          const items=db.prepare(sql).all(...args);return json(res,200,{items,total:items.length})
        }
        const id=Number(route.split('/').at(-1)),customer=customerView(db,context.actor.id,id)
        return json(res,200,serializeCustomer(customer))
      }
      if (v1 && req.method==='POST' && route==='/drafts') {
        const context=agentContext(req,db,'draft.create'),body=await readBody(req),draft=normalizeDraft(body,context.actor,db,{forcePrivate:true})
        const created=createDraft(db,context.actor.id,draft,body.request_key,hash(stable(body)));return json(res,created.status,created.data)
      }
      if (v1 && req.method==='GET' && /^\/drafts\/\d+$/.test(route)) {
        const context=agentContext(req,db,'read'),draft=getDraft(db,context.actor.id,Number(route.split('/').at(-1)))
        if(!draft)throw fail(404,'draft not found');return json(res,200,draft)
      }
      if(v1 && req.method==='POST' && /^\/drafts\/\d+\/confirm$/.test(route)) {
        const token=readBearer(req),valid=token&&db.prepare('SELECT 1 FROM agent_token WHERE token_hash=? AND revoked_at IS NULL AND expires_at>? AND activated_at IS NOT NULL').get(hash(token),Date.now())
        if(valid)throw fail(403,'agent_confirm_forbidden','agent_confirm_forbidden')
      }
      if(!v1&&req.method==='POST'&&/^\/api\/drafts\/\d+\/confirm$/.test(path)){
        const token=readBearer(req),valid=token&&db.prepare('SELECT 1 FROM agent_token WHERE token_hash=? AND revoked_at IS NULL AND expires_at>? AND activated_at IS NOT NULL').get(hash(token),Date.now())
        if(valid)throw fail(403,'agent_confirm_forbidden','agent_confirm_forbidden')
      }
      if(req.method==='GET'&&path==='/api/agent/workspace'){
        const ctx=agentContext(req,db,'read'),uid=ctx.actor.id
        const drafts=db.prepare("SELECT id,customer_id,status,revision,created_at FROM draft WHERE owner_id=? AND status='pending_confirmation' ORDER BY id DESC").all(uid).map(d=>({...d,confirm_url:`/app/draft/${d.id}`}))
        const tasks=db.prepare("SELECT t.id,t.title,t.status,t.due_at,t.result,t.customer_id,c.name customer_name,t.opportunity_id,o.title opportunity_title,p.id project_id,p.title project_title FROM task t JOIN customer c ON c.id=t.customer_id LEFT JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id AND o.archived_at IS NULL LEFT JOIN project p ON p.opportunity_id=o.id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE t.assignee_id=? AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY t.updated_at DESC,t.id").all(uid,uid,uid)
        return json(res,200,{app:{app_id:'partner-atlas',home_url:'/'},drafts,tasks,total:drafts.length+tasks.length})
      }
      const actor = requireActor(req, db)
      if(actor.must_change_password&&!((req.method==='GET'&&path==='/api/me')||(req.method==='POST'&&path==='/api/account/password')))throw fail(403,'首次登录请先修改密码','password_change_required')
      if(req.method==='POST'&&path==='/api/account/password'){const body=await readBody(req),user=db.prepare('SELECT * FROM user WHERE id=?').get(actor.id);if(!verifyPassword(String(body.current_password||''),user.password_hash))throw fail(403,'当前密码不正确');const next=required(String(body.new_password||''),'新密码不能为空');if(next.length<12)throw fail(400,'新密码至少需要 12 位');db.prepare('UPDATE user SET password_hash=?,must_change_password=0 WHERE id=?').run(passwordHash(next),actor.id);db.prepare('UPDATE session SET revoked_at=? WHERE user_id=? AND token_hash<>? AND revoked_at IS NULL').run(Date.now(),actor.id,hash(readCookie(req,cookieName)));db.prepare('INSERT INTO security_audit(actor_id,action,target) VALUES(?,?,?)').run(actor.id,'password.changed',`user:${actor.id}`);return json(res,200,{updated:true})}
      if (req.method === 'GET' && path === '/api/me') return json(res, 200, { id: actor.id, name: actor.display_name, login: actor.login, is_admin: !!actor.is_admin, must_change_password: !!actor.must_change_password })
      const projectDetail=path.match(/^\/api\/projects\/(\d+)$/)
      if(projectDetail&&req.method==='GET'){
        const p=db.prepare(`SELECT p.*,c.name customer_name,c.owner_id customer_owner,u.display_name owner_name FROM project p JOIN customer c ON c.id=p.customer_id LEFT JOIN user u ON u.id=p.owner_id WHERE p.id=? AND p.archived_at IS NULL`).get(Number(projectDetail[1]))
        if(!p||!canAccess(db,actor.id,p.customer_id))throw fail(404,'项目不存在')
        p.opportunity=p.opportunity_id?db.prepare('SELECT id,title,stage,contract_status,invoice_status,payment_status,next_step FROM opportunity WHERE id=? AND customer_id=? AND archived_at IS NULL').get(p.opportunity_id,p.customer_id):null
        p.tasks=p.opportunity_id?db.prepare(`SELECT t.*,u.display_name assignee_name,o.title opportunity_title,? project_id,(SELECT title FROM project WHERE id=?) project_title FROM task t JOIN user u ON u.id=t.assignee_id JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id WHERE t.customer_id=? AND t.opportunity_id=? AND (?=? OR t.assignee_id=? OR t.created_by=?) ORDER BY t.id DESC`).all(p.id,p.id,p.customer_id,p.opportunity_id,actor.id,p.customer_owner,actor.id,actor.id):[]
        p.assets=db.prepare("SELECT id,title,url,description,visibility,created_by,created_at FROM business_asset WHERE project_id=? AND (visibility IN ('team','org') OR created_by=?) ORDER BY created_at,id").all(p.id,actor.id)
        p.events=db.prepare(`SELECT e.* FROM business_event e WHERE e.customer_id=? AND e.visibility='team' AND (e.project_id=? OR (? IS NOT NULL AND e.opportunity_id=?)) AND (?=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=e.customer_id AND m.user_id=?)) ORDER BY e.event_at,e.id`).all(p.customer_id,p.id,p.opportunity_id,p.opportunity_id,actor.id,p.customer_owner,actor.id)
        p.prior_events=[]
        return json(res,200,p)
      }
      const opportunityDetail=path.match(/^\/api\/opportunities\/(\d+)$/)
      if(opportunityDetail&&req.method==='GET'){
        const o=db.prepare('SELECT o.*,c.name customer_name,u.display_name owner_name FROM opportunity o JOIN customer c ON c.id=o.customer_id LEFT JOIN user u ON u.id=o.owner_id WHERE o.id=? AND o.archived_at IS NULL').get(Number(opportunityDetail[1]))
        if(!o||!canAccess(db,actor.id,o.customer_id))throw fail(404,'商机不存在')
        o.project=db.prepare('SELECT id,title,status FROM project WHERE opportunity_id=? AND archived_at IS NULL').get(o.id)||null
        o.events=db.prepare("SELECT DISTINCT e.* FROM business_event e WHERE (e.opportunity_id=? OR e.project_id IN (SELECT p.id FROM project p WHERE p.opportunity_id=?)) AND e.visibility='team' AND e.customer_id=? ORDER BY e.event_at,e.id").all(o.id,o.id,o.customer_id)
        o.tasks=db.prepare(`SELECT t.*,c.name customer_name,u.display_name assignee_name,p.id project_id,p.title project_title FROM task t JOIN customer c ON c.id=t.customer_id JOIN user u ON u.id=t.assignee_id LEFT JOIN project p ON p.opportunity_id=t.opportunity_id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE t.customer_id=? AND t.opportunity_id=? AND (?=? OR t.assignee_id=? OR t.created_by=?) ORDER BY t.id DESC`).all(o.customer_id,o.id,actor.id,db.prepare('SELECT owner_id FROM customer WHERE id=?').get(o.customer_id).owner_id,actor.id,actor.id)
        o.assets=db.prepare("SELECT id,title,url,description,visibility,created_by,created_at FROM business_asset WHERE opportunity_id=? AND (visibility IN ('team','org') OR created_by=?) ORDER BY created_at,id").all(o.id,actor.id)
        return json(res,200,o)
      }
      if (req.method === 'GET' && path === '/api/drafts') {
        const status=url.searchParams.get('status')||'pending_confirmation',items=db.prepare('SELECT * FROM draft WHERE owner_id=? AND status=? ORDER BY id DESC').all(actor.id,status).map(row=>getDraft(db,actor.id,row.id))
        return json(res,200,{items,total:items.length})
      }
      if (req.method === 'POST' && path === '/api/drafts') {
        const body=await readBody(req),draft=normalizeDraft(body,actor,db)
        const created=createDraft(db,actor.id,draft,body.request_key,hash(stable(body)));return json(res,created.status,created.data)
      }
      const draftMatch=path.match(/^\/api\/drafts\/(\d+)$/)
      if(draftMatch && req.method==='GET') {const draft=getDraft(db,actor.id,Number(draftMatch[1]));if(!draft)throw fail(404,'草稿不存在');return json(res,200,draft)}
      if(draftMatch && req.method==='PATCH') {
        const body=await readBody(req),current=db.prepare('SELECT * FROM draft WHERE id=? AND owner_id=?').get(Number(draftMatch[1]),actor.id)
        if(!current || current.status!=='pending_confirmation')throw fail(404,'待确认草稿不存在')
        if(Number(body.revision)!==current.revision)throw fail(409,'草稿版本冲突')
        const editable={...body};delete editable.revision
        const draft=normalizeDraft(body.schema?editable:{...editable,body:body.body??current.body,source_label:body.source_label??current.source_label,visibility:body.visibility??current.visibility,customer_id:body.customer_id??current.customer_id,task_title:body.task_title??current.task_title,assignee_id:body.assignee_id??current.assignee_id,summary:body.summary??current.summary},actor,db)
        const previous=JSON.parse(current.schema_json||'{}'),nextFields=new Set((draft.schema.needs_confirmation||[]).map(n=>n.field))
        for(const item of previous.needs_confirmation||[]){const f=canonicalDraftConfirmationField(item.field);if(nextFields.has(f))continue;const valid=f==='customer.name'?!!draft.schema.customer.id&&canEdit(db,actor.id,Number(draft.schema.customer.id)):f==='todo.assignee'?!!draft.schema.todo?.assignee_id&&draft.schema.todo.assignee_status==='resolved'&&(isMember(db,Number(draft.schema.customer.id),Number(draft.schema.todo.assignee_id))||isOwner(db,Number(draft.schema.customer.id),Number(draft.schema.todo.assignee_id))):f==='todo.due_at'?!!draft.schema.todo?.due_at&&draft.schema.todo.due_status==='resolved'&&/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(draft.schema.todo.due_at):f==='customer.stage'?['lead','inquiry','qualified'].includes(draft.schema.customer.stage)&&draft.schema.customer.stage_status==='resolved':String(draft.schema.resolutions?.[f]||'').trim().length>0;if(!valid)throw fail(400,`待确认项 ${f} 必须先填写有效的澄清结果`,'resolution_required')}
        db.prepare('UPDATE draft SET customer_id=?,body=?,source_label=?,task_title=?,assignee_id=?,visibility=?,summary=?,schema_json=?,revision=revision+1 WHERE id=? AND owner_id=? AND revision=?').run(draft.customer_id,draft.body,draft.source_label,draft.task_title,draft.assignee_id,draft.visibility,draft.summary,JSON.stringify(draft.schema),current.id,actor.id,current.revision)
        return json(res,200,getDraft(db,actor.id,current.id))
      }
      if(draftMatch && req.method==='DELETE') {const result=db.prepare("UPDATE draft SET status='abandoned' WHERE id=? AND owner_id=? AND status='pending_confirmation'").run(Number(draftMatch[1]),actor.id);if(!result.changes)throw fail(404,'待确认草稿不存在');return json(res,200,{id:Number(draftMatch[1]),status:'abandoned'})}
      const confirmMatch = path.match(/^\/api\/drafts\/(\d+)\/confirm$/)
      if (req.method === 'POST' && confirmMatch) {
        const body = await readBody(req); const key = required(body.request_key, '缺少 request_key')
        const response = confirmDraft(db, actor.id, Number(confirmMatch[1]), key, body)
        return json(res, 200, response)
      }
      if (req.method === 'POST' && path === '/api/customers') {
        const body = await readBody(req)
        const customerOwner=Number(body.owner_id)||actor.id;if(!db.prepare('SELECT 1 FROM user WHERE id=? AND organization_id=? AND active=1').get(customerOwner,actor.organization_id))throw fail(400,'主负责人必须是当前组织有效成员');const result = db.prepare('INSERT INTO customer(name,owner_id,organization_id,stage,next_step,types_json,aliases,industry,region,website,description,relationship_source,relationship_status,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(required(body.name,'客户名称不能为空'),customerOwner,actor.organization_id,body.stage || 'lead',body.next_step || '',JSON.stringify(Array.isArray(body.types)&&body.types.length?body.types:['customer']),String(body.aliases||''),String(body.industry||''),String(body.region||''),String(body.website||''),String(body.description||''),String(body.relationship_source||''),String(body.relationship_status||'contact_pending'),String(body.notes||''))
        const id = Number(result.lastInsertRowid)
        if (body.contact_name || body.contact_role) { if(!body.contact_name)throw fail(400,'填写联系人角色时必须同时填写联系人姓名');db.prepare('INSERT INTO contact(customer_id,name,role,maintainer_id) VALUES(?,?,?,?)').run(id,required(body.contact_name,'联系人姓名不能为空'),body.contact_role || '',actor.id) }
        if (Array.isArray(body.tags)) for (const tagName of body.tags) {
          db.prepare('INSERT INTO tag(name) VALUES(?) ON CONFLICT(name) DO NOTHING').run(String(tagName))
          const tag = db.prepare('SELECT id FROM tag WHERE name=?').get(String(tagName)); db.prepare('INSERT OR IGNORE INTO customer_tag VALUES(?,?)').run(id,tag.id)
        }
        audit(db,actor.id,'customer.created',`customer:${id}`);return json(res,201,{id})
      }
      if(req.method==='GET'&&path==='/api/users'){
        const items=db.prepare('SELECT id,login,display_name FROM user WHERE organization_id=? AND active=1 AND (id=? OR EXISTS(SELECT 1 FROM membership m JOIN customer c ON c.id=m.customer_id WHERE m.user_id=user.id AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership mx WHERE mx.customer_id=c.id AND mx.user_id=?)))) ORDER BY display_name').all(actor.organization_id,actor.id,actor.id,actor.id)
        return json(res,200,{items,total:items.length})
      }
      if(path==='/api/admin/users'&&(req.method==='GET'||req.method==='POST')){
        if(!actor.is_admin)throw fail(403,'只有管理员可以管理团队账号','admin_required')
        if(req.method==='GET'){
          const items=db.prepare('SELECT id,login,display_name,active,is_admin,must_change_password FROM user WHERE organization_id=? ORDER BY id').all(actor.organization_id)
          return json(res,200,{items,total:items.length})
        }
        const body=await readBody(req),login=required(String(body.login||''),'账号不能为空'),displayName=required(String(body.display_name||''),'成员姓名不能为空')
        if(login.length<2||login.length>64)throw fail(400,'账号长度须为 2 到 64 个字符')
        if(displayName.length>80)throw fail(400,'成员姓名不能超过 80 个字符')
        if(db.prepare('SELECT 1 FROM user WHERE login=?').get(login))throw fail(409,'账号已存在','login_conflict')
        const temporaryPassword=randomBytes(18).toString('base64url')
        const result=db.prepare('INSERT INTO user(login,display_name,password_hash,organization_id,is_admin,must_change_password) VALUES(?,?,?,?,0,1)').run(login,displayName,passwordHash(temporaryPassword),actor.organization_id)
        const id=Number(result.lastInsertRowid)
        db.prepare('INSERT INTO security_audit(actor_id,action,target) VALUES(?,?,?)').run(actor.id,'account.created',`user:${id}`)
        return json(res,201,{user:{id,login,display_name:displayName,is_admin:false,must_change_password:true},temporary_password:temporaryPassword})
      }
      if (req.method === 'GET' && path === '/api/customers') {
        const q = `%${url.searchParams.get('q') || ''}%`
        const rows = db.prepare(`SELECT c.id,c.name,c.owner_id,c.stage,c.next_step,c.project_url,c.types_json,c.aliases,c.industry,c.region,c.website,c.relationship_status,c.updated_at, u.display_name owner_name FROM customer c JOIN user u ON u.id=c.owner_id WHERE c.organization_id=? AND c.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (c.name LIKE ? OR c.aliases LIKE ? OR c.next_step LIKE ? OR EXISTS(SELECT 1 FROM contact x WHERE x.customer_id=c.id AND (x.visibility='org' OR (x.visibility='team' AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership mx WHERE mx.customer_id=c.id AND mx.user_id=?))) OR (x.visibility='private' AND x.maintainer_id=?)) AND (x.name LIKE ? OR x.role LIKE ? OR x.phone LIKE ? OR x.email LIKE ?)) OR EXISTS(SELECT 1 FROM customer_tag ct JOIN tag t ON t.id=ct.tag_id WHERE ct.customer_id=c.id AND t.name LIKE ?)) ORDER BY c.updated_at DESC`).all(actor.organization_id,actor.id,actor.id,q,q,q,actor.id,actor.id,actor.id,q,q,q,q,q)
        return json(res,200,{items:rows,total:rows.length})
      }
      if (req.method === 'GET' && path === '/api/atlas/home') {
        const customers=db.prepare(`SELECT c.id,c.name,c.owner_id,c.stage,c.next_step,c.updated_at,c.archived_at,u.display_name owner_name FROM customer c JOIN user u ON u.id=c.owner_id WHERE c.organization_id=? AND c.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY c.updated_at DESC`).all(actor.organization_id,actor.id,actor.id)
        const opportunities=db.prepare(`SELECT o.id,o.title,o.stage,o.next_step,o.due_at,o.updated_at,o.customer_id,c.name customer_name,o.owner_id,o.contract_status,o.invoice_status,o.payment_status,o.contract_next,o.invoice_next,o.payment_next,o.contract_due_at,o.invoice_due_at,o.payment_due_at FROM opportunity o JOIN customer c ON c.id=o.customer_id WHERE c.organization_id=? AND o.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?))`).all(actor.organization_id,actor.id,actor.id)
        const projects=db.prepare(`SELECT p.*,c.name customer_name FROM project p JOIN customer c ON c.id=p.customer_id WHERE c.organization_id=? AND p.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?))`).all(actor.organization_id,actor.id,actor.id)
        const tasks=db.prepare(`SELECT t.id,t.title,t.status,t.assignee_id,t.due_at,t.result,t.customer_id,c.name customer_name,t.opportunity_id,o.title opportunity_title,p.id project_id,p.title project_title FROM task t JOIN customer c ON c.id=t.customer_id LEFT JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id AND o.archived_at IS NULL LEFT JOIN project p ON p.opportunity_id=o.id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE t.assignee_id=? AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?))`).all(actor.id,actor.id,actor.id)
        const drafts=db.prepare("SELECT d.id,d.customer_id,d.task_title,d.summary,d.schema_json,d.revision,d.created_at,c.name customer_name FROM draft d LEFT JOIN customer c ON c.id=d.customer_id WHERE d.owner_id=? AND d.status='pending_confirmation' ORDER BY d.id DESC").all(actor.id).map(d=>{let schema={};try{schema=JSON.parse(d.schema_json||'{}')}catch{}return{id:d.id,customer_id:d.customer_id,task_title:d.task_title||schema.todo?.title||'',summary:d.summary||schema.followup?.summary||schema.followup?.body||'',customer_name:d.customer_name||schema.customer?.name||'',revision:d.revision,created_at:d.created_at}})
        const financial_reminders=opportunities.flatMap(o=>[['contract','合同','contract_status','contract_next','contract_due_at'],['invoice','开票','invoice_status','invoice_next','invoice_due_at'],['payment','回款','payment_status','payment_next','payment_due_at']].filter(([kind,label,status,next,due])=>!['complete','signed','not_applicable'].includes(o[status])&&String(o[next]||'').trim()).map(([kind,label,status,next,due])=>({id:`${kind}-${o.id}`,opportunity_id:o.id,customer_id:o.customer_id,customer_name:o.customer_name,title:o.title,kind,label,status:o[status],next_step:o[next],due_at:o[due]})))
        const recentEvents=db.prepare(`SELECT e.id,e.kind,e.summary,e.event_at,e.customer_id,c.name customer_name,e.opportunity_id,e.project_id FROM business_event e JOIN customer c ON c.id=e.customer_id WHERE e.visibility='team' AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY e.event_at DESC,e.id DESC LIMIT 12`).all(actor.id,actor.id)
        const recentFollowups=db.prepare(`SELECT 'F-'||f.id id,'followup' kind,CASE WHEN f.visibility='org_summary' THEN f.summary ELSE f.body END summary,f.created_at event_at,f.customer_id,c.name customer_name,NULL opportunity_id,NULL project_id FROM followup f JOIN customer c ON c.id=f.customer_id WHERE f.visibility IN ('team','org_summary') AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY f.created_at DESC,f.id DESC LIMIT 12`).all(actor.id,actor.id)
        const recent_activity=[...recentEvents,...recentFollowups].sort((a,b)=>String(b.event_at).localeCompare(String(a.event_at))||String(b.id).localeCompare(String(a.id))).slice(0,12)
        return json(res,200,{app:{app_id:'partner-atlas',name:'伙伴星图 Mini',home_url:'/',available:true,login:'独立星图账号'},metrics:{partners:customers.length,opportunities:opportunities.filter(o=>['inquiry','qualified','proposal','quoted','negotiation'].includes(o.stage)).length,projects:projects.filter(p=>['not_started','in_progress','acceptance'].includes(p.status)).length,todos:tasks.filter(t=>t.status==='open').length+drafts.length+financial_reminders.length},customers,opportunities,projects,tasks,drafts,financial_reminders,recent_activity})
      }
      if (req.method === 'GET' && path === '/api/atlas/search') {
        const q=`%${url.searchParams.get('q')||''}%`,customers=db.prepare(`SELECT c.id,c.name,c.next_step,c.owner_id,'partner' type FROM customer c WHERE c.organization_id=? AND c.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (c.name LIKE ? OR c.aliases LIKE ? OR c.next_step LIKE ?)`).all(actor.organization_id,actor.id,actor.id,q,q,q)
        const opportunities=db.prepare(`SELECT o.id,o.customer_id,c.name customer_name,o.title,o.stage,o.next_step,o.due_at,o.updated_at,o.owner_id,u.display_name owner_name,'opportunity' type FROM opportunity o JOIN customer c ON c.id=o.customer_id LEFT JOIN user u ON u.id=o.owner_id WHERE c.organization_id=? AND o.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (o.title LIKE ? OR o.next_step LIKE ? OR c.name LIKE ?)`).all(actor.organization_id,actor.id,actor.id,q,q,q)
        const projects=db.prepare(`SELECT p.id,p.customer_id,c.name customer_name,p.title,p.status stage,p.next_step,p.updated_at,p.owner_id,u.display_name owner_name,'project' type FROM project p JOIN customer c ON c.id=p.customer_id LEFT JOIN user u ON u.id=p.owner_id WHERE c.organization_id=? AND p.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (p.title LIKE ? OR p.next_step LIKE ? OR c.name LIKE ?)`).all(actor.organization_id,actor.id,actor.id,q,q,q)
        return json(res,200,{items:[...customers,...opportunities,...projects],total:customers.length+opportunities.length+projects.length})
      }
      if (req.method === 'GET' && path === '/api/projects') {
        const items=db.prepare(`SELECT p.*,c.name customer_name,u.display_name owner_name FROM project p JOIN customer c ON c.id=p.customer_id LEFT JOIN user u ON u.id=p.owner_id WHERE c.organization_id=? AND p.archived_at IS NULL AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY p.updated_at DESC`).all(actor.organization_id,actor.id,actor.id)
        return json(res,200,{items,total:items.length})
      }
      if (req.method === 'GET' && path === '/api/org-summaries') {
        const rows = db.prepare(`SELECT f.id,f.summary,f.created_at,u.display_name author_name FROM followup f JOIN customer c ON c.id=f.customer_id JOIN user u ON u.id=f.author_id WHERE c.organization_id=? AND f.visibility='org_summary' AND f.summary IS NOT NULL ORDER BY f.created_at DESC`).all(actor.organization_id)
        return json(res,200,{items:rows,total:rows.length})
      }
      const customerMatch = path.match(/^\/api\/customers\/(\d+)$/)
      if (req.method === 'GET' && customerMatch) return json(res,200,customerView(db,actor.id,Number(customerMatch[1])))
      const oppCollection=path.match(/^\/api\/customers\/(\d+)\/opportunities$/)
      if(oppCollection&&req.method==='POST'){
        const cid=Number(oppCollection[1]);if(!canEdit(db,actor.id,cid))throw fail(404,'伙伴不存在')
        const body=await readBody(req),stage=body.stage||'inquiry';if(!['inquiry','qualified','proposal','negotiation','quoted','won','paused','lost','cancelled'].includes(stage))throw fail(400,'商机阶段不正确')
        const ownerId=Number(body.owner_id)||actor.id;if(!db.prepare('SELECT 1 FROM user WHERE id=? AND organization_id=? AND active=1').get(ownerId,actor.organization_id))throw fail(400,'商机负责人必须是当前组织有效成员')
        const r=db.prepare('INSERT INTO opportunity(customer_id,title,stage,next_step,due_at,owner_id,requirement,notes) VALUES(?,?,?,?,?,?,?,?)').run(cid,required(body.title,'商机名称不能为空'),stage,String(body.next_step||''),body.due_at||null,ownerId,String(body.requirement||''),String(body.notes||''));db.prepare('INSERT INTO business_event(id,customer_id,opportunity_id,actor_id,kind,summary) VALUES(?,?,?,?,?,?)').run(`EV-${randomBytes(8).toString('hex')}`,cid,Number(r.lastInsertRowid),actor.id,'opportunity.created',`新增商机：${body.title}`);return json(res,201,{id:Number(r.lastInsertRowid),stage})
      }
      const customerPatch=path.match(/^\/api\/customers\/(\d+)$/)
      if(customerPatch&&req.method==='PATCH'){
        const id=Number(customerPatch[1]),body=await readBody(req)
        if(!canEdit(db,actor.id,id))throw fail(404,'伙伴不存在')
        const fields={name:'name',next_step:'next_step',aliases:'aliases',industry:'industry',region:'region',website:'website',description:'description',relationship_source:'relationship_source',relationship_status:'relationship_status',notes:'notes',next_due_at:'next_due_at'}
        const sets=[],values=[]
        for(const [key,column] of Object.entries(fields))if(body[key]!==undefined){sets.push(`${column}=?`);values.push(String(body[key]))}
        if(body.owner_id!==undefined){const owner=db.prepare('SELECT 1 FROM user WHERE id=? AND organization_id=? AND active=1').get(Number(body.owner_id),actor.organization_id);if(!owner)throw fail(400,'主负责人必须是当前组织有效成员');sets.push('owner_id=?');values.push(Number(body.owner_id))}
        if(body.types!==undefined){if(!Array.isArray(body.types)||!body.types.length)throw fail(400,'至少选择一种伙伴类型');sets.push('types_json=?');values.push(JSON.stringify(body.types))}
        if(body.archived===true){sets.push('archived_at=CURRENT_TIMESTAMP')}
        if(body.archived===false){sets.push('archived_at=NULL')}
        if(sets.length){sets.push('updated_at=CURRENT_TIMESTAMP','version=version+1');db.prepare(`UPDATE customer SET ${sets.join(',')} WHERE id=?`).run(...values,id)}
        if(Array.isArray(body.tags)){db.prepare('DELETE FROM customer_tag WHERE customer_id=?').run(id);for(const label of body.tags){db.prepare('INSERT INTO tag(name) VALUES(?) ON CONFLICT(name) DO NOTHING').run(String(label));const t=db.prepare('SELECT id FROM tag WHERE name=?').get(String(label));db.prepare('INSERT OR IGNORE INTO customer_tag VALUES(?,?)').run(id,t.id)}}
        audit(db,actor.id,'customer.updated',`customer:${id}`);return json(res,200,{id,updated:true})
      }
      const contactCollection=path.match(/^\/api\/customers\/(\d+)\/contacts$/)
      if(contactCollection&&req.method==='POST'){
        const cid=Number(contactCollection[1]),body=await readBody(req);if(!canEdit(db,actor.id,cid))throw fail(404,'伙伴不存在')
        if(body.visibility&&!['private','team','org'].includes(body.visibility))throw fail(400,'联系人可见范围不正确')
        const maintainer=body.maintainer_id===undefined?actor.id:Number(body.maintainer_id)
        if(!db.prepare('SELECT 1 FROM user WHERE id=? AND organization_id=? AND active=1').get(maintainer,actor.organization_id))throw fail(400,'联络维护人必须是当前组织有效成员')
        const result=db.prepare('INSERT INTO contact(customer_id,name,role,phone,wechat,email,other,maintainer_id,visibility,notes) VALUES(?,?,?,?,?,?,?,?,?,?)').run(cid,required(body.name,'联系人姓名不能为空'),String(body.role||''),String(body.phone||''),String(body.wechat||''),String(body.email||''),String(body.other||''),maintainer,body.visibility||'private',String(body.notes||''))
        audit(db,actor.id,'contact.created',`contact:${Number(result.lastInsertRowid)}`);return json(res,201,{id:Number(result.lastInsertRowid)})
      }
      const contactMatch=path.match(/^\/api\/contacts\/(\d+)$/)
      if(contactMatch&&req.method==='PATCH'){
        const id=Number(contactMatch[1]),contact=db.prepare('SELECT * FROM contact WHERE id=?').get(id);if(!contact||!canEdit(db,actor.id,contact.customer_id))throw fail(404,'联系人不存在')
        const body=await readBody(req),columns=['name','role','phone','wechat','email','other','maintainer_id','visibility','notes'],sets=[],values=[]
        for(const key of columns)if(body[key]!==undefined){if(key==='name'&&!String(body[key]).trim())throw fail(400,'联系人姓名不能为空');if(key==='visibility'&&!['private','team','org'].includes(body[key]))throw fail(400,'联系人可见范围不正确');sets.push(`${key}=?`);values.push(key==='maintainer_id'?Number(body[key]):String(body[key]))}
        if(sets.length)db.prepare(`UPDATE contact SET ${sets.join(',')} WHERE id=?`).run(...values,id)
        audit(db,actor.id,'contact.updated',`contact:${id}`);return json(res,200,{id,updated:true})
      }
      if(contactMatch&&req.method==='DELETE'){
        const id=Number(contactMatch[1]),contact=db.prepare('SELECT * FROM contact WHERE id=?').get(id);if(!contact||!canEdit(db,actor.id,contact.customer_id))throw fail(404,'联系人不存在')
        db.prepare('DELETE FROM contact WHERE id=?').run(id);audit(db,actor.id,'contact.deleted',`contact:${id}`);return json(res,200,{id,deleted:true})
      }
      const relationCollection=path.match(/^\/api\/customers\/(\d+)\/relations$/)
      if(relationCollection&&req.method==='POST'){
        const from=Number(relationCollection[1]),body=await readBody(req),to=Number(body.to_customer_id);if(!canEdit(db,actor.id,from)||!canEdit(db,actor.id,to))throw fail(404,'关联伙伴不存在或不可访问')
        const result=db.prepare('INSERT INTO partner_relation(from_customer_id,to_customer_id,kind,notes,created_by) VALUES(?,?,?,?,?)').run(from,to,required(body.kind,'关系类型不能为空'),String(body.notes||''),actor.id)
        audit(db,actor.id,'partner_relation.created',`relation:${Number(result.lastInsertRowid)}`);return json(res,201,{id:Number(result.lastInsertRowid)})
      }
      const collabMatch = path.match(/^\/api\/customers\/(\d+)\/collaborators(?:\/(\d+))?$/)
      if (collabMatch && req.method === 'POST' && !collabMatch[2]) {
        const cid=Number(collabMatch[1]); requireOwner(db,actor.id,cid); const body=await readBody(req)
        const target=db.prepare('SELECT id FROM user WHERE login=? AND organization_id=? AND active=1').get(String(body.login || ''),actor.organization_id)
        if (!target || target.id===actor.id) throw fail(400,'协作者无效')
        const role=['manager','editor','viewer'].includes(body.role)?body.role:'editor'
        db.prepare('INSERT INTO membership(customer_id,user_id,role) VALUES(?,?,?) ON CONFLICT(customer_id,user_id) DO UPDATE SET role=excluded.role').run(cid,target.id,role);db.prepare('INSERT INTO security_audit(actor_id,action,target) VALUES(?,?,?)').run(actor.id,'membership.granted',`customer:${cid};user:${target.id};role:${role}`)
        return json(res,200,{user_id:target.id,role})
      }
      if (collabMatch && req.method === 'DELETE' && collabMatch[2]) {
        const cid=Number(collabMatch[1]), uid=Number(collabMatch[2]); requireOwner(db,actor.id,cid)
        db.prepare('DELETE FROM membership WHERE customer_id=? AND user_id=?').run(cid,uid);db.prepare('INSERT INTO security_audit(actor_id,action,target) VALUES(?,?,?)').run(actor.id,'membership.revoked',`customer:${cid};user:${uid}`)
        return json(res,200,{revoked:true})
      }
      if(req.method==='POST'&&path==='/api/assets'){
        const body=await readBody(req),visibility=body.visibility||'team';if(!['private','team','org'].includes(visibility))throw fail(400,'资料可见范围不正确')
        let customerId=Number(body.customer_id)||null,opportunityId=Number(body.opportunity_id)||null,projectId=Number(body.project_id)||null
        if([customerId,opportunityId,projectId].filter(Boolean).length!==1)throw fail(400,'资料必须且只能关联一个伙伴、商机或项目')
        if(opportunityId){const o=db.prepare('SELECT customer_id FROM opportunity WHERE id=? AND archived_at IS NULL').get(opportunityId);if(!o)throw fail(404,'商机不存在');customerId=o.customer_id}
        if(projectId){const p=db.prepare('SELECT customer_id FROM project WHERE id=? AND archived_at IS NULL').get(projectId);if(!p)throw fail(404,'项目不存在');customerId=p.customer_id}
        if(!canEdit(db,actor.id,customerId))throw fail(404,'业务对象不存在')
        const url=required(String(body.url||''),'资料链接不能为空');let parsed;try{parsed=new URL(url)}catch{throw fail(400,'资料链接格式不正确')}if(!['http:','https:'].includes(parsed.protocol))throw fail(400,'仅支持 HTTP 或 HTTPS 资料链接')
        const r=db.prepare('INSERT INTO business_asset(customer_id,opportunity_id,project_id,title,url,description,visibility,created_by) VALUES(?,?,?,?,?,?,?,?)').run(customerId,opportunityId||null,projectId||null,required(String(body.title||''),'资料名称不能为空'),url,String(body.description||''),visibility,actor.id)
        db.prepare("INSERT INTO business_event(id,customer_id,opportunity_id,project_id,actor_id,kind,summary) VALUES(?,?,?,?,?,'asset.linked',?)").run(`EV-${randomBytes(8).toString('hex')}`,customerId,opportunityId||null,projectId||null,actor.id,`添加资料：${body.title}`);audit(db,actor.id,'asset.created',`asset:${Number(r.lastInsertRowid)}`);return json(res,201,{id:Number(r.lastInsertRowid)})
      }
      if (req.method === 'POST' && path === '/api/tasks') {
        const body=await readBody(req); const cid=Number(body.customer_id)
        if (!canEdit(db,actor.id,cid)) throw fail(403,'没有创建团队任务的权限')
        if(body.opportunity_id){const opportunity=db.prepare('SELECT customer_id FROM opportunity WHERE id=? AND archived_at IS NULL').get(Number(body.opportunity_id));if(!opportunity||opportunity.customer_id!==cid)throw fail(400,'任务关联商机必须属于当前伙伴')}
        if (!isMember(db,cid,Number(body.assignee_id)) && !isOwner(db,cid,Number(body.assignee_id))) throw fail(400,'受派人必须是客户负责人或有效协作者')
        const r=db.prepare('INSERT INTO task(customer_id,opportunity_id,assignee_id,created_by,title,due_at) VALUES(?,?,?,?,?,?)').run(cid,body.opportunity_id || null,body.assignee_id,actor.id,required(body.title,'任务标题不能为空'),body.due_at || null)
        audit(db,actor.id,'task.assigned',`task:${Number(r.lastInsertRowid)}`);return json(res,201,{id:Number(r.lastInsertRowid)})
      }
      if(req.method==='POST'&&path==='/api/projects'){
        const body=await readBody(req),customerId=Number(body.customer_id)
        if(!canEdit(db,actor.id,customerId))throw fail(404,'伙伴不存在')
        const ownerId=Number(body.owner_id)||actor.id,owner=db.prepare('SELECT 1 FROM user WHERE id=? AND organization_id=? AND active=1').get(ownerId,actor.organization_id)
        if(!owner)throw fail(400,'项目负责人必须是当前组织有效成员')
        const status=body.status||'not_started';if(!['not_started','in_progress','acceptance','delivered','ended','paused'].includes(status))throw fail(400,'项目状态不正确')
        if(body.opportunity_id){const o=db.prepare('SELECT * FROM opportunity WHERE id=? AND customer_id=?').get(Number(body.opportunity_id),customerId);if(!o)throw fail(400,'来源商机与伙伴不匹配');if(!canEdit(db,actor.id,customerId))throw fail(403,'没有关联商机权限')}
        try{const r=db.prepare('INSERT INTO project(customer_id,opportunity_id,title,owner_id,status,goal,planned_delivery_at,next_step,notes) VALUES(?,?,?,?,?,?,?,?,?)').run(customerId,Number(body.opportunity_id)||null,required(body.title,'项目名称不能为空'),ownerId,status,String(body.goal||''),body.planned_delivery_at||null,String(body.next_step||''),String(body.notes||''));db.prepare("INSERT INTO business_event(id,customer_id,opportunity_id,project_id,actor_id,kind,summary) VALUES(?,?,?,?,?,'project.created',?)").run(`EV-${randomBytes(8).toString('hex')}`,customerId,Number(body.opportunity_id)||null,Number(r.lastInsertRowid),actor.id,`创建项目：${body.title}`);return json(res,201,{id:Number(r.lastInsertRowid),status})}catch(error){if(String(error.message).includes('UNIQUE'))throw fail(409,'该商机已关联主要交付项目');throw error}
      }
      const projectPatch=path.match(/^\/api\/projects\/(\d+)$/)
      if(projectPatch&&req.method==='PATCH'){
        const id=Number(projectPatch[1]),project=db.prepare('SELECT * FROM project WHERE id=?').get(id);if(!project||!canEdit(db,actor.id,project.customer_id))throw fail(404,'项目不存在')
        const body=await readBody(req),nextStatus=body.status??project.status;if(!['not_started','in_progress','acceptance','delivered','ended','paused'].includes(nextStatus))throw fail(400,'项目状态不正确')
        const allowed=['title','status','goal','planned_delivery_at','next_step','notes','owner_id'],sets=[],values=[]
        for(const key of allowed)if(body[key]!==undefined){if(key==='owner_id'&&!db.prepare('SELECT 1 FROM user WHERE id=? AND organization_id=? AND active=1').get(Number(body[key]),actor.organization_id))throw fail(400,'项目负责人必须是当前组织有效成员');sets.push(`${key}=?`);values.push(key==='owner_id'?Number(body[key]):body[key])}
        if(sets.length){sets.push('updated_at=CURRENT_TIMESTAMP');db.prepare(`UPDATE project SET ${sets.join(',')} WHERE id=?`).run(...values,id)}
        if(body.status&&body.status!==project.status)db.prepare('INSERT INTO business_event(id,customer_id,opportunity_id,project_id,actor_id,kind,summary) VALUES(?,?,?,?,?,?,?)').run(`EV-${randomBytes(8).toString('hex')}`,project.customer_id,project.opportunity_id,id,actor.id,'project.status',`项目状态：${statusName(project.status)} → ${statusName(body.status)}`)
        return json(res,200,{id,updated:true})
      }
      const convertWon=path.match(/^\/api\/opportunities\/(\d+)\/win$/)
      if(convertWon&&req.method==='POST'){
        const id=Number(convertWon[1]),opp=db.prepare('SELECT * FROM opportunity WHERE id=?').get(id);if(!opp||!canEdit(db,actor.id,opp.customer_id))throw fail(404,'商机不存在')
        const body=await readBody(req),key=required(String(body.request_key||''),'缺少 request_key'),payloadHash=hash(stable(body)),prior=db.prepare("SELECT payload_hash,response_json FROM idempotency_receipt WHERE actor_id=? AND operation='opportunity.win' AND request_key=?").get(actor.id,key)
        if(prior){if(prior.payload_hash!==payloadHash)throw fail(409,'request_key_conflict');return json(res,200,{...JSON.parse(prior.response_json),idempotent_replay:true})}
        db.exec('BEGIN IMMEDIATE');try{const current=db.prepare('SELECT stage FROM opportunity WHERE id=?').get(id);if(current.stage==='won'){const existing=db.prepare('SELECT id FROM project WHERE opportunity_id=?').get(id);const response={opportunity_id:id,stage:'won',project_id:existing?.id||null,already_won:true};db.prepare("INSERT INTO idempotency_receipt(actor_id,operation,request_key,payload_hash,response_json) VALUES(?,'opportunity.win',?,?,?)").run(actor.id,key,payloadHash,JSON.stringify(response));db.exec('COMMIT');return json(res,200,response)}
          db.prepare("UPDATE opportunity SET stage='won',updated_at=CURRENT_TIMESTAMP,version=version+1 WHERE id=?").run(id);db.prepare('INSERT INTO business_event(id,customer_id,opportunity_id,actor_id,kind,summary) VALUES(?,?,?,?,?,?)').run(`EV-${randomBytes(8).toString('hex')}`,opp.customer_id,id,actor.id,'opportunity.won',`商机成交：${opp.title}`);let projectId=null
          if(body.project_choice==='create'){const status=body.project?.status||'not_started',ownerId=Number(body.project?.owner_id)||actor.id;const result=db.prepare('INSERT INTO project(customer_id,opportunity_id,title,owner_id,status,goal,planned_delivery_at,next_step,notes) VALUES(?,?,?,?,?,?,?,?,?)').run(opp.customer_id,id,required(body.project?.title||opp.title,'项目名称不能为空'),ownerId,status,String(body.project?.goal||''),body.project?.planned_delivery_at||null,String(body.project?.next_step||''),String(body.project?.notes||''));projectId=Number(result.lastInsertRowid);db.prepare("INSERT INTO business_event(id,customer_id,opportunity_id,project_id,actor_id,kind,summary) VALUES(?,?,?,?,?,'project.created',?)").run(`EV-${randomBytes(8).toString('hex')}`,opp.customer_id,id,projectId,actor.id,`创建项目：${body.project?.title||opp.title}`)}else if(body.project_choice==='link'){const p=db.prepare('SELECT id,opportunity_id FROM project WHERE id=? AND customer_id=?').get(Number(body.project_id),opp.customer_id);if(!p)throw fail(400,'关联项目不存在或不属于该伙伴');if(p.opportunity_id&&p.opportunity_id!==id)throw fail(409,'该项目已关联其他商机');const linked=db.prepare('UPDATE project SET opportunity_id=? WHERE id=? AND opportunity_id IS NULL').run(id,p.id);projectId=p.id;if(linked.changes)db.prepare("INSERT INTO business_event(id,customer_id,opportunity_id,project_id,actor_id,kind,summary) VALUES(?,?,?,?,?,'project.linked',?)").run(`EV-${randomBytes(8).toString('hex')}`,opp.customer_id,id,p.id,actor.id,`关联交付项目：${p.id}`)}else if(body.project_choice!=='later')throw fail(400,'请选择创建、关联或暂不创建项目')
          const response={opportunity_id:id,stage:'won',project_id:projectId};db.prepare("INSERT INTO idempotency_receipt(actor_id,operation,request_key,payload_hash,response_json) VALUES(?,'opportunity.win',?,?,?)").run(actor.id,key,payloadHash,JSON.stringify(response));db.exec('COMMIT');return json(res,200,response)
        }catch(error){db.exec('ROLLBACK');throw error}
      }
      if (req.method === 'GET' && path === '/api/tasks') {
        const view=url.searchParams.get('view') || 'personal'
        if (view==='personal') {
          const items=db.prepare(`SELECT t.*,c.name customer_name,u.display_name assignee_name,o.title opportunity_title,p.id project_id,p.title project_title FROM task t JOIN customer c ON c.id=t.customer_id JOIN user u ON u.id=t.assignee_id LEFT JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id AND o.archived_at IS NULL LEFT JOIN project p ON p.opportunity_id=o.id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE t.assignee_id=? AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) ORDER BY t.status,t.id DESC`).all(actor.id,actor.id,actor.id)
          return json(res,200,{items,total:items.length})
        }
        if (view==='team') {
          const items=db.prepare(`SELECT t.*,c.name customer_name,u.display_name assignee_name,o.title opportunity_title,p.id project_id,p.title project_title FROM task t JOIN customer c ON c.id=t.customer_id JOIN user u ON u.id=t.assignee_id LEFT JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id AND o.archived_at IS NULL LEFT JOIN project p ON p.opportunity_id=o.id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=?)) AND (c.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=c.id AND m.user_id=? AND m.role IN ('manager','editor'))) ORDER BY t.status,t.id DESC`).all(actor.id,actor.id,actor.id,actor.id)
          return json(res,200,{items,total:items.length})
        }
        throw fail(400,'工作台视图不正确')
      }
      const taskMatch=path.match(/^\/api\/tasks\/(\d+)$/)
      if (taskMatch && req.method==='PATCH') {
        const body=await readBody(req); const task=db.prepare('SELECT * FROM task WHERE id=?').get(Number(taskMatch[1]))
        if (!task || (!isMember(db,task.customer_id,actor.id) && !isOwner(db,task.customer_id,actor.id))) throw fail(404,'任务不存在')
        if (task.assignee_id!==actor.id) throw fail(403,'只能提交分配给自己的任务结果')
        const result=required(body.result,'请填写任务结果');if(task.status==='done'){if(task.result===result)return json(res,200,{id:task.id,status:'done',idempotent_replay:true});throw fail(409,'任务已完成；需要更正时请由负责人重新指派或重开任务')}db.exec('BEGIN IMMEDIATE');try{db.prepare("UPDATE task SET status='done',result=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(result,task.id);const linkedProject=task.opportunity_id?db.prepare('SELECT id FROM project WHERE opportunity_id=?').get(task.opportunity_id):null;db.prepare('INSERT INTO business_event(id,customer_id,opportunity_id,project_id,actor_id,kind,summary) VALUES(?,?,?,?,?,?,?)').run(`EV-${randomBytes(8).toString('hex')}`,task.customer_id,task.opportunity_id,linkedProject?.id||null,actor.id,'task.completed',`完成协作任务：${task.title}；结果：${result}`);audit(db,actor.id,'task.completed',`task:${task.id}`);db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}return json(res,200,{id:task.id,status:'done'})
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
        const body=await readBody(req),stage=body.stage||opp.stage
        if (!['inquiry','qualified','proposal','negotiation','quoted','won','paused','lost','cancelled'].includes(stage)) throw fail(400,'商机阶段不正确')
        const map={stage:'stage',next_step:'next_step',requirement:'requirement',due_at:'due_at',owner_id:'owner_id',contract_status:'contract_status',invoice_status:'invoice_status',payment_status:'payment_status',contract_next:'contract_next',invoice_next:'invoice_next',payment_next:'payment_next',contract_due_at:'contract_due_at',invoice_due_at:'invoice_due_at',payment_due_at:'payment_due_at',notes:'notes',closed_reason:'closed_reason'},sets=[],values=[]
        for(const [key,column] of Object.entries(map))if(body[key]!==undefined){sets.push(`${column}=?`);values.push(key==='owner_id'?Number(body[key]):body[key])}
        if(body.archived===true)sets.push('archived_at=CURRENT_TIMESTAMP');if(body.archived===false)sets.push('archived_at=NULL')
        if(sets.length){sets.push('updated_at=CURRENT_TIMESTAMP','version=version+1');db.prepare(`UPDATE opportunity SET ${sets.join(',')} WHERE id=?`).run(...values,id)}
        if(stage!==opp.stage){const exists=db.prepare('SELECT 1 FROM business_event WHERE opportunity_id=? AND kind=? AND summary=?').get(id,'opportunity.status',`商机阶段：${statusName(opp.stage)} → ${statusName(stage)}`);if(!exists)db.prepare('INSERT INTO business_event(id,customer_id,opportunity_id,actor_id,kind,summary) VALUES(?,?,?,?,?,?)').run(`EV-${randomBytes(8).toString('hex')}`,opp.customer_id,id,actor.id,'opportunity.status',`商机阶段：${statusName(opp.stage)} → ${statusName(stage)}`)}
        for(const [key,title] of [['contract_status','合同'],['invoice_status','开票'],['payment_status','回款']])if(body[key]!==undefined&&body[key]!==opp[key])db.prepare('INSERT INTO business_event(id,customer_id,opportunity_id,actor_id,kind,summary) VALUES(?,?,?,?,?,?)').run(`EV-${randomBytes(8).toString('hex')}`,opp.customer_id,id,actor.id,`opportunity.${key}`,`${title}状态：${statusName(opp[key])} → ${statusName(body[key])}`)
        for(const [nextKey,dueKey,title] of [['contract_next','contract_due_at','合同'],['invoice_next','invoice_due_at','开票'],['payment_next','payment_due_at','回款']])if(body[nextKey]!==undefined||body[dueKey]!==undefined){const next=body[nextKey]??opp[nextKey],due=body[dueKey]??opp[dueKey];if(next!==opp[nextKey]||due!==opp[dueKey])db.prepare('INSERT INTO business_event(id,customer_id,opportunity_id,actor_id,kind,summary) VALUES(?,?,?,?,?,?)').run(`EV-${randomBytes(8).toString('hex')}`,opp.customer_id,id,actor.id,'opportunity.finance_action',`${title}行动更新：${next||'未安排'}${due?` · 计划日期 ${due}`:''}`)}
        return json(res,200,{id,stage})
      }
      throw fail(404,'接口不存在')
    } catch (error) {
      json(res,error.status || 500,{error:error.status?error.message:'服务内部错误',code:error.status?(error.code||'request_failed'):'internal_error',...(error.details?{details:error.details}:{})})
    }
  })
  return { server: app, db, close: () => { app.close(); db.close() } }
}

function passwordHash(password) { const salt=randomBytes(16).toString('hex'); return `${salt}:${scryptSync(password,salt,64).toString('hex')}` }
function verifyPassword(password,stored) { try { const [salt,expected]=stored.split(':'); const actual=scryptSync(password,salt,64); const wanted=Buffer.from(expected,'hex'); return actual.length===wanted.length && timingSafeEqual(actual,wanted) } catch { return false } }
async function readBody(req) { let raw=''; for await (const chunk of req) { raw+=chunk; if(raw.length>1_000_000) throw fail(413,'请求过大') }; try{return raw?JSON.parse(raw):{}}catch{throw fail(400,'JSON 格式不正确')} }
function readCookie(req,name) { return (req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1) || '' }
function readBearer(req){const match=String(req.headers.authorization||'').match(/^Bearer\s+(.+)$/i);return match?.[1]||''}
function requireActor(req,db) { const token=readCookie(req,cookieName); if(!token) throw fail(401,'请先登录'); const session=db.prepare('SELECT user_id FROM session WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?').get(hash(token),Date.now()); if(!session) throw fail(401,'登录已失效，请重新登录'); const actor=db.prepare('SELECT * FROM user WHERE id=? AND active=1').get(session.user_id); if(!actor) throw fail(401,'登录已失效，请重新登录'); return actor }
function agentContext(req,db,action){const token=readBearer(req);if(!token)throw fail(401,'agent credential required');const row=db.prepare('SELECT * FROM agent_token WHERE token_hash=? AND revoked_at IS NULL AND expires_at>? AND activated_at IS NOT NULL').get(hash(token),Date.now());if(!row)throw fail(401,'credential_invalid_or_revoked','credential_invalid_or_revoked');const scopes=JSON.parse(row.scopes_json);if(action&&!scopes.some(s=>s.module==='atlas'&&s.actions.includes(action)&&s.range==='own'))throw fail(403,'insufficient_scope','insufficient_scope');const actor=db.prepare('SELECT * FROM user WHERE id=? AND active=1').get(row.user_id);if(!actor)throw fail(401,'credential_invalid_or_revoked','credential_invalid_or_revoked');return{actor,token:row,scopes}}
function normalizeScopes(scopes){if(!Array.isArray(scopes)||!scopes.length)return null;const allowed=new Set(['read','draft.create']),normalized=[];for(const s of scopes){if(s?.module!=='atlas'||s.range!=='own'||!Array.isArray(s.actions)||!s.actions.length||s.actions.some(a=>!allowed.has(a)))return null;for(const action of s.actions)if(!normalized.some(x=>x.module==='atlas'&&x.range==='own'&&x.actions.includes(action)))normalized.push({module:'atlas',actions:[action],range:'own'})}return normalized}
function required(value,message) { if(typeof value!=='string' || !value.trim()) throw fail(400,message); return value.trim() }
const isOwner=(db,cid,uid)=>!!db.prepare('SELECT 1 FROM customer WHERE id=? AND owner_id=?').get(cid,uid)
const isMember=(db,cid,uid)=>!!db.prepare('SELECT 1 FROM membership WHERE customer_id=? AND user_id=?').get(cid,uid)
const canAccess=(db,uid,cid)=>isOwner(db,cid,uid)||isMember(db,cid,uid)
function canEdit(db,uid,cid) { return isOwner(db,cid,uid)||!!db.prepare("SELECT 1 FROM membership WHERE customer_id=? AND user_id=? AND role IN ('manager','editor')").get(cid,uid) }
function requireOwner(db,uid,cid) { if(!isOwner(db,cid,uid)) throw fail(403,'仅客户负责人可管理协作者') }
function customerView(db,uid,cid) {
  if(!canAccess(db,uid,cid)) throw fail(404,'客户不存在')
  const customer=db.prepare('SELECT c.*,u.display_name owner_name FROM customer c JOIN user u ON u.id=c.owner_id WHERE c.id=?').get(cid)
  customer.types=JSON.parse(customer.types_json||'[]').join(' · ')
  customer.contacts=db.prepare("SELECT id,name,role,CASE WHEN visibility='private' AND maintainer_id<>? THEN '' ELSE phone END phone,CASE WHEN visibility='private' AND maintainer_id<>? THEN '' ELSE wechat END wechat,CASE WHEN visibility='private' AND maintainer_id<>? THEN '' ELSE email END email,CASE WHEN visibility='private' AND maintainer_id<>? THEN '' ELSE other END other,maintainer_id,visibility,CASE WHEN visibility='private' AND maintainer_id<>? THEN '' ELSE notes END notes FROM contact WHERE customer_id=? AND (visibility='org' OR (visibility='team' AND (?=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=contact.customer_id AND m.user_id=?))) OR (visibility='private' AND maintainer_id=?)) ORDER BY id").all(uid,uid,uid,uid,uid,cid,uid,customer.owner_id,uid,uid)
  customer.tags=db.prepare('SELECT t.name FROM tag t JOIN customer_tag ct ON ct.tag_id=t.id WHERE ct.customer_id=? ORDER BY t.name').all(cid).map(x=>x.name)
  customer.assets=db.prepare("SELECT id,title,url,description,visibility,created_by,created_at FROM business_asset WHERE customer_id=? AND opportunity_id IS NULL AND project_id IS NULL AND (visibility IN ('team','org') OR created_by=?) ORDER BY created_at,id").all(cid,uid)
  customer.relations=db.prepare(`SELECT r.id,r.kind,r.notes,CASE WHEN r.from_customer_id=? THEN r.to_customer_id ELSE r.from_customer_id END partner_id,p.name partner_name FROM partner_relation r JOIN customer p ON p.id=CASE WHEN r.from_customer_id=? THEN r.to_customer_id ELSE r.from_customer_id END WHERE (r.from_customer_id=? OR r.to_customer_id=?) AND (p.owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=p.id AND m.user_id=?)) ORDER BY r.created_at,r.id`).all(cid,cid,cid,cid,uid,uid)
  customer.members=db.prepare('SELECT u.id,u.login,u.display_name,m.role FROM membership m JOIN user u ON u.id=m.user_id WHERE m.customer_id=? ORDER BY u.id').all(cid)
  customer.opportunities=db.prepare('SELECT * FROM opportunity WHERE customer_id=? AND archived_at IS NULL ORDER BY id').all(cid)
  customer.projects=db.prepare(`SELECT p.id,p.customer_id,p.opportunity_id,p.title,p.status,p.next_step,p.planned_delivery_at,o.title opportunity_title FROM project p LEFT JOIN opportunity o ON o.id=p.opportunity_id AND o.customer_id=p.customer_id AND o.archived_at IS NULL WHERE p.customer_id=? AND p.archived_at IS NULL ORDER BY p.updated_at DESC,p.id DESC`).all(cid)
  customer.followups=db.prepare("SELECT f.id,f.author_id,f.body,f.visibility,f.summary,f.source_id,f.created_at,u.display_name author_name,s.kind source_kind,s.label source_label,CASE WHEN f.author_id=? THEN s.raw_text ELSE NULL END source_raw_text FROM followup f JOIN user u ON u.id=f.author_id LEFT JOIN source s ON s.id=f.source_id WHERE f.customer_id=? AND (f.visibility='team' OR f.visibility='org_summary' OR f.author_id=?) ORDER BY f.id").all(uid,cid,uid)
  customer.private_notes=db.prepare('SELECT n.id,n.author_id,n.body,n.created_at,u.display_name author_name FROM private_note n JOIN user u ON u.id=n.author_id WHERE n.customer_id=? AND n.author_id=? ORDER BY n.id').all(cid,uid).map(n=>({...n,id:`N-${n.id}`}))
  customer.tasks=db.prepare('SELECT t.*,u.display_name assignee_name,o.title opportunity_title,p.id project_id,p.title project_title FROM task t JOIN user u ON u.id=t.assignee_id LEFT JOIN opportunity o ON o.id=t.opportunity_id AND o.customer_id=t.customer_id AND o.archived_at IS NULL LEFT JOIN project p ON p.opportunity_id=o.id AND p.customer_id=t.customer_id AND p.archived_at IS NULL WHERE t.customer_id=? AND (?=? OR t.assignee_id=? OR t.created_by=?) ORDER BY t.id').all(cid,uid,customer.owner_id,uid,uid)
  customer.events=db.prepare("SELECT id,kind,summary,event_at,created_at FROM business_event WHERE customer_id=? AND visibility='team' AND (?=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=business_event.customer_id AND m.user_id=?)) ORDER BY event_at,id").all(cid,uid,customer.owner_id,uid)
  return customer
}
function audit(db,actorId,action,target){db.prepare('INSERT INTO security_audit(actor_id,action,target) VALUES(?,?,?)').run(actorId,action,target)}
function ensureColumn(db,table,column,definition){const columns=db.prepare(`PRAGMA table_info(${table})`).all();if(!columns.some(c=>c.name===column))db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)}
const stable=value=>Array.isArray(value)?`[${value.map(stable).join(',')}]`:value&&typeof value==='object'?`{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`:JSON.stringify(value)
function canonicalDraftConfirmationField(field){return({due_at:'todo.due_at',due_date:'todo.due_at',todo_due_at:'todo.due_at',assignee:'todo.assignee',task_title:'todo.title'})[String(field||'')]||String(field||'')}
function normalizeDraft(input,actor,db,{forcePrivate=false}={}){
  let schema
  if(input?.schema==='partner-atlas.draft.v1')schema=structuredClone(input)
  else{const privateMode=input.visibility==='private';schema={schema:'partner-atlas.draft.v1',request_key:input.request_key,customer:{...(input.customer||{}),id:input.customer_id||input.customer?.id||null,name:input.customer_name||input.customer?.name||'',stage:input.stage||input.customer?.stage||'inquiry',stage_source:input.stage_source||input.customer?.stage_source||'manual'},followup:input.followup||(!privateMode&&input.body?{body:input.body,visibility:input.visibility||'team',source:{kind:'manual',label:input.source_label||'手动录入'}}:null),private_note:input.private_note||(privateMode&&input.body?{body:input.body,visibility:'private'}:null),todo:input.todo||(input.task_title?{title:input.task_title,assignee_id:input.assignee_id||null,due_at:input.due_at||null,due_hint:input.due_hint||null}:null),needs_confirmation:input.needs_confirmation||[]}}
  if(schema.schema!=='partner-atlas.draft.v1')throw fail(400,'unsupported_draft_schema')
  schema.request_key=required(String(input.request_key||schema.request_key||''),'缺少 request_key');schema.customer=schema.customer&&typeof schema.customer==='object'&&!Array.isArray(schema.customer)?schema.customer:{};schema.followup=schema.followup&&typeof schema.followup==='object'&&!Array.isArray(schema.followup)?schema.followup:null;schema.private_note=schema.private_note&&typeof schema.private_note==='object'&&!Array.isArray(schema.private_note)?schema.private_note:null;schema.todo=schema.todo&&typeof schema.todo==='object'&&!Array.isArray(schema.todo)?schema.todo:null;schema.needs_confirmation=Array.isArray(schema.needs_confirmation)?schema.needs_confirmation.filter(n=>n&&typeof n==='object').map(n=>({...n,field:canonicalDraftConfirmationField(n.field)})):[]
  if(schema.customer.id){const idMatch=String(schema.customer.id).match(/^C-(\d+)$/i),parsed=idMatch?Number(idMatch[1]):Number(schema.customer.id);if(!Number.isSafeInteger(parsed)||parsed<1)throw fail(400,'customer.id must be a numeric ID or C- ID');schema.customer.id=parsed}
  schema.customer.name=String(schema.customer.name||'').trim();if(!schema.customer.name&&!schema.customer.id)throw fail(400,'customer.name is required')
  if(schema.followup){if(schema.followup.visibility==='org_summary'&&!String(schema.followup.summary||'').trim())throw fail(400,'org_summary visibility requires a summary');schema.followup.body=required(String(schema.followup.body||''),'followup.body is required');schema.followup.visibility=schema.followup.visibility||'team';if(!['team','org_summary'].includes(schema.followup.visibility))throw fail(400,'private text belongs in private_note');schema.followup.source={kind:String(schema.followup.source?.kind||'manual'),label:String(schema.followup.source?.label||'WorkBuddy 对话')}}
  if(schema.private_note){schema.private_note.body=required(String(schema.private_note.body||''),'private_note.body is required');schema.private_note.visibility='private'}
  if(schema.todo){schema.todo.title=String(schema.todo.title||'').trim();if(schema.todo.assignee_id&&!db.prepare('SELECT 1 FROM user WHERE id=? AND organization_id=? AND active=1').get(Number(schema.todo.assignee_id),actor.organization_id))throw fail(400,'todo.assignee_id must be an active organization member');schema.todo.assignee_hint=String(schema.todo.assignee_hint||'');schema.todo.due_hint=String(schema.todo.due_hint||'');if(schema.todo.due_at&&!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(schema.todo.due_at))throw fail(400,'todo.due_at must be an ISO date');if(schema.todo.assignee_hint&&!schema.todo.assignee_id&&schema.todo.assignee_status!=='resolved'&&!schema.needs_confirmation.some(n=>n.field==='todo.assignee'))schema.needs_confirmation.push({field:'todo.assignee',reason:'display_name_ambiguous',candidates:[]});if(schema.todo.due_hint&&!schema.todo.due_at&&schema.todo.due_status!=='resolved'&&!schema.needs_confirmation.some(n=>n.field==='todo.due_at'))schema.needs_confirmation.push({field:'todo.due_at',reason:'relative_date',raw:schema.todo.due_hint})}
  schema.needs_confirmation=Array.isArray(schema.needs_confirmation)?schema.needs_confirmation:[]
  if(schema.customer.stage==='quoted'){schema.customer.stage='inquiry';if(!schema.needs_confirmation.some(n=>n.field==='customer.stage'))schema.needs_confirmation.push({field:'customer.stage',reason:'inquiry_not_quoted'})}
  if(!['lead','inquiry','qualified'].includes(schema.customer.stage||'inquiry'))throw fail(400,'unsupported customer stage')
  if(schema.customer.id){const c=db.prepare('SELECT id,name FROM customer WHERE id=?').get(Number(schema.customer.id));if(!c||!canEdit(db,actor.id,c.id))throw fail(404,'customer not found');schema.customer.name=c.name}
  else if(schema.customer.name){const candidates=db.prepare('SELECT id,name FROM customer WHERE organization_id=? AND lower(name)=lower(?) AND (owner_id=? OR EXISTS(SELECT 1 FROM membership m WHERE m.customer_id=customer.id AND m.user_id=?))').all(actor.organization_id,schema.customer.name,actor.id,actor.id);if(candidates.length&&!schema.needs_confirmation.some(n=>n.field==='customer.name'))schema.needs_confirmation.push({field:'customer.name',reason:'possible_duplicate',candidates:candidates.map(c=>`C-${String(c.id).padStart(3,'0')} ${c.name}`)})}
  if(schema.todo?.opportunity_id&&schema.customer.id){const linked=db.prepare('SELECT id,customer_id FROM opportunity WHERE id=? AND archived_at IS NULL').get(Number(schema.todo.opportunity_id));if(!linked||linked.customer_id!==Number(schema.customer.id))throw fail(400,'todo.opportunity_id must belong to the selected customer')}
  schema.customer.owner_id=actor.id;if(schema.private_note)schema.private_note.visibility='private'
  const customer_id=Number(schema.customer.id)||null,body=[schema.followup?.body,schema.private_note?.body].filter(Boolean).join('\n\n'),source_label=schema.followup?.source?.label||'WorkBuddy 草稿',visibility=forcePrivate?'private':(schema.followup?.visibility||'private'),task_title=schema.todo?.title||null,assignee_id=Number(schema.todo?.assignee_id)||null,summary=schema.followup?.summary||null
  return{schema,customer_id,body:body||'(待确认草稿)',source_label,visibility,task_title,assignee_id,summary}
}
function createDraft(db, actorId, draft, key, payloadHash) {
  key = required(String(key || ''), '缺少 request_key')
  if (key.length > 128) throw fail(400, 'request_key too long')
  db.exec('BEGIN IMMEDIATE')
  try {
    const prior = db.prepare("SELECT payload_hash,response_json FROM idempotency_receipt WHERE actor_id=? AND operation='draft.create' AND request_key=?").get(actorId, key)
    if (prior) {
      if (prior.payload_hash !== payloadHash) throw fail(409, 'request_key_conflict', 'request_key_conflict')
      db.exec('COMMIT')
      return { status: 200, data: { ...JSON.parse(prior.response_json), idempotent_replay: true } }
    }
    const result = db.prepare('INSERT INTO draft(owner_id,customer_id,body,source_label,task_title,assignee_id,visibility,summary,schema_json) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(actorId, draft.customer_id, draft.body, draft.source_label, draft.task_title, draft.assignee_id, draft.visibility, draft.summary, JSON.stringify(draft.schema))
    const response = { id: Number(result.lastInsertRowid), status: 'pending_confirmation', visibility: 'private', formal_written: false, request_key: key, revision: 1 }
    db.prepare("INSERT INTO idempotency_receipt(actor_id,operation,request_key,payload_hash,response_json) VALUES(?,'draft.create',?,?,?)")
      .run(actorId, key, payloadHash, JSON.stringify(response))
    db.exec('COMMIT')
    return { status: 201, data: response }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function getDraft(db, actorId, id) {
  const row = db.prepare('SELECT * FROM draft WHERE id=? AND owner_id=?').get(id, actorId)
  if (!row) return null
  let schema = {}
  try { schema = JSON.parse(row.schema_json || '{}') } catch {}
  return { id: row.id, status: row.status, visibility: 'private', revision: row.revision, customer_id: row.customer_id,
    created_at: row.created_at, confirmed_at: row.confirmed_at, formal_written: row.status === 'confirmed',
    confirm_url: `/api/drafts/${row.id}/confirm`, schema }
}

function serializeCustomer(customer) {
  return {
    customer: { id: customer.id, name: customer.name, owner_id: customer.owner_id, stage: customer.stage, version: customer.version, next_step: customer.next_step },
    contacts: customer.contacts,
    assets: customer.assets,
    followups: customer.followups.map(f => ({ ...f, id: `F-${f.id}` })),
    private_notes: customer.private_notes,
    tasks: customer.tasks.map(t => ({ ...t, due_hint: t.due_hint || null })),
    opportunities: customer.opportunities,
    projects: customer.projects,
    status: { quoted: customer.stage === 'quoted', needs_confirmation: [] }
  }
}

function finalFollowupBody(schema) {
  const original = String(schema.followup?.body || '')
  const resolution = schema.resolutions?.todo_due_at || schema.resolutions?.['todo.due_at']
  const finalDate = String(schema.todo?.due_at || resolution?.confirmed || '')
  if (!finalDate || !resolution || finalDate === resolution.original_due_at) return original
  const candidates = [resolution.raw, resolution.original_due_at].filter(Boolean).map(String)
  let body = original
  for (const sourceText of candidates) body = body.split(sourceText).join(finalDate)
  if (body === original) {
    const title = String(schema.todo?.title || '跟进任务')
    const assignee = schema.todo?.assignee_name || schema.todo?.assignee_hint || '待指派'
    return `已确认任务「${title}」，受派人：${assignee}，截止日期：${finalDate}。原始跟进内容保存在来源记录中。`
  }
  return body
}

function confirmDraft(db, actorId, draftId, key, confirmation = {}) {
  key = required(String(key || ''), '缺少 request_key')
  if (key.length > 128) throw fail(400, 'request_key too long')
  const payloadHash = hash(stable({ draftId, confirmation }))
  db.exec('BEGIN IMMEDIATE')
  try {
    const prior = db.prepare("SELECT payload_hash,response_json FROM idempotency_receipt WHERE actor_id=? AND operation='draft.confirm' AND request_key=?").get(actorId, key)
    if (prior) {
      if (prior.payload_hash !== payloadHash) throw fail(409, 'request_key_conflict', 'request_key_conflict')
      db.exec('COMMIT')
      return { ...JSON.parse(prior.response_json), idempotent_replay: true }
    }
    const row = db.prepare('SELECT * FROM draft WHERE id=? AND owner_id=?').get(draftId, actorId)
    if (!row) throw fail(404, '草稿不存在')
    if (row.status !== 'pending_confirmation') throw fail(409, '草稿已处理')
    const schema = JSON.parse(row.schema_json || '{}')
    const originalFollowupBody = String(schema.followup?.body || '')
    const originalDateMarker = (schema.needs_confirmation || []).find(n => ['due_at','due_date','todo_due_at','todo.due_at'].includes(String(n?.field || '')))
    schema.needs_confirmation = (schema.needs_confirmation || []).map(n => ({...n,field:canonicalDraftConfirmationField(n.field)}))
    if (confirmation.customer_id) {
      const chosen=db.prepare('SELECT id FROM customer WHERE id=?').get(Number(confirmation.customer_id));if(!chosen||!canEdit(db,actorId,chosen.id))throw fail(400,'所选伙伴不存在或无编辑权限')
      schema.customer.id = Number(confirmation.customer_id)
      schema.needs_confirmation = schema.needs_confirmation.filter(n => n.field !== 'customer.name')
    }
    if (confirmation.assignee_id) {
      schema.todo = schema.todo || {}
      schema.todo.assignee_id = Number(confirmation.assignee_id)
      schema.todo.assignee_status = 'resolved'
      if(!isMember(db,Number(schema.customer.id),Number(confirmation.assignee_id))&&!isOwner(db,Number(schema.customer.id),Number(confirmation.assignee_id)))throw fail(400,'受派人必须是当前伙伴的有效协作者或负责人')
      schema.todo.assignee_hint='';schema.todo.assignee_status='resolved';schema.needs_confirmation = schema.needs_confirmation.filter(n => n.field !== 'todo.assignee')
    }
    const confirmedDueAt = confirmation.due_at || schema.resolutions?.todo_due_at?.confirmed || schema.resolutions?.['todo.due_at']?.confirmed || schema.resolutions?.due_at
    if (confirmedDueAt) {
      schema.todo = schema.todo || {}
      const priorDueAt = String(schema.todo.due_at || '')
      schema.todo.due_at = String(confirmedDueAt)
      schema.todo.due_status = 'resolved'
      if(!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(schema.todo.due_at))throw fail(400,'截止日期格式不正确')
      schema.resolutions = schema.resolutions || {}
      schema.resolutions.todo_due_at = { ...(schema.resolutions.todo_due_at || {}), original_due_at: schema.resolutions.todo_due_at?.original_due_at || priorDueAt, raw: schema.resolutions.todo_due_at?.raw || originalDateMarker?.raw || schema.todo.due_hint, confirmed: schema.todo.due_at }
      schema.todo.due_hint='';schema.todo.due_status='resolved';schema.needs_confirmation = schema.needs_confirmation.filter(n => n.field !== 'todo.due_at')
    }
    const unresolved = schema.needs_confirmation
    if (unresolved.length) throw Object.assign(fail(409, '草稿仍有待确认项', 'needs_confirmation'), { details: unresolved })

    let customerId = Number(schema.customer.id) || null
    if (customerId) {
      if (!canEdit(db, actorId, customerId)) throw fail(404, '客户不存在')
    } else {
      const org = db.prepare('SELECT organization_id FROM user WHERE id=?').get(actorId).organization_id
      const result = db.prepare('INSERT INTO customer(name,owner_id,organization_id,stage,next_step) VALUES(?,?,?,?,?)')
        .run(required(schema.customer.name, 'customer.name is required'), actorId, org, schema.customer.stage || 'inquiry', '')
      customerId = Number(result.lastInsertRowid)
    }

    if(schema.todo?.opportunity_id){const linked=db.prepare('SELECT customer_id FROM opportunity WHERE id=? AND archived_at IS NULL').get(Number(schema.todo.opportunity_id));if(!linked||linked.customer_id!==customerId)throw fail(400,'任务商机关联与伙伴不一致')}
    let sourceId = null, followupId = null, privateNoteId = null, taskId = null
    if (schema.followup) {
      const finalBody = finalFollowupBody(schema)
      schema.followup.source = { ...(schema.followup.source || {}), raw_text: originalFollowupBody }
      const source = db.prepare('INSERT INTO source(kind,label,raw_text,created_by) VALUES(?,?,?,?)')
        .run(schema.followup.source?.kind || 'conversation', schema.followup.source?.label || 'WorkBuddy 对话', originalFollowupBody, actorId)
      sourceId = Number(source.lastInsertRowid)
      const followup = db.prepare('INSERT INTO followup(customer_id,author_id,body,visibility,summary,source_id) VALUES(?,?,?,?,?,?)')
        .run(customerId, actorId, finalBody, schema.followup.visibility || 'team',
          schema.followup.visibility === 'org_summary' ? schema.followup.summary || '' : null, sourceId)
      followupId = `F-${followup.lastInsertRowid}`
    }
    if (schema.private_note) {
      const note = db.prepare('INSERT INTO private_note(customer_id,author_id,body) VALUES(?,?,?)')
        .run(customerId, actorId, schema.private_note.body)
      privateNoteId = `N-${note.lastInsertRowid}`
    }
    if (schema.todo?.title && schema.todo.assignee_id) {
      if (!isMember(db, customerId, Number(schema.todo.assignee_id)) && !isOwner(db,customerId,Number(schema.todo.assignee_id))) throw fail(400, '任务受派人必须是客户负责人或协作者')
      const task = db.prepare('INSERT INTO task(customer_id,opportunity_id,assignee_id,created_by,title,due_at,due_hint) VALUES(?,?,?,?,?,?,?)')
        .run(customerId,Number(schema.todo.opportunity_id)||null, Number(schema.todo.assignee_id), actorId, schema.todo.title, schema.todo.due_at || null, schema.todo.due_hint || null)
      taskId = Number(task.lastInsertRowid)
    }
    const response = { draft_id: draftId, customer_id: customerId, followup_id: followupId, private_note_id: privateNoteId,
      source_id: sourceId, task_id: taskId, idempotent_replay: false }
    db.prepare("UPDATE draft SET customer_id=?,body=?,task_title=?,assignee_id=?,schema_json=?,status='confirmed',confirmed_at=CURRENT_TIMESTAMP,task_id=?,confirm_request_key=?,confirm_response_json=? WHERE id=?")
      .run(customerId, schema.followup?.body || schema.private_note?.body || row.body, schema.todo?.title || null, Number(schema.todo?.assignee_id) || null, JSON.stringify(schema), taskId, key, JSON.stringify(response), draftId)
    db.prepare("INSERT INTO idempotency_receipt(actor_id,operation,request_key,payload_hash,response_json) VALUES(?,'draft.confirm',?,?,?)")
      .run(actorId, key, payloadHash, JSON.stringify(response))
    db.exec('COMMIT')
    return response
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  if(process.env.ATLAS_PUBLIC_URL&&!process.env.ATLAS_PUBLIC_URL.startsWith('https://'))throw new Error('ATLAS_PUBLIC_URL must use HTTPS outside localhost')
  const dbPath=process.env.ATLAS_DB || join(import.meta.dirname,'data','partner-atlas.sqlite')
  if(process.env.NODE_ENV==='production'&&!existsSync(dbPath)&&(!process.env.ATLAS_BOOTSTRAP_LOGIN||!process.env.ATLAS_BOOTSTRAP_PASSWORD))throw new Error('first production startup requires ATLAS_BOOTSTRAP_LOGIN and ATLAS_BOOTSTRAP_PASSWORD')
  const {server}=createApp({dbPath}); const port=Number(process.env.PORT || 3030)
  const host=process.env.ATLAS_HOST||'127.0.0.1'
  server.listen(port,host,()=>console.log(`伙伴星图服务已启动：http://${host}:${port}`))
}
