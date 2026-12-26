import {loadData} from '../data.js'
import {startJourney} from './journey.js'
import {h, icon} from '../ui.js'

startJourney().catch((err) => {
  console.error('[journey] 启动失败', err)
  const box = document.getElementById('coach')
  if (box) box.replaceChildren(h('div', {class: 'coach-card'}, h('div', {class: 'coach-text'}, '课程加载失败，请刷新重试。若仍失败，请检查网络后重新打开页面。')))
})
void icon
