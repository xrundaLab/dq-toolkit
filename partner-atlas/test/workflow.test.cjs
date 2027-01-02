const test = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, copyFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { createApp } = require('../server.mjs')

async function runningApp(dbPath = ':memory:') {
  const app = createApp({ dbPath })
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${app.server.address().port}`
  let stopped=false
  return { ...app, base, stop: async () => { if(stopped)return; stopped=true; await new Promise(resolve => app.server.close(resolve)); app.db.close() } }
}
async function request(base, path, { method='GET', body, cookie, token } = {}) {
  const response = await fetch(base + path, { method, headers: { ...(body ? { 'content-type':'application/json' } : {}), ...(cookie ? { cookie } : {}), ...(['POST','PATCH','PUT','DELETE'].includes(method) ? {origin:new URL(base).origin} : {}), ...(token ? {authorization:`Bearer ${token}`} : {}) }, body: body ? JSON.stringify(body) : undefined })
  const data = await response.json()
  return { status: response.status, data, setCookie: response.headers.get('set-cookie'), cookie: response.headers.get('set-cookie')?.split(';')[0] }
}
async function login(base, login, password='atlas-demo-2026') {
  const result = await request(base,'/api/login',{method:'POST',body:{login,password}})
  assert.equal(result.status,200)
  return result.cookie
}
const sample=(request_key='7f2c9f1e-3a44-4d0b-9a21-000000000001')=>({
  schema:'partner-atlas.draft.v1',request_key,
  customer:{name:'北岸样例社',owner_id:'A',stage:'inquiry',stage_source:'material'},
  followup:{body:'询问首页动效价格，请小林周五前评估两种方案，我再报价。',visibility:'team',source:{kind:'conversation',label:'WorkBuddy 对话'}},
  private_note:{body:'内部备注只给我看',visibility:'private'},
  todo:{title:'评估首页动效两种方案',assignee_hint:'小林',assignee_status:'ambiguous',due_hint:'周五前',due_at:null,due_status:'ambiguous'},
  needs_confirmation:[
    {field:'customer.name',reason:'possible_duplicate',candidates:['C-001 北岸样例社']},
    {field:'todo.assignee',reason:'display_name_ambiguous',candidates:['B 小林','B2 小林']},
    {field:'todo.due_at',reason:'relative_date',raw:'周五前'},
    {field:'customer.stage',reason:'inquiry_not_quoted'}
  ]
})

test('production bootstrap, admin member creation, one-time password change and no demo data', async t => {
  const priorLogin=process.env.ATLAS_BOOTSTRAP_LOGIN,priorPassword=process.env.ATLAS_BOOTSTRAP_PASSWORD
  process.env.ATLAS_BOOTSTRAP_LOGIN='trial-admin';process.env.ATLAS_BOOTSTRAP_PASSWORD='Initial-Secret-Do-Not-Use-For-Real-1'
  let app
  try { app=createApp({dbPath:':memory:',seed:false}) }
  finally { if(priorLogin===undefined)delete process.env.ATLAS_BOOTSTRAP_LOGIN;else process.env.ATLAS_BOOTSTRAP_LOGIN=priorLogin;if(priorPassword===undefined)delete process.env.ATLAS_BOOTSTRAP_PASSWORD;else process.env.ATLAS_BOOTSTRAP_PASSWORD=priorPassword }
  t.after(()=>app.db.close())
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>app.server.close(resolve)))
  const base=`http://127.0.0.1:${app.server.address().port}`
  assert.equal(app.db.prepare('SELECT count(*) n FROM user').get().n,1)
  assert.equal(app.db.prepare('SELECT count(*) n FROM customer').get().n,0)
  const adminLogin=await request(base,'/api/login',{method:'POST',body:{login:'trial-admin',password:'Initial-Secret-Do-Not-Use-For-Real-1'}})
  assert.equal(adminLogin.status,200);assert.equal(adminLogin.data.is_admin,true);assert.equal(adminLogin.data.must_change_password,true)
  const admin=adminLogin.cookie
  assert.equal((await request(base,'/api/customers',{cookie:admin})).data.code,'password_change_required')
  assert.equal((await request(base,'/api/admin/users',{method:'POST',cookie:admin,body:{login:'member.one',display_name:'试用成员'}})).data.code,'password_change_required')
  assert.equal((await request(base,'/api/account/password',{method:'POST',cookie:admin,body:{current_password:'Initial-Secret-Do-Not-Use-For-Real-1',new_password:'Short'}})).status,400)
  assert.equal((await request(base,'/api/account/password',{method:'POST',cookie:admin,body:{current_password:'Initial-Secret-Do-Not-Use-For-Real-1',new_password:'Admin-Changed-Password-2027'}})).status,200)
  assert.equal((await request(base,'/api/me',{cookie:admin})).data.must_change_password,false)
  const created=await request(base,'/api/admin/users',{method:'POST',cookie:admin,body:{login:'member.one',display_name:'试用成员'}})
  assert.equal(created.status,201);assert.equal(created.data.user.is_admin,false);assert.equal(created.data.user.must_change_password,true);assert.equal('temporary_password' in created.data,false)
  assert.equal((await request(base,'/api/admin/users',{method:'POST',cookie:admin,body:{login:'member.one',display_name:'重复账号'}})).status,409)
  const listing=await request(base,'/api/admin/users',{cookie:admin});assert.equal(listing.data.total,2,JSON.stringify(listing));assert.ok(listing.data.items.every(item=>!('password_hash' in item)))
  const member=await login(base,'member.one','member.one')
  assert.equal((await request(base,'/api/customers',{cookie:member})).data.code,'password_change_required')
  assert.equal((await request(base,'/api/admin/users',{cookie:member})).data.code,'password_change_required')
  assert.equal((await request(base,'/api/account/password',{method:'POST',cookie:member,body:{current_password:'member.one',new_password:'123456789'}})).status,400)
  assert.equal((await request(base,'/api/account/password',{method:'POST',cookie:member,body:{current_password:'member.one',new_password:'1234567890'}})).status,200)
  assert.equal((await request(base,'/api/admin/users',{cookie:member})).data.code,'admin_required')
  assert.equal((await request(base,'/api/atlas/home',{cookie:member})).status,200)
  assert.equal(app.db.prepare("SELECT count(*) n FROM security_audit WHERE action='account.created'").get().n,1)
  assert.equal(app.db.prepare('SELECT count(*) n FROM customer').get().n,0)
})


