import { createHash } from 'node:crypto'

const PLUGIN_ID = 'xruns-partner-atlas'
const TOKEN_PREFIX = 'dsh-'
const SCOPES = [
  { module: 'atlas', actions: ['read'], range: 'own' },
  { module: 'atlas', actions: ['draft.create'], range: 'own' },
]
const MAX_RESPONSE_BYTES = 256_000

function json(value) {
  return JSON.stringify(value)
}

function allowedBaseUrl(value) {
  const url = new URL(value)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.username || url.password || url.search || url.hash || (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback))) {
    throw new Error('星图服务地址只允许 HTTPS，或本机回环 HTTP 地址。')
  }
  return url.toString().replace(/\/$/, '')
}

function apiError(status, code) {
  const error = new Error(`伙伴星图请求失败 (${status}: ${code || 'request_failed'})`)
  error.status = status
  error.code = code || 'request_failed'
  return error
}

async function request(baseUrl, path, { method = 'GET', token, body, signal } = {}) {
  const headers = { accept: 'application/json' }
  if (token) headers.authorization = `Bearer ${token}`
  if (body !== undefined) headers['content-type'] = 'application/json'
  const response = await fetch(`${baseUrl}/api/atlas/v1${path}`, {
    method, headers, body: body === undefined ? undefined : json(body), signal,
    redirect: 'error', cache: 'no-store',
  })
  const raw = await response.text()
  if (Buffer.byteLength(raw, 'utf8') > MAX_RESPONSE_BYTES) throw new Error('星图响应超过安全读取上限。')
  let value
  try { value = JSON.parse(raw) } catch { throw apiError(response.status, 'invalid_json_response') }
  if (!response.ok) throw apiError(response.status, value?.error)
  return value
}

function exact(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(key => keys.includes(key))
}

function safePayload(record) {
  const token = record?.kind === 'grant' && record.payload?.harness === 'DSH' && typeof record.payload.token === 'string'
    ? record.payload.token : null
  if (!token) throw apiError(401, 'credential_missing_or_invalid')
  return token
}

function resultSchema() {
  return { type: 'json' }
}

function makeTool(defineTool, { name, description, parameters, execute }) {
  return defineTool({
    name,
    description,
    parameters,
    output: { schema: resultSchema(), render: (_args, value) => [{ type: 'text', text: json(value) }] },
    timeoutMs: 25_000,
    async execute(args, exec) {
      exec.signal.throwIfAborted()
      return execute(args, exec)
    },
  })
}

