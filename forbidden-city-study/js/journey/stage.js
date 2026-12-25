// 舞台管理：同一时刻只呈现一个“层”——英雄图 / 研学地图 / 太和殿 3D（或轮廓图）/ 挑战背景，层间交叉淡入淡出。
// 3D 场景进入相关步骤时才加载（Three.js 懒加载），WebGL 不可用时自动降级为轮廓图 + 可点热点。
import {h, icon, toast} from '../ui.js'
import * as art from '../art.js'
import {STATION_ORDER} from '../store.js'

const HALL_MARKS = {K01: '1', K02: '2', K03: '3', K04: '4', K06: '5', K07: '6', K08: '石', K11: '殿'}
const LABELS = {K01: '数开间', K02: '重檐庑殿顶', K03: '檐角走兽', K04: '斗栱', K06: '三层台基', K07: '丹陛石', K08: '云龙阶石', K11: '保和殿屋顶'}
const FALLBACK_POS = {K01: [50, 60], K02: [50, 13], K03: [73, 31], K04: [31, 55], K06: [13, 76], K07: [50, 84], K08: [50, 70], K11: [50, 26]}

export function createStage(root, data) {
  const layers = {}
  let active = null
  function layer(name, el) {
    if (!layers[name]) { el.classList.add('stage-layer'); root.append(el); layers[name] = el }
    return layers[name]
  }
  function activate(name) {
    for (const [k, el] of Object.entries(layers)) el.classList.toggle('active', k === name)
    active = name
  }

  // ---------------- 英雄层（第一幕 / 出发） ----------------
  const hero = layer('hero', h('div', {class: 'stage-hero'}))
  const heroImg = h('img', {src: './assets/img/taihedian-front.jpg', alt: '太和殿正面照片'})
  const heroBox = h('div', {class: 'hero-box'})
  hero.append(h('div', {class: 'hero-photo'}, heroImg), h('div', {class: 'hero-shade'}), heroBox)
  function showHero({eyebrow, title, story, button, onButton, stamp, extra, credit = true}) {
    heroBox.replaceChildren(
      h('div', {class: 'hero-inner'},
        eyebrow ? h('p', {class: 'eyebrow'}, eyebrow) : null,
        h('h1', {}, title),
        story ? h('p', {class: 'hero-story'}, story) : null,
        stamp ? h('div', {class: 'hero-stamp', html: art.stampSVG(data.course.completionStamp, data.course.completionStampSub, {size: 120})}) : null,
        extra || null,
        button ? h('button', {class: 'btn btn-primary btn-lg', type: 'button', onclick: onButton}, button, icon('arrowRight')) : null,
        credit ? h('p', {class: 'hero-credit'}, '照片：Gisling · Wikimedia Commons · CC BY 3.0（已缩小压缩）') : null,
      ))
    hero.classList.toggle('has-stamp', !!stamp)
    activate('hero')
  }

  // ---------------- 地图层（第二幕） ----------------
  const mapEl = layer('map', h('div', {class: 'stage-map'}))
  mapEl.innerHTML = `<div class="map-paper"></div><div class="map-frame-j">${art.mapSVG(data.stations)}</div>
    <p class="map-label-j">${data.course.mapLabel}</p>`
  const svg = mapEl.querySelector('svg')
  svg.querySelectorAll('.station, .station-rear').forEach((g) => g.classList.add('unrevealed'))
  let vb = {x: 0, y: 0, w: 360, h: 760}, anim = null
  function focusView(station) {
    const target = station ? (() => {
      const w = 300, hgt = 430
      const x = Math.min(Math.max(station.u - w / 2, 0), 360 - w), y = Math.min(Math.max(station.v - hgt / 2 - 10, 0), 760 - hgt)
      return {x, y, w, h: hgt}
    })() : {x: 0, y: 0, w: 360, h: 760}
    cancelAnimationFrame(anim)
    const from = {...vb}, start = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 900
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - t, 3)
      vb = {x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e}
      svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`)
      if (t < 1) anim = requestAnimationFrame(step)
    }
    anim = requestAnimationFrame(step)
  }
  const mapApi = {
    show() { activate('map') },
    /** 逐站揭示：index 之前的站点全部显示，当前站高亮；null 表示只显示全图 */
    reveal(stationId) {
      const idx = stationId ? STATION_ORDER.indexOf(stationId) : -1
      svg.querySelectorAll('.station[data-id^="S0"]').forEach((g) => {
        const i = STATION_ORDER.indexOf(g.dataset.id)
        g.classList.toggle('revealed', i <= idx)
        g.classList.toggle('current', g.dataset.id === stationId)
      })
      svg.querySelectorAll('.route-seg').forEach((l) => l.classList.toggle('lit', +l.dataset.seg < idx))
      const rear = svg.querySelector('.station-rear')
      if (rear) { rear.classList.toggle('revealed', idx >= 4); rear.classList.toggle('current', stationId === 'S05.rear') }
      mapEl.classList.toggle('reveal-river', idx >= 1)
      mapEl.classList.toggle('reveal-santai', idx >= 2)
      if (stationId) focusView(data.stationById[stationId] || data.stations.rear)
      else focusView(null)
    },
    /** 淡入到地图的指定站（用于从 3D 回到地图） */
    focus: focusView,
  }

  // ---------------- 太和殿层（第三、四幕） ----------------
  const hallEl = layer('hall', h('div', {class: 'stage-hall'}))
  const markers = h('div', {class: 'hotspots'})
  const hallMsg = h('div', {class: 'hall-msg'})
  const hallControls = h('div', {class: 'hall-controls'})
  const hallBadge = h('span', {class: 'scene-badge'}, '教学示意 · 非测绘复原')
  hallEl.append(markers, hallMsg, hallControls, hallBadge)
  let scene = null, mod = null, ready = false, fallback = false, loading = null, watchRaf = 0
  let onHotspot = null
  markers.addEventListener('click', (e) => { const b = e.target.closest('.hotspot'); if (b && onHotspot) onHotspot(b.dataset.id) })

  async function preloadHall() {
    if (!mod) { try { mod = await import('../three/scene.js') } catch { mod = null } }
  }
  function showLoading() {
    if (loading || ready || fallback) return
    loading = h('div', {class: 'scene-loading'}, h('div', {}, h('div', {class: 'spinner'}), '正在搭建太和殿…'))
    hallEl.append(loading)
  }
  function renderFallback(view) {
    fallback = true; loading?.remove(); scene?.dispose(); scene = null; ready = false
    hallEl.querySelector('.scene-fallback')?.remove()
    const fb = h('div', {class: 'scene-fallback'})
    fb.innerHTML = view === 'rear'
      ? `<div class="fb-stack">${art.hallFront({shape: 'xieshan', w: 300})}${art.stoneSVG().replace('class="art art-stone"', 'class="art art-stone fb-stone"')}</div>`
      : art.hallFront({shape: 'wudian', w: 460})
    hallEl.prepend(fb)
    hallBadge.textContent = '轮廓图模式 · 教学示意'
  }
  function fallbackMarkers(ids, target) {
    markers.replaceChildren(...ids.map((id) => {
      const [x, y] = FALLBACK_POS[id] || [50, 50]
      return h('button', {class: `hotspot${id === target ? ' target' : ''}`, type: 'button', dataset: {id}, 'aria-label': LABELS[id], style: {left: `${x}%`, top: `${y}%`}}, h('span', {class: 'pin'}, HALL_MARKS[id] || '●'), h('span', {class: 'lbl'}, LABELS[id]))
    }))
  }
  async function ensureHall() {
    if (ready || fallback) return
    if (!mod) await preloadHall()
    if (!mod || !mod.detectWebGL()) { renderFallback('hall'); return }
    showLoading()
    try {
      scene = mod.createScene({container: hallEl, markersLayer: markers})
      ready = true; loading?.remove(); loading = null
    } catch (err) {
      console.warn('[stage] 3D 创建失败，降级为轮廓图', err)
      renderFallback('hall')
    }
  }
  function setHotspots(ids, target) {
    if (!ready) { fallbackMarkers(ids, target); return }
    const anchors = ids.map((id) => {
      const pool = (id === 'K08' || id === 'K11') ? mod.HOTSPOTS.rear : mod.HOTSPOTS.hall
      return {...pool.find((a) => a.id === id), label: LABELS[id], mark: HALL_MARKS[id]}
    }).filter((a) => Array.isArray(a.anchor))
    scene.setHotspots(anchors)
    for (const id of ids) markers.querySelector(`[data-id="${id}"]`)?.classList.toggle('target', id === target)
  }
  function stopWatch() { cancelAnimationFrame(watchRaf); watchRaf = 0 }
  function watchInteraction({onRotate, onZoom}) {
    stopWatch()
    if (!ready) return
    scene.resetInteraction()
    let rotated = false, zoomed = false
    const tick = () => {
      watchRaf = requestAnimationFrame(tick)
      const st = scene.interaction()
      if (!rotated && st.rotated > 0.45) { rotated = true; onRotate?.() }
      if (!zoomed && st.zoomed > 0.12) { zoomed = true; onZoom?.() }
    }
    tick()
  }
  const hallApi = {
    async show({view = 'hall', preset, focusId, hotspots = [], target = null, controls = [], onHotspot: cb, onRotate, onZoom}) {
      activate('hall')
      onHotspot = cb
      await ensureHall()
      if (ready) {
        if (view === 'rear' && scene.getView() !== 'rear') scene.setView('rear')
        else if (view === 'hall' && scene.getView() === 'rear') scene.setView('hall')
        if (preset) scene.setPreset(preset)
        if (focusId) scene.focus(focusId)
        setHotspots(hotspots, target)
        hallControls.replaceChildren(...controls.map((k) => h('button', {class: 'hall-ctl', type: 'button', onclick: () => { scene.setPreset(k); onRotate?.('preset') }}, {front: '正面', oblique: '斜上方', top: '俯视', rear: '殿后', stone: '看石雕'}[k])))
        hallControls.classList.toggle('show', controls.length > 0)
        watchInteraction({onRotate, onZoom})
      } else {
        renderFallback(view)
        fallbackMarkers(hotspots, target)
        hallControls.replaceChildren(...controls.map((k) => h('button', {class: 'hall-ctl', type: 'button', onclick: () => { toast('当前设备不支持三维旋转，已用示意图替代'); onRotate?.('preset'); onZoom?.('preset') }}, {front: '正面', oblique: '斜上方', top: '俯视', rear: '殿后', stone: '看石雕'}[k])))
        hallControls.classList.toggle('show', controls.length > 0)
      }
    },
    hint(text, ms = 3200) {
      hallMsg.textContent = text || ''
      hallMsg.classList.toggle('show', !!text)
      if (text) { clearTimeout(hallMsg._t); hallMsg._t = setTimeout(() => hallMsg.classList.remove('show'), ms) }
    },
    stopWatch,
    isFallback: () => fallback,
    dispose() { stopWatch(); scene?.dispose(); scene = null; ready = false },
  }

  // ---------------- 挑战背景层（第五幕） ----------------
  const backdrop = layer('backdrop', h('div', {class: 'stage-backdrop'}, h('img', {src: './assets/img/taihedian-front.jpg', alt: ''}), h('div', {class: 'backdrop-shade'})))
  const panelHost = h('div', {class: 'panel-host'})
  backdrop.append(panelHost)
  const backdropApi = {
    show(content) { panelHost.replaceChildren(...[].concat(content || [])); activate('backdrop') },
    host: panelHost,
  }

  return {hero: showHero, map: mapApi, hall: hallApi, backdrop: backdropApi, preloadHall, get active() { return active }}
}
