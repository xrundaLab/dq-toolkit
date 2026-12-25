// 故宫数字研学游前课 · 零依赖静态资源服务
// 对齐 galaxy-mall 约定：HOST=0.0.0.0 PORT=3000，GET /health 返回 {ok:true,ready:true}。
import {createServer} from 'node:http'
import {createReadStream, statSync} from 'node:fs'
import {extname, resolve, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createGzip} from 'node:zlib'
import {pipeline} from 'node:stream'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)))
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
}
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt'])

function send(res, status, body, headers = {}) {
  res.writeHead(status, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers})
  res.end(body)
}

export function isHealthy() {
  // 静态站点的“就绪”只取决于入口文件是否随镜像分发。
  try {
    return statSync(resolve(ROOT, 'index.html')).isFile()
  } catch {
    return false
  }
}

export function createApp() {
  return createServer((req, res) => {
    if (req.method === 'HEAD' || req.method === 'GET') {
      const url = new URL(req.url || '/', 'http://localhost')
      const pathname = decodeURIComponent(url.pathname)
      if (pathname === '/health') {
        const ready = isHealthy()
        return send(res, ready ? 200 : 503, JSON.stringify({ok: ready, ready}))
      }
      if (pathname === '/favicon.ico') return send(res, 204, '')

      // 目录穿越防护：解析后的绝对路径必须仍位于项目根目录内。
      let target = resolve(ROOT, '.' + pathname)
      if (target !== ROOT && !target.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) {
        return send(res, 403, JSON.stringify({error: 'forbidden'}))
      }
      let stat
      try {
        stat = statSync(target)
        if (stat.isDirectory()) {
          target = resolve(target, 'index.html')
          stat = statSync(target)
        }
      } catch {
        // 无扩展名路径回退到 index.html（兼容直接访问 /map、/hall 等路径）。
        if (!extname(pathname)) {
          target = resolve(ROOT, 'index.html')
          try {
            stat = statSync(target)
          } catch {
            return send(res, 404, JSON.stringify({error: 'not found'}))
          }
        } else {
          return send(res, 404, JSON.stringify({error: 'not found'}))
        }
      }
      if (!stat.isFile()) return send(res, 404, JSON.stringify({error: 'not found'}))

      const ext = extname(target).toLowerCase()
      const useGzip = COMPRESSIBLE.has(ext) && stat.size > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
      // 协商缓存：文件一更新浏览器立刻拿到新版本（Demo 迭代期间避免旧 JS/CSS 卡住新页面）
      const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}${useGzip ? '-gz' : ''}"`
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, {'etag': etag, 'cache-control': 'no-cache', vary: 'Accept-Encoding'})
        return res.end()
      }
      const headers = {
        'content-type': MIME[ext] || 'application/octet-stream',
        'cache-control': 'no-cache',
        'etag': etag,
        'x-content-type-options': 'nosniff',
      }
      if (useGzip) {
        headers['content-encoding'] = 'gzip'
        headers.vary = 'Accept-Encoding'
      } else {
        headers['content-length'] = stat.size
      }
      res.writeHead(200, headers)
      if (req.method === 'HEAD') return res.end()
      if (useGzip) {
        pipeline(createReadStream(target), createGzip(), res, () => res.destroy())
      } else {
        createReadStream(target).on('error', () => res.destroy()).pipe(res)
      }
      return undefined
    }
    return send(res, 405, JSON.stringify({error: 'method not allowed'}))
  })
}

export function startServer({port = +(process.env.PORT || 3000), host = process.env.HOST || '0.0.0.0'} = {}) {
  const server = createApp()
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(port, host, () => resolvePromise({server, port: server.address().port, host}))
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {port, host} = await startServer()
  const shown = host === '0.0.0.0' ? 'localhost' : host
  console.log(`故宫数字研学 · http://${shown}:${port}`)
}
