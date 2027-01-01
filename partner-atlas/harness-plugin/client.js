window.__ModuleLoader__.load({ id: '@xruns/harness-partner-atlas', factory(require) {
  const React = require('react')
  const h = React.createElement
  const PANEL = 'xruns-partner-atlas-main'

  return {
    inject: ['slots', 'locale', 'connection', 'layout', 'uiConversation'],
    apply(ctx) {
      const text = (zh, en) => ctx.locale.resolveText({ zh, en })
      let requestedPath = '/'
      const rpc = async (endpoint, payload = {}, signal) => {
        const result = await ctx.connection.rpc.call(
          '/partner-atlas', endpoint, payload, signal || AbortSignal.timeout(15000))
        if (!result.ok) throw new Error(result.error?.message || text('星图请求失败，请重试。', 'Partner Atlas request failed.'))
        return result.value
      }

      function Panel() {
        const [status, setStatus] = React.useState({ state: 'loading', message: text('正在核验 Harness 身份…', 'Checking Harness identity…') })
        const [url, setUrl] = React.useState('')
        const [baseUrl, setBaseUrl] = React.useState('http://127.0.0.1:3030')
        const [webIdentity, setWebIdentity] = React.useState(null)
        const [busy, setBusy] = React.useState(false)
        const [confirmRevoke, setConfirmRevoke] = React.useState(false)
        const [pagePath, setPagePath] = React.useState(requestedPath)
        const iframeRef = React.useRef(null)
        const life = React.useRef(new AbortController())
        const stop = () => life.current.signal
        const refresh = async () => {
          try {
            const result = await rpc('status', {}, stop())
            if (result.base_url) setBaseUrl(result.base_url)
            setStatus({ state: result.connected ? 'connected' : 'disconnected', result })
          } catch (error) { setStatus({ state: 'error', message: error.message }) }
        }
        React.useEffect(() => {
          const initial = ctx.connection.generation.getSnapshot()
          const off = ctx.connection.generation.subscribe(() => {
            if (initial !== ctx.connection.generation.getSnapshot()) {
              life.current.abort()
              life.current = new AbortController()
              setUrl('')
              setStatus({ state: 'loading', message: text('登录身份或连接已变化，正在重新核验…', 'Identity or connection changed; checking again…') })
              void refresh()
            }
          })
          void refresh()
          return () => { life.current.abort(); off() }
        }, [])
        React.useEffect(() => {
          const targetOrigin = new URL(baseUrl).origin
          const onMessage = event => {
            if (event.origin !== targetOrigin || event.source !== iframeRef.current?.contentWindow || event.data?.type !== 'partner-atlas:identity') return
            const user = event.data.user && Number.isInteger(Number(event.data.user.id))
              ? { id: Number(event.data.user.id), name: String(event.data.user.name || '') } : { id: null, name: null }
            setWebIdentity(user)
            setStatus({ state: 'loading', message: text('正在核验星图网页登录身份与 Agent 授权身份…', 'Checking web and Agent identities…') })
            void rpc('web-identity', user, stop()).then(result => setStatus({ state: result.connected ? 'connected' : 'disconnected', result }))
              .catch(error => setStatus({ state: 'error', message: error.message }))
          }
          window.addEventListener('message', onMessage)
          return () => window.removeEventListener('message', onMessage)
        }, [baseUrl])
        React.useEffect(() => {
          const onOpen = event => {
            const path = String(event.detail?.path || '/')
            if (path === '/' || path === '/app' || /^\/app\/draft\/\d+$/.test(path)) setPagePath(path)
          }
          window.addEventListener('partner-atlas:open', onOpen)
          return () => window.removeEventListener('partner-atlas:open', onOpen)
        }, [])
        const run = async (operation, expectedUserId) => {
          setBusy(true)
          try {
            const payload = operation === 'start' ? { expected_user_id: expectedUserId } : {}
            const result = await rpc(operation, payload, stop())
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
          } catch (error) { setStatus({ state: 'error', message: error.message }) }
          finally { setBusy(false) }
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
            button(text('返回会话', 'Back to chat'), () => ctx.layout.selectPanel(null)),
            h('strong', { style: { marginRight: 'auto' } }, text('伙伴星图 Mini', 'Partner Atlas Mini')),
            statusText && h('span', { role: status.state === 'error' ? 'alert' : 'status', style: { fontSize: 13 } }, statusText),
            (!['connected', 'waiting', 'loading'].includes(status.state) || identityMismatch) && button(identityMismatch ? text(`重新连接为 ${webIdentity?.name || '当前网页账号'}`, `Reconnect as ${webIdentity?.name || 'current web user'}`) : text('开始授权', 'Authorize'), () => run('start', webIdentity?.id), busy || !webIdentity?.id, true),
            url && h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--dsw-alias-label-primary)', padding: '6px 8px' } }, text('打开授权页', 'Open approval page')),
            status.state === 'connected' && button(text('撤销连接', 'Revoke'), () => setConfirmRevoke(true), busy),
            url && button(text('检查授权', 'Check approval'), () => run('finish'), busy),
            button(text('刷新状态', 'Refresh status'), refresh, busy)),
          confirmRevoke && h('section', { role: 'alertdialog', 'aria-label': text('确认撤销星图连接', 'Confirm revocation'), style: { flex: '0 0 auto', padding: '8px 14px', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
            h('span', null, text('撤销后当前 Harness 身份的星图凭证立即失效。', 'This immediately revokes Partner Atlas access for this Harness identity.')),
            h('span', { style: { marginLeft: 12 } }, button(text('确认撤销', 'Confirm revoke'), () => run('revoke'), busy, true)),
            h('span', { style: { marginLeft: 8 } }, button(text('取消', 'Cancel'), () => setConfirmRevoke(false), busy))),
          h('iframe', {
            title: text('伙伴星图业务页面', 'Partner Atlas business page'),
            src: `${baseUrl}${pagePath}`,
            ref: iframeRef,
            onLoad: () => iframeRef.current?.contentWindow?.postMessage({ type: 'partner-atlas:request-identity' }, new URL(baseUrl).origin),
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

      const eventKind = 'partner-atlas-business-card'
      const eventKey = 'partner-atlas-cards'
      ctx.uiConversation.events.register({
        kind: eventKind,
        match(event) {
          if (event.type === 'turn/start') return { id: String(event.data.turn), role: 'start' }
          if (event.type === 'tool/call' && ['atlas_my_tasks', 'atlas_create_followup_draft'].includes(event.data.name))
            return { id: String(event.data.turn), role: 'update' }
          if (event.type === 'tool/result' && event.surfaceOp === 'append') return { id: String(event.data.turn), role: 'update' }
          return null
        },
        start(_context, match) { return { turn: match.event.data.turn, calls: new Map(), cards: [] } },
        update(context, match) {
          const event = match.event
          if (event.type === 'tool/call') {
            const calls = new Map(context.state.calls)
            calls.set(String(event.data.callId), event.data.name)
            return { ...context.state, calls }
          }
          if (event.type !== 'tool/result' || event.data.message.isError) return context.state
          const callId = String(event.data.message.source?.callId || '')
          const name = context.state.calls.get(callId)
          if (!name) return context.state
          const block = event.data.message.content?.find(item => item.type === 'text')
          if (!block) return context.state
          let value
          try { value = JSON.parse(block.text) } catch { return context.state }
          if (name === 'atlas_my_tasks' && Array.isArray(value?.items)) {
            return { ...context.state, cards: [...context.state.cards, { kind: 'tasks', user_id: Number(value.user_id), items: value.items.map(item => ({
              id: Number(item.id), title: String(item.title || ''), status: String(item.status || ''), due_at: item.due_at || null,
            })) }] }
          }
          const card = value?.conversation_card
          if (name === 'atlas_create_followup_draft' && card?.kind === 'draft' && Number.isSafeInteger(Number(card.id))) {
            return { ...context.state, cards: [...context.state.cards, { kind: 'draft', id: Number(card.id),
              status: String(card.status || value.status || ''), customer_name: String(card.customer_name || ''),
              task_title: String(card.task_title || ''), confirmation_url: String(card.confirmation_url || value.confirmation_url || '') }] }
          }
          return context.state
        },
        buildLocationData(context, scope, previous) {
          if (scope !== 'turn' || context.state === undefined) return null
          if (previous?.kind === 'turn' && previous.key === eventKey && previous.value === context.state.cards) return previous
          return { kind: 'turn', turn: context.state.turn, key: eventKey, value: context.state.cards }
        },
      })

      function BusinessCards({ turn }) {
        const cards = turn.data.get(eventKey) || []
        return h('div', { style: { display: 'grid', gap: 8, marginTop: 10 } }, cards.map((card, index) => h(BusinessCard, { key: `${card.kind}:${card.id || card.user_id}:${index}`, card })))
      }

      function BusinessCard({ card }) {
        const [state, setState] = React.useState({ loading: true, value: null, error: '' })
        React.useEffect(() => {
          let active = true
          let requestNo = 0
          const endpoint = card.kind === 'tasks' ? 'my-tasks' : 'draft-status'
          const payload = card.kind === 'tasks' ? {} : { draft_id: card.id }
          const refresh = () => {
            const current = ++requestNo
            ctx.connection.rpc.call('/partner-atlas', endpoint, payload, AbortSignal.timeout(15000))
              .then(result => { if (active && current === requestNo) setState(result.ok ? { loading: false, value: result.value, error: '' } : { loading: false, value: null, error: result.error?.message || text('当前无法核验星图数据。', 'Unable to verify current Atlas data.') }) })
              .catch(error => { if (active && current === requestNo) setState({ loading: false, value: null, error: error.message || text('当前无法核验星图数据。', 'Unable to verify current Atlas data.') }) })
          }
          refresh()
          const timer = setInterval(refresh, 30000)
          const onFocus = () => refresh()
          window.addEventListener('focus', onFocus)
          const initialGeneration = ctx.connection.generation.getSnapshot()
          const off = ctx.connection.generation.subscribe(() => {
            if (initialGeneration !== ctx.connection.generation.getSnapshot()) {
              setState({ loading: true, value: null, error: '' })
              refresh()
            }
          })
          return () => { active = false; clearInterval(timer); window.removeEventListener('focus', onFocus); off() }
        }, [card.kind, card.id])
        const openAtlas = (path = '/') => {
          requestedPath = path
          window.dispatchEvent(new CustomEvent('partner-atlas:open', { detail: { path } }))
          ctx.layout.selectPanel(PANEL)
        }
        const box = { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 10, padding: '10px 12px', background: 'var(--dsw-alias-surface-raised)', color: 'var(--dsw-alias-label-primary)', fontSize: 13 }
        if (state.loading) return h('section', { style: box, role: 'status' }, text('正在核验星图业务状态…', 'Checking current Atlas status…'))
        if (state.error) return h('section', { style: box, role: 'status' }, h('div', null, text('星图业务卡片暂不可用：', 'Atlas card unavailable: '), state.error), h('button', { type: 'button', onClick: () => openAtlas('/') }, text('打开伙伴星图', 'Open Partner Atlas')))
        if (card.kind === 'tasks') {
          const items = state.value?.items || []
          return h('section', { style: box, 'aria-label': text('我的星图待办', 'My Atlas tasks') },
            h('strong', null, text('伙伴星图 · 我的待办', 'Partner Atlas · My tasks')),
            items.length ? h('ul', { style: { margin: '8px 0', paddingLeft: 20 } }, items.slice(0, 5).map(item => h('li', { key: item.id, style: { margin: '4px 0' } },
              h('span', null, item.title), h('span', { style: { opacity: .7, marginLeft: 8 } }, item.status === 'done' ? text('已完成', 'Done') : text('待处理', 'Open')),
              item.due_at && h('span', { style: { opacity: .7, marginLeft: 8 } }, item.due_at)))) : h('p', { style: { margin: '8px 0' } }, text('当前没有个人待办。', 'No personal tasks right now.')),
            h('button', { type: 'button', onClick: () => openAtlas('/') }, text('进入伙伴星图', 'Open Partner Atlas')))
        }
        const value = state.value || {}
        const pending = value.status === 'pending_confirmation'
        return h('section', { style: box, 'aria-label': text('星图跟进草稿', 'Atlas follow-up draft') },
          h('strong', null, text(`伙伴星图 · 草稿 #${value.id}`, `Partner Atlas · Draft #${value.id}`)),
          h('div', { style: { marginTop: 5 } }, [value.customer_name, value.task_title].filter(Boolean).join(' · ') || text('待确认跟进草稿', 'Follow-up draft')),
          h('div', { style: { marginTop: 4, opacity: .75 } }, pending ? text('待本人确认 · 尚未写入正式业务记录', 'Needs your confirmation · not written to business records') : value.status === 'confirmed' ? text('已由本人确认', 'Confirmed by user') : text(`当前状态：${value.status}`, `Current status: ${value.status}`)),
          h('button', { type: 'button', style: { marginTop: 8 }, onClick: () => openAtlas(pending ? `/app/draft/${value.id}` : '/') }, pending ? text('打开星图并确认', 'Open Atlas to review') : text('查看伙伴星图', 'Open Partner Atlas')))
      }

      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL }, Panel))
      ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
        name: 'conversation.chat.turnTail', id: PANEL,
      }, BusinessCards))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: PANEL, order: 18,
        label: () => text('伙伴星图', 'Partner Atlas'),
      }, PanelIcon))
    },
  }
} })
