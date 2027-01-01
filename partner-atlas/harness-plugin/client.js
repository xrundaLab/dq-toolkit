window.__ModuleLoader__.load({ id: '@xruns/harness-partner-atlas', factory(require) {
  const React = require('react')
  const h = React.createElement
  const PANEL = 'xruns-partner-atlas-main'

  return {
    inject: ['slots', 'locale', 'connection', 'layout'],
    apply(ctx) {
      const text = (zh, en) => ctx.locale.resolveText({ zh, en })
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
            src: `${baseUrl}/`,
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

      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL }, Panel))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: PANEL, order: 18,
        label: () => text('伙伴星图', 'Partner Atlas'),
      }, PanelIcon))
    },
  }
} })
