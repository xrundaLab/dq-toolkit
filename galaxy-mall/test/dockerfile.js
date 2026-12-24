import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

test('生产镜像包含 server.js 的全部本地模块依赖', async () => {
  const [server, dockerfile] = await Promise.all([
    readFile(new URL('../server.js', import.meta.url), 'utf8'),
    readFile(new URL('../Dockerfile', import.meta.url), 'utf8'),
  ])
  const copyLine = dockerfile.split('\n').find(line => /^COPY .* \.\/$/.test(line)) || ''
  const modules = [...server.matchAll(/from ['"]\.\/([^'"]+\.js)['"]/g)].map(match => match[1])
  assert.ok(modules.length > 0, 'server.js must declare local module imports')
  for (const module of modules) assert.ok(copyLine.includes(` ${module} `), `Dockerfile must copy ${module}`)
})
