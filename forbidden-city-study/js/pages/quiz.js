// 页面 5：研学挑战。Q01–Q05 来自 data/quiz.json；完成后显示结果，可回看知识点、选现场任务、重新体验。
import {h, icon, toast, confirmDialog} from '../ui.js'
import {store, toggleTask} from '../store.js'
import {questionCard} from '../components/question.js'

export function renderQuiz(container, {data, app}) {
  const quiz = data.quiz
  const root = h('div', {})
  container.append(root)
  let running = false
  let currentQ = null
  const unsub = store.subscribe(render)

  const statusOf = (id) => store.quizStatus(id)

  function render() {
    const unanswered = quiz.questions.filter((q) => !statusOf(q.id))
    if (store.quizComplete(quiz)) { running = false; currentQ = null; root.replaceChildren(resultView()); return }
    if (running) {
      const q = currentQ || unanswered[0]
      if (!q) { running = false; root.replaceChildren(resultView()); return }
      root.replaceChildren(questionView(q, unanswered.length))
      return
    }
    root.replaceChildren(introView(unanswered))
  }

  function start(q = null) { running = true; currentQ = q; render() }

  function progressDots(current) {
    return h('div', {class: 'quiz-progress', 'aria-label': '答题进度'}, quiz.questions.map((q) => h('i', {class: `${statusOf(q.id) || ''} ${q.id === current ? 'current' : ''}`, title: q.id})))
  }

  function introView(unanswered) {
    const started = unanswered.length < quiz.questions.length
    return h('div', {},
      h('div', {class: 'card'},
        h('div', {class: 'quiz-head'}, h('span', {class: 'q-station'}, '研学挑战 · 5 题'), progressDots()),
        h('h2', {style: {fontSize: '24px', marginTop: '8px'}}, started ? '继续挑战' : '准备好了吗？'),
        h('p', {class: 'muted', style: {marginTop: '8px'}}, '沿着路线回答 5 道题。选择后立刻告诉你对不对；第一次答错会有提示，可以再试一次；也可以跳过继续。全部完成后生成你的现场探索任务卡。'),
        h('button', {class: 'btn btn-primary btn-block', style: {marginTop: '16px'}, type: 'button', onclick: () => start()}, icon('flag'), started ? `继续挑战（还剩 ${unanswered.length} 题）` : '开始挑战'),
      ),
      h('h2', {class: 'section-title section'}, '题目一览'),
      h('div', {class: 'quiz-list'}, quiz.questions.map((q) => {
        const st = statusOf(q.id)
        return h('div', {class: 'quiz-row'},
          h('span', {class: `status ${st || ''}`}, st === 'correct' ? icon('check') : st ? '—' : q.id.slice(1)),
          h('span', {class: 't'}, h('b', {}, q.prompt), h('span', {}, `${q.stationId} · ${data.stationById[q.stationId].name}`)),
          !st ? h('button', {class: 'btn btn-sm btn-soft', type: 'button', onclick: () => start(q)}, '去答') : h('span', {class: 'small muted'}, st === 'correct' ? '+1' : '+0'))
      })),
    )
  }

  function questionView(q, remaining) {
    return h('div', {class: 'card', style: {marginTop: '12px'}},
      h('div', {class: 'quiz-head'}, h('span', {class: 'q-station'}, `还剩 ${remaining} 题（含本题）`), progressDots(q.id)),
      questionCard(q, data, {onDone: () => { currentQ = null; if (store.quizComplete(quiz)) toast('挑战完成！'); render() }}))
  }

  function resultView() {
    const score = store.score(quiz)
    const max = quiz.rules.maxPoints
    const tasks = quiz.fieldTasks
    const picked = store.state.selectedTasks
    const review = quiz.questions.map((q) => {
      const st = statusOf(q.id)
      const correct = q.options.find((o) => o.id === q.answerId)
      return h('details', {class: 'card', style: {padding: '12px 14px'}},
        h('summary', {class: 'row', style: {cursor: 'pointer'}}, h('span', {class: `status ${st}`, style: {width: '30px', height: '30px'}}, st === 'correct' ? icon('check') : '—'),
          h('span', {class: 't', style: {flex: 1, minWidth: 0}}, h('b', {style: {display: 'block', fontSize: '15px'}}, q.prompt), h('span', {class: 'small muted'}, st === 'correct' ? '答对 +1' : `正确答案 ${q.answerId}：${correct.text}`)), icon('chevronDown')),
        h('p', {class: 'small', style: {marginTop: '8px'}}, q.explanation),
        q.knowledgeIds.length ? h('div', {class: 'row wrap', style: {marginTop: '6px'}}, h('span', {class: 'small muted'}, '回看知识点：'), ...q.knowledgeIds.map((kid) => h('a', {class: 'tag tag-red', href: '#/explore', style: {textDecoration: 'none'}}, data.knowledgeById[kid]?.title || kid))) : null)
    })
    const taskOpts = h('div', {class: 'task-pick'}, tasks.map((t) => {
      const on = picked.includes(t.id)
      return h('button', {class: `task-opt ${on ? 'picked' : ''}`, type: 'button', 'aria-pressed': on, onclick: () => { if (!toggleTask(t.id)) toast('最多选两项，先取消一项再选') }},
        h('span', {class: 'box'}, on ? icon('check') : null),
        h('span', {class: 't'}, h('b', {}, `${t.id} · ${data.stationById[t.stationId].name}`), h('span', {}, t.prompt)))
    }))
    return h('div', {},
      h('div', {class: 'card'},
        h('div', {class: 'result-score'}, h('div', {class: 'eyebrow'}, '研学挑战'), h('div', {class: 'big'}, score, h('small', {}, ` / ${max}`)),
          h('div', {class: 'result-stars'}, Array.from({length: max}, (_, i) => h('span', {class: i < score ? '' : 'off'}, icon('star')))),
          h('p', {class: 'muted'}, score === max ? '全部答对，眼力满分！' : score >= 3 ? '不错的观察力，到了现场再验证一下。' : '多看看知识卡，再试一次也可以。')),
        h('button', {class: 'btn btn-ghost btn-sm', type: 'button', style: {marginTop: '8px'}, onclick: reset}, icon('refresh'), '重新体验'),
      ),
      h('section', {class: 'section'}, h('h2', {class: 'section-title'}, '回看知识点'), h('div', {class: 'quiz-list'}, review)),
      h('section', {class: 'section'}, h('h2', {class: 'section-title'}, '选两项现场任务'), h('p', {class: 'small muted'}, '任务卡会列出全部五项，并标出你选的两项。'), taskOpts),
      h('div', {class: 'cta-bar'}, h('button', {class: 'btn btn-primary btn-block', type: 'button', onclick: () => { store.set({cardAt: store.state.cardAt || Date.now(), roofRevealed: true}); app.navigate('#/card') }}, icon('card'), picked.length === 2 ? '生成我的现场探索任务卡' : '生成任务卡（未选满两项也可以）')),
    )
  }

  async function reset() {
    if (await confirmDialog({title: '重新体验研学挑战？', message: '会清空 5 道题的作答记录、所选现场任务和任务卡。地图探索进度保留。', confirmText: '重新体验', danger: true})) {
      store.resetQuiz(); running = false; currentQ = null; render(); toast('已重置，可以重新挑战')
    }
  }

  render()
  return {destroy: unsub}
}
