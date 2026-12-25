// 轻量 UI 工具：hyperscript、底部抽屉、提示、点读（朗读）、注音
import {icons} from './icons.js'

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue
    if (k === 'class') el.className = v
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v)
    else if (k === 'dataset') Object.assign(el.dataset, v)
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v)
    else if (k === 'html') el.innerHTML = v
    else if (k in el && typeof v !== 'string' && k !== 'list' && k !== 'form') el[k] = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue
    el.append(c instanceof Node ? c : document.createTextNode(String(c)))
  }
  return el
}

export const icon = (name) => h('span', {class: 'icon', html: icons[name] || ''})

// ---------- 底部抽屉 / 对话框 ----------
let currentSheet = null
export function sheet({title = '', content, subtitle = '', onClose, actions = null, className = '', closable = true, closeLabel = '关闭'}) {
  closeSheet()
  const backdrop = h('div', {class: 'sheet-backdrop', onclick: (e) => { if (e.target === backdrop && closable) close() }})
  const panel = h('div', {class: `sheet ${className}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title})
  const head = h('div', {class: 'sheet-head'},
    h('div', {class: 'sheet-titles'}, h('div', {class: 'sheet-title'}, title), subtitle ? h('div', {class: 'sheet-subtitle'}, subtitle) : null),
    closable ? h('button', {class: 'icon-btn sheet-close', type: 'button', 'aria-label': closeLabel, onclick: close}, icon('close')) : null)
  const body = h('div', {class: 'sheet-body'})
  for (const c of [].concat(content)) if (c) body.append(c)
  panel.append(head, body)
  if (actions) panel.append(h('div', {class: 'sheet-actions'}, ...[].concat(actions)))
  backdrop.append(panel)
  document.getElementById('overlay-root').append(backdrop)
  requestAnimationFrame(() => backdrop.classList.add('open'))
  const onKey = (e) => { if (e.key === 'Escape' && closable) close() }
  document.addEventListener('keydown', onKey)
  let closed = false
  function close() {
    if (closed) return
    closed = true
    document.removeEventListener('keydown', onKey)
    backdrop.classList.remove('open')
    setTimeout(() => backdrop.remove(), 260)
    if (currentSheet?.close === close) currentSheet = null
    onClose?.()
  }
  currentSheet = {close, el: panel}
  panel.querySelector('.sheet-close')?.focus({preventScroll: true})
  return {close, el: panel, body}
}
export function closeSheet() {
  currentSheet?.close()
}
export function confirmDialog({title, message, confirmText = '确定', cancelText = '取消', danger = false}) {
  return new Promise((resolve) => {
    const {close} = sheet({
      title, className: 'sheet-confirm',
      content: h('p', {class: 'confirm-msg'}, message),
      actions: [
        h('button', {class: 'btn btn-ghost', type: 'button', onclick: () => { close(); resolve(false) }}, cancelText),
        h('button', {class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, type: 'button', onclick: () => { close(); resolve(true) }}, confirmText),
      ],
      onClose: () => resolve(false),
    })
  })
}

// ---------- Toast ----------
let toastTimer = null
export function toast(message, ms = 2200) {
  const root = document.getElementById('toast-root')
  root.replaceChildren(h('div', {class: 'toast'}, message))
  root.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => root.classList.remove('show'), ms)
}

// ---------- 点读（系统语音，无外部资源） ----------
export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}
let speakingBtn = null
export function speak(text, btn = null) {
  if (!canSpeak()) return
  if (speakingBtn === btn && btn?.classList.contains('speaking')) {
    window.speechSynthesis.cancel()
    btn.classList.remove('speaking')
    speakingBtn = null
    return
  }
  window.speechSynthesis.cancel()
  speakingBtn?.classList.remove('speaking')
  const clean = text.replace(/[“”"‘’]/g, '').replace(/\s+/g, ' ')
  const u = new SpeechSynthesisUtterance(clean)
  u.lang = 'zh-CN'
  u.rate = 0.92
  const zh = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith('zh'))
  if (zh) u.voice = zh
  u.onend = () => { btn?.classList.remove('speaking'); if (speakingBtn === btn) speakingBtn = null }
  u.onerror = u.onend
  speakingBtn = btn
  btn?.classList.add('speaking')
  window.speechSynthesis.speak(u)
}
export function speakButton(text, label = '朗读') {
  if (!canSpeak()) return null
  const b = h('button', {class: 'btn-speak', type: 'button', 'aria-label': `${label}：点我听这段话`, onclick: () => speak(text, b)}, icon('speaker'), h('span', {}, label))
  return b
}

// ---------- 注音 ----------
export function pinyinText(text, pinyinMap) {
  // 返回带 ruby 的 DOM：只在 knowledge.pinyin 中登记的词加注音
  const frag = document.createDocumentFragment()
  const words = Object.keys(pinyinMap || {}).filter((w) => text.includes(w))
  if (!words.length) { frag.append(text); return frag }
  const re = new RegExp(`(${words.join('|')})`, 'g')
  for (const part of text.split(re)) {
    if (pinyinMap[part]) frag.append(h('ruby', {class: 'py'}, part, h('rt', {}, pinyinMap[part])))
    else frag.append(part)
  }
  return frag
}

// ---------- 资料来源（家长 / 教师层） ----------
export function sourcesBlock(sources, label = '资料来源（家长 / 教师）') {
  const list = h('ul', {class: 'sources-list'}, sources.map((s) => h('li', {}, h('a', {href: s, target: '_blank', rel: 'noopener noreferrer'}, s.replace(/^https?:\/\//, '').replace(/\/$/, '')))))
  const body = h('div', {class: 'sources-body', hidden: true}, list)
  const btn = h('button', {class: 'link-btn sources-toggle', type: 'button', 'aria-expanded': 'false', onclick: () => {
    const open = body.hidden
    body.hidden = !open
    btn.setAttribute('aria-expanded', String(open))
  }}, label, icon('chevronDown'))
  return h('div', {class: 'sources'}, btn, body)
}

export function photoCredit(credit) {
  return h('p', {class: 'photo-credit'}, '图片来源：', h('a', {href: credit.source, target: '_blank', rel: 'noopener noreferrer'}, credit.title), ` · ${credit.author} · Wikimedia Commons · `, h('a', {href: credit.licenseUrl, target: '_blank', rel: 'noopener noreferrer'}, credit.license), credit.changes ? ` · ${credit.changes}` : '')
}
