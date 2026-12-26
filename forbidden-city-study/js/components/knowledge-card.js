// 知识卡（K01–K11）：插画 + 给孩子的话 + 可见线索 + 点读问题（不计分）+ 正式题入口 + 资料来源
import {h, icon, speakButton, pinyinText, sourcesBlock, toast, photoCredit, sheet} from '../ui.js'
import {store, markRead} from '../store.js'
import {loadData} from '../data.js'
import * as art from '../art.js'
import {questionCard} from './question.js'

export function knowledgeCard(item, data, {list = 'exploreRead', onAnswered} = {}) {
  markRead(item.id, list)
  const head = h('div', {class: 'kcard-head'},
    h('h3', {class: 'kcard-title'}, h('span', {class: 'id'}, item.id), item.title),
    speakButton(`${item.kid} 可见线索：${item.clue}`, '朗读'))
  const quizLinks = item.quizIds?.length
    ? h('div', {class: 'row wrap', style: {marginTop: '12px'}}, h('span', {class: 'small muted'}, '对应挑战题：'), ...item.quizIds.map((qid) => {
        const done = !!store.quizStatus(qid)
        return h('button', {class: `btn btn-sm ${done ? 'btn-ghost' : 'btn-soft'}`, type: 'button', onclick: () => openQuiz(data.quizById[qid], data)}, icon('flag'), `${qid} ${done ? '回看' : '去答题'}`)
      }))
    : null
  return h('article', {class: 'card kcard'}, head, artFor(item, data), h('p', {class: 'kid-text', style: {marginTop: '12px'}}, pinyinText(item.kid, data.knowledge.pinyin)),
    h('div', {class: 'clue'}, icon('eye'), h('div', {}, h('b', {}, '可见线索：'), item.clue)),
    qaBlock(item, onAnswered), item.artNote ? h('p', {class: 'art-note'}, item.artNote) : null, quizLinks, sourcesBlock(item.sources))
}

function openQuiz(q, data) {
  sheet({title: `研学挑战 ${q.id}`, subtitle: '答错可以再试一次；跳过得 0 分，可继续。',
    content: questionCard(q, data, {onDone: (status) => { closeSheetSafe(); toast(status === 'correct' ? `${q.id} 答对，记 1 分` : `${q.id} 已记录`) }})})
}
function closeSheetSafe() {
  document.querySelector('.sheet-close')?.click()
}

function wrap(svg, ...extra) {
  return h('div', {class: 'art-wrap', style: {marginTop: '10px'}}, h('div', {html: svg}), ...extra.flat())
}

function artFor(item, data) {
  switch (item.art) {
    case 'bays': return baysInteractive()
    case 'roof': return wrap(art.hallFront({shape: 'wudian'}).replace('</svg>', `
      <g font-size="11" fill="#7d7369" font-family="sans-serif">
        <text x="120" y="24" text-anchor="middle">正脊</text><line x1="120" y1="27" x2="120" y2="31" stroke="#7d7369"/>
        <text x="236" y="76" text-anchor="end">上檐</text><line x1="200" y1="72" x2="194" y2="72" stroke="#7d7369"/>
        <text x="236" y="120" text-anchor="end">下檐</text><line x1="228" y1="116" x2="222" y2="116" stroke="#7d7369"/>
      </g></svg>`), h('p', {class: 'art-note'}, '两道檐：上檐、下檐；顶上长长的正脊，两头有大吻。'))
    case 'beasts': return beastsInteractive(data)
    case 'brackets': return wrap(art.bracketsSVG(), h('p', {class: 'art-note'}, '绿色方块是“斗”，蓝色弯弓是“栱”，交错组合托住屋檐。'))
    case 'platform': return wrap(art.platformSVG())
    case 'stone': return wrap(art.stoneSVG())
    case 'three': return wrap(art.threeHallsSVG(), h('p', {class: 'art-note'}, '从南往北：太和殿、中和殿、保和殿，一起站在“土”字形的三台上。'))
    default: return null
  }
}