test('release version is public and list responses expose existing filter fields', async t => {
  const app=await runningApp();t.after(()=>app.stop())
  const version=await request(app.base,'/api/version')
  assert.equal(version.status,200);assert.equal(version.data.version,'0.4.6-rc.3')
  const a=await login(app.base,'a')
  const customer=await request(app.base,'/api/customers',{method:'POST',cookie:a,body:{name:'筛选字段样例',relationship_status:'active'}})
  assert.equal(customer.status,201)
  const customerList=await request(app.base,'/api/customers',{cookie:a});assert.equal(customerList.data.items[0].owner_name,'Alex 负责人');assert.equal(customerList.data.items[0].relationship_status,'active')
  const opportunity=await request(app.base,`/api/customers/${customer.data.id}/opportunities`,{method:'POST',cookie:a,body:{title:'筛选商机样例',owner_id:1}})
  assert.equal(opportunity.status,201)
  const search=await request(app.base,'/api/atlas/search?q=',{cookie:a});const found=search.data.items.find(x=>x.id===opportunity.data.id&&x.type==='opportunity');assert.equal(found.customer_name,'筛选字段样例');assert.equal(found.owner_name,'Alex 负责人')
  const project=await request(app.base,'/api/projects',{method:'POST',cookie:a,body:{customer_id:customer.data.id,opportunity_id:opportunity.data.id,title:'筛选项目样例',owner_id:1}})
  assert.equal(project.status,201)
  const projectList=await request(app.base,'/api/projects',{cookie:a});const foundProject=projectList.data.items.find(x=>x.id===project.data.id);assert.equal(foundProject.customer_name,'筛选字段样例');assert.equal(foundProject.owner_name,'Alex 负责人')
})

