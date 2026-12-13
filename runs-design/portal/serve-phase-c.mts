import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [webRoot, proSource, portText = '18743'] = process.argv.slice(2);
const fileRequire = createRequire(join(resolve(proSource),'package.json'));
const express = fileRequire('express') as typeof import('express');
const app = express();
const router = express.Router();
process.env.ANT_DESIGN_PRO_ONLY_DO_NOT_USE_IN_YOUR_PRODUCTION = 'site';
router.use(express.json({ limit: '512kb' }));
const mockRoot = join(proSource, 'mock');
const pageRoot = join(proSource, 'src/pages');
const mockFiles = [
  ...readdirSync(mockRoot).filter(file => file.endsWith('.ts') && file !== 'utils.ts').map(file => join(mockRoot, file)),
  ...readdirSync(pageRoot, {recursive:true}).filter(file=>file.endsWith('/_mock.ts')).map(file=>join(pageRoot,file)),
].sort();
const registered = new Set<string>();
for (const file of mockFiles) {
  let entries = (await import(pathToFileURL(file).href)).default;
  if (entries?.default) entries = entries.default;
  for (const [key, handler] of Object.entries(entries || {})) {
    const match = /^(?:(GET|POST|PUT|PATCH|DELETE)\s+)?(\/api\/\S+)$/i.exec(key.trim());
    if (!match) continue;
    const method = (match[1] || 'GET').toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
    const path = match[2];
    const name = method + ' ' + path;
    if (registered.has(name)) continue;
    registered.add(name);
    router[method](path, (req, res, next) => {
      if (typeof handler !== 'function') return res.json(handler);
      return Promise.resolve().then(() => handler(req,res,next)).catch(next);
    });
  }
}
router.post('/api/chat-preview', (_req,res) => {
  res.type('text/event-stream');
  for (const content of ['这是润思本地预览。','当前回答由固定样例生成。']) {
    res.write('data: '+JSON.stringify({id:'runs-demo',object:'chat.completion.chunk',choices:[{index:0,delta:{role:'assistant',content},finish_reason:null}]})+'\n\n');
  }
  res.end('data: [DONE]\n\n');
});
app.use('/pro-patterns', router);
// Mobile's official Dumi build emits dot-prefixed JS and CSS chunk names.
app.get(/^\/mobile\/\.dumi__[\w.~@-]+\.(?:js|css)$/, (req, res) => {
  res.sendFile(req.path.slice(1), { root: resolve(webRoot), dotfiles: 'allow' });
});
// Brand full documentation pages at the gateway without editing generated bundles or Demo frames.
app.use(async (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  let path: string;
  try {
    path = decodeURIComponent(req.path);
  } catch {
    return next();
  }
  const section = /^\/(antd|x|mobile|pro-components|pro-patterns)(?:\/|$)/.exec(path)?.[1];
  if (!section || /(?:^|\/)(?:\.{1,2}|~demos?|_demos)(?:\/|$)|[\\\0]/.test(path)) return next();
  const candidates = path.endsWith('/') ? [path + 'index.html']
    : path.endsWith('.html') ? [path]
    : /\.[a-z0-9]+$/i.test(path) ? [] : [path + '.html', path + '/index.html'];
  for (const candidate of candidates) {
    let html: string;
    try {
      html = await readFile(resolve(webRoot, '.' + candidate), 'utf8');
    } catch (error) {
      if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) continue;
      return next(error);
    }
    const assets = '<link rel="stylesheet" href="/assets/mirror-shell.css"><script src="/assets/mirror-shell.js" defer></script>';
    return res.type('html').send(html.replace(/<\/head>/i, assets + '</head>'));
  }
  next();
});
app.use(express.static(resolve(webRoot), { extensions: ['html'], index:'index.html' }));
app.listen(Number(portText), '127.0.0.1', () => console.log('润思 / xRunS Design http://127.0.0.1:'+portText+' · '+registered.size+' upstream Mock routes'));
