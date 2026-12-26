// 现场探索任务卡（第五幕）。从旧 pages/card.js 抽出的可复用构建器：渲染、打印、保存图片。
import {h, icon, toast} from '../ui.js'
import {store, STATION_ORDER} from '../store.js'
import * as art from '../art.js'

export function taskCardEl(data) {
  const s = store.state
  const quiz = data.quiz
  const score = store.score(quiz)
  const date = new Date(s.cardAt || Date.now())
  const dateStr = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
  const picked = s.selectedTasks
  const stationsVisited = STATION_ORDER.filter((id) => s.visited[id]).length
  const guess = data.course.roofCards.find((c) => c.id === s.roofGuess)
  const answer = data.course.roofCards.find((c) => c.id === data.course.roofAnswerId)
  const readCount = new Set([...s.exploreRead, ...s.hotspotsRead]).size

  const tasks = h('ol', {class: 'field-tasks'}, quiz.fieldTasks.map((t, i) => {
    const on = picked.includes(t.id)
    const mark = s.taskMarks[t.id] || null
    return h('li', {class: `field-task ${on ? 'picked' : ''}`, 'data-task': t.id},
      h('span', {class: 'num'}, i + 1),
      h('span', {class: 't'}, t.prompt,
        h('div', {class: 'row wrap', style: {marginTop: '6px'}},
          h('span', {class: `tag ${on ? 'tag-red' : ''}`}, data.stationById[t.stationId].name),
          on ? h('span', {class: 'tag tag-gold'}, '我选的') : null,
          h('span', {class: 'marks no-print'},
            h('button', {class: `mark ${mark === 'seen' ? 'on' : ''}`, type: 'button', 'aria-pressed': mark === 'seen', onclick: () => setMark(t.id, 'seen')}, '看到'),
            h('button', {class: `mark unseen ${mark === 'unseen' ? 'on' : ''}`, type: 'button', 'aria-pressed': mark === 'unseen', onclick: () => setMark(t.id, 'unseen')}, '未看到')),
          mark ? h('span', {class: `tag ${mark === 'seen' ? 'tag-jade' : 'tag-gold'} print-only`}, mark === 'seen' ? '✓ 已看到' : '— 未看到') : null)))
  }))
  function setMark(id, v) {
    store.state.taskMarks[id] = store.state.taskMarks[id] === v ? null : v
    store.save()
    card.replaceWith(taskCardEl(data))
  }

  const textarea = h('textarea', {placeholder: '写写你的想法…（只保存在本机）', oninput: () => { store.state.openAnswer = textarea.value; clearTimeout(textarea._t); textarea._t = setTimeout(() => store.save(), 400) }})
  textarea.value = s.openAnswer || ''

  const card = h('article', {class: 'tcard', id: 'task-card'},
    h('div', {class: 'tcard-head'},
      h('div', {}, h('div', {class: 'eyebrow'}, '故宫研学 · 数字游前课'), h('h2', {}, '现场探索任务卡'), h('p', {class: 'sub'}, `故宫小小探索家 · 生成于 ${dateStr}`)),
      h('div', {class: 'stamp'}, h('div', {html: art.stampSVG(data.course.completionStamp, data.course.completionStampSub, {size: 96})}))),
    h('p', {class: 'small', style: {marginTop: '10px'}}, '小小探索家：', h('span', {class: 'write-line'}, '\u00a0'), '　同行家人：', h('span', {class: 'write-line short'}, '\u00a0')),
    h('section', {class: 'tcard-section'}, h('h3', {}, '本次学习成果'),
      h('ul', {},
        h('li', {}, `研学挑战：答对 ${score} / ${quiz.rules.maxPoints} 题${score === quiz.rules.maxPoints ? '（满分）' : ''}`),
        h('li', {}, `走过 ${stationsVisited} / 5 站：午门 → 太和门 → 太和殿 → 中和殿 → 保和殿`),
        h('li', {}, `观察过的建筑细节：${readCount} / ${data.knowledge.items.length} 张知识卡`),
        h('li', {}, '屋顶卡揭晓：', s.roofGuess ? `你选了 ${s.roofGuess}${guess?.name ? `（${guess.name}）` : ''}，` : '你没有选，', `正确答案是 ${answer.id}（${answer.name}，${answer.roof}）。`),
        h('li', {class: 'muted'}, data.course.roofReveal))),
    h('section', {class: 'tcard-section'}, h('h3', {}, '现场需要观察的细节'), tasks,
      h('p', {class: 'small muted', style: {marginTop: '8px'}}, data.course.fieldNotice)),
    h('section', {class: 'tcard-section'}, h('h3', {}, '一个开放式思考问题'),
      h('div', {class: 'open-q'}, h('p', {}, h('b', {}, data.course.openQuestion)), h('p', {class: 'small muted no-print'}, data.course.openQuestionHint), textarea,
        s.openAnswer ? h('p', {class: 'print-only', style: {marginTop: '6px'}}, '我的回答：', s.openAnswer) : null)),
    h('section', {class: 'tcard-section'}, h('h3', {}, '研学完成标记'),
      h('p', {}, h('span', {class: 'stamp-line'}, data.course.completionStamp), '　', `前课已完成 · ${dateStr}`),
      h('p', {class: 'small muted', style: {marginTop: '6px'}}, '教学示意，非测绘复原。现场请跟随领队，在允许停留处远观。')),
  )
  return card
}