test('structured drafts, browser confirmation, isolated private notes, tasks, Agent scopes and revocation', async t => {
  const app=await runningApp();t.after(()=>app.stop())
  const cookieContract=await request(app.base,'/api/login',{method:'POST',body:{login:'a',password:'atlas-demo-2026'}})
  assert.match(cookieContract.setCookie,/SameSite=None; Secure/,'embedded business page uses a secure cross-site session cookie')
  assert.equal((await fetch(app.base+'/api/customers',{method:'POST',headers:{cookie:cookieContract.cookie,'content-type':'application/json',origin:'https://evil.example'},body:JSON.stringify({name:'跨站请求'})})).status,403,'cross-site writes remain blocked by Origin validation')
  const a=await login(app.base,'a'),b=await login(app.base,'b'),c=await login(app.base,'c')
  const csrf=await fetch(app.base+'/api/customers',{method:'POST',headers:{cookie:a,'content-type':'application/json',origin:'https://evil.example'},body:JSON.stringify({name:'跨站请求'})});assert.equal(csrf.status,403)
  const noOrigin=await fetch(app.base+'/api/customers',{method:'POST',headers:{cookie:a,'content-type':'application/json'},body:JSON.stringify({name:'无来源头请求'})});assert.equal(noOrigin.status,403)
  assert.equal((await request(app.base,'/api/account/password',{method:'POST',cookie:a,body:{current_password:'atlas-demo-2026',new_password:'short'}})).status,400)
  const customer=await request(app.base,'/api/customers',{method:'POST',cookie:a,body:{name:'北岸样例社',contact_name:'林样例',contact_role:'采购',tags:['试点'],next_step:'安排需求访谈'}})
  assert.equal(customer.status,201);const cid=customer.data.id
  assert.equal((await request(app.base,`/api/customers/${cid}/collaborators`,{method:'POST',cookie:a,body:{login:'b',role:'editor'}})).status,200)
  const privateContact=await request(app.base,`/api/customers/${cid}/contacts`,{method:'POST',cookie:a,body:{name:'私密联系人',phone:'555-0100',wechat:'private-wechat',email:'private@example.test',notes:'私人备注',visibility:'private',maintainer_id:1}})
  assert.equal(privateContact.status,201)
  const bPrivate=await request(app.base,`/api/customers/${cid}`,{cookie:b});assert.equal(bPrivate.status,200);assert.equal(bPrivate.data.contacts.some(x=>x.name==='私密联系人'),false)
  const orgContact=await request(app.base,`/api/customers/${cid}/contacts`,{method:'POST',cookie:a,body:{name:'团队联系人',phone:'555-0101',visibility:'team',maintainer_id:1}})
  assert.equal(orgContact.status,201);assert.equal((await request(app.base,`/api/customers/${cid}`,{cookie:b})).data.contacts.find(x=>x.name==='团队联系人').phone,'555-0101')
  assert.equal((await request(app.base,`/api/customers/${cid}/contacts`,{method:'POST',cookie:a,body:{name:'坏受派人',maintainer_id:999}})).status,400)
  assert.equal((await request(app.base,'/api/customers?q=私密联系人',{cookie:b})).data.total,0,'private contact search must not disclose the associated partner')
  assert.equal((await request(app.base,'/api/customers?q=团队联系人',{cookie:b})).data.total,1,'authorized team contact search remains usable')
  const asset=await request(app.base,'/api/assets',{method:'POST',cookie:a,body:{customer_id:cid,title:'虚构方案材料',url:'https://example.invalid/plan',visibility:'team'}});assert.equal(asset.status,201)
  assert.equal((await request(app.base,`/api/customers/${cid}`,{cookie:b})).data.assets[0].title,'虚构方案材料')
  assert.equal((await request(app.base,'/api/assets',{method:'POST',cookie:a,body:{customer_id:cid,title:'不安全链接',url:'javascript:alert(1)'}})).status,400)
  const home=await request(app.base,'/api/atlas/home',{cookie:a});assert.equal(home.status,200);assert.equal(home.data.metrics.partners,1)
  const opp=await request(app.base,`/api/customers/${cid}/opportunities`,{method:'POST',cookie:a,body:{title:'第二条虚构商机',next_step:'确认需求'}});assert.equal(opp.status,201)
  const secondOpp=await request(app.base,`/api/customers/${cid}/opportunities`,{method:'POST',cookie:a,body:{title:'另一笔独立商机',next_step:'准备方案'}});assert.equal(secondOpp.status,201)
  const oppAsset=await request(app.base,'/api/assets',{method:'POST',cookie:a,body:{opportunity_id:opp.data.id,title:'虚构商机方案',url:'https://example.invalid/opportunity',visibility:'team'}});assert.equal(oppAsset.status,201)
  assert.notEqual(opp.data.id,secondOpp.data.id)
  assert.equal((await request(app.base,`/api/opportunities/${opp.data.id}`,{method:'PATCH',cookie:a,body:{stage:'proposal'}})).status,200,'stage PATCH must persist')
  assert.equal((await request(app.base,`/api/opportunities/${secondOpp.data.id}`,{method:'PATCH',cookie:a,body:{stage:'quoted'}})).status,200,'quoted is a supported business stage')
  const opportunityDetail=await request(app.base,`/api/opportunities/${opp.data.id}`,{cookie:a});assert.equal(opportunityDetail.data.stage,'proposal');assert.equal(opportunityDetail.data.customer_name,'北岸样例社');assert.equal(opportunityDetail.data.owner_name,'Alex 负责人');assert.equal((await request(app.base,`/api/opportunities/${opp.data.id}`,{cookie:c})).status,404)
  assert.equal((await request(app.base,`/api/opportunities/${opp.data.id}`,{cookie:a})).status,200)
  const project=await request(app.base,'/api/projects',{method:'POST',cookie:a,body:{customer_id:cid,opportunity_id:opp.data.id,title:'虚构交付项目'}});assert.equal(project.status,201)
  const linkedProjectDetail=await request(app.base,`/api/projects/${project.data.id}`,{cookie:a});assert.equal(linkedProjectDetail.data.opportunity.title,'第二条虚构商机');assert.equal(linkedProjectDetail.data.customer_name,'北岸样例社');assert.equal(linkedProjectDetail.data.owner_name,'Alex 负责人');assert.deepEqual(linkedProjectDetail.data.tasks,[]);assert.equal((await request(app.base,`/api/projects/${project.data.id}`,{cookie:c})).status,404)
  assert.equal((await request(app.base,`/api/projects/${project.data.id}`,{method:'PATCH',cookie:a,body:{status:'delivered'}})).status,200)
  assert.equal((await request(app.base,`/api/opportunities/${opp.data.id}`,{method:'PATCH',cookie:a,body:{invoice_status:'complete',payment_status:'unpaid',payment_next:'跟进首期回款',payment_due_at:'2027-01-31'}})).status,200)
  const plan=await request(app.base,'/api/atlas/home',{cookie:a});assert.equal(plan.data.financial_reminders[0].due_at,'2027-01-31');assert.ok(plan.data.metrics.todos>=1)
  const win=await request(app.base,`/api/opportunities/${opp.data.id}/win`,{method:'POST',cookie:a,body:{request_key:'win-001',project_choice:'later'}});assert.equal(win.status,200)
  assert.equal((await request(app.base,`/api/opportunities/${opp.data.id}/win`,{method:'POST',cookie:a,body:{request_key:'win-001',project_choice:'later'}})).data.idempotent_replay,true)
  assert.equal((await request(app.base,`/api/opportunities/${opp.data.id}/win`,{method:'POST',cookie:a,body:{request_key:'win-001',project_choice:'create'}})).status,409)
  const secondWin=await request(app.base,`/api/opportunities/${opp.data.id}/win`,{method:'POST',cookie:a,body:{request_key:'win-002',project_choice:'create',project:{title:'重复成交不得建项目'}}});assert.equal(secondWin.status,200);assert.equal(secondWin.data.already_won,true);assert.equal(app.db.prepare("SELECT count(*) n FROM business_event WHERE opportunity_id=? AND kind='opportunity.won'").get(opp.data.id).n,1)
  const deal=await request(app.base,`/api/opportunities/${secondOpp.data.id}/win`,{method:'POST',cookie:a,body:{request_key:'win-003',project_choice:'create',project:{title:'真实成交交付项目',goal:'独立交付',planned_delivery_at:'2027-02-20'}}});assert.equal(deal.status,200);assert.ok(deal.data.project_id)
  const dealProject=await request(app.base,`/api/projects/${deal.data.project_id}`,{cookie:a});assert.equal(dealProject.data.opportunity.id,secondOpp.data.id)
  assert.equal((await request(app.base,`/api/projects/${deal.data.project_id}`,{method:'PATCH',cookie:a,body:{status:'delivered',planned_delivery_at:'2027-02-22'}})).status,200)
  assert.equal((await request(app.base,`/api/opportunities/${secondOpp.data.id}`,{method:'PATCH',cookie:a,body:{invoice_status:'complete',payment_status:'partial',payment_next:'催收第二期'}})).status,200)

  const schema=sample();schema.customer.id=cid;schema.customer.name='北岸样例社';schema.todo.opportunity_id=opp.data.id;schema.todo.due_at='2027-01-08';schema.followup.body='跟进：请在2027-01-08前评估首页动效两种方案。';schema.needs_confirmation.find(n=>n.field==='todo.due_at').field='due_at'
  const created=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:schema})
  assert.equal(created.status,201,JSON.stringify(created.data));assert.equal(created.data.formal_written,false)
  assert.equal((await request(app.base,`/api/drafts/${created.data.id}`,{cookie:a})).data.visibility,'private')
  const repeatCreate=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:schema})
  assert.equal(repeatCreate.status,200);assert.equal(repeatCreate.data.id,created.data.id);assert.equal(repeatCreate.data.idempotent_replay,true)
  const changed=structuredClone(schema);changed.followup.body+=' 已改写'
  assert.equal((await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:changed})).status,409)
  const legacySchema=JSON.parse(app.db.prepare('SELECT schema_json FROM draft WHERE id=?').get(created.data.id).schema_json);legacySchema.needs_confirmation.find(n=>n.field==='todo.due_at').field='due_at';app.db.prepare('UPDATE draft SET schema_json=? WHERE id=?').run(JSON.stringify(legacySchema),created.data.id)
  const readDraft=await request(app.base,`/api/drafts/${created.data.id}`,{cookie:a})
  assert.equal(readDraft.status,200);assert.equal(readDraft.data.schema.private_note.body,'内部备注只给我看')
  assert.equal(readDraft.data.schema.followup.body.includes('内部备注只给我看'),false)
  assert.equal((await request(app.base,`/api/drafts/${created.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-blocked'}})).status,409,'ambiguous customer, assignee and date must remain pending')

  const unresolved=await request(app.base,`/api/drafts/${created.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-unresolved-0001',customer_id:cid}});assert.equal(unresolved.status,409,'selecting a customer alone must not bypass assignee and date ambiguity')
  const illegallyCleared=structuredClone(readDraft.data.schema);illegallyCleared.needs_confirmation=[];const bypass=await request(app.base,`/api/drafts/${created.data.id}`,{method:'PATCH',cookie:a,body:{...illegallyCleared,revision:readDraft.data.revision}});assert.equal(bypass.status,400,'unresolved markers cannot be cleared without valid field resolution')
  const edited=structuredClone(readDraft.data.schema)
  edited.customer.id=`C-${String(cid).padStart(3,'0')}`
  edited.needs_confirmation=edited.needs_confirmation.filter(x=>!['customer.name','todo.assignee','todo.due_at','due_at','customer.stage'].includes(x.field))
  edited.customer.stage='inquiry';edited.customer.stage_status='resolved'
  edited.todo.title='核对首页动效两种方案（确认版）';edited.todo.assignee_id=2;edited.todo.assignee_status='resolved';edited.resolutions={...(edited.resolutions||{}),todo_due_at:{raw:'周五前',original_due_at:'2027-01-08',confirmed:'2027-01-09'}};edited.todo.due_at='2027-01-09';edited.todo.due_hint='';edited.todo.due_status='resolved'
  const saved=await request(app.base,`/api/drafts/${created.data.id}`,{method:'PATCH',cookie:a,body:{...edited,revision:readDraft.data.revision}})
  assert.equal(saved.status,200);assert.equal(saved.data.revision,2);assert.equal(saved.data.schema.todo.assignee_id,2);assert.equal(saved.data.schema.todo.title,'核对首页动效两种方案（确认版）');assert.equal(saved.data.schema.todo.due_at,'2027-01-09');assert.equal(saved.data.schema.followup.source.label,'WorkBuddy 对话')
  assert.equal((await request(app.base,`/api/drafts/${created.data.id}`,{method:'PATCH',cookie:a,body:{...edited,revision:1}})).status,409,'stale draft revision must be rejected')
  assert.equal((await request(app.base,'/api/drafts?status=pending_confirmation',{cookie:a})).data.total,1);const pendingHome=(await request(app.base,'/api/atlas/home',{cookie:a})).data.drafts[0];assert.equal(pendingHome.task_title,'核对首页动效两种方案（确认版）');assert.equal(pendingHome.customer_name,'北岸样例社');assert.equal('schema' in pendingHome,false)
  const confirmed=await request(app.base,`/api/drafts/${created.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-structured-1'}})
  assert.equal(confirmed.status,200,JSON.stringify(confirmed.data));assert.match(confirmed.data.private_note_id,/^N-/);assert.match(confirmed.data.followup_id,/^F-/);assert.ok(confirmed.data.task_id);const finalizedTask=app.db.prepare('SELECT due_at,title,assignee_id FROM task WHERE id=?').get(confirmed.data.task_id);assert.equal(finalizedTask.due_at,'2027-01-09');assert.equal(finalizedTask.title,'核对首页动效两种方案（确认版）');assert.equal(finalizedTask.assignee_id,2);assert.equal(app.db.prepare('SELECT opportunity_id FROM task WHERE id=?').get(confirmed.data.task_id).opportunity_id,opp.data.id);const homeTask=(await request(app.base,'/api/atlas/home',{cookie:b})).data.tasks.find(t=>t.id===confirmed.data.task_id);assert.equal(homeTask.title,'核对首页动效两种方案（确认版）');assert.equal(homeTask.customer_name,'北岸样例社');assert.equal(homeTask.opportunity_title,'第二条虚构商机');assert.equal(homeTask.project_title,'虚构交付项目');const partnerDetail=(await request(app.base,`/api/customers/${cid}`,{cookie:a})).data;assert.equal(partnerDetail.projects.find(p=>p.id===project.data.id).title,'虚构交付项目');assert.equal(partnerDetail.projects.find(p=>p.id===project.data.id).opportunity_title,'第二条虚构商机');const taskOpportunity=await request(app.base,`/api/opportunities/${opp.data.id}`,{cookie:b});assert.equal(taskOpportunity.data.tasks.find(t=>t.id===confirmed.data.task_id).title,'核对首页动效两种方案（确认版）');assert.equal(taskOpportunity.data.tasks.find(t=>t.id===confirmed.data.task_id).project_title,'虚构交付项目');const taskProject=await request(app.base,`/api/projects/${project.data.id}`,{cookie:b});assert.equal(taskProject.data.tasks.find(t=>t.id===confirmed.data.task_id).opportunity_title,'第二条虚构商机');const personalTask=(await request(app.base,'/api/tasks?view=personal',{cookie:b})).data.items.find(t=>t.id===confirmed.data.task_id);assert.equal(personalTask.title,homeTask.title);assert.equal(personalTask.customer_name,homeTask.customer_name);assert.equal(personalTask.project_title,homeTask.project_title)
  const replay=await request(app.base,`/api/drafts/${created.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-structured-1'}})
  assert.equal(replay.data.idempotent_replay,true);assert.equal(replay.data.task_id,confirmed.data.task_id)
  assert.equal((await request(app.base,`/api/drafts/${created.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-structured-2'}})).status,409)

  const aDetails=await request(app.base,`/api/customers/${cid}`,{cookie:a}),bDetails=await request(app.base,`/api/customers/${cid}`,{cookie:b})
  assert.equal(aDetails.data.private_notes.length,1);assert.match(aDetails.data.private_notes[0].id,/^N-/);assert.equal(aDetails.data.tasks.find(t=>t.id===confirmed.data.task_id).due_at,'2027-01-09','web task detail returns the final confirmed date');const finalFollowup=aDetails.data.followups.find(f=>f.id===Number(String(confirmed.data.followup_id).slice(2)));assert.ok(finalFollowup,JSON.stringify({confirmed:confirmed.data.followup_id,followups:aDetails.data.followups}));assert.ok(finalFollowup.body.includes('2027-01-09'));assert.equal(finalFollowup.body.includes('2027-01-08'),false);assert.equal(finalFollowup.source_raw_text,'跟进：请在2027-01-08前评估首页动效两种方案。')
  assert.equal(bDetails.data.private_notes.length,0);const collaboratorFollowup=bDetails.data.followups.find(f=>f.id===Number(String(confirmed.data.followup_id).slice(2)));assert.ok(collaboratorFollowup.body.includes('2027-01-09'));assert.equal(collaboratorFollowup.source_raw_text,null,'raw source text stays with its author')
  assert.equal(aDetails.data.followups[0].body.includes('内部备注只给我看'),false)
  const aTeam=await request(app.base,'/api/tasks?view=team',{cookie:a}),bPersonal=await request(app.base,'/api/tasks?view=personal',{cookie:b})
  assert.equal(aTeam.data.items[0].id,bPersonal.data.items[0].id)
  assert.equal((await request(app.base,`/api/tasks/${confirmed.data.task_id}`,{method:'PATCH',cookie:b,body:{result:'虚构原型已整理'}})).status,200)
  assert.equal((await request(app.base,`/api/tasks/${confirmed.data.task_id}`,{method:'PATCH',cookie:b,body:{result:'虚构原型已整理'}})).data.idempotent_replay,true)
  assert.equal(app.db.prepare("SELECT count(*) n FROM business_event WHERE kind='task.completed' AND summary LIKE '%虚构原型已整理%'").get().n,1)
  assert.equal((await request(app.base,'/api/tasks?view=team',{cookie:a})).data.items[0].result,'虚构原型已整理')
  assert.equal(app.db.prepare("SELECT count(*) n FROM business_event WHERE kind='task.completed' AND summary LIKE '%虚构原型已整理%'").get().n,1)

  const sameContentNewKey={...sample('7f2c9f1e-3a44-4d0b-9a21-000000000002')}
  const duplicate=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:sameContentNewKey})
  assert.equal(duplicate.status,201);assert.notEqual(duplicate.data.id,created.data.id)
  assert.equal((await request(app.base,`/api/drafts/${duplicate.data.id}`,{method:'DELETE',cookie:a})).data.status,'abandoned')
  assert.equal((await request(app.base,'/api/drafts?status=pending_confirmation',{cookie:a})).data.total,0)
  const unsafeQuote=sample('quote-stage-review-001');unsafeQuote.customer.stage='quoted';unsafeQuote.needs_confirmation=[]
  const quoteDraft=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:unsafeQuote})
  const quoteRead=await request(app.base,`/api/drafts/${quoteDraft.data.id}`,{cookie:a})
  assert.equal(quoteRead.data.schema.customer.stage,'inquiry','Agent material must never silently upgrade an inquiry to quoted')
  assert.equal(quoteRead.data.schema.needs_confirmation.some(x=>x.field==='customer.stage'),true)
  await request(app.base,`/api/drafts/${quoteDraft.data.id}`,{method:'DELETE',cookie:a})

  const summarySchema={schema:'partner-atlas.draft.v1',request_key:'summary-draft-001',customer:{id:cid,name:'北岸样例社',stage:'inquiry'},followup:{body:'虚构原始交流全文，不应出现在组织摘要',visibility:'org_summary',summary:'北岸样例社正在评估交互试点',source:{kind:'conversation',label:'虚构摘要来源'}},private_note:null,todo:null,needs_confirmation:[]}
  const summaryDraft=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:summarySchema})
  const summaryConfirm=await request(app.base,`/api/drafts/${summaryDraft.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'summary-confirm-001'}});assert.equal(summaryConfirm.status,200,JSON.stringify(summaryConfirm.data))
  assert.equal((await request(app.base,'/api/customers',{cookie:c})).data.total,0)
  assert.equal((await request(app.base,`/api/customers/${cid}`,{cookie:c})).status,404)
  const org=await request(app.base,'/api/org-summaries',{cookie:c});assert.equal(org.data.items[0].summary,'北岸样例社正在评估交互试点');assert.equal(JSON.stringify(org.data).includes('内部备注只给我看'),false)
  assert.equal((await request(app.base,'/api/tasks?view=team',{cookie:c})).data.total,0)

  const permissions=await request(app.base,'/api/permissions');assert.equal(permissions.status,200)
  const boundDevice=await request(app.base,'/api/atlas/v1/device/request',{method:'POST',body:{harness:'DSH',activate:true,expected_user_id:3,scopes:[{module:'atlas',actions:['read'],range:'own'}]}})
  const inspectedBound=await request(app.base,`/api/atlas/v1/device/inspect?device_code=${encodeURIComponent(boundDevice.data.device_code)}`)
  assert.equal(inspectedBound.data.expected_user.id,3);assert.equal(inspectedBound.data.expected_user.display_name,'Casey 同组织成员')
  const wrongApprover=await request(app.base,'/api/atlas/v1/device/approve',{method:'POST',cookie:a,body:{device_code:boundDevice.data.device_code,approved:true}})
  assert.equal(wrongApprover.status,409);assert.equal(wrongApprover.data.code,'authorization_identity_mismatch')
  const matchingApprover=await request(app.base,'/api/atlas/v1/device/approve',{method:'POST',cookie:c,body:{device_code:boundDevice.data.device_code,approved:true}})
  assert.equal(matchingApprover.status,200);assert.equal(matchingApprover.data.user.id,3)
  const boundExchange=await request(app.base,'/api/atlas/v1/device/poll',{method:'POST',body:{device_code:boundDevice.data.device_code,client_proof:boundDevice.data.client_proof}})
  assert.equal(boundExchange.data.user.id,3)
  await request(app.base,'/api/atlas/v1/revoke',{method:'POST',token:boundExchange.data.access_token,body:{}})
  const device=await request(app.base,'/api/atlas/v1/device/request',{method:'POST',body:{harness:'WorkBuddy',activate:true,credential_ttl_ms:1800000,scopes:[{module:'atlas',actions:['read','draft.create'],range:'own'}]}})
  assert.equal(device.status,201)
  assert.equal((await request(app.base,'/api/atlas/v1/device/poll',{method:'POST',body:{device_code:device.data.device_code,client_proof:device.data.client_proof}})).data.status,'pending')
  assert.equal((await request(app.base,'/api/atlas/v1/device/approve',{method:'POST',cookie:a,body:{device_code:device.data.device_code,approved:true}})).status,200)
  const exchanged=await request(app.base,'/api/atlas/v1/device/poll',{method:'POST',body:{device_code:device.data.device_code,client_proof:device.data.client_proof}})
  assert.equal(exchanged.status,200);const token=exchanged.data.access_token
  assert.equal((await request(app.base,'/api/atlas/v1/device/poll',{method:'POST',body:{device_code:device.data.device_code,client_proof:device.data.client_proof}})).status,401,'device exchange is one-time')
  assert.equal((await request(app.base,'/api/atlas/v1/device/activate',{method:'POST',token,body:{}})).status,200)
  assert.equal((await request(app.base,'/api/connection',{token})).status,200)
  const agentWorkspace=await request(app.base,'/api/agent/workspace',{token});assert.equal(agentWorkspace.status,200,JSON.stringify(agentWorkspace.data));assert.ok(Array.isArray(agentWorkspace.data.tasks))
  const v1Workspace=await request(app.base,'/api/atlas/v1/workspace',{token});assert.equal(v1Workspace.status,200)
  assert.equal((await request(app.base,'/api/atlas/v1/opportunities',{token})).status,200)
  const agentTaskView=await request(app.base,'/api/atlas/v1/tasks?view=team',{token});assert.equal(agentTaskView.status,200);const agentFinalTask=(await request(app.base,'/api/atlas/v1/tasks?view=team',{token})).data.items.find(t=>t.id===confirmed.data.task_id);assert.equal(agentFinalTask.due_at,'2027-01-09','Agent API readback returns final confirmed date');assert.equal(agentFinalTask.title,'核对首页动效两种方案（确认版）')
  assert.equal((await request(app.base,`/api/atlas/v1/opportunities/${opp.data.id}`,{token})).data.assets[0].title,'虚构商机方案')
  assert.equal((await request(app.base,`/api/atlas/v1/projects/${deal.data.project_id}`,{token})).data.opportunity.id,secondOpp.data.id)
  assert.equal((await request(app.base,`/api/atlas/v1/customers/${cid}`,{token})).data.private_notes.length,1)
  const agentDraft={...sample('7f2c9f1e-3a44-4d0b-9a21-000000000099')}
  const agentCreated=await request(app.base,'/api/atlas/v1/drafts',{method:'POST',token,body:agentDraft})
  assert.equal(agentCreated.status,201);assert.equal(agentCreated.data.visibility,'private');assert.equal((await request(app.base,'/api/atlas/v1/drafts',{method:'POST',token,body:agentDraft})).data.id,agentCreated.data.id)
  assert.ok((await request(app.base,'/api/atlas/v1/workspace',{token})).data.drafts.some(item=>item.id===agentCreated.data.id),'same authorized identity can rediscover its own pending draft')
  assert.equal((await request(app.base,`/api/drafts/${agentCreated.data.id}`,{cookie:c})).status,404,'other web account cannot open the draft')
  const privateAgentDraft={...agentDraft,request_key:'dsh-private-note-000001',followup:null,private_note:{body:'仅本人可见的虚构草稿正文',visibility:'private'}}
  const privateAgentCreated=await request(app.base,'/api/atlas/v1/drafts',{method:'POST',token,body:privateAgentDraft})
  assert.equal(privateAgentCreated.status,201,JSON.stringify(privateAgentCreated.data))
  assert.equal((await request(app.base,`/api/drafts/${privateAgentCreated.data.id}`,{cookie:a})).data.schema.private_note.body,'仅本人可见的虚构草稿正文')
  assert.equal((await request(app.base,`/api/atlas/v1/drafts/${agentCreated.data.id}/confirm`,{method:'POST',token,body:{request_key:'agent-must-not-confirm'}})).status,403)
  const legacyConfirm=await request(app.base,`/api/drafts/${agentCreated.data.id}/confirm`,{method:'POST',token,body:{request_key:'agent-root-must-not-confirm'}})
  assert.equal(legacyConfirm.status,403);assert.equal(legacyConfirm.data.code,'agent_confirm_forbidden')
  assert.equal((await request(app.base,'/api/revoke',{method:'POST',token,body:{}})).status,200)
  assert.equal((await request(app.base,'/api/atlas/v1/connection',{token})).status,401)
  assert.equal((await request(app.base,'/api/atlas/v1/customers',{token})).status,401)

  const readDevice=await request(app.base,'/api/atlas/v1/device/request',{method:'POST',body:{harness:'WorkBuddy',activate:true,scopes:[{module:'atlas',actions:['read'],range:'own'}]}})
  await request(app.base,'/api/atlas/v1/device/approve',{method:'POST',cookie:a,body:{device_code:readDevice.data.device_code,approved:true}})
  const readExchange=await request(app.base,'/api/atlas/v1/device/poll',{method:'POST',body:{device_code:readDevice.data.device_code,client_proof:readDevice.data.client_proof}})
  const readToken=readExchange.data.access_token
  await request(app.base,'/api/atlas/v1/device/activate',{method:'POST',token:readToken,body:{}})
  assert.equal((await request(app.base,'/api/atlas/v1/customers',{token:readToken})).status,200)
  assert.equal((await request(app.base,'/api/atlas/v1/drafts',{method:'POST',token:readToken,body:sample('read-only-draft-01')})).data.code,'insufficient_scope')
  await request(app.base,'/api/atlas/v1/revoke',{method:'POST',token:readToken,body:{}})
  const deniedDevice=await request(app.base,'/api/atlas/v1/device/request',{method:'POST',body:{harness:'WorkBuddy',activate:true,scopes:[{module:'atlas',actions:['read'],range:'own'}]}})
  await request(app.base,'/api/atlas/v1/device/approve',{method:'POST',cookie:a,body:{device_code:deniedDevice.data.device_code,approved:false}})
  const deniedPoll=await request(app.base,'/api/atlas/v1/device/poll',{method:'POST',body:{device_code:deniedDevice.data.device_code,client_proof:deniedDevice.data.client_proof}})
  assert.equal(deniedPoll.status,403);assert.equal(deniedPoll.data.code,'authorization_denied')

  const bDevice=await request(app.base,'/api/atlas/v1/device/request',{method:'POST',body:{harness:'WorkBuddy',activate:true,scopes:[{module:'atlas',actions:['read'],range:'own'}]}})
  await request(app.base,'/api/atlas/v1/device/approve',{method:'POST',cookie:b,body:{device_code:bDevice.data.device_code,approved:true}})
  const bExchange=await request(app.base,'/api/atlas/v1/device/poll',{method:'POST',body:{device_code:bDevice.data.device_code,client_proof:bDevice.data.client_proof}})
  const bToken=bExchange.data.access_token;await request(app.base,'/api/atlas/v1/device/activate',{method:'POST',token:bToken,body:{}})
  assert.equal((await request(app.base,`/api/atlas/v1/customers/${cid}`,{token:bToken})).status,200)
  assert.equal((await request(app.base,`/api/customers/${cid}/collaborators/2`,{method:'DELETE',cookie:a})).data.revoked,true)
  assert.equal((await request(app.base,`/api/atlas/v1/customers/${cid}`,{token:bToken})).status,404,'membership is rechecked after agent query')
  assert.equal((await request(app.base,'/api/me',{cookie:b})).status,200)
  assert.equal((await request(app.base,`/api/customers/${cid}`,{cookie:b})).status,404)
  assert.equal((await request(app.base,'/api/agent/workspace',{token:readToken})).status,401)
  assert.equal((await request(app.base,`/api/tasks/${confirmed.data.task_id}`,{method:'PATCH',cookie:b,body:{result:'撤权后尝试写入'}})).status,404)
  assert.equal((await request(app.base,'/api/tasks?view=personal',{cookie:b})).data.total,0)
})

test('legacy local SQLite schema migrates without reading or dropping existing records', async t => {
  const { DatabaseSync }=require('node:sqlite')
  const dir=await mkdtemp(join(tmpdir(),'partner-atlas-legacy-'));t.after(()=>rm(dir,{recursive:true,force:true}))
  const dbPath=join(dir,'legacy.sqlite'),legacy=new DatabaseSync(dbPath)
  legacy.exec(`CREATE TABLE task(id INTEGER PRIMARY KEY,customer_id INTEGER,opportunity_id INTEGER,assignee_id INTEGER,created_by INTEGER,title TEXT,status TEXT,result TEXT,due_at TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE draft(id INTEGER PRIMARY KEY,owner_id INTEGER,customer_id INTEGER,body TEXT,source_label TEXT,task_title TEXT,assignee_id INTEGER,visibility TEXT,summary TEXT,created_at TEXT,confirmed_at TEXT,task_id INTEGER);`)
  legacy.close()
  const app=createApp({dbPath,seed:true});t.after(()=>app.db.close())
  assert.ok(app.db.prepare('PRAGMA table_info(draft)').all().some(c=>c.name==='schema_json'))
  assert.ok(app.db.prepare('PRAGMA table_info(task)').all().some(c=>c.name==='due_hint'))
  assert.equal(app.db.prepare('SELECT count(*) n FROM user').get().n,3)
})

test('drafts persist after restart and a local SQLite backup can be restored', async t => {
  const dir=await mkdtemp(join(tmpdir(),'partner-atlas-'));t.after(()=>rm(dir,{recursive:true,force:true}))
  const dbPath=join(dir,'atlas.sqlite'),backup=join(dir,'backup.sqlite')
  let app=await runningApp(dbPath);const a=await login(app.base,'a')
  const created=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:{schema:'partner-atlas.draft.v1',request_key:'persist-draft-001',customer:{name:'恢复样例工作室',stage:'inquiry'},followup:{body:'虚构待确认内容',visibility:'team',source:{kind:'conversation',label:'虚构来源'}},private_note:null,todo:null,needs_confirmation:[]}})
  assert.equal(created.status,201)
  await app.stop();await copyFile(dbPath,backup)
  app=await runningApp(dbPath);t.after(()=>app.stop())
  const persisted=await request(app.base,`/api/drafts/${created.data.id}`,{cookie:await login(app.base,'a')});assert.equal(persisted.data.schema.customer.name,'恢复样例工作室')
  await app.stop();app=await runningApp(backup);t.after(()=>app.stop())
  const restored=await request(app.base,`/api/drafts/${created.data.id}`,{cookie:await login(app.base,'a')});assert.equal(restored.data.schema.followup.body,'虚构待确认内容')
})
