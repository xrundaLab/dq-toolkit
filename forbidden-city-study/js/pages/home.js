import {h, icon} from '../ui.js'
import {store, STATION_ORDER} from '../store.js'

export function renderHome(container, {data, app}) {
  const c = data.course
  const s = store.state
  const credit = data.course.photoCredits[0]
  const quizDone = store.quizComplete(data.quiz)
  const started = !!s.startedAt
  container.append(
    h('section', {class: 'hero'},
      h('img', {src: './assets/img/taihedian-front.jpg', alt: '太和殿正面照片：三层白色台基上立着红色的殿身和金黄色的两道屋檐'}),
      h('a', {class: 'hero-credit', href: credit.source, target: '_blank', rel: 'noopener noreferrer', 'aria-label': '图片来源与许可'}, '照片 · CC BY 3.0'),
      h('div', {class: 'hero-text'},
        h('p', {class: 'eyebrow', style: {color: '#f1cf86'}}, '故宫数字研学游 · 前课'),
        h('h1', {}, c.title),
        h('p', {class: 'subtitle'}, c.subtitle),
        h('div', {class: 'seal'}, '出发前', h('br'), '先走进紫禁城')),
    ),
    h('section', {class: 'card', style: {marginTop: '14px'}},
      h('p', {class: 'kid-text'}, c.intro),
      h('div', {class: 'meta-grid', style: {marginTop: '14px'}},
        h('div', {class: 'meta-item'}, h('b', {}, c.ageLabel), h('span', {}, '适龄')),
        h('div', {class: 'meta-item'}, h('b', {}, `${c.durationMin} 分钟`), h('span', {}, '预计学习时间')),
        h('div', {class: 'meta-item'}, h('b', {}, '5 站'), h('span', {}, '午门 → 保和殿')),
      ),
      h('p', {class: 'small muted', style: {marginTop: '10px'}}, c.ageNote),
    ),
    h('section', {class: 'section'},
      h('h2', {class: 'section-title'}, '五个观察重点'),
      h('div', {class: 'goal-row'}, c.goals.map((g) => h('span', {class: 'goal'}, icon('star'), g))),
    ),
    h('section', {class: 'section'},
      h('h2', {class: 'section-title'}, '研学路线'),
      h('div', {class: 'card'},
        h('div', {class: 'steps'}, STATION_ORDER.map((id, i) => h('div', {class: `step ${s.visited[id] ? 'done' : ''} ${store.state.reached === id && !quizDone ? 'current' : ''}`}, data.stationById[id].name))),
        h('p', {class: 'small muted', style: {marginTop: '10px'}}, c.mapLabel),
      ),
    ),
    h('section', {class: 'cta-bar'},
      h('button', {class: 'btn btn-primary btn-block', type: 'button', onclick: () => app.navigate(started ? nextStep(data) : '#/map')}, icon(started ? 'arrowRight' : 'map'), started ? (quizDone ? '查看我的任务卡' : '继续探索') : '开始探索'),
      h('div', {class: 'row'},
        h('button', {class: 'btn btn-ghost', style: {flex: 1}, type: 'button', onclick: () => app.navigate('#/hall')}, icon('hall'), '直接进太和殿'),
        h('button', {class: 'btn btn-ghost', style: {flex: 1}, type: 'button', onclick: () => app.navigate('#/explore')}, icon('book'), '建筑知识'),
      ),
    ),
    h('p', {class: 'photo-credit'}, '首页照片：', h('a', {href: credit.source, target: '_blank', rel: 'noopener noreferrer'}, credit.title), ` · ${credit.author} · Wikimedia Commons · `, h('a', {href: credit.licenseUrl, target: '_blank', rel: 'noopener noreferrer'}, credit.license), ` · ${credit.changes}`),
    h('p', {class: 'small muted', style: {marginTop: '6px'}}, '进度只保存在本机浏览器，不需要登录。', ' ', h('a', {href: '#/explore', class: 'small'}, '查看全部资料来源与素材授权说明')),
  )
}

function nextStep(data) {
  if (store.quizComplete(data.quiz)) return '#/card'
  const idx = store.reachedIndex()
  const id = STATION_ORDER[idx]
  if (id === 'S03') return '#/hall'
  if (id === 'S05') return '#/quiz'
  return '#/map'
}
