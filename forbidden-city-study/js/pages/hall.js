// 页面 3：太和殿数字空间。进入本页才加载 Three.js；WebGL 不可用或加载失败时降级为轮廓图 + 文字热点。
import {h, icon, sheet, toast} from '../ui.js'
import {store, markRead} from '../store.js'
import * as art from '../art.js'
import {knowledgeCard} from '../components/knowledge-card.js'
import {questionCard} from '../components/question.js'

const HALL_HOTSPOTS = [
  {id: 'K01', label: '数开间', mark: '1'},
  {id: 'K02', label: '重檐庑殿顶', mark: '2'},
  {id: 'K03', label: '檐角走兽', mark: '3'},
  {id: 'K04', label: '斗栱', mark: '4'},
  {id: 'K06', label: '三层台基', mark: '5'},
  {id: 'K07', label: '丹陛石', mark: '6'},
]
const REAR_HOTSPOTS = [
  {id: 'K08', label: '云龙阶石', mark: '1'},
  {id: 'K11', label: '保和殿屋顶', mark: '2'},
]
// 轮廓图模式下热点的大致位置（占画面百分比）
const FALLBACK_POS = {K01: [50, 60], K02: [50, 13], K03: [73, 31], K04: [31, 55], K06: [13, 76], K07: [50, 84], K08: [50, 70], K11: [50, 26]}

