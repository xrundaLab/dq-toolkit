import test from 'node:test'
import assert from 'node:assert/strict'
import { applyPartnerAtlas } from '../runtime.mjs'

function fixture(records = new Map()) {
  const registered = new Map()
  const ownerA = { userId: 7, tenantId: 3 }
  const ownerB = { userId: 8, tenantId: 3 }
  const identity = {
    current: ownerA,
    sessionForModel: id => ['agent-session', 'agent-session-2'].includes(id) ? identity.current : null,
    resolveSession: (_unused, peer) => peer?.principal?.kind === 'owner' && !peer.signal.aborted ? peer.owner : null,
    sessionIsActive: owner => owner === identity.current || owner === ownerB,
  }
  let rpcHandler
  const ctx = {
    xrunsIdentity: identity,
    credentials: {
      async readRecord(key) { return records.get(key) },
      async modifyRecord(key, fn) { records.set(key, await fn(records.get(key))) },
      async deleteRecord(key) { records.delete(key) },
    },
    connection: { rpc: { handle(path, handler) { assert.equal(path, '/partner-atlas'); rpcHandler = handler } } },
    tools: { register(tool) { registered.set(tool.name, tool); return () => registered.delete(tool.name) } },
    effect(fn) { this.cleanup = fn },
  }
  const peer = { principal: { kind: 'owner' }, signal: new AbortController().signal, owner: ownerA }
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    let value = { connected: true, user: { id: 9, display_name: '虚构星图用户' }, scopes: ['atlas.read', 'atlas.draft.create'], expires_at: 9999 }
    if (String(url).endsWith('/device/request')) value = { device_code: 'code-only-in-host-memory', client_proof: 'proof-only-in-host-memory', verification_uri: 'http://127.0.0.1:3030/authorize?device_code=code-only-in-host-memory', expires_in: 600 }
    if (String(url).endsWith('/device/poll')) value = { access_token: 'synthetic-access-token-long-enough-for-validation', user: { id: 9, display_name: '虚构星图用户' }, activation_required: true }
    if (String(url).endsWith('/device/activate')) value = { connected: true }
    if (String(url).includes('/customers?q=')) value = { items: [{ id: 'C-007', name: '虚构伙伴' }] }
    if (String(url).endsWith('/tasks?view=personal')) value = { items: [{ id: 3, title: '核对客户需求', status: 'open', due_at: '2027-01-08', customer_id: 1, assignee_id: 9 }] }
    if (String(url).endsWith('/drafts')) value = { id: 28, status: 'pending_confirmation', visibility: 'private', formal_written: false }
    if (String(url).endsWith('/drafts/8')) value = { id: 8, status: 'pending_confirmation', schema: {
      customer: { name: '示例' }, todo: { title: '回访' }, private_note: { body: '不可投影' } } }
    return new Response(JSON.stringify(value), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  applyPartnerAtlas(ctx, { baseUrl: 'http://127.0.0.1:3030' }, {
    credentialKey: (scope, id) => `${scope}/${id}`,
    defineTool: spec => spec,
  })
  const exec = { agent: { session: { id: 'agent-session' } }, rootCallId: 'root/tool-1', signal: new AbortController().signal }
  return { ctx, records, registered, identity, peer, calls, rpc: (...args) => rpcHandler(...args), exec }
}

test('native Client authorization is owner-bound, keeps token in host credentials, and revokes it', async () => {
  const f = fixture()
  await f.rpc('web-identity', { id: 9, name: '虚构星图用户' }, new AbortController().signal, f.peer)
  const started = await f.rpc('start', { expected_user_id: 9 }, new AbortController().signal, f.peer)
  assert.equal(started.ok, true)
  const authRequest = f.calls.find(call => call.url.endsWith('/device/request'))
  assert.equal(JSON.parse(authRequest.init.body).expected_user_id, 9)
  assert.deepEqual(JSON.parse(authRequest.init.body).scopes, [
    { module: 'atlas', actions: ['read'], range: 'own' },
    { module: 'atlas', actions: ['draft.create'], range: 'own' },
  ])
  assert.match(started.value.verification_uri, /authorize\?device_code=/)
  assert.equal(JSON.stringify(started).includes('client_proof'), false)
  const connected = await f.rpc('finish', {}, new AbortController().signal, f.peer)
  assert.equal(connected.value.status, 'connected')
  const stored = [...f.records.values()][0]
  assert.equal(stored.kind, 'grant')
  assert.equal(stored.payload.harness, 'DSH')
  assert.equal(stored.payload.userId, 7)
  assert.ok(stored.payload.token)
  const status = await f.rpc('status', {}, new AbortController().signal, f.peer)
  assert.equal(status.value.connected, true)
  assert.equal(status.value.identity_matches, true)
  const nextSession = { agent: { session: { id: 'agent-session-2' } }, rootCallId: 'root/new-session', signal: new AbortController().signal }
  assert.equal((await f.registered.get('atlas_search_partners').execute({ query: '虚构' }, nextSession)).items[0].id, 'C-007', 'the same Host identity reuses its grant in a new session')
  assert.equal(JSON.stringify(status).includes(stored.payload.token), false)
  const deniedPeer = { principal: { kind: 'agent' }, signal: new AbortController().signal, owner: f.identity.current }
  assert.equal((await f.rpc('status', {}, new AbortController().signal, deniedPeer)).ok, false)
  const revoked = await f.rpc('revoke', {}, new AbortController().signal, f.peer)
  assert.deepEqual(revoked.value, { connected: false })
  assert.equal(f.records.size, 0)
  assert.ok(f.calls.some(call => call.url.endsWith('/revoke')))
})

test('tools use current Harness identity, server authorization, and never send browser cookies', async () => {
  const f = fixture()
  await f.rpc('web-identity', { id: 9, name: '虚构星图用户' }, new AbortController().signal, f.peer)
  await f.rpc('start', { expected_user_id: 9 }, new AbortController().signal, f.peer)
  await f.rpc('finish', {}, new AbortController().signal, f.peer)
  const search = await f.registered.get('atlas_search_partners').execute({ query: '虚构' }, f.exec)
  assert.equal(search.items[0].id, 'C-007')
  const businessRequest = f.calls.find(call => call.url.includes('/customers?q='))
  assert.match(businessRequest.init.headers.authorization, /^Bearer /)
  assert.equal('cookie' in businessRequest.init.headers, false)
  f.identity.current = f.identity.current === f.peer.owner ? { userId: 90, tenantId: 3 } : f.peer.owner
  await assert.rejects(f.registered.get('atlas_search_partners').execute({ query: '' }, f.exec), /credential_missing_or_wrong_host_identity/)
})

test('draft tool creates only a private review draft and has no agent confirm operation', async () => {
  const f = fixture()
  await f.rpc('web-identity', { id: 9, name: '虚构星图用户' }, new AbortController().signal, f.peer)
  await f.rpc('start', { expected_user_id: 9 }, new AbortController().signal, f.peer)
  await f.rpc('finish', {}, new AbortController().signal, f.peer)
  const draft = await f.registered.get('atlas_create_followup_draft').execute({
    customer: { id: 'C-007', name: '虚构伙伴重名', stage: 'inquiry' }, body: '预约产品演示', visibility: 'private', task_title: '准备演示', opportunity_id: 'O-021',
    assignee_hint: '小林', due_hint: '下周五',
  }, f.exec)
  assert.equal(draft.formal_written, false)
  assert.equal(draft.human_confirmation_required, true)
  assert.equal(draft.confirmation_url, 'http://127.0.0.1:3030/app/draft/28')
  const payload = JSON.parse(f.calls.find(call => call.url.endsWith('/drafts')).init.body)
  assert.equal(payload.todo.assignee_hint, '小林')
  assert.equal(payload.todo.due_hint, '下周五')
  assert.equal(payload.customer.id, 'C-007')
  assert.equal(payload.followup, null)
  assert.equal(payload.private_note.body, '预约产品演示')
  assert.equal(payload.private_note.visibility, 'private')
  assert.equal(payload.todo.opportunity_id, '021')
  assert.match(payload.request_key, /^dsh-agent-session-roottool-1$/)
  assert.equal([...f.registered.keys()].some(name => /confirm/i.test(name)), false)
})

test('a changed Atlas web login is shown as a mismatch and blocks Agent reads until reconnected', async () => {
  const f = fixture()
  await f.rpc('web-identity', { id: 9, name: 'Alex 负责人' }, new AbortController().signal, f.peer)
  await f.rpc('start', { expected_user_id: 9 }, new AbortController().signal, f.peer)
  await f.rpc('finish', {}, new AbortController().signal, f.peer)
  const changed = await f.rpc('web-identity', { id: 10, name: 'Casey 成员' }, new AbortController().signal, f.peer)
  assert.equal(changed.value.identity_matches, false)
  assert.equal(changed.value.identity_state, 'web_identity_mismatch')
  await assert.rejects(f.registered.get('atlas_search_partners').execute({ query: '虚构' }, f.exec), /web_identity_mismatch/)
  await f.rpc('web-identity', { id: 9, name: 'Alex 负责人' }, new AbortController().signal, f.peer)
  assert.equal((await f.registered.get('atlas_search_partners').execute({ query: '虚构' }, f.exec)).items[0].id, 'C-007')
})

test('my-tasks RPC returns only the current authorized user personal task fields', async () => {
  const f = fixture()
  await f.rpc('web-identity', { id: 9, name: 'Alex 负责人' }, new AbortController().signal, f.peer)
  await f.rpc('start', { expected_user_id: 9 }, new AbortController().signal, f.peer)
  await f.rpc('finish', {}, new AbortController().signal, f.peer)
  const result = await f.rpc('my-tasks', {}, new AbortController().signal, f.peer)
  assert.deepEqual(result, { ok: true, value: { user_id: 9, items: [{ id: 3, title: '核对客户需求', status: 'open', due_at: '2027-01-08' }] } })
  const request = f.calls.find(call => call.url.endsWith('/tasks?view=personal'))
  assert.equal(request.init.method, 'GET')
  assert.match(request.init.headers.authorization, /^Bearer /)
  assert.equal('cookie' in request.init.headers, false)
  assert.equal((await f.rpc('my-tasks', { user_id: 8 }, new AbortController().signal, f.peer)).error.code, 'unsupported_operation')
  assert.equal((await f.rpc('my-tasks', { view: 'team' }, new AbortController().signal, f.peer)).error.code, 'unsupported_operation')
})

test('my-tasks RPC blocks mismatched web identity and revoked grants', async () => {
  const f = fixture()
  await f.rpc('web-identity', { id: 9, name: 'Alex 负责人' }, new AbortController().signal, f.peer)
  await f.rpc('start', { expected_user_id: 9 }, new AbortController().signal, f.peer)
  await f.rpc('finish', {}, new AbortController().signal, f.peer)
  await f.rpc('web-identity', { id: 10, name: 'Casey 成员' }, new AbortController().signal, f.peer)
  assert.equal((await f.rpc('my-tasks', {}, new AbortController().signal, f.peer)).error.code, 'web_identity_mismatch')
  await f.rpc('web-identity', { id: 9, name: 'Alex 负责人' }, new AbortController().signal, f.peer)
  await f.rpc('revoke', {}, new AbortController().signal, f.peer)
  assert.equal((await f.rpc('my-tasks', {}, new AbortController().signal, f.peer)).error.code, 'not_connected')
})

test('draft tool and card read only an authorized summary, never confirm', async () => {
  const f = fixture()
  const call = (name, args = {}) => f.rpc(name, args, f.exec.signal, f.peer)
  const read = () => f.registered.get('atlas_read_followup_draft').execute({ draft_id: 8 }, f.exec)
  await call('web-identity', { id: 9, name: '示例' })
  await call('start', { expected_user_id: 9 })
  await call('finish')
  const expected = { id: 8, status: 'pending_confirmation', customer_name: '示例', task_title: '回访' }
  assert.deepEqual(await read(), expected)
  assert.deepEqual(await call('draft-status', { draft_id: 8 }), { ok: true, value: expected })
  for (const args of [{ draft_id: '8' }, { draft_id: -1 }, { draft_id: 8, user_id: 9 }]) {
    assert.equal((await call('draft-status', args)).ok, false)
  }
  await call('web-identity', { id: 10, name: '其他' })
  await assert.rejects(read(), /web_identity_mismatch/)
  assert.equal((await call('draft-status', { draft_id: 8 })).ok, false)
  await call('revoke')
  assert.equal((await call('draft-status', { draft_id: 8 })).ok, false)
  assert.deepEqual(f.calls.filter(c => c.url.includes('/drafts')).map(c => c.init.method), ['GET', 'GET'])
})

test('re-enable retains the grant but both cards require a fresh matching web handshake', async () => {
  const original = fixture()
  const call = (f, op, args = {}) => f.rpc(op, args, f.exec.signal, f.peer)
  await call(original, 'web-identity', { id: 9, name: '示例' })
  await call(original, 'start', { expected_user_id: 9 })
  await call(original, 'finish')
  original.ctx.cleanup()()
  const f = fixture(original.records)
  const cards = () => Promise.all([call(f, 'my-tasks'), call(f, 'draft-status', { draft_id: 8 })])
  assert.equal((await call(f, 'status')).value.connected, true)
  for (const r of await cards()) assert.equal(r.error.code, 'web_identity_unavailable')
  await call(f, 'web-identity', { id: null, name: null })
  for (const r of await cards()) assert.equal(r.error.code, 'web_login_required')
  await call(f, 'web-identity', { id: 10, name: '其他' })
  for (const r of await cards()) assert.equal(r.error.code, 'web_identity_mismatch')
  assert.equal(f.calls.some(c => /tasks\?|drafts\//.test(c.url)), false)
  await call(f, 'web-identity', { id: 9, name: '示例' })
  const [tasks, draft] = await cards()
  assert.equal(tasks.value.user_id, 9)
  assert.equal(draft.value.id, 8)
  assert.ok(f.calls.every(c => c.init.method === 'GET'))
})

test('in-flight card reads cannot publish after web logout or grant revocation', async () => {
  for (const operation of ['web-identity', 'revoke']) {
    const f = fixture()
    const call = (name, args = {}) => f.rpc(name, args, f.exec.signal, f.peer)
    await call('web-identity', { id: 9, name: '示例' })
    await call('start', { expected_user_id: 9 })
    await call('finish')
    const fetch = globalThis.fetch
    const gate = Promise.withResolvers(), ready = Promise.withResolvers()
    let count = 0
    globalThis.fetch = async (url, options) => {
      if (/tasks\?view=personal|drafts\/8$/.test(url)) {
        if (++count === 2) ready.resolve()
        await gate.promise
      }
      return fetch(url, options)
    }
    const reads = Promise.all([call('my-tasks'), call('draft-status', { draft_id: 8 })])
    try {
      await ready.promise
      await call(operation, operation === 'revoke' ? {} : { id: null, name: null })
    } finally { gate.resolve(); globalThis.fetch = fetch }
    for (const result of await reads) {
      assert.equal(result.ok, false)
      assert.equal(result.value, undefined)
    }
  }
})

test('rejects insecure public service addresses and limits the Agent-facing tool list', () => {
  assert.throws(() => applyPartnerAtlas({ connection: {}, credentials: {}, tools: {} }, { baseUrl: 'http://atlas.example' }, {}), /HTTPS/)
  const f = fixture()
  for (const name of ['atlas_connection_status','atlas_search_partners','atlas_partner_detail','atlas_search_opportunities','atlas_opportunity_detail','atlas_search_projects','atlas_project_detail','atlas_my_tasks','atlas_team_tasks','atlas_create_followup_draft']) assert.ok(f.registered.has(name))
  assert.ok(f.registered.has('atlas_read_followup_draft'))
  assert.equal(f.registered.size, 11)
})
