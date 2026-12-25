// 正式计分题（Q01–Q05）：选择后立即反馈；首错读 hint，再错或答对读 explanation；可跳过；每题最多一分。
import {h, icon} from '../ui.js'
import {store, recordAnswer} from '../store.js'

export function questionCard(q, data, {onDone} = {}) {
  const rules = data.quiz.rules
  const station = data.stationById[q.stationId]
  const saved = store.state.quiz[q.id]
  let attempts = saved?.attempts || 0
  let status = saved?.status || null
  let lastChoice = saved?.choiceId || null

  const root = h('div', {class: 'qcard', dataset: {qid: q.id}})
  const render = () => {
    const finished = !!status
    const options = q.options.map((o) => {
      const isAnswer = o.id === q.answerId
      const cls = finished && isAnswer ? 'correct' : finished && status === 'exhausted' && o.id === lastChoice ? 'wrong' : finished && status === 'skipped' && isAnswer ? 'correct' : finished ? 'dim' : ''
      return h('button', {class: `q-option ${cls}`, type: 'button', disabled: finished, 'data-choice': o.id, onclick: () => choose(o.id)},
        h('span', {class: 'k'}, o.id), h('span', {}, o.text))
    })
    let feedback = null
    if (status === 'correct') feedback = h('div', {class: 'q-feedback explain'}, icon('check'), h('div', {}, h('b', {}, '答对了！'), q.explanation))
    else if (status === 'exhausted') feedback = h('div', {class: 'q-feedback explain'}, icon('info'), h('div', {}, h('b', {}, `正确答案是 ${q.answerId}。`), q.explanation))
    else if (status === 'skipped') feedback = h('div', {class: 'q-feedback hint'}, icon('info'), h('div', {}, h('b', {}, '已跳过，这一题得 0 分，可以继续。'), h('details', {style: {marginTop: '6px'}}, h('summary', {}, '查看解析'), q.explanation)))
    else if (attempts > 0) feedback = h('div', {class: 'q-feedback hint'}, icon('info'), h('div', {}, h('b', {}, '再试一次。', `（还有 ${rules.maxAttempts - attempts} 次机会）`), q.hint))
    const actions = h('div', {class: 'q-actions'},
      finished ? h('span', {class: 'small muted'}, status === 'correct' ? '+1 分' : '+0 分') : h('button', {class: 'link-btn', type: 'button', onclick: skip}, '跳过这题', icon('arrowRight')),
      finished ? h('button', {class: 'btn btn-primary', type: 'button', onclick: () => onDone?.(status)}, '继续', icon('arrowRight')) : null)
    root.replaceChildren(
      h('div', {class: 'quiz-head'}, h('span', {class: 'q-station'}, `${q.stationId} · ${station?.name || ''} · ${q.id}`), attempts > 0 && !finished ? h('span', {class: 'tag tag-gold'}, `第 ${attempts + 1} 次作答`) : null),
      h('h3', {class: 'q-prompt'}, q.prompt),
      h('div', {class: 'q-options'}, options),
      feedback,
      actions,
      finished ? h('div', {class: 'sources'}, h('span', {class: 'small muted'}, '依据：'), q.sourceUrls.map((u, i) => [i ? ' · ' : null, h('a', {class: 'small', href: u, target: '_blank', rel: 'noopener noreferrer'}, `来源${i + 1}`)])) : null,
    )
  }
  function choose(id) {
    if (status) return
    attempts += 1
    lastChoice = id
    if (id === q.answerId) {
      status = 'correct'
      recordAnswer(q.id, status, attempts, id)
    } else if (attempts >= rules.maxAttempts) {
      status = 'exhausted'
      recordAnswer(q.id, status, attempts, id)
    } else {
      store.state.quiz[q.id] = {status: null, attempts, choiceId: id}
      store.save()
    }
    render()
  }
  function skip() {
    if (status) return
    status = 'skipped'
    recordAnswer(q.id, status, attempts, null)
    render()
  }
  render()
  return root
}
