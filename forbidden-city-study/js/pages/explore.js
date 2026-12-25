// 页面 4：建筑知识探索。按资料包分组：屋脊神兽 / 台基与丹陛石 / 屋顶与斗拱 / 开间与柱 / 三殿对照
import {h, icon, sheet} from '../ui.js'
import {store} from '../store.js'
import {knowledgeCard} from '../components/knowledge-card.js'

export function renderExplore(container, {data, app}) {
  const k = data.knowledge
  const read = () => store.state.exploreRead.length
  const counter = h('span', {class: 'progress-pill'})
  const update = () => { counter.textContent = `已探索 ${read()} / ${k.items.length} 张知识卡` }
  update()
  const unsub = store.subscribe(update)
  container.append(
    h('div', {class: 'row', style: {marginBottom: '12px'}}, h('p', {class: 'small muted', style: {flex: 1}}, '每张卡都有插画、给孩子的话、可见线索和一个不计分的观察问题。'), counter),
    ...k.groups.map((g) => h('section', {class: 'explore-group'},
      h('div', {class: 'explore-group-head'}, h('h3', {}, g.name), h('span', {class: 'small'}, g.short)),
      ...g.knowledgeIds.map((id) => {
        const item = k.items.find((it) => it.id === id)
        const done = store.state.exploreRead.includes(id)
        return h('button', {class: 'kitem-btn', type: 'button', onclick: () => open(item)},
          h('span', {class: `status ${done ? 'done' : ''}`}, done ? icon('check') : id.slice(1)),
          h('span', {class: 't'}, h('b', {}, item.title), h('span', {}, item.question)),
          icon('arrowRight'))
      }))),
    h('p', {class: 'small muted', style: {marginTop: '18px'}}, '所有插画为本课程原创示意图；走兽照片来自 Wikimedia Commons（CC BY-SA 3.0），署名见卡片。资料来源按故宫博物院等公开页面逐条列出。'),
  )
  function open(item) {
    sheet({title: item.title, subtitle: `${item.id} · 点读卡（不计分）`, content: knowledgeCard(item, data, {list: 'exploreRead'})})
  }
  return {destroy: unsub}
}
