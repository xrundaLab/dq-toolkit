import test from 'node:test'
import assert from 'node:assert/strict'
import {request} from 'node:http'
import {readFile} from 'node:fs/promises'
import {startServer} from '../server.mjs'

async function withServer(fn) {
  const {server, port} = await startServer({port: 0, host: '127.0.0.1'})
  try { return await fn(`http://127.0.0.1:${port}`) } finally { server.close() }
}
// 不经过 URL 规范化的原始请求，用于验证目录穿越防护
function rawGet(port, rawPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request({host: '127.0.0.1', port, path: rawPath, method: 'GET', headers}, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks)}))
    })
    req.on('error', reject); req.end()
  })
}

test('GET /health 返回 {"ok":true,"ready":true}', () => withServer(async (base) => {
  const res = await fetch(base + '/health')
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), {ok: true, ready: true})
}))

test('根路径与无扩展名路径都返回 index.html', () => withServer(async (base) => {
  for (const path of ['/', '/hall', '/map']) {
    const res = await fetch(base + path)
    assert.equal(res.status, 200, path)
    assert.match(res.headers.get('content-type'), /text\/html/)
    assert.match(await res.text(), /故宫小小探索家/)
  }
}))

test('静态资源带正确 MIME，文本资源支持 gzip', () => withServer(async (base) => {
  const js = await fetch(base + '/js/journey/main.js')
  assert.match(js.headers.get('content-type'), /javascript/)
  // fetch 会自动解压，这里用原始请求比较压缩前后字节
  const port = +new URL(base).port
  const plain = await rawGet(port, '/vendor/three/three.core.js')
  const gz = await rawGet(port, '/vendor/three/three.core.js', {'accept-encoding': 'gzip'})
  assert.equal(gz.headers['content-encoding'], 'gzip')
  assert.ok(gz.body.length < plain.body.length / 3, `gzip 后 ${gz.body.length} 应显著小于原始 ${plain.body.length}`)
  const img = await fetch(base + '/assets/img/taihedian-front.jpg')
  assert.equal(img.headers.get('content-type'), 'image/jpeg')
  assert.equal(img.headers.get('cache-control'), 'no-cache')
  assert.ok(img.headers.get('etag'), '应返回 ETag 供协商缓存')
  const again = await fetch(base + '/assets/img/taihedian-front.jpg', {headers: {'if-none-match': img.headers.get('etag')}})
  assert.equal(again.status, 304)
}))

test('目录穿越请求被拒绝，缺失文件返回 404', () => withServer(async (base) => {
  const port = +new URL(base).port
  const trav = await rawGet(port, '/..%2f..%2fREADME.md')
  assert.equal(trav.status, 403)
  const trav2 = await rawGet(port, '/%2e%2e%2f%2e%2e%2fpackage.json')
  assert.equal(trav2.status, 403)
  const missing = await fetch(base + '/nope.js')
  assert.equal(missing.status, 404)
}))

test('Dockerfile 复制了运行所需的全部文件与目录，并以非 root 用户监听 3000', async () => {
  const dockerfile = await readFile(new URL('../Dockerfile', import.meta.url), 'utf8')
  for (const item of ['server.mjs', 'index.html', 'css', 'data', 'js', 'assets', 'vendor']) assert.ok(dockerfile.includes(item), `Dockerfile 缺少 ${item}`)
  assert.match(dockerfile, /FROM node:24/)
  assert.match(dockerfile, /EXPOSE 3000/)
  assert.match(dockerfile, /USER node/)
  assert.match(dockerfile, /\/health/)
  const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8')
  assert.match(server, /HOST \|\| '0\.0\.0\.0'/)
  assert.match(server, /PORT \|\| 3000/)
})

test('数据文件为合法 JSON，题目计分规则与资料包一致', async () => {
  const quiz = JSON.parse(await readFile(new URL('../data/quiz.json', import.meta.url), 'utf8'))
  assert.equal(quiz.questions.length, 5)
  assert.deepEqual(quiz.rules, {maxAttempts: 2, showHintAfterWrong: 1, showExplanationOnCorrectOrExhausted: true, allowSkip: true, pointsPerCorrect: 1, maxPoints: 5})
  for (const q of quiz.questions) assert.ok(q.options.some((o) => o.id === q.answerId), q.id)
  for (const f of ['course', 'stations', 'knowledge']) JSON.parse(await readFile(new URL(`../data/${f}.json`, import.meta.url), 'utf8'))
})
