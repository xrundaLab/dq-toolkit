// 学习进度：仅保存在本机 localStorage，不登录、不提交。
const KEY = 'gugong-study-v0.1'
export const STATION_ORDER = ['S01', 'S02', 'S03', 'S04', 'S05']

export function defaults() {
  return {
    version: 1,
    startedAt: null,
    roofGuess: null,
    roofGuessedAt: null,
    roofRevealed: false,
    reached: 'S01',
    visited: {},
    hotspotsRead: [],
    exploreRead: [],
    quiz: {},            // {Q01: {status:'correct'|'exhausted'|'skipped', attempts, choiceId}}
    selectedTasks: [],   // 现场任务，最多两项
    taskMarks: {},       // {T01: 'seen'|'unseen'}
    openAnswer: '',
    cardAt: null,
  }
}

function merge(base, saved) {
  if (!saved || typeof saved !== 'object') return base
  const out = {...base, ...saved}
  for (const k of ['visited', 'quiz', 'taskMarks']) out[k] = {...base[k], ...(saved[k] || {})}
  out.hotspotsRead = Array.isArray(saved.hotspotsRead) ? saved.hotspotsRead : []
  out.exploreRead = Array.isArray(saved.exploreRead) ? saved.exploreRead : []
  out.selectedTasks = Array.isArray(saved.selectedTasks) ? saved.selectedTasks.slice(0, 2) : []
  if (!STATION_ORDER.includes(out.reached)) out.reached = 'S01'
  return out
}

function load() {
  try {
    return merge(defaults(), JSON.parse(localStorage.getItem(KEY) || 'null'))
  } catch {
    return defaults()
  }
}

const listeners = new Set()
export const store = {
  state: load(),
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  set(patch) {
    Object.assign(store.state, patch)
    store.save()
  },
  update(fn) {
    fn(store.state)
    store.save()
  },
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(store.state))
    } catch {/* 隐私模式下忽略写入失败，课程仍可继续 */}
    listeners.forEach((fn) => fn(store.state))
  },
  reset() {
    store.state = defaults()
    store.save()
  },
  resetQuiz() {
    Object.assign(store.state, {quiz: {}, selectedTasks: [], taskMarks: {}, openAnswer: '', cardAt: null})
    store.save()
  },
  // ---- 派生状态 ----
  quizStatus(id) {
    return store.state.quiz[id]?.status || null
  },
  quizComplete(quizData) {
    return quizData.questions.every((q) => store.quizStatus(q.id))
  },
  score(quizData) {
    return quizData.questions.filter((q) => store.quizStatus(q.id) === 'correct').length
  },
  reachedIndex() {
    return STATION_ORDER.indexOf(store.state.reached)
  },
}

export function reachStation(id) {
  const i = STATION_ORDER.indexOf(id)
  if (i >= 0 && i > store.reachedIndex()) store.set({reached: id})
  if (!store.state.visited[id]) {
    store.state.visited[id] = true
    if (!store.state.startedAt) store.state.startedAt = Date.now()
    store.save()
  }
}

export function recordAnswer(id, status, attempts, choiceId) {
  store.state.quiz[id] = {status, attempts, choiceId}
  store.save()
}

export function markRead(id, list = 'hotspotsRead') {
  if (!store.state[list].includes(id)) {
    store.state[list].push(id)
    store.save()
  }
}

export function toggleTask(id) {
  const sel = store.state.selectedTasks
  if (sel.includes(id)) store.set({selectedTasks: sel.filter((t) => t !== id)})
  else if (sel.length < 2) store.set({selectedTasks: [...sel, id]})
  else return false
  return true
}
