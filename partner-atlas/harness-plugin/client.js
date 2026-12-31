window.__ModuleLoader__.load({ id: '@xruns/harness-partner-atlas', factory(require) {
  const React = require('react')
  const h = React.createElement
  const PANEL = 'xruns-partner-atlas-main'

  return {
    inject: ['slots', 'locale', 'connection', 'layout'],
    apply(ctx) {
      const text = (zh, en) => ctx.locale.resolveText({ zh, en })
      const rpc = async (endpoint, signal) => {
        const result = await ctx.connection.rpc.call(
          '/partner-atlas', endpoint, {}, signal || AbortSignal.timeout(15000))
        if (!result.ok) throw new Error(result.error?.message || text('星图请求失败，请重试。', 'Partner Atlas request failed.'))
        return result.value
      }

      function Panel() {
        const [status, setStatus] = React.useState({ state: 'loading', message: text('正在核验 Harness 身份…', 'Checking Harness identity…') })
        const [url, setUrl] = React.useState('')
        const [baseUrl, setBaseUrl] = React.useState('http://127.0.0.1:3030')
        const [busy, setBusy] = React.useState(false)
        const [confirmRevoke, setConfirmRevoke] = React.useState(false)
        const life = React.useRef(new AbortController())
        const stop = () => life.current.signal
        const refresh = async () => {
          try {
            const result = await rpc('status', stop())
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
        const run = async operation => {
          setBusy(true)
          try {
            const result = await rpc(operation, stop())
            if (operation === 'start') {
              setUrl(result.verification_uri)
              setBaseUrl(result.base_url || baseUrl)
              setStatus({ state: 'waiting', message: text('授权请求已准备。请打开授权页并由本人登录批准，然后回来检查。', 'Authorization is ready. Open the approval page, sign in to approve, then check here.') })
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
        const statusText = status.state === 'connected'
          ? text(`已连接${status.result?.user?.display_name ? `：${status.result.user.display_name}` : ''} · 只读和草稿权限`, 'Connected · read and draft scopes')
          : status.message || (status.result?.reason === 'authorization_expired_or_revoked'
            ? text('连接已过期或撤销，请重新授权。', 'Connection expired or revoked; authorize again.')
            : status.state === 'disconnected' ? text('尚未连接伙伴星图。', 'Partner Atlas is not connected.') : '')
        return h('main', { 'aria-label': text('伙伴星图 Mini', 'Partner Atlas Mini'), style: { minWidth: 0, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', color: 'var(--dsw-alias-label-primary)', background: 'Canvas' } },
          h('header', { style: { flex: '0 0 auto', minHeight: 52, boxSizing: 'border-box', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '8px 14px', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
            button(text('返回会话', 'Back to chat'), () => ctx.layout.selectPanel(null)),
            h('strong', { style: { marginRight: 'auto' } }, text('伙伴星图 Mini', 'Partner Atlas Mini')),
            statusText && h('span', { role: status.state === 'error' ? 'alert' : 'status', style: { fontSize: 13 } }, statusText),
            !['connected', 'waiting', 'loading'].includes(status.state) && button(text('开始授权', 'Authorize'), () => run('start'), busy, true),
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
            src: `${baseUrl}/app`,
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
