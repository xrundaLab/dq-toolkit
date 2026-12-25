// 旅程导演：按步骤把舞台、引导卡和进度串起来。一次只呈现当前步骤；完成当前动作后才开放“下一步”。
import {h, icon, sheet, toast, speak, speakButton, confirmDialog} from '../ui.js'
import {store, reachStation, toggleTask} from '../store.js'
import {loadData} from '../data.js'
import {buildSteps, actOf, ACTS} from './steps.js'
import {createStage} from './stage.js'
import {knowledgeCard} from '../components/knowledge-card.js'
import {questionCard} from '../components/question.js'
import {taskCardEl, saveTaskCardImage} from '../components/task-card.js'
import * as art from '../art.js'

export async function startJourney() {
  const data = await loadData()
  const steps = buildSteps(data)
  const stage = createStage(document.getElementById('stage'), data)
  const coachRoot = document.getElementById('coach')
  const topbar = document.getElementById('topbar')
  let index = Math.min(store.state.journeyStep || 0, steps.length - 1)

  // ---------------- 顶部进度 ----------------
  function renderTop() {
    const a = actOf(steps, index)
    topbar.replaceChildren(
      h('span', {class: 'brand'}, h('span', {class: 'mark', html: '<svg viewBox="0 0 64 64" fill="none"><polygon points="8,36 56,36 46,26 18,26" fill="#f1cf86"/><rect x="16" y="38" width="32" height="14" fill="#fffdf8"/></svg>'})),
      h('button', {class: 'act-progress', type: 'button', 'aria-label': '课程进度，点开目录', onclick: openOutline},
        ACTS.map((act) => h('span', {class: `act-dot ${act.id === a.act ? 'on' : ''} ${act.id < a.act || (act.id === a.act && isLastOfAct()) ? 'done' : ''}`, title: act.title}, h('i'))),
        h('span', {class: 'act-label'}, `第${'一二三四五'[a.act - 1]}幕 · ${a.title}`)),
      h('button', {class: 'icon-btn', type: 'button', 'aria-label': '课程目录', onclick: openOutline}, icon('map')),
    )
  }
  const isLastOfAct = () => actOf(steps, index).index === actOf(steps, index).total - 1

  // ---------------- 引导卡 ----------------
  let coachOnButton = null
  const coachText = h('div', {class: 'coach-text'})
  const coachTask = h('div', {class: 'coach-task'})
  const coachBtn = h('button', {class: 'btn btn-primary btn-block', type: 'button'})
  const coachRoot2 = h('div', {class: 'coach-card'}, h('div', {class: 'coach-eyebrow'}), coachText, coachTask,
    h('div', {class: 'coach-actions'}, h('button', {class: 'link-btn coach-toggle', type: 'button', onclick: () => coachRoot2.classList.toggle('collapsed')}, '收起', icon('chevronDown')), coachBtn))
  coachRoot.replaceChildren(coachRoot2)
  coachBtn.addEventListener('click', () => coachOnButton?.())
  const coach = {
    set({eyebrow, text, task, button, onButton, done = false, speakable = true}) {
      coachRoot2.classList.remove('hidden', 'done')
      coachRoot2.querySelector('.coach-eyebrow').textContent = eyebrow || ''
      coachText.replaceChildren(speakable && text ? speakButton(text, '听') : null, h('span', {}, text || ''))
      coachTask.replaceChildren()
      coachTask.hidden = !task
      if (task) { coachTask.append(h('span', {class: 'task-icon'}, icon(done ? 'check' : 'target')), h('span', {}, done ? (task.doneLabel || '完成得很好！') : task.label)) }
      coachBtn.replaceChildren(button || '继续', icon('arrowRight'))
      coachBtn.hidden = !button
      coachBtn.disabled = !!task && !done
      coachOnButton = onButton
      coachRoot2.classList.toggle('collapsed', false)
      if (task && !done) coachRoot2.classList.add('wait')
      else coachRoot2.classList.remove('wait')
    },
    markDone(label = '完成得很好！') {
      coachRoot2.classList.add('done'); coachRoot2.classList.remove('wait')
      coachTask.replaceChildren(h('span', {class: 'task-icon'}, icon('check')), h('span', {}, label))
      coachBtn.disabled = false
      coachBtn.classList.add('pop')
    },
    hide() { coachRoot2.classList.add('hidden') },
  }

  // ---------------- 步骤流转 ----------------
  function go(i) {
    index = Math.max(0, Math.min(i, steps.length - 1))
    store.set({journeyStep: index})
    renderTop()
    apply(steps[index])
  }
  const next = () => go(index + 1)
  function finishStep(s, label) {
    store.completeStep(s.id)
    coach.markDone(label)
  }

  async function apply(s) {
    const a = actOf(steps, index)
    const eyebrow = `${'一二三四五'[s.act - 1]} · ${ACTS.find((x) => x.id === s.act).title}${a.total > 1 ? ` · ${a.index + 1}/${a.total}` : ''}`
    switch (s.type) {
      case 'hero':
        coach.hide()
        stage.hero({eyebrow: '故宫数字研学游 · 前课 · 约 15 分钟', title: data.course.title, story: s.story, button: s.button, onButton: () => { store.completeStep(s.id); next() }})
        break
      case 'roof-guess':
        stage.map.show(); stage.map.reveal(null)
        coach.set({eyebrow, text: '三张屋顶卡里，哪张是太和殿？先猜一猜，不计分，等会儿再来揭晓。', button: '看看屋顶卡', onButton: openRoofGuess})
        if (!store.state.roofGuess && !store.state.roofGuessedAt) setTimeout(openRoofGuess, 500)
        break
      case 'station': {
        stage.map.show(); stage.map.reveal(s.station); reachStation(s.station)
        coach.set({eyebrow: `${eyebrow} · ${data.stationById[s.station].name}`, text: s.text, button: s.button, onButton: () => { finishStep(s, '记住这一站了'); setTimeout(next, 350) }, done: true})
        if (s.preload) stage.preloadHall()
        break
      }
      case 'hall': {
        const done = store.isCompleted(s.id)
        await stage.hall.show({view: s.view, preset: s.preset, hotspots: [], controls: s.controls ? (s.view === 'rear' ? ['rear', 'stone'] : ['front', 'oblique', 'top']) : [], onRotate: () => { if (!store.isCompleted(s.id)) { finishStep(s, '看到了，换个角度看大殿'); stage.hall.hint('做得好！') } }, onZoom: () => { if (!store.isCompleted(s.id)) { finishStep(s, '放大了，看到正脊了吗'); stage.hall.hint('做得好！') } }})
        coach.set({eyebrow, text: s.text, task: {label: stage.hall.isFallback() ? s.task.fallbackLabel : s.task.label}, button: s.button, onButton: next, done})
        stage.hall.hint(stage.hall.isFallback() ? '当前为示意图模式' : '拖动旋转 · 双指或滚轮缩放')
        break
      }
      case 'hotspot': {
        const done = store.isCompleted(s.id)
        await stage.hall.show({view: s.view || 'hall', preset: s.view === 'rear' ? 'rear' : undefined, focusId: s.hotspot, hotspots: [s.hotspot], target: s.hotspot,
          onHotspot: (id) => { if (id === s.hotspot) openKnowledge(s) }, onRotate: () => {}})
        coach.set({eyebrow, text: s.text, task: {label: done ? '' : '点一点画面上闪烁的热点，打开讲解'}, button: s.button, onButton: next, done})
        if (s.view === 'rear') stage.hall.hint('正在回头看（镜头朝南），地图北向保持不变')
        break
      }
      case 'question': {
        coach.hide()
        const q = data.quizById[s.quiz]
        const n = data.quiz.questions.indexOf(q) + 1
        stage.backdrop.show(h('div', {class: 'panel'}, h('div', {class: 'panel-eyebrow'}, `第五幕 · 研学挑战 · 第 ${n} / ${data.quiz.questions.length} 题`), questionCard(q, data, {onDone: () => { store.completeStep(s.id); next() }})))
        break
      }
      case 'result': coach.hide(); stage.backdrop.show(resultPanel(s)); break
      case 'tasks': coach.hide(); stage.backdrop.show(tasksPanel(s)); break
      case 'card': {
        coach.hide()
        store.set({cardAt: store.state.cardAt || Date.now(), roofRevealed: true})
        stage.backdrop.show(h('div', {class: 'panel panel-card'}, h('div', {class: 'panel-eyebrow'}, '第五幕 · 我的现场探索任务卡'), taskCardEl(data),
          h('div', {class: 'panel-actions'}, h('button', {class: 'btn btn-ghost', type: 'button', onclick: () => window.print()}, icon('print'), '打印'), h('button', {class: 'btn btn-gold', type: 'button', onclick: () => saveTaskCardImage(data)}, icon('download'), '保存图片'),
            h('button', {class: 'btn btn-primary', type: 'button', onclick: () => { store.completeStep(s.id); next() }}, s.button, icon('arrowRight'))),
          h('p', {class: 'small muted', style: {textAlign: 'center'}}, '“看到 / 未看到”标记只保存在本机；现场请跟随领队，在允许停留处远观。')))
        break
      }
      case 'depart':
        coach.hide()
        stage.hero({eyebrow: '第五幕 · 出发', title: '小小探索家，出发！', story: data.course.fieldNotice, stamp: true, button: null,
          extra: h('div', {class: 'row wrap', style: {justifyContent: 'center'}},
            h('button', {class: 'btn btn-gold', type: 'button', onclick: () => go(steps.findIndex((x) => x.id === 'card'))}, icon('card'), '查看任务卡'),
            h('button', {class: 'btn btn-ghost', type: 'button', onclick: restart}, icon('refresh'), '重新体验'))})
        store.completeStep(s.id)
        break
      default: break
    }
  }

  // ---------------- 屋顶卡 ----------------
  function openRoofGuess() {
    const cards = data.course.roofCards
    const grid = h('div', {class: 'roof-cards'})
    const render = () => grid.replaceChildren(...cards.map((c) => h('button', {class: `roof-card ${store.state.roofGuess === c.id ? 'picked' : ''}`, type: 'button', 'aria-pressed': store.state.roofGuess === c.id, onclick: () => { store.set({roofGuess: c.id, roofGuessedAt: Date.now()}); render() }},
      h('span', {class: 'letter'}, c.id), h('div', {html: art.roofSilhouette(c.shape)}), h('div', {class: 'name'}, '？？？'), h('div', {class: 'desc'}, c.desc))))
    render()
    const {close} = sheet({title: '先猜一猜：哪张是太和殿？', subtitle: data.course.roofGuessNote, closable: false,
      content: [grid, h('p', {class: 'small muted'}, data.course.roofGuessPrompt)],
      actions: [h('button', {class: 'btn btn-primary', type: 'button', onclick: () => {
        if (!store.state.roofGuess) { toast('先点一张卡，再出发'); return }
        close(); toast('已记下你的选择，不计分。出发！')
        finishStep(steps[index], '已记下你的选择'); setTimeout(next, 300)
      }}, '记下选择，出发', icon('arrowRight'))]})
  }

  // ---------------- 知识热点（第四幕） ----------------
  function openKnowledge(s) {
    const item = data.knowledgeById[s.hotspot]
    const done = store.isCompleted(s.id)
    const footer = h('div', {class: 'kcard-footer'})
    const renderFooter = (ok) => footer.replaceChildren(ok
      ? h('button', {class: 'btn btn-primary btn-block', type: 'button', onclick: () => { closeSheet(); finishStep(s, '观察完成'); setTimeout(next, 300) }}, h('span', {class: 'icon'}, icon('check')), '观察完成 · ' + (s.button || '继续'))
      : h('div', {class: 'note'}, icon('info'), h('div', {}, '先读一读，再答一答下面的观察问题，答对就完成这一处观察。')))
    renderFooter(done)
    const {close} = sheet({title: item.title, subtitle: `${item.id} · 讲解（点“收起”可随时折叠，热点仍在画面上）`, closeLabel: '收起',
      content: [knowledgeCard(item, data, {list: 'hotspotsRead', onAnswered: () => { if (!store.isCompleted(s.id)) { renderFooter(true); finishStep(s, '观察完成') } }}), footer]})
    closeSheet = () => close()
    if (done) { renderFooter(true); coach.markDone('观察完成') }
  }
  let closeSheet = () => document.querySelector('.sheet-close')?.click()

  // ---------------- 第五幕：成果 / 任务 / 目录 ----------------
  function resultPanel(s) {
    const quiz = data.quiz, score = store.score(quiz), max = quiz.rules.maxPoints
    const cards = data.course.roofCards
    const review = quiz.questions.map((q) => {
      const st = store.quizStatus(q.id), correct = q.options.find((o) => o.id === q.answerId)
      return h('details', {class: 'card review-row'}, h('summary', {class: 'row'}, h('span', {class: `status ${st}`}, st === 'correct' ? icon('check') : '—'), h('span', {class: 't'}, h('b', {}, q.prompt), h('span', {class: 'small muted'}, st === 'correct' ? '答对 +1' : `正确答案 ${q.answerId}：${correct.text}`)), icon('chevronDown')),
        h('p', {class: 'small', style: {marginTop: '8px'}}, q.explanation))
    })
    return h('div', {class: 'panel'},
      h('div', {class: 'panel-eyebrow'}, '第五幕 · 学习成果'),
      h('div', {class: 'result-score'}, h('div', {class: 'big'}, score, h('small', {}, ` / ${max}`)), h('div', {class: 'result-stars'}, Array.from({length: max}, (_, i) => h('span', {class: i < score ? '' : 'off'}, icon('star')))), h('p', {class: 'muted'}, score === max ? '全部答对，眼力满分！' : score >= 3 ? '不错的观察力，到了现场再验证一下。' : '多看看知识卡，再试一次也可以。')),
      h('h3', {style: {marginTop: '14px'}}, '屋顶卡揭晓'),
      h('div', {class: 'roof-cards'}, cards.map((c) => h('div', {class: `roof-card static ${c.id === data.course.roofAnswerId ? 'reveal-answer' : ''} ${store.state.roofGuess === c.id ? 'picked' : ''}`}, h('span', {class: 'letter'}, c.id), h('div', {html: art.roofSilhouette(c.shape)}), h('div', {class: 'name'}, c.name), h('div', {class: 'roof-name'}, c.roof)))),
      h('p', {class: 'small muted', style: {marginTop: '8px'}}, store.state.roofGuess ? `你当时选了 ${store.state.roofGuess}。` : '你当时没有选。', data.course.roofReveal),
      h('details', {class: 'card', style: {marginTop: '12px', padding: '10px 14px'}}, h('summary', {class: 'row', style: {cursor: 'pointer'}}, h('b', {}, '回看 5 道题与知识点'), icon('chevronDown')), h('div', {class: 'stack', style: {marginTop: '10px'}}, review)),
      h('button', {class: 'btn btn-primary btn-block', type: 'button', style: {marginTop: '14px'}, onclick: () => { store.completeStep(s.id); next() }}, s.button, icon('arrowRight')))
  }
  function tasksPanel(s) {
    const tasks = data.quiz.fieldTasks
    const list = h('div', {class: 'task-pick'})
    const render = () => list.replaceChildren(...tasks.map((t) => {
      const on = store.state.selectedTasks.includes(t.id)
      return h('button', {class: `task-opt ${on ? 'picked' : ''}`, type: 'button', 'aria-pressed': on, onclick: () => { if (!toggleTask(t.id)) toast('最多选两项，先取消一项再选'); render() }},
        h('span', {class: 'box'}, on ? icon('check') : null), h('span', {class: 't'}, h('b', {}, `${t.id} · ${data.stationById[t.stationId].name}`), h('span', {}, t.prompt)))
    }))
    render()
    return h('div', {class: 'panel'}, h('div', {class: 'panel-eyebrow'}, '第五幕 · 现场任务'), h('h3', {}, '选两项你最想在现场观察的细节'), h('p', {class: 'small muted'}, '任务卡会列出全部五项，并标出你选的两项。'), list,
      h('button', {class: 'btn btn-primary btn-block', type: 'button', style: {marginTop: '14px'}, onclick: () => { store.completeStep(s.id); next() }}, s.button, icon('arrowRight')))
  }
  function openOutline() {
    const {close} = sheet({title: '课程目录', subtitle: '只能回到已经走过的步骤；后面的内容会在旅途中逐步开放。',
      content: ACTS.map((act) => h('div', {class: 'outline-act'}, h('div', {class: 'outline-title'}, `第${'一二三四五'[act.id - 1]}幕 · ${act.title}`),
        steps.map((s, i) => { if (s.act !== act.id) return null; const cur = i === index, done = store.isCompleted(s.id); const open = cur || done
          return h('button', {class: `outline-item ${cur ? 'current' : ''} ${done ? 'done' : ''}`, type: 'button', disabled: !open, onclick: () => { close(); go(i) }}, h('span', {class: 'st'}, done ? icon('check') : cur ? icon('target') : icon('lock')), h('span', {class: 't'}, s.title), cur ? h('span', {class: 'tag tag-red'}, '当前') : null) }))),
      actions: [h('button', {class: 'btn btn-ghost', type: 'button', onclick: () => { close(); restart() }}, icon('refresh'), '重新体验')]})
  }
  async function restart() {
    if (await confirmDialog({title: '重新体验整个课程？', message: '会清空挑战记录、任务卡和旅程进度，回到出发前。', confirmText: '重新开始', danger: true})) { store.reset(); go(0) }
  }

  go(index)
}
