// 应用外壳：路由（hash）、顶部栏、底部导航、页面挂载
import {loadData} from './data.js'
import {store, STATION_ORDER} from './store.js'
import {h, icon} from './ui.js'
import {renderHome} from './pages/home.js'
import {renderMap} from './pages/map.js'
import {renderHall} from './pages/hall.js'
import {renderExplore} from './pages/explore.js'
import {renderQuiz} from './pages/quiz.js'
import {renderCard} from './pages/card.js'

export const NAV = [
  {id: 'home', label: '首页', icon: 'home', path: '#/home'},
  {id: 'map', label: '地图', icon: 'map', path: '#/map'},
  {id: 'hall', label: '太和殿', icon: 'hall', path: '#/hall'},
  {id: 'explore', label: '知识', icon: 'book', path: '#/explore'},
  {id: 'quiz', label: '挑战', icon: 'flag', path: '#/quiz'},
  {id: 'card', label: '任务卡', icon: 'card', path: '#/card'},
]
const PAGES = {home: renderHome, map: renderMap, hall: renderHall, explore: renderExplore, quiz: renderQuiz, card: renderCard}

export const app = {
  data: null,
  navigate(hash) { if (location.hash === hash) route(); else location.hash = hash },
  refresh: () => route(),
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '')
  const [page, ...rest] = raw.split('/')
  return {page: NAV.some((n) => n.id === page) ? page : 'home', sub: rest.join('/') || null}
}

function renderTopbar(page) {
  const bar = document.getElementById('topbar')
  const s = store.state
  const done = app.data && store.quizComplete(app.data.quiz)
  const idx = store.reachedIndex()
  const progress = done ? '前课完成 ✓' : s.startedAt ? `第 ${idx + 1} / 5 站 · ${app.data.stationById[s.reached].name}` : '五站 · 15 分钟'
  bar.replaceChildren(
    h('a', {class: 'brand', href: '#/home'}, h('span', {class: 'mark', html: iconsMarkup()}, ), h('span', {}, '故宫小小探索家')),
    h('div', {class: 'top-meta'},
      h('span', {class: 'progress-pill', id: 'top-progress'}, progress),
      h('span', {class: 'chip-disclaimer'}, '教学示意 · 非测绘复原')),
  )
  void page
}
function iconsMarkup() {
  return '<svg viewBox="0 0 64 64" fill="none"><polygon points="8,36 56,36 46,26 18,26" fill="#f1cf86"/><rect x="16" y="38" width="32" height="14" fill="#fffdf8"/></svg>'
}

function renderNav(page) {
  const nav = document.getElementById('bottom-nav')
  const quizDone = app.data && store.quizComplete(app.data.quiz)
  nav.replaceChildren(...NAV.map((n) => h('a', {class: `nav-item${page === n.id ? ' active' : ''}`, href: n.path, 'aria-current': page === n.id ? 'page' : null},
    icon(n.icon),
    (n.id === 'quiz' && !quizDone) || (n.id === 'card' && quizDone && !store.state.cardAt) ? h('span', {class: 'dot', 'aria-label': '有新内容'}) : null,
    h('span', {}, n.label))))
}

let current = null
let routing = false
async function route() {
  if (!app.data || routing) return
  routing = true
  try {
    const {page, sub} = parseHash()
    if (current?.page === 'hall' && page === 'hall' && current.update) {
      current.update(sub)
      renderNav('hall'); renderTopbar('hall')
      return
    }
    current?.destroy?.()
    current = null
    const container = document.getElementById('page')
    container.replaceChildren()
    container.classList.remove('page-enter'); void container.offsetWidth; container.classList.add('page-enter')
    renderNav(page); renderTopbar(page)
    const result = (await PAGES[page](container, {data: app.data, sub, app})) || {}
    current = {page, destroy: result.destroy, update: result.update}
    window.scrollTo({top: 0})
    container.focus({preventScroll: true})
  } finally {
    routing = false
  }
}

export async function boot() {
  app.data = await loadData()
  store.subscribe(() => { if (current) { renderNav(current.page); renderTopbar(current.page) } })
  window.addEventListener('hashchange', route)
  if (!location.hash) location.hash = '#/home'
  await route()
}

boot().catch((err) => {
  console.error('[app] 启动失败', err)
  const box = document.getElementById('page')
  if (box) box.replaceChildren(h('div', {class: 'card gate'}, icon('info'), h('h2', {}, '课程加载失败'), h('p', {}, '请刷新重试。若仍失败，请检查网络后重新打开页面。')))
})
