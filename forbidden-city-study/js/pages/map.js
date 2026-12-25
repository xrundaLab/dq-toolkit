// 页面 2：故宫研学地图（SVG，无需 WebGL）。北向上，锚点取自资料包；虚线逐站点亮；点选切镜。
import {h, icon, sheet, toast, speakButton, sourcesBlock, pinyinText} from '../ui.js'
import * as art from '../art.js'
import {store, reachStation, STATION_ORDER} from '../store.js'
import {questionCard} from '../components/question.js'

export function renderMap(container, {data, app}) {
  const stations = data.stations
  const byId = data.stationById
  let selected = store.state.reached
  let vb = {x: 0, y: 0, w: 360, h: 760}
  let anim = null

  const frame = h('div', {class: 'map-frame'})
  frame.innerHTML = art.mapSVG(stations)
  const svg = frame.querySelector('svg')
  const currentLabel = h('span', {class: 'progress-pill'})
  frame.append(h('div', {class: 'map-controls'},
    h('button', {class: 'btn btn-sm', type: 'button', onclick: () => focusView(null)}, icon('eye'), '全图'),
    h('button', {class: 'btn btn-sm', type: 'button', onclick: openRoofGuess}, icon('hall'), '屋顶卡')))
  const legend = h('div', {class: 'map-legend'}, h('span', {}, h('i', {class: 'lit'}), '已走过'), h('span', {}, h('i', {}), '还没走'), h('span', {}, '点地图上的建筑看介绍'))

  container.append(
    h('div', {class: 'row', style: {marginBottom: '10px'}}, h('span', {class: 'chip-disclaimer'}, data.course.mapLabel), h('span', {class: 'spacer'}), currentLabel),
    frame, legend,
  )

  // ---- 状态渲染 ----
  function applyState() {
    const reachedIdx = store.reachedIndex()
    svg.querySelectorAll('.station[data-id^="S0"]').forEach((g) => {
      const i = STATION_ORDER.indexOf(g.dataset.id)
      g.classList.toggle('reached', i <= reachedIdx)
      g.classList.toggle('selected', g.dataset.id === selected)
    })
    svg.querySelectorAll('.route-seg').forEach((l) => l.classList.toggle('lit', +l.dataset.seg < reachedIdx))
    svg.querySelector('.station-rear')?.classList.toggle('locked', reachedIdx < 4)
    currentLabel.textContent = `已到达：${byId[store.state.reached].name}`
  }

  // ---- 镜头：viewBox 平滑缩放 ----
  function focusView(station) {
    const target = station ? (() => {
      const w = 300, hgt = 430
      const x = Math.min(Math.max(station.u - w / 2, 0), 360 - w)
      const y = Math.min(Math.max(station.v - hgt / 2 - 10, 0), 760 - hgt)
      return {x, y, w, h: hgt}
    })() : {x: 0, y: 0, w: 360, h: 760}
    cancelAnimationFrame(anim)
    const from = {...vb}, start = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 650
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - t, 3)
      vb = {x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e}
      svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`)
      if (t < 1) anim = requestAnimationFrame(step)
    }
    anim = requestAnimationFrame(step)
  }

  // ---- 站点抽屉 ----
  function select(id, {focus = true, open = true} = {}) {
    selected = id
    reachStation(id)
    applyState()
    if (focus) focusView(byId[id])
    if (open) openStation(byId[id])
  }

  function openStation(s) {
    const idx = STATION_ORDER.indexOf(s.id)
    const next = STATION_ORDER[idx + 1]
    const narration = data.course.narration[s.id]
    const quizzes = (s.quizIds || []).map((qid) => data.quizById[qid])
    const primary = s.id === 'S03'
      ? [h('button', {class: 'btn btn-primary', type: 'button', onclick: () => { close(); app.navigate('#/hall') }}, icon('hall'), '进入太和殿')]
      : s.id === 'S05'
        ? [h('button', {class: 'btn btn-primary', type: 'button', onclick: () => { close(); app.navigate('#/hall/rear') }}, icon('camera'), '看殿后'), next ? null : null].filter(Boolean)
        : next ? [h('button', {class: 'btn btn-primary', type: 'button', onclick: () => { close(); select(next) }}, '下一站 · ' + byId[next].name, icon('arrowRight'))] : []
    const quizBtns = quizzes.map((q) => h('button', {class: `btn ${store.quizStatus(q.id) ? 'btn-ghost' : 'btn-gold'}`, type: 'button', onclick: () => openQuestion(q)}, icon('flag'), `${q.id} ${store.quizStatus(q.id) ? '回看' : '答题'}`))
    const {close} = sheet({
      title: `${s.id} · ${s.name}`,
      subtitle: s.built || (s.formerNames?.length ? '名称沿革见下方（家长 / 教师）' : ''),
      content: [
        h('div', {class: 'row wrap', style: {marginBottom: '10px'}}, narration ? speakButton(narration, '听这一站') : null, ...(s.clues || []).map((c) => h('span', {class: 'tag tag-gold'}, c))),
        h('p', {class: 'kid-text'}, pinyinText(s.kid, data.knowledge.pinyin)),
        s.id === 'S03' ? h('div', {class: 'row wrap', style: {marginTop: '10px'}}, h('span', {class: 'small muted'}, '在殿里看：'), ...['K02|看屋顶', 'K03|数走兽', 'K04|找斗栱'].map((p) => { const [k, t] = p.split('|'); return h('button', {class: 'btn btn-sm btn-soft', type: 'button', onclick: () => { close(); app.navigate('#/hall/' + k) }}, t) })) : null,
        s.id === 'S04' ? h('div', {class: 'row', style: {marginTop: '10px'}}, h('button', {class: 'btn btn-sm btn-soft', type: 'button', onclick: () => { close(); app.navigate('#/explore') }}, icon('book'), '比较三殿屋顶')) : null,
        quizzes.length ? h('div', {class: 'row wrap', style: {marginTop: '12px'}}, h('span', {class: 'small muted'}, '这一站的挑战：'), ...quizBtns) : null,
        formerNamesBlock(s),
        sourcesBlock(s.sources),
      ],
      actions: primary,
      onClose: () => applyState(),
    })
  }

  function openQuestion(q) {
    document.querySelector('.sheet-close')?.click()
    sheet({title: `研学挑战 ${q.id}`, subtitle: '答错可以再试一次；跳过得 0 分，可继续。', content: questionCard(q, data, {onDone: (st) => { document.querySelector('.sheet-close')?.click(); toast(st === 'correct' ? `${q.id} 答对，记 1 分` : `${q.id} 已记录`) }})})
  }

  function formerNamesBlock(s) {
    if (!s.formerNames?.length) return null
    const body = h('div', {class: 'sources-body', hidden: true}, h('p', {class: 'small'}, s.formerNames.join(' → ')), s.formerNamesNote ? h('p', {class: 'small muted'}, s.formerNamesNote) : null)
    return h('div', {class: 'sources'}, h('button', {class: 'link-btn sources-toggle', type: 'button', 'aria-expanded': 'false', onclick: (e) => { body.hidden = !body.hidden; e.currentTarget.setAttribute('aria-expanded', String(!body.hidden)) }}, '名称沿革（家长 / 教师）', icon('chevronDown')), body)
  }

  // ---- 屋顶卡：先猜一猜 → 结尾揭晓 ----
  function openRoofGuess() {
    const revealed = store.quizComplete(data.quiz)
    const cards = data.course.roofCards
    const grid = h('div', {class: 'roof-cards'})
    const render = () => {
      grid.replaceChildren(...cards.map((c) => {
        const picked = store.state.roofGuess === c.id
        const cls = picked ? 'picked' : ''
        const revealCls = revealed ? (c.id === data.course.roofAnswerId ? 'reveal-answer' : picked ? 'reveal-wrong' : '') : ''
        return h('button', {class: `roof-card ${cls} ${revealCls}`, type: 'button', 'aria-pressed': picked, onclick: () => {
          if (revealed) return
          store.set({roofGuess: c.id, roofGuessedAt: Date.now()}); render()
        }},
        h('span', {class: 'letter'}, c.id),
        h('div', {html: art.roofSilhouette(c.shape)}),
        h('div', {class: 'name'}, revealed ? c.name : '？？？'),
        revealed ? h('div', {class: 'roof-name'}, c.roof) : null,
        revealed ? null : h('div', {class: 'desc'}, c.desc))
      }))
    }
    render()
    const guessState = revealed
      ? h('div', {class: 'note'}, icon('info'), h('div', {}, h('b', {}, store.state.roofGuess ? `你当时选的是 ${store.state.roofGuess}（${cards.find((c) => c.id === store.state.roofGuess)?.name}）。` : '你当时没有选。'), data.course.roofReveal))
      : h('p', {class: 'small muted'}, data.course.roofGuessNote)
    sheet({title: revealed ? '揭晓：三张屋顶卡' : '先猜一猜：哪张是太和殿？', subtitle: data.course.roofGuessPrompt,
      content: [grid, guessState],
      actions: [revealed ? null : h('button', {class: 'btn btn-primary', type: 'button', onclick: () => { if (!store.state.roofGuess) { toast('先点一张卡，再出发'); return } document.querySelector('.sheet-close')?.click(); toast('已记下你的选择，不计分。出发！') }}, '记下选择，出发'), h('button', {class: 'btn btn-ghost', type: 'button', onclick: () => document.querySelector('.sheet-close')?.click()}, revealed ? '关闭' : '稍后再选')].filter(Boolean)})
  }

  // ---- 事件 ----
  svg.addEventListener('click', (e) => {
    const g = e.target.closest('.station, .station-rear')
    if (!g) return
    if (g.dataset.id === 'S05.rear') { if (store.reachedIndex() < 4) { toast('先一路向北走到保和殿，再回头看'); return } closeSheetAndGo('#/hall/rear'); return }
    select(g.dataset.id)
  })
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    const g = e.target.closest('.station, .station-rear')
    if (!g) return
    e.preventDefault(); g.dispatchEvent(new MouseEvent('click', {bubbles: true}))
  })
  function closeSheetAndGo(hash) { document.querySelector('.sheet-close')?.click(); app.navigate(hash) }

  applyState()
  if (!store.state.roofGuess && !store.state.roofGuessedAt && !store.state.startedAt) setTimeout(openRoofGuess, 400)
}
