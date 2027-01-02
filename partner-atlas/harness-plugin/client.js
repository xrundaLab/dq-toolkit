window.__ModuleLoader__.load({ id: '@xruns/harness-partner-atlas', factory(require) {
  const React = require('react')
  const h = React.createElement
  const PANEL = 'xruns-partner-atlas-main'
  const KIND = 'xruns-partner-atlas-cards'
  const tools = new Set(['atlas_my_tasks', 'atlas_create_followup_draft', 'atlas_read_followup_draft'])

  // Keep only references. Never replay business text or URLs from the session.
  const definition = {
    kind: KIND,
    match(event) {
      const turn = event.data?.turn
      if (!Number.isSafeInteger(turn) || turn < 0) return null
      if (event.type === 'turn/start') return { id: String(turn), role: 'start' }
      if ((event.type === 'tool/call' && tools.has(event.data.name)) ||
          (event.type === 'tool/result' && event.surfaceOp === 'append')) {
        return { id: String(turn), role: 'update' }
      }
      return null
    },
    start(_, { event }) { return { turn: event.data.turn, calls: new Map(), cards: [] } },
    update({ state }, { event }) {
      const { data } = event
      if (event.type === 'tool/call' && data.callId != null) {
        return { ...state, calls: new Map(state.calls).set(String(data.callId), data.name) }
      }
      const message = data.message
      if (event.type !== 'tool/result' || message?.source?.callId == null) return state
      const id = String(message.source.callId)
      const name = state.calls.get(id)
      if (!name) return state
      const calls = new Map(state.calls)
      calls.delete(id)
      const next = { ...state, calls }
      if (message.isError || !Array.isArray(message.content)) return next
      const raw = message.content.find(block => block?.type === 'text')?.text
      if (typeof raw !== 'string') return next
      let result
      try { result = JSON.parse(raw) } catch { return next }
      if (name === 'atlas_my_tasks') {
        if (!Array.isArray(result?.items) || state.cards.some(c => c.kind === 'tasks')) return next
        return { ...next, cards: [...state.cards, { kind: 'tasks' }] }
      }
      const draftId = result?.id
      if (!Number.isSafeInteger(draftId) || draftId < 1 || typeof result.status !== 'string' ||
          state.cards.some(c => c.id === draftId)) return next
      return { ...next, cards: [...state.cards, { kind: 'draft', id: draftId }] }
    },
    buildLocationData({ state }, scope, previous) {
      if (scope !== 'turn' || !state?.cards.length) return null
      if (previous?.value === state.cards) return previous
      return { kind: 'turn', turn: state.turn, key: KIND, value: state.cards }
    },
  }

  return {
    inject: ['slots', 'locale', 'connection', 'layout'],
    apply(ctx) {
      const text = (zh, en) => ctx.locale.resolveText({ zh, en })
      const rpc = async (endpoint, payload = {}, signal) => {
        const result = await ctx.connection.rpc.call(
          '/partner-atlas', endpoint, payload, signal || AbortSignal.timeout(15000))
        if (!result.ok) {
          const error = new Error(result.error?.message || text('星图请求失败，请重试。', 'Partner Atlas request failed.'))
          error.code = result.error?.code
          throw error
        }
        return result.value
      }

      // A web login or grant change need not change the DSH connection generation.
      // Invalidate all mounted cards before the RPC, not after its response.
      const accessListeners = new Set()
      let access = { pending: 0 }
      const subscribeAccess = listener => {
        accessListeners.add(listener)
        return () => accessListeners.delete(listener)
      }
      function changeAccess(delta) {
        access = { pending: access.pending + delta }
        for (const listener of accessListeners) listener()
      }
      async function identityRpc(operation, payload, signal) {
        changeAccess(1)
        try { return await rpc(operation, payload, AbortSignal.any([signal, AbortSignal.timeout(15000)])) }
        finally { changeAccess(-1) }
      }

      let destination = { path: '/' }
      const navigation = new Set()
      function openAtlas(path, panel = PANEL) {
        destination = { path, revision: (destination.revision || 0) + 1 }
        for (const update of navigation) update()
        ctx.layout.selectPanel(panel)
      }

      function Panel() {
        const route = React.useSyncExternalStore(callback => {
          navigation.add(callback)
          return () => navigation.delete(callback)
        }, () => destination)
        const [status, setStatus] = React.useState({ state: 'loading', message: text('正在核验 Harness 身份…', 'Checking Harness identity…') })
        const [url, setUrl] = React.useState('')
        const [baseUrl, setBaseUrl] = React.useState('')
        const [webIdentity, setWebIdentity] = React.useState(null)
        const [busy, setBusy] = React.useState(false)
        const [confirmRevoke, setConfirmRevoke] = React.useState(false)
        const [settingsOpen, setSettingsOpen] = React.useState(false)
        const iframeRef = React.useRef(null)
        const life = React.useRef(new AbortController())
        const request = React.useRef(0)
        const stop = () => life.current.signal
        const refresh = async () => {
          const current = ++request.current
          try {
            const result = await rpc('status', {}, stop())
            if (current !== request.current) return
            if (result.base_url) setBaseUrl(result.base_url)
            setStatus({ state: result.connected ? 'connected' : 'disconnected', result })
          } catch (error) { if (current === request.current) setStatus({ state: 'error', message: error.message }) }
        }
        React.useEffect(() => {
          if (stop().aborted) life.current = new AbortController()
          let generation = ctx.connection.generation.getSnapshot()
          const off = ctx.connection.generation.subscribe(() => {
            const next = ctx.connection.generation.getSnapshot()
            if (generation !== next) {
              generation = next
              life.current.abort()
              life.current = new AbortController()
              setWebIdentity(null)
              setBaseUrl('')
              setConfirmRevoke(false)
              setBusy(false)
              setUrl('')
              setStatus({ state: 'loading', message: text('登录身份或连接已变化，正在重新核验…', 'Identity or connection changed; checking again…') })
              void refresh()
            }
          })
          void refresh()
          return () => { ++request.current; life.current.abort(); off() }
        }, [])
        React.useEffect(() => {
          if (!baseUrl) return
          const targetOrigin = new URL(baseUrl).origin
          const onMessage = event => {
            if (event.origin !== targetOrigin || event.source !== iframeRef.current?.contentWindow) return
            if (event.data?.type === 'partner-atlas:route') {
              setSettingsOpen(event.data.path === '/app/settings')
              return
            }
            if (event.data?.type !== 'partner-atlas:identity') return
            const user = event.data.user && Number.isInteger(Number(event.data.user.id))
              ? { id: Number(event.data.user.id), name: String(event.data.user.name || '') } : { id: null, name: null }
            setWebIdentity(user)
            setStatus({ state: 'loading', message: text('正在核验星图网页登录身份与 Agent 授权身份…', 'Checking web and Agent identities…') })
            const current = ++request.current
            void identityRpc('web-identity', user, stop()).then(result => {
              if (current === request.current) setStatus({ state: result.connected ? 'connected' : 'disconnected', result })
            }).catch(error => {
              if (current === request.current) setStatus({ state: 'error', message: error.message })
            })
          }
          window.addEventListener('message', onMessage)
          // The embedded page may have loaded before this listener was attached.
          iframeRef.current?.contentWindow?.postMessage({ type: 'partner-atlas:request-identity' }, targetOrigin)
          return () => window.removeEventListener('message', onMessage)
        }, [baseUrl, route.revision])
        const run = async (operation, expectedUserId) => {
          const signal = stop()
          setBusy(true)
          try {
            const payload = operation === 'start' ? { expected_user_id: expectedUserId } : {}
            const result = await identityRpc(operation, payload, signal)
            if (signal.aborted) return
            if (operation === 'start') {
              setUrl(result.verification_uri)
              setBaseUrl(result.base_url || baseUrl)
              setStatus({ state: 'waiting', message: text(`授权对象：${result.expected_user?.display_name || webIdentity?.name || '当前星图账号'}。请在授权页核对同一姓名后批准。`, `Grant target: ${result.expected_user?.display_name || webIdentity?.name || 'current Atlas user'}. Approve only if the same name appears.`) })
            } else if (operation === 'finish' && result.status === 'pending') {
              setStatus({ state: 'waiting', message: text('等待网页中的本人确认。完成后点“检查授权”。', 'Waiting for your browser approval. Check again after confirming.') })
            } else {
              setStatus({ state: result.connected === false ? 'disconnected' : 'connected', result })
              setConfirmRevoke(false)
              if (operation === 'revoke') setUrl('')
            }
          } catch (error) { if (!signal.aborted) setStatus({ state: 'error', message: error.message }) }
          finally { if (!signal.aborted) setBusy(false) }
        }
        const button = (label, action, disabled = false, primary = false) => h('button', {
          type: 'button', disabled: disabled || busy, onClick: action,
          style: { minHeight: 34, border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, padding: '6px 12px', color: 'var(--dsw-alias-label-primary)', background: primary ? 'var(--dsw-alias-surface-raised)' : 'transparent', cursor: 'pointer' },
        }, label)
        const identityMismatch = status.state === 'connected' && status.result?.identity_state === 'web_identity_mismatch'
        const statusText = identityMismatch
          ? text(`身份不一致：网页为 ${status.result?.web_user?.name || webIdentity?.name || '未登录'}，Agent 授权为 ${status.result?.user?.display_name || '未知账号'}。请重新连接；Agent 工具已阻止混用。`, `Identity mismatch: web ${status.result?.web_user?.name || webIdentity?.name || 'signed out'}, Agent ${status.result?.user?.display_name || 'unknown'}. Reconnect; Agent tools are blocked.`)
          : status.state === 'connected' && status.result?.identity_state === 'web_login_required'
          ? text(`已授权 ${status.result?.user?.display_name || '当前账号'}，但星图网页未登录；Agent 工具已暂停。`, `Authorized ${status.result?.user?.display_name || 'account'}, but Atlas web is signed out; Agent tools are paused.`)
          : status.state === 'connected' && status.result?.identity_state === 'web_identity_unavailable'
          ? text(`已授权 ${status.result?.user?.display_name || '当前账号'}，正在等待星图网页身份核验。`, `Authorized ${status.result?.user?.display_name || 'account'}; waiting for Atlas web identity verification.`)
          : status.state === 'connected'
          ? text(`已连接：${status.result?.user?.display_name || ''} · 只读和草稿权限`, 'Connected · read and draft scopes')
          : status.message || (status.result?.reason === 'authorization_expired_or_revoked'
            ? text('连接已过期或撤销，请重新授权。', 'Connection expired or revoked; authorize again.')
            : status.state === 'disconnected' ? text('尚未连接伙伴星图。', 'Partner Atlas is not connected.') : '')
        return h('main', { 'aria-label': text('伙伴星图 Mini', 'Partner Atlas Mini'), style: { minWidth: 0, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', color: 'var(--dsw-alias-label-primary)', background: 'Canvas' } },
          h('header', { style: { flex: '0 0 auto', minHeight: 52, boxSizing: 'border-box', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '8px 14px', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
            button(text('返回会话', 'Back to chat'), () => openAtlas('/', null)),
            h('strong', { style: { marginRight: 'auto' } }, text('伙伴星图 Mini', 'Partner Atlas Mini')),
            button(text('连接设置', 'Connection settings'), () => setSettingsOpen(value => !value), busy)),
          settingsOpen && h('section', { 'aria-label': text('连接设置', 'Connection settings'), style: { flex: '0 0 auto', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-surface-secondary, Canvas)' } },
            statusText && h('span', { role: status.state === 'error' ? 'alert' : 'status', style: { fontSize: 13, flex: '1 1 100%' } }, statusText),
            (!['connected', 'waiting', 'loading'].includes(status.state) || identityMismatch) && button(identityMismatch ? text(`重新连接为 ${webIdentity?.name || '当前网页账号'}`, `Reconnect as ${webIdentity?.name || 'current web user'}`) : text('开始授权', 'Authorize'), () => run('start', webIdentity?.id), busy || !webIdentity?.id, true),
            url && h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--dsw-alias-label-primary)', padding: '6px 8px' } }, text('打开授权页', 'Open approval page')),
            status.state === 'connected' && button(text('撤销连接', 'Revoke'), () => setConfirmRevoke(true), busy),
            url && button(text('检查授权', 'Check approval'), () => run('finish'), busy),
            button(text('刷新状态', 'Refresh status'), refresh, busy)),
          confirmRevoke && settingsOpen && h('section', { role: 'alertdialog', 'aria-label': text('确认撤销星图连接', 'Confirm revocation'), style: { flex: '0 0 auto', padding: '8px 14px', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
            h('span', null, text('撤销后当前 Harness 身份的星图凭证立即失效。', 'This immediately revokes Partner Atlas access for this Harness identity.')),
            h('span', { style: { marginLeft: 12 } }, button(text('确认撤销', 'Confirm revoke'), () => run('revoke'), busy, true)),
            h('span', { style: { marginLeft: 8 } }, button(text('取消', 'Cancel'), () => setConfirmRevoke(false), busy))),
          baseUrl && h('iframe', {
            key: route.revision,
            title: text('伙伴星图业务页面', 'Partner Atlas business page'),
            src: `${baseUrl}${route.path}`,
            ref: iframeRef,
            onLoad: () => {
              const origin = new URL(baseUrl).origin
              iframeRef.current?.contentWindow?.postMessage({ type: 'partner-atlas:request-identity' }, origin)
              iframeRef.current?.contentWindow?.postMessage({ type: 'partner-atlas:route', path: route.path }, origin)
            },
            referrerPolicy: 'no-referrer',
            style: { display: 'block', flex: '1 1 auto', minHeight: 0, width: '100%', border: 0, background: 'Canvas' },
          }))
      }

      function PanelIcon({ size }) {
        return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true },
          h('circle', { cx: 12, cy: 12, r: 2.6, fill: 'currentColor' }),
          h('circle', { cx: 5.2, cy: 7, r: 1.5 }), h('circle', { cx: 18.8, cy: 5.7, r: 1.5 }),
          h('circle', { cx: 7, cy: 18.2, r: 1.5 }), h('circle', { cx: 18, cy: 17, r: 1.5 }),
          h('path', { d: 'm6.5 8.1 3.4 2.6m4.2-.2 3.4-3.4M8.1 17l2.2-2.8m3.5.2 3.1 1.8' }))
      }

      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL }, Panel))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: PANEL, order: 18,
        label: () => text('伙伴星图', 'Partner Atlas'),
      }, PanelIcon))

      function Card({ card }) {
        const tasks = card.kind === 'tasks'
        const epoch = React.useSyncExternalStore(subscribeAccess, () => access)
        const [snapshot, setResult] = React.useState(null)
        const result = snapshot?.epoch === epoch ? snapshot : null
        const [revision, refresh] = React.useReducer(n => n + 1, 0)
        React.useEffect(() => {
          if (epoch.pending) return
          const life = new AbortController()
          const reload = () => { life.abort(); setResult(null); refresh() }
          const off = ctx.connection.generation.subscribe(reload)
          window.addEventListener('focus', reload)
          const signal = AbortSignal.any([life.signal, AbortSignal.timeout(15000)])
          rpc(tasks ? 'my-tasks' : 'draft-status', tasks ? {} : { draft_id: card.id }, signal)
            .then(value => {
              if (life.signal.aborted) return
              const valid = tasks ? Array.isArray(value?.items) : value?.id === card.id
              setResult(valid ? { epoch, value, time: new Date().toLocaleTimeString() } : { epoch, error: true })
            })
            .catch(error => { if (!life.signal.aborted) setResult({ epoch, error: true, code: error?.code }) })
          return () => { life.abort(); off(); window.removeEventListener('focus', reload) }
        }, [tasks, card.id, revision, epoch])
        const value = result?.value
        const pending = !tasks && value?.status === 'pending_confirmation'
        const action = (label, onClick) => h('button', { type: 'button', onClick, style: {
          color: 'inherit', background: 'transparent', border: '1px solid var(--dsw-alias-border-l1)',
          borderRadius: 7, padding: '5px 10px', cursor: 'pointer', font: 'inherit',
        } }, label)
        const verify = result?.code === 'web_identity_unavailable'
        const login = result?.code === 'web_login_required'
        const mismatch = result?.code === 'web_identity_mismatch'
        let body
        if (!result) body = revision ? text('正在刷新…', 'Refreshing…') : text('正在核验星图状态…', 'Checking Atlas…')
        else if (verify) body = text('尚未核验网页登录身份。请打开星图，看到「已连接」后返回会话，卡片会自动更新。', 'Open Atlas to verify your web account. Return to chat once connected to update this card.')
        else if (login) body = text('星图网页尚未登录。请本人登录后返回会话。', 'Sign in to Atlas, then return to chat.')
        else if (mismatch) body = text('网页账号与授权账号不一致。请在星图核对账号。', 'Your web and authorized accounts differ. Check your account in Atlas.')
        else if (result.error) body = text('暂时无法读取。请重试或打开星图检查连接。', 'Retry or open Atlas to check your connection.')
        else if (tasks) {
          const items = value.items.filter(item => item.status === 'open')
          body = items.length ? h('div', null,
            text(`${items.length} 条未完成`, `${items.length} open`),
            h('ul', { style: { margin: '4px 0', paddingLeft: 20 } }, items.slice(0, 5).map(item =>
              h('li', { key: item.id }, item.title, item.due_at && ` · ${item.due_at}`))),
            items.length > 5 && text('其余待办请在星图查看', 'See Atlas for the remaining tasks'))
            : text('没有未完成的待办。', 'No open tasks.')
        } else {
          body = h('div', null, [value.customer_name, value.task_title].filter(Boolean).join(' · '),
            h('div', null, pending ? text('待本人确认 · 尚未写入正式记录', 'Awaiting your review · not submitted')
              : value.status === 'confirmed' ? text('已确认', 'Confirmed') : text('请在星图查看当前状态', 'Check status in Atlas')))
        }
        return h('section', { style: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 10,
          padding: 12, marginTop: 8, fontSize: 13, lineHeight: 1.6, overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-primary)' } },
          h('strong', null, tasks ? text('伙伴星图 · 我的待办', 'Partner Atlas · My tasks')
            : text(`伙伴星图 · 跟进草稿 #${card.id}`, `Partner Atlas · Draft #${card.id}`)),
          h('div', { role: 'status', style: { margin: '6px 0' } }, body,
            result?.time && h('small', null, text(`已刷新 · ${result.time}`, `Updated · ${result.time}`))),
          h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
            action(verify ? text('打开星图核验身份', 'Verify in Atlas') : pending ? text('去星图查看并确认', 'Review in Atlas') : text('打开伙伴星图', 'Open Partner Atlas'),
              () => openAtlas(pending ? `/app/draft/${card.id}` : '/')),
            result && !verify && !login && !mismatch && action(result.error ? text('重试', 'Retry') : text('刷新', 'Refresh'), () => { setResult(null); refresh() })))
      }

      function Tail({ turn }) {
        const cards = turn.data.get(KIND)
        if (!cards?.length) return null
        return cards.map(card => h(Card, { key: card.id ?? 'tasks', card }))
      }
      ctx.inject(['uiConversation'], scope => {
        scope.uiConversation.events.register(definition)
        scope.slots.inject('conversation.chat.turnTail', () => scope.slots.register({
          name: 'conversation.chat.turnTail', id: KIND,
        }, Tail))
      })
    },
  }
} })