/** 开间互动：点两柱之间的空当计数；点柱子给提示 */
function baysInteractive() {
  const counter = h('span', {class: 'counter', 'aria-live': 'polite'}, '点两根柱子之间的空当：已点 0 间')
  const picked = new Set()
  const el = h('div', {class: 'stack', style: {marginTop: '10px'}}, wrap(art.baysSVG()), counter)
  el.addEventListener('click', (e) => {
    const gap = e.target.closest('.bay-gap')
    const col = e.target.closest('.bay-col')
    if (gap) {
      const k = gap.dataset.bay
      if (picked.has(k)) { picked.delete(k); gap.classList.remove('picked') } else { picked.add(k); gap.classList.add('picked') }
      counter.textContent = picked.size < 11 ? `点两根柱子之间的空当：已点 ${picked.size} 间` : '数对了：正面十一间！'
    } else if (col) {
      toast('数“间”要点相邻柱子之间的空当，不是柱子哦')
      col.classList.add('picked'); setTimeout(() => col.classList.remove('picked'), 600)
    }
  })
  return el
}

/** 走兽数量示意互动：逐个点亮，不重复累加；骑凤仙人单独标记 */
function beastsInteractive(data) {
  const counter = h('span', {class: 'counter', 'aria-live': 'polite'}, '沿斜线一个一个点：已点 0 个')
  const done = h('div', {class: 'note', hidden: true}, icon('info'), h('div', {}, '十个！排在第十的叫行什。下次看到别的屋角，看看队伍有没有这么长。'))
  const picked = new Set()
  const el = h('div', {class: 'stack', style: {marginTop: '10px'}},
    h('div', {class: 'art-wrap'}, h('div', {html: art.beastsRowSVG(data.knowledge.beastOrder, data.knowledge.beastLeader)}), h('p', {class: 'art-note'}, '数量示意：剪影不代表具体形象。领头的骑凤仙人单独标记，不算在十个里。')),
    h('div', {class: 'row wrap'}, counter, h('span', {class: 'small muted'}, `从龙数到${data.knowledge.beastOrder.at(-1)}`)), done,
    h('div', {class: 'photo-wrap'}, h('img', {src: './assets/img/roof-beasts.jpg', alt: '太和殿檐角走兽近看照片', loading: 'lazy'})),
    photoCredit(data.course.photoCredits[1]))
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.beast')
    if (!b) return
    const key = b.dataset.beast
    if (key === 'leader') { toast('领头的骑凤仙人单独标记，不算在十个里'); b.classList.toggle('picked'); return }
    if (picked.has(key)) { picked.delete(key); b.classList.remove('picked') } else { picked.add(key); b.classList.add('picked') }
    counter.textContent = picked.size < 10 ? `沿斜线一个一个点：已点 ${picked.size} 个` : '队伍有多长？十个！'
    done.hidden = picked.size < 10
  })
  return el
}

/** 点读问题：两个选项，选择后立即反馈；答错提示后可再选 */
function qaBlock(item, onAnswered) {
  const opts = item.distractor ? [[item.answer, true], [item.distractor, false]] : [[item.answer, true]]
  if ((item.id.charCodeAt(2) || 0) % 2 === 1 && opts.length > 1) opts.reverse()
  let answered = false
  const feedback = h('div', {class: 'qa-feedback', hidden: true})
  const buttons = opts.map(([text, ok], i) => h('button', {class: 'qa-option', type: 'button', 'data-ok': ok ? '1' : '0', onclick: (e) => {
    if (answered) return
    answered = true
    buttons.forEach((b) => { b.disabled = true; if (b.dataset.ok === '1') b.classList.add('correct') })
    if (!ok) e.currentTarget.classList.add('wrong')
    feedback.replaceChildren(icon(ok ? 'check' : 'info'), h('div', {}, ok ? item.answer : item.wrong))
    feedback.className = `qa-feedback ${ok ? 'good' : 'bad'}`
    feedback.hidden = false
    if (ok) onAnswered?.()
    if (!ok) setTimeout(() => {
      feedback.hidden = true; answered = false
      buttons.forEach((b) => { b.disabled = false; b.classList.remove('wrong', 'correct') })
    }, 1800)
  }}, h('span', {class: 'k'}, String.fromCharCode(65 + i)), text))
  return h('div', {class: 'qa'},
    h('div', {class: 'q'}, h('span', {class: 'num'}, '问'), h('div', {}, h('div', {}, item.question), h('div', {class: 'small muted'}, '点一点，选你的观察（不计分）'))),
    h('div', {class: 'qa-options'}, buttons), feedback)
}