/** 保存图片：把任务卡绘制到画布并导出 PNG（无第三方依赖） */
export function saveTaskCardImage(data) {
  const s = store.state
  const score = store.score(data.quiz)
  const W = 1000, H = 1414, dpr = 2
  const canvas = document.createElement('canvas')
  canvas.width = W * dpr; canvas.height = H * dpr
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  const serif = '"Songti SC","STSong","SimSun","Noto Serif SC",serif'
  const sans = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif'
  ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, W, H)
  const grad = ctx.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, '#9b2f2a'); grad.addColorStop(.5, '#d9a441'); grad.addColorStop(1, '#9b2f2a')
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, 8)
  ctx.strokeStyle = 'rgba(217,164,65,.6)'; ctx.lineWidth = 2; ctx.strokeRect(24, 32, W - 48, H - 56)
  let y = 80
  const wrap = (text, x, width, lineH, font, color) => {
    ctx.font = font; ctx.fillStyle = color
    let line = ''
    for (const ch of String(text)) {
      if (ctx.measureText(line + ch).width > width) { ctx.fillText(line, x, y); y += lineH; line = ch } else line += ch
    }
    if (line) { ctx.fillText(line, x, y); y += lineH }
  }
  const section = (title) => { y += 18; ctx.fillStyle = '#9b2f2a'; ctx.font = `700 22px ${serif}`; ctx.fillText(title, 60, y); y += 8; ctx.strokeStyle = '#e8dfd0'; ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(W - 60, y); ctx.stroke(); y += 30 }
  ctx.font = `700 40px ${serif}`; ctx.fillStyle = '#2b2522'; ctx.fillText('现场探索任务卡', 60, y); y += 30
  ctx.font = `16px ${sans}`; ctx.fillStyle = '#7d7369'; ctx.fillText(`故宫小小探索家 · 故宫研学 · 数字游前课 · 生成于 ${new Date(s.cardAt || Date.now()).toLocaleDateString('zh-CN')}`, 60, y); y += 40
  ctx.save(); ctx.translate(W - 120, 100); ctx.rotate(-0.16)
  ctx.fillStyle = 'rgba(155,47,42,.92)'; ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = '#fff'; ctx.font = `700 18px ${serif}`; ctx.textAlign = 'center'; ctx.fillText(data.course.completionStamp, 0, -2); ctx.font = `11px ${sans}`; ctx.fillText(data.course.completionStampSub, 0, 18); ctx.restore(); ctx.textAlign = 'left'
  section('本次学习成果')
  wrap(`研学挑战：答对 ${score} / ${data.quiz.rules.maxPoints} 题`, 60, W - 120, 28, `18px ${sans}`, '#2b2522')
  wrap(`走过 ${STATION_ORDER.filter((id) => s.visited[id]).length} / 5 站：午门 → 太和门 → 太和殿 → 中和殿 → 保和殿`, 60, W - 120, 28, `18px ${sans}`, '#2b2522')
  wrap(`屋顶卡揭晓：${s.roofGuess ? `你选了 ${s.roofGuess}，` : ''}正确答案是 ${data.course.roofAnswerId}（太和殿，重檐庑殿顶）`, 60, W - 120, 28, `18px ${sans}`, '#2b2522')
  section('现场需要观察的细节')
  data.quiz.fieldTasks.forEach((t, i) => {
    const on = s.selectedTasks.includes(t.id)
    if (on) { ctx.fillStyle = '#f1cf86'; ctx.beginPath(); ctx.arc(68, y - 7, 11, 0, Math.PI * 2); ctx.fill() }
    ctx.fillStyle = on ? '#7a221e' : '#2b2522'; ctx.font = `700 16px ${sans}`; ctx.fillText(`${i + 1}`, 62, y - 1)
    wrap(`${t.prompt}${on ? '（我选的）' : ''}`, 90, W - 160, 26, `17px ${sans}`, '#2b2522')
    y += 8
  })
  wrap(data.course.fieldNotice, 60, W - 120, 24, `14px ${sans}`, '#7d7369')
  section('一个开放式思考问题')
  wrap(data.course.openQuestion, 60, W - 120, 28, `18px ${sans}`, '#2b2522')
  if (s.openAnswer) wrap(`我的回答：${s.openAnswer}`, 60, W - 120, 28, `17px ${sans}`, '#3e6b5a')
  y = Math.max(y, H - 120)
  ctx.strokeStyle = '#9b2f2a'; ctx.lineWidth = 2; ctx.strokeRect(60, y - 26, 220, 40)
  ctx.fillStyle = '#9b2f2a'; ctx.font = `700 18px ${serif}`; ctx.fillText('小小探索家 · 数字游前课完成', 76, y)
  ctx.fillStyle = '#7d7369'; ctx.font = `13px ${sans}`; ctx.fillText('教学示意，非测绘复原 · 照片 Gisling (CC BY 3.0) via Wikimedia Commons', 60, y + 40)
  const url = canvas.toDataURL('image/png')
  const a = document.createElement('a'); a.href = url; a.download = `故宫小小探索家-任务卡-${new Date(s.cardAt || Date.now()).toISOString().slice(0, 10)}.png`
  document.body.append(a); a.click(); a.remove()
  const win = window.open(url, '_blank')
  if (!win) toast('已生成图片，浏览器拦截了新窗口，请允许弹出窗口或查看下载')
}
