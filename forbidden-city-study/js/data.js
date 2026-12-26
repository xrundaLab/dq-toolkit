// 本地静态 JSON 数据加载（第一版不依赖后台）
let cache = null

export async function loadData() {
  if (cache) return cache
  const files = ['course', 'stations', 'knowledge', 'quiz']
  const entries = await Promise.all(files.map(async (f) => {
    const res = await fetch(`./data/${f}.json`, {cache: 'no-cache'})
    if (!res.ok) throw new Error(`加载 data/${f}.json 失败：${res.status}`)
    return [f, await res.json()]
  }))
  cache = Object.fromEntries(entries)
  cache.knowledgeById = Object.fromEntries(cache.knowledge.items.map((k) => [k.id, k]))
  cache.stationById = Object.fromEntries(cache.stations.stations.map((s) => [s.id, s]))
  cache.quizById = Object.fromEntries(cache.quiz.questions.map((q) => [q.id, q]))
  cache.fieldTaskById = Object.fromEntries(cache.quiz.fieldTasks.map((t) => [t.id, t]))
  return cache
}