export function renderHall(container, {data, app, sub}) {
  let view = sub === 'rear' ? 'rear' : 'hall'
  let scene = null, ready = false, disposed = false, fallbackMode = false

  const sceneBox = h('div', {class: 'scene', id: 'scene-box'})
  const markersLayer = h('div', {class: 'hotspots'})
  const loading = h('div', {class: 'scene-loading'}, h('div', {}, h('div', {class: 'spinner'}), '正在搭建太和殿…'))
  const badge = h('span', {class: 'scene-badge'}, '教学示意 · 非测绘复原')
  const hint = h('span', {class: 'scene-hint'}, '拖动旋转 · 双指缩放 · 点热点看讲解')
  const fallbackEl = h('div', {class: 'scene-fallback'})
  sceneBox.append(fallbackEl, loading, markersLayer, hint, badge)

  const presetSeg = h('div', {class: 'seg', role: 'group', 'aria-label': '观察视角'})
  const viewSeg = h('div', {class: 'seg', role: 'group', 'aria-label': '场景'})
  const chips = h('div', {class: 'hotspot-list'})
  const cta = h('div', {class: 'row wrap', style: {marginTop: '12px'}})

  container.append(
    h('div', {class: 'row wrap', style: {marginBottom: '10px'}}, viewSeg, h('span', {class: 'spacer'}), presetSeg),
    sceneBox,
    chips,
    h('p', {class: 'small muted', style: {marginTop: '8px'}}, view === 'hall'
      ? '太和殿：三层台基、十二根檐柱（十一开间）、檐下斗栱、上下两道檐、正脊与檐角走兽。'
      : '保和殿后：两边的石阶一级一级，中间是一整块斜铺的云龙阶石（纹样节选）。'),
    cta,
  )

  // ---- 视角 / 场景切换 ----
  function renderSegs() {
    const presets = {hall: ['front', 'oblique', 'top'], rear: ['rear', 'stone']}
    const labels = {front: '正面', oblique: '斜上方', top: '俯视', rear: '殿后', stone: '看石雕'}
    presetSeg.replaceChildren(...presets[view].map((k) => h('button', {type: 'button', class: k === currentPreset ? 'active' : '', onclick: () => { currentPreset = k; scene?.setPreset(k); renderSegs() }}, labels[k])))
    viewSeg.replaceChildren(...[['hall', '太和殿'], ['rear', '看殿后']].map(([v, t]) => h('button', {type: 'button', class: view === v ? 'active' : '', onclick: () => switchView(v)}, t)))
  }
  let currentPreset = view === 'hall' ? 'front' : 'rear'
  function switchView(v) {
    view = v; currentPreset = v === 'hall' ? 'front' : 'rear'
    if (history.replaceState) history.replaceState(null, '', v === 'rear' ? '#/hall/rear' : '#/hall')
    if (ready) scene.setView(v)
    if (fallbackMode) renderFallback()
    applyHotspots(); renderSegs(); renderChips(); renderCta()
  }

  // ---- 热点 ----
  const hotspotDefs = () => (view === 'hall' ? HALL_HOTSPOTS : REAR_HOTSPOTS)
  function applyHotspots() {
    if (!ready) return
    const anchors = hotspotDefs().map((d) => ({...d, ...ANCHORS[view].find((a) => a.id === d.id)}))
    scene.setHotspots(anchors.map((a) => ({...a, label: a.label, mark: a.mark})))
    for (const d of hotspotDefs()) markersLayer.querySelector(`[data-id="${d.id}"]`)?.classList.toggle('read', store.state.hotspotsRead.includes(d.id))
  }
  function openHotspot(id) {
    const item = data.knowledgeById[id]
    if (!item) return
    scene?.focus(id)
    markersLayer.querySelector(`[data-id="${id}"]`)?.classList.add('read')
    sheet({title: item.title, subtitle: `${id} · 太和殿数字空间热点（不计分）`, content: knowledgeCard(item, data, {list: 'hotspotsRead'})})
    markRead(id, 'hotspotsRead')
    renderChips()
  }
  function renderChips() {
    chips.replaceChildren(h('span', {class: 'small muted', style: {alignSelf: 'center'}}, '热点（文字按钮）：'), ...hotspotDefs().map((d) => h('button', {class: `hotspot-chip ${store.state.hotspotsRead.includes(d.id) ? 'read' : ''}`, type: 'button', onclick: () => openHotspot(d.id)}, h('span', {class: 'dot'}), d.label)))
  }
  function renderCta() {
    const qids = view === 'hall' ? ['Q02', 'Q03', 'Q04'] : ['Q05']
    cta.replaceChildren(
      ...qids.map((qid) => { const q = data.quizById[qid]; const st = store.quizStatus(qid); return h('button', {class: `btn ${st ? 'btn-ghost' : 'btn-gold'}`, type: 'button', onclick: () => openQuestion(q)}, icon('flag'), `${qid} ${st ? '回看' : '答题'}`) }),
      h('span', {class: 'spacer'}),
      h('button', {class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => app.navigate('#/map')}, icon('map'), '回到地图'),
    )
  }
  function openQuestion(q) {
    sheet({title: `研学挑战 ${q.id}`, subtitle: '答错可以再试一次；跳过得 0 分，可继续。', content: questionCard(q, data, {onDone: (st) => { document.querySelector('.sheet-close')?.click(); toast(st === 'correct' ? `${q.id} 答对，记 1 分` : `${q.id} 已记录`); renderCta() }})})
  }
  markersLayer.addEventListener('click', (e) => { const b = e.target.closest('.hotspot'); if (b) openHotspot(b.dataset.id) })

  // ---- 轮廓图降级 ----
  function renderFallback() {
    markersLayer.replaceChildren()
    fallbackEl.replaceChildren(h('div', {html: view === 'hall' ? art.hallFront({shape: 'wudian', w: 420}) : `<div style="display:flex;flex-direction:column;align-items:center;gap:8px">${art.hallFront({shape: 'xieshan', w: 300})}${art.stoneSVG().replace('class="art art-stone"', 'class="art art-stone" style="max-width:360px;margin:0 auto"')}</div>`}))
    for (const d of hotspotDefs()) {
      const [x, y] = FALLBACK_POS[d.id]
      const b = h('button', {class: `hotspot ${store.state.hotspotsRead.includes(d.id) ? 'read' : ''}`, type: 'button', dataset: {id: d.id}, 'aria-label': d.label, style: {left: `${x}%`, top: `${y}%`}}, h('span', {class: 'pin'}, d.mark), h('span', {class: 'lbl'}, d.label))
      markersLayer.append(b)
    }
    badge.textContent = '轮廓图模式 · 教学示意'
    hint.textContent = '点热点看讲解'
  }
  function fallback(reason) {
    fallbackMode = true; loading.remove(); renderFallback()
    toast(`三维场景不可用（${reason}），已切换为轮廓图模式，所有热点仍可点击`)
  }

  // ---- 懒加载 Three.js ----
  function detectWebGL() {
    try {
      const c = document.createElement('canvas')
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
    } catch { return false }
  }
  async function init3D() {
    if (!detectWebGL()) { fallback('浏览器未开启 WebGL'); return }
    try {
      const mod = await import('../three/scene.js')
      if (disposed) return
      scene = mod.createScene({container: sceneBox, markersLayer})
      ANCHORS = mod.HOTSPOTS
      ready = true; loading.remove()
      if (view === 'rear') scene.setView('rear', 1)
      applyHotspots()
      if (pendingFocus) { const id = pendingFocus; pendingFocus = null; setTimeout(() => openHotspot(id), 500) }
    } catch (err) {
      console.warn('[hall] 3D 加载失败，已降级', err)
      fallback('场景加载失败')
    }
  }
  let ANCHORS = {hall: [], rear: []}
  let pendingFocus = null
  if (sub && data.knowledgeById[sub]) pendingFocus = sub

  renderSegs(); renderChips(); renderCta()
  init3D()

  return {
    update(next) {
      const v = next === 'rear' ? 'rear' : 'hall'
      if (v !== view) switchView(v)
      if (next && data.knowledgeById[next]) openHotspot(next)
    },
    destroy() { disposed = true; scene?.dispose() },
  }
}