export function applyPartnerAtlas(ctx, config, deps) {
  const baseUrl = allowedBaseUrl(config?.baseUrl || 'http://127.0.0.1:3030')
  const pending = new Map()
  const webIdentities = new Map()

  function resolveOwnerForAgent(exec) {
    const sessionId = exec?.agent?.session?.id
    const identity = ctx.xrunsIdentity
    const owner = sessionId && identity?.sessionForModel(String(sessionId))
    if (!owner || !identity.sessionIsActive(owner) || owner.userId == null || owner.tenantId == null) {
      throw apiError(403, 'host_identity_unavailable')
    }
    return owner
  }

  function resolveOwnerForPeer(peer) {
    const identity = ctx.xrunsIdentity
    const owner = identity?.resolveSession(undefined, peer)
    if (!owner || !identity.sessionIsActive(owner) || owner.userId == null || owner.tenantId == null) {
      throw apiError(403, 'host_identity_unavailable')
    }
    return owner
  }

  function keyFor(owner) {
    const hostKey = `${String(owner.userId)}\0${String(owner.tenantId)}`
    const suffix = createHash('sha256').update(hostKey).digest('hex').slice(0, 32)
    return deps.credentialKey(PLUGIN_ID, `${TOKEN_PREFIX}${suffix}`)
  }

  function matchesOwner(payload, owner) {
    return payload?.harness === 'DSH' && String(payload.userId) === String(owner.userId) && String(payload.tenantId) === String(owner.tenantId)
  }

  async function currentToken(owner) {
    const record = await ctx.credentials.readRecord(keyFor(owner))
    if (!matchesOwner(record?.payload, owner)) throw apiError(401, 'credential_missing_or_wrong_host_identity')
    return safePayload(record)
  }

  async function tokenForCurrentWebUser(owner) {
    const token = await currentToken(owner)
    const webUser = webIdentities.get(keyFor(owner))
    if (!webUser) throw apiError(409, 'web_identity_unavailable')
    if (webUser.id == null) throw apiError(409, 'web_login_required')
    const connection = await request(baseUrl, '/connection', { token, signal: AbortSignal.timeout(8000) })
    if (String(connection.user?.id) !== String(webUser.id)) throw apiError(409, 'web_identity_mismatch')
    return token
  }

  async function fetchWithCredential(path, exec, options = {}) {
    const owner = resolveOwnerForAgent(exec)
    const token = await tokenForCurrentWebUser(owner)
    return request(baseUrl, path, { ...options, token, signal: exec?.signal })
  }

  async function status(owner) {
    let record
    const key = keyFor(owner)
    try { record = await ctx.credentials.readRecord(key) } catch { return { connected: false, reason: 'credential_store_unavailable' } }
    if (!record) return { connected: false, reason: 'not_connected' }
    if (!matchesOwner(record.payload, owner)) return { connected: false, reason: 'wrong_host_identity' }
    let token
    try { token = safePayload(record) } catch { return { connected: false, reason: 'credential_invalid' } }
    try {
      const connection = await request(baseUrl, '/connection', { token, signal: AbortSignal.timeout(8000) })
      const webUser = webIdentities.get(key)
      const identity_matches = webUser?.id == null ? null : String(webUser.id) === String(connection.user?.id)
      return { connected: true, harness: 'DSH', user: connection.user, scopes: connection.scopes, expires_at: connection.expires_at, web_user: webUser || null, identity_matches, identity_state: !webUser ? 'web_identity_unavailable' : webUser.id == null ? 'web_login_required' : identity_matches ? 'matched' : 'web_identity_mismatch' }
    } catch (error) {
      return { connected: false, reason: error.status === 401 ? 'authorization_expired_or_revoked' : 'service_unavailable' }
    }
  }

  async function rpc(endpoint, payload, signal, peer) {
    if (!peer || peer.principal?.kind !== 'owner' || peer.signal?.aborted || signal?.aborted) {
      return { ok: false, error: { code: 'not_authorized', message: '请在已登录的 Harness 用户界面操作。' } }
    }
    let owner
    try { owner = resolveOwnerForPeer(peer) } catch { return { ok: false, error: { code: 'host_identity_unavailable', message: '无法核验当前 Harness 登录身份。' } } }
    const key = keyFor(owner)
    if (endpoint === 'status' && exact(payload, [])) return { ok: true, value: { ...await status(owner), base_url: baseUrl } }
    if (endpoint === 'my-tasks' && exact(payload, [])) {
      const connection = await status(owner)
      if (!connection.connected) {
        const code = connection.reason === 'authorization_expired_or_revoked' ? 'authorization_expired_or_revoked'
          : connection.reason === 'service_unavailable' ? 'service_unavailable'
          : connection.reason === 'wrong_host_identity' ? 'host_identity_unavailable'
          : connection.reason === 'credential_invalid' ? 'authorization_expired_or_revoked' : 'not_connected'
        return { ok: false, error: { code, message: '无法读取星图待办，请检查连接状态。' } }
      }
      if (connection.identity_state === 'web_identity_mismatch' || connection.identity_state === 'web_login_required' || connection.identity_state === 'web_identity_unavailable') {
        return { ok: false, error: { code: connection.identity_state, message: '星图网页登录身份与授权状态不一致，请重新核验连接。' } }
      }
      try {
        const token = await tokenForCurrentWebUser(owner)
        const result = await request(baseUrl, '/tasks?view=personal', { token, signal })
        if (!Array.isArray(result.items)) throw apiError(502, 'invalid_tasks_response')
        const items = result.items.map(task => {
          if (!Number.isInteger(Number(task.id)) || !['open', 'done'].includes(task.status)) throw apiError(502, 'invalid_task_record')
          return { id: Number(task.id), title: String(task.title || ''), status: task.status, due_at: task.due_at || null }
        })
        return { ok: true, value: { user_id: Number(connection.user.id), items } }
      } catch (error) {
        const code = error.status === 401 ? 'authorization_expired_or_revoked'
          : error.status === 403 ? 'permission_denied'
          : error.status === 404 ? 'service_unavailable'
          : error.status === 502 ? error.code
          : 'service_unavailable'
        return { ok: false, error: { code, message: '星图个人待办查询失败。' } }
      }
    }
    if (endpoint === 'draft-status' && exact(payload, ['draft_id'])) {
      const draftId = Number(payload.draft_id)
      if (!Number.isSafeInteger(draftId) || draftId < 1) return { ok: false, error: { code: 'invalid_draft_id', message: '草稿编号无效。' } }
      const connection = await status(owner)
      if (!connection.connected) {
        const code = connection.reason === 'authorization_expired_or_revoked' ? 'authorization_expired_or_revoked'
          : connection.reason === 'service_unavailable' ? 'service_unavailable'
          : connection.reason === 'wrong_host_identity' ? 'host_identity_unavailable' : 'not_connected'
        return { ok: false, error: { code, message: '无法读取星图草稿，请检查连接状态。' } }
      }
      if (connection.identity_state === 'web_identity_mismatch' || connection.identity_state === 'web_login_required' || connection.identity_state === 'web_identity_unavailable') {
        return { ok: false, error: { code: connection.identity_state, message: '星图网页登录身份与授权状态不一致，请重新核验连接。' } }
      }
      try {
        const token = await tokenForCurrentWebUser(owner)
        const draft = await request(baseUrl, `/drafts/${draftId}`, { token, signal })
        const schema = draft.schema && typeof draft.schema === 'object' ? draft.schema : {}
        return { ok: true, value: { id: Number(draft.id), status: String(draft.status), revision: Number(draft.revision),
          formal_written: Boolean(draft.formal_written), confirmation_url: `${baseUrl}/app/draft/${Number(draft.id)}`,
          customer_name: String(schema.customer?.name || ''), task_title: String(schema.todo?.title || '') } }
      } catch (error) {
        const code = error.status === 401 ? 'authorization_expired_or_revoked'
          : error.status === 403 ? 'permission_denied'
          : error.status === 404 ? 'draft_unavailable' : 'service_unavailable'
        return { ok: false, error: { code, message: '星图草稿当前不可读取。' } }
      }
    }
    if (endpoint === 'web-identity' && exact(payload, ['id', 'name'])) {
      if (payload.id != null && (!Number.isInteger(Number(payload.id)) || Number(payload.id) <= 0)) return { ok: false, error: { code: 'invalid_web_identity', message: '无法核验星图网页登录身份。' } }
      webIdentities.set(key, { id: payload.id == null ? null : Number(payload.id), name: typeof payload.name === 'string' ? payload.name : null })
      return { ok: true, value: { ...await status(owner), base_url: baseUrl } }
    }
    if (endpoint === 'start' && exact(payload, ['expected_user_id'])) {
      const webUser = webIdentities.get(key)
      if (!webUser?.id || String(webUser.id) !== String(payload.expected_user_id)) return { ok: false, error: { code: 'web_login_required_or_changed', message: '请先在星图网页登录目标账号，再重新发起授权。' } }
      const oldAttempt = pending.get(peer)
      if (oldAttempt && oldAttempt.expiresAt > Date.now()) return { ok: false, error: { code: 'authorization_in_progress', message: '已有授权流程正在等待确认。' } }
      if (oldAttempt) pending.delete(peer)
      for (const [key, attempt] of pending) if (attempt.expiresAt <= Date.now()) pending.delete(key)
      if (pending.size >= 32) return { ok: false, error: { code: 'too_many_authorizations', message: '当前授权请求较多，请稍后重试。' } }
      const created = await request(baseUrl, '/device/request', {
        method: 'POST', body: { harness: 'DSH', scopes: SCOPES, activate: true, expected_user_id: webUser.id, credential_ttl_ms: 86_400_000 }, signal,
      })
      pending.set(peer, { deviceCode: created.device_code, proof: created.client_proof, expiresAt: Date.now() + created.expires_in * 1000, owner, expectedUserId: webUser.id, expectedUserName: webUser.name })
      return { ok: true, value: { verification_uri: created.verification_uri, expires_in: created.expires_in, expected_user: { id: webUser.id, display_name: webUser.name } } }
    }
    if (endpoint === 'finish' && exact(payload, [])) {
      const attempt = pending.get(peer)
      if (!attempt || attempt.owner !== owner || attempt.expiresAt <= Date.now()) {
        pending.delete(peer)
        return { ok: false, error: { code: 'authorization_expired', message: '授权已过期，请重新开始。' } }
      }
      let exchanged
      try {
        exchanged = await request(baseUrl, '/device/poll', {
          method: 'POST', body: { device_code: attempt.deviceCode, client_proof: attempt.proof }, signal,
        })
      } catch (error) {
        if (error.status === 401 || error.status === 403) pending.delete(peer)
        throw error
      }
      if (exchanged.status === 'pending') return { ok: true, value: { status: 'pending' } }
      if (exchanged.status !== 'authorized' && !exchanged.access_token) return { ok: false, error: { code: 'authorization_not_approved', message: '星图服务尚未完成授权。' } }
      if (String(exchanged.user?.id) !== String(attempt.expectedUserId)) {
        try { await request(baseUrl, '/revoke', { method: 'POST', token: exchanged.access_token, signal }) } catch {}
        pending.delete(peer)
        return { ok: false, error: { code: 'authorization_identity_mismatch', message: '批准账号与当前网页登录账号不一致，已拒绝保存凭证。请重新连接。' } }
      }
      const token = exchanged.access_token
      if (typeof token !== 'string' || token.length < 32) return { ok: false, error: { code: 'invalid_exchange', message: '星图授权响应无效。' } }
      const previous = await ctx.credentials.readRecord(key)
      if (previous) {
        try { await request(baseUrl, '/revoke', { method: 'POST', token: safePayload(previous), signal }) } catch (error) {
          if (error.status !== 401) throw error
        }
      }
      try { await request(baseUrl, '/device/activate', { method: 'POST', token, body: {}, signal }) }
      catch (error) {
        try { await request(baseUrl, '/revoke', { method: 'POST', token, signal }) } catch {}
        pending.delete(peer)
        throw error
      }
      await ctx.credentials.modifyRecord(key, () => ({ kind: 'grant', payload: { harness: 'DSH', userId: owner.userId, tenantId: owner.tenantId, token } }))
      pending.delete(peer)
      const connected = await status(owner)
      return { ok: true, value: { status: 'connected', user: connected.user, scopes: connected.scopes, expires_at: connected.expires_at } }
    }
    if (endpoint === 'revoke' && exact(payload, [])) {
      const record = await ctx.credentials.readRecord(key)
      if (record) {
        try { await request(baseUrl, '/revoke', { method: 'POST', token: safePayload(record), signal }) } catch (error) {
          if (error.status !== 401) throw error
        }
        await ctx.credentials.deleteRecord(key)
      }
      pending.delete(peer)
      return { ok: true, value: { connected: false } }
    }
    if (endpoint === 'open' && exact(payload, [])) return { ok: true, value: { url: `${baseUrl}/app` } }
    return { ok: false, error: { code: 'unsupported_operation', message: '不支持此星图操作。' } }
  }

  ctx.connection.rpc.handle('/partner-atlas', rpc)

  const tools = [
    makeTool(deps.defineTool, {
      name: 'atlas_connection_status',
      description: '检查当前 Harness 用户已明确授权的伙伴星图连接和 scope。不会返回凭证。',
      parameters: {},
      execute: async (_args, exec) => status(resolveOwnerForAgent(exec)),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_search_partners', description: '在当前授权范围搜索伙伴；私密联系人信息由星图服务端过滤。',
      parameters: { query: { type: 'string', description: '伙伴名称或关键词' } },
      execute: async ({ query = '' }, exec) => fetchWithCredential(`/customers?q=${encodeURIComponent(query)}`, exec),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_partner_detail', description: '读取当前授权范围内的伙伴详情、关联业务及可见 Timeline。',
      parameters: { partner_id: { type: 'string', required: true, description: '星图返回的伙伴 ID' } },
      execute: async ({ partner_id }, exec) => fetchWithCredential(`/customers/${encodeURIComponent(partner_id)}`, exec),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_search_opportunities', description: '搜索当前授权范围内的商机和独立商务阶段。',
      parameters: { query: { type: 'string', description: '商机名称、伙伴名或阶段关键词' } },
      execute: async ({ query = '' }, exec) => fetchWithCredential(`/opportunities?q=${encodeURIComponent(query)}`, exec),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_opportunity_detail', description: '读取当前授权范围内的商机详情、合同开票回款状态及关联项目。',
      parameters: { opportunity_id: { type: 'string', required: true, description: '星图返回的商机 ID' } },
      execute: async ({ opportunity_id }, exec) => fetchWithCredential(`/opportunities/${encodeURIComponent(opportunity_id)}`, exec),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_search_projects', description: '搜索当前授权范围内的项目。',
      parameters: { query: { type: 'string', description: '项目名称、伙伴名或状态关键词' } },
      execute: async ({ query = '' }, exec) => fetchWithCredential(`/projects?q=${encodeURIComponent(query)}`, exec),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_project_detail', description: '读取当前授权范围内的项目详情、来源商机和项目 Timeline。',
      parameters: { project_id: { type: 'string', required: true, description: '星图返回的项目 ID' } },
      execute: async ({ project_id }, exec) => fetchWithCredential(`/projects/${encodeURIComponent(project_id)}`, exec),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_my_tasks', description: '读取当前授权用户的待办任务；任务完成后再次查询回读真实状态和提交结果。',
      parameters: {},
      execute: async (_args, exec) => fetchWithCredential('/tasks?view=personal', exec),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_team_tasks', description: '读取当前用户有权查看的团队任务与执行结果。',
      parameters: {},
      execute: async (_args, exec) => fetchWithCredential('/tasks?view=team', exec),
    }),
    makeTool(deps.defineTool, {
      name: 'atlas_create_followup_draft', description: '创建星图私有跟进草稿。只创建待确认草稿，不能正式写入跟进或任务；请让真人在网页完成澄清和确认。',
      parameters: {
        customer: { type: 'object', required: true, additionalProperties: false, properties: {
          id: { type: 'string', description: '已有伙伴 ID（例如 C-007）；确认草稿中的伙伴关联时应使用搜索结果 ID' },
          name: { type: 'string', required: true, description: '伙伴名称；有重名时原样保留并加入待确认项' },
          stage: { type: 'string', description: 'inquiry、qualified、quoted、won、lost 之一' },
        } },
        body: { type: 'string', required: true, description: '跟进正文' },
        private_note: { type: 'string', description: '单独的个人私密备注；需要仅本人可见时可将正文放在这里' },
        task_title: { type: 'string', description: '协作任务标题；默认取正文前 100 字' },
        visibility: { type: 'string', enum: ['team', 'private'], description: '团队或个人可见范围' },
        source_label: { type: 'string', description: '对话或业务来源名称' },
        assignee_hint: { type: 'string', description: '受派人原始称呼；不确定时保留歧义，不要猜人' },
        due_hint: { type: 'string', description: '原始截止日期表达，例如下周五' },
        due_at: { type: 'string', description: '已明确的 ISO 日期或时间；相对日期仍需真人澄清' },
        opportunity_id: { type: 'string', description: '已有商机 ID，若已明确' },
        needs_confirmation: { type: 'array', items: { type: 'object', additionalProperties: true }, description: '每条保存 field、reason 和原始 raw 歧义内容' },
      },
      execute: async (args, exec) => {
        const owner = resolveOwnerForAgent(exec)
        const token = await tokenForCurrentWebUser(owner)
        const session = exec.agent?.session?.id || 'no-session'
        const call = String(exec.rootCallId || 'call').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60)
        const draft = {
          schema: 'partner-atlas.draft.v1', request_key: `dsh-${session.slice(0, 50)}-${call}`,
          customer: { ...args.customer, ...(args.customer.id ? { id: args.customer.id } : {}) },
          followup: args.visibility === 'private' ? null : { body: args.body, visibility: args.visibility || 'team', source: { kind: 'conversation', label: args.source_label || 'xRunS Harness 会话' } },
          private_note: args.private_note
            ? { body: args.private_note, visibility: 'private' }
            : (args.visibility === 'private' ? { body: args.body, visibility: 'private' } : null),
          todo: { title: (args.task_title || args.body).slice(0, 100), assignee_hint: args.assignee_hint || '', due_hint: args.due_hint || '', due_at: args.due_at || null, ...(args.opportunity_id ? { opportunity_id: String(args.opportunity_id).replace(/^O-/i, '') } : {}) },
          needs_confirmation: Array.isArray(args.needs_confirmation) ? args.needs_confirmation : [],
        }
        const created = await request(baseUrl, '/drafts', { method: 'POST', token, body: draft, signal: exec.signal })
        return { ...created, confirmation_url: `${baseUrl}/app/draft/${encodeURIComponent(created.id)}`, human_confirmation_required: true,
          conversation_card: { kind: 'draft', id: Number(created.id), status: created.status,
            customer_name: String(draft.customer.name || ''), task_title: String(draft.todo.title || ''),
            confirmation_url: `${baseUrl}/app/draft/${encodeURIComponent(created.id)}` } }
      },
    }),
  ]

  const disposers = tools.map(tool => ctx.tools.register(tool))
  ctx.effect(() => () => {
    for (const dispose of disposers) dispose?.()
    pending.clear()
  })
}
