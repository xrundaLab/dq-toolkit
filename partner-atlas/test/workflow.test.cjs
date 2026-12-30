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
async function request(base, path, { method='GET', body, cookie } = {}) {
  const response = await fetch(base + path, { method, headers: { ...(body ? { 'content-type':'application/json' } : {}), ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const data = await response.json()
  return { status: response.status, data, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}
async function login(base, login) {
  const result = await request(base,'/api/login',{method:'POST',body:{login,password:'atlas-demo-2026'}})
  assert.equal(result.status,200)
  return result.cookie
}

test('three accounts complete draft confirmation, shared task workflow, visibility and immediate revocation', async t => {
  const app = await runningApp()
  t.after(() => app.stop())
  const a=await login(app.base,'a'), b=await login(app.base,'b'), c=await login(app.base,'c')
  const customer=await request(app.base,'/api/customers',{method:'POST',cookie:a,body:{name:'北岸样例社',contact_name:'林样例',contact_role:'采购',tags:['试点'],next_step:'安排需求访谈'}})
  assert.equal(customer.status,201)
  const cid=customer.data.id
  const added=await request(app.base,`/api/customers/${cid}/collaborators`,{method:'POST',cookie:a,body:{login:'b',role:'editor'}})
  assert.equal(added.status,200)
  const opportunity=await request(app.base,`/api/customers/${cid}/opportunities`,{method:'POST',cookie:a,body:{title:'试点询价',stage:'inquiry',next_step:'整理需求'}})
  assert.equal(opportunity.status,201)
  assert.equal(opportunity.data.stage,'inquiry')
  const won=await request(app.base,`/api/opportunities/${opportunity.data.id}`,{method:'PATCH',cookie:a,body:{stage:'won',project_url:'https://example.test/projects/fictional-pilot'}})
  assert.equal(won.data.project_url,'https://example.test/projects/fictional-pilot')

  const privateDraft=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:{customer_id:cid,body:'虚构内部预算草案',source_label:'虚构会谈纪要',visibility:'private'}})
  assert.equal(privateDraft.status,201)
  const teamDraft=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:{customer_id:cid,body:'虚构需求沟通：需要交互原型',source_label:'虚构会谈纪要',visibility:'team',assignee_id:2,task_title:'准备交互原型草案'}})
  assert.equal(teamDraft.status,201)
  const confirmed=await request(app.base,`/api/drafts/${teamDraft.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-team-draft-1'}})
  assert.equal(confirmed.status,200)
  const retried=await request(app.base,`/api/drafts/${teamDraft.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-team-draft-1'}})
  assert.deepEqual(retried.data,confirmed.data)
  assert.equal(confirmed.data.task_id>0,true)
  const replayConflict=await request(app.base,`/api/drafts/${teamDraft.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-team-draft-1',task_title:'修改后的任务'}})
  assert.equal(replayConflict.status,409)
  const privateConfirmed=await request(app.base,`/api/drafts/${privateDraft.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'confirm-private-1'}})
  assert.equal(privateConfirmed.status,200)

  const aTeam=await request(app.base,'/api/tasks?view=team',{cookie:a})
  const bPersonal=await request(app.base,'/api/tasks?view=personal',{cookie:b})
  assert.equal(aTeam.status,200); assert.equal(bPersonal.status,200)
  assert.equal(aTeam.data.items[0].id,bPersonal.data.items[0].id)
  assert.equal((await request(app.base,`/api/customers/${cid}`,{cookie:b})).data.followups.some(f=>f.body==='虚构内部预算草案'),false)
  assert.equal((await request(app.base,`/api/customers/${cid}`,{cookie:a})).data.followups.some(f=>f.body==='虚构内部预算草案'),true)
  assert.equal((await request(app.base,`/api/customers/${cid}/collaborators`,{method:'POST',cookie:b,body:{login:'c',role:'editor'}})).status,403)
  const submitted=await request(app.base,`/api/tasks/${confirmed.data.task_id}`,{method:'PATCH',cookie:b,body:{result:'虚构原型已整理，附交互清单'}})
  assert.equal(submitted.status,200)
  const teamAfter=await request(app.base,'/api/tasks?view=team',{cookie:a})
  assert.equal(teamAfter.data.items.find(x=>x.id===confirmed.data.task_id).result,'虚构原型已整理，附交互清单')

  const summaryDraft=await request(app.base,'/api/drafts',{method:'POST',cookie:a,body:{customer_id:cid,body:'虚构原始交流全文，包含不应公开的信息',source_label:'公开摘要来源',visibility:'org_summary',summary:'北岸样例社正在评估交互试点'}})
  await request(app.base,`/api/drafts/${summaryDraft.data.id}/confirm`,{method:'POST',cookie:a,body:{request_key:'summary-1'}})
  const summaries=await request(app.base,'/api/org-summaries',{cookie:c})
  assert.equal(summaries.data.items.length,1)
  assert.equal(summaries.data.items[0].summary,'北岸样例社正在评估交互试点')
  assert.equal(JSON.stringify(summaries.data).includes('虚构原始交流全文'),false)
  assert.deepEqual((await request(app.base,'/api/customers',{cookie:c})).data.items,[])
  assert.equal((await request(app.base,`/api/customers/${cid}`,{cookie:c})).status,404)
  assert.equal((await request(app.base,'/api/tasks?view=team',{cookie:c})).data.total,0)

  const revoked=await request(app.base,`/api/customers/${cid}/collaborators/2`,{method:'DELETE',cookie:a})
  assert.equal(revoked.data.revoked,true)
  assert.equal((await request(app.base,'/api/me',{cookie:b})).status,200,'session remains valid for unrelated workspace identity')
  assert.equal((await request(app.base,`/api/customers/${cid}`,{cookie:b})).status,404,'old session is denied immediately for revoked customer')
  assert.equal((await request(app.base,`/api/tasks/${confirmed.data.task_id}`,{method:'PATCH',cookie:b,body:{result:'撤权后尝试写入'}})).status,404)
  assert.equal((await request(app.base,'/api/tasks?view=personal',{cookie:b})).data.total,0)
})

test('data persists after restart and a local file backup can be restored', async t => {
  const dir=await mkdtemp(join(tmpdir(),'partner-atlas-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const dbPath=join(dir,'atlas.sqlite'), backup=join(dir,'backup.sqlite')
  let app=await runningApp(dbPath)
  const a=await login(app.base,'a')
  await request(app.base,'/api/customers',{method:'POST',cookie:a,body:{name:'恢复样例工作室'}})
  await app.stop()
  await copyFile(dbPath,backup)
  app=await runningApp(dbPath)
  t.after(()=>app.stop())
  assert.equal((await request(app.base,'/api/customers',{cookie:await login(app.base,'a')})).data.items[0].name,'恢复样例工作室')
  await app.stop()
  app=await runningApp(backup)
  t.after(()=>app.stop())
  const restored=await request(app.base,'/api/customers',{cookie:await login(app.base,'a')})
  assert.equal(restored.data.items[0].name,'恢复样例工作室')
})
