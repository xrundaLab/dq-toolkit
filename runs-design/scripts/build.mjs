import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { Marked } from 'marked';
import { pages, demos } from '../site/catalog.mjs';

process.env.NODE_ENV = 'production';

const output = 'docs/index.html';
const read = name => readFile(name, 'utf8');
const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const inlineScript = text => text.replace(/<\/script/gi, match => '<\\/' + match.slice(2));
const temp = await mkdtemp(join(process.cwd(), 'dist-build-'));
try {
  const options = { bundle: true, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning' };
  const serverFile = join(temp, 'render.cjs');
  await build({ ...options, entryPoints: ['site/render.jsx'], platform: 'node', packages: 'external', outfile: serverFile });
  const { renderPreviews, getProTokens } = (await import(pathToFileURL(serverFile))).default;
  const proFile = join(temp, 'pro.json');
  await writeFile(proFile, JSON.stringify({ ant: getProTokens(false), productivity: getProTokens(true) }));
  const result = spawnSync(process.execPath, ['scripts/theme-snapshot.mjs', proFile, 'effective-theme.json'], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error('Effective theme generation failed');

  const snapshot = JSON.parse(await read('effective-theme.json'));
  const source = JSON.parse(await read('tokens.json'));
  const app = await build({
    ...options, entryPoints: ['site/client.jsx'], platform: 'browser', format: 'iife',
    minify: true, legalComments: 'inline', target: ['es2020'], write: false,
  });
  const appScript = app.outputFiles[0].text;
  const { styles, previews } = renderPreviews(['foundation', ...demos.map(demo => demo.id)]);
  const pageByFilename = Object.fromEntries(pages.filter(page => page[2]).map(([id, , file]) => [file, id]));
  pageByFilename['effective-theme.json'] = 'tokens';
  const repository = 'https://github.com/xrundaLab/dq-toolkit/tree/main/runs-design';
  const shellScript = await read('site/shell.js');
  const css = await read('site/shell.css');
  const logo = Buffer.from(await read('site/logo.svg')).toString('base64');

  function markdown(raw, sourceFile) {
    return new Marked({
      renderer: {
        heading(token) {
          const title = this.parser.parseInline(token.tokens);
          return `<h${token.depth}${token.depth === 1 ? ' tabindex="-1"' : ''}>${title}</h${token.depth}>`;
        },
        table(token) {
          return `<div class="rd-table-scroll">${this.parser.renderer.constructor.prototype.table.call(this, token)}</div>`;
        },
        link(token) {
          const value = token.href;
          const local = !/^[a-z]+:|^#|^\//i.test(value);
          const path = local ? posix.normalize(posix.join(posix.dirname(sourceFile), value)) : value;
          const target = path === 'docs/index.html' ? '#overview' : path === 'docs/static.html' ? './static.html' : pageByFilename[path] ? `#${pageByFilename[path]}` : `${repository}/${path}`;
          const href = local ? target : value;
          return `<a href="${escape(href)}">${this.parser.parseInline(token.tokens)}</a>`;
        },
      },
    }).parse(raw);
  }

  function tokenRows(defaults, candidate, prefix = '') {
    return Object.entries(candidate || {}).flatMap(([key, entry]) => {
      const id = prefix ? `${prefix}.${key}` : key;
      return Object.hasOwn(entry, 'origin')
        ? [`<tr><th scope="row">${escape(id)}</th><td>${escape(defaults?.[key]?.value ?? '—')}</td><td>${escape(entry.value)}</td><td>${entry.origin}</td></tr>`]
        : tokenRows(defaults?.[key], entry, id);
    });
  }
  const comparison = (title, defaults, candidate) => `<details><summary>${escape(title)}</summary>
    <div class="rd-table-scroll"><table class="rd-token-table"><thead><tr><th>Token</th><th>Ant Default</th><th>RunS Productivity</th><th>来源</th></tr></thead>
    <tbody>${tokenRows(defaults, candidate).join('')}</tbody></table></div></details>`;

  const tokenBody = `<p>有效快照由锁定上游算法、组件样式工厂与 Pro Provider 生成。未覆盖的同值为上游继承，算法变化标记 derived，显式输入标记 RunS override。</p>
    ${Object.keys(snapshot.productivity.global).map(lib => comparison(`${lib} 全局 Token`, snapshot.ant.global[lib], snapshot.productivity.global[lib])).join('')}
    ${Object.keys(snapshot.productivity.components).map(lib => comparison(`${lib} 组件 Token`, snapshot.ant.components[lib], snapshot.productivity.components[lib])).join('')}
    ${comparison('Pro Provider 有效 Token', snapshot.ant.proProvider, snapshot.productivity.proProvider)}
    <details><summary>RunS 权威主题配置 · tokens.json</summary><pre><code>${escape(await read('tokens.json'))}</code></pre></details>`;

  const sections = await Promise.all(pages.map(async ([id, title, filename]) => {
    let body = filename?.endsWith('.md') ? markdown(await read(filename), filename) : `<h1 tabindex="-1">${title}</h1>`;
    if (id === 'overview') body += '<nav class="rd-jumps" aria-label="快速开始"><a href="#foundation">比较视觉基础</a><a href="#general">查看组件</a><a href="#task">体验 AI 任务</a><a href="#agents">Agent 接入</a></nav>';
    if (id === 'foundation') body += `<div class="rd-stage rd-example" data-preview="foundation">${previews.foundation}</div>`;
    if (id === 'tokens') body += tokenBody;
    for (const demo of demos.filter(entry => entry.page === id)) {
      body += `<section class="rd-example" id="example-${demo.id}" data-demo="${demo.id}">
        <div class="rd-info"><h2>${escape(demo.title)}</h2><p>${escape(demo.rule)}</p>
        <p>${demo.links.map(link => `<a href="${escape(link)}">${escape(new URL(link).pathname.split('/').filter(Boolean).at(-1))} ↗</a>`).join(' · ')}</p>
        <details><summary>相关 Token</summary><div class="rd-token-list">${demo.tokens.map(key => `<code>${key} · ${escape(snapshot.ant.global.antd[key].value)} → ${escape(snapshot.productivity.global.antd[key].value)}</code>`).join('')}</div>
        <a href="#tokens">查看完整组件和全局参数</a></details>
        <details><summary>示例源码 · ${demo.source}.jsx</summary><pre><code>${escape(await read(`site/demos/${demo.source}.jsx`))}</code></pre></details></div>
        <div class="rd-stage" data-preview="${demo.id}">${previews[demo.id]}</div></section>`;
    }
    return `<article class="rd-section" id="${id}" data-page="${id}">${body}</article>`;
  }));

  const t = source.antdTheme.token;
  const variables = `#runs-design{--rd-brand:${source.brand.purple};--rd-primary:${t.colorPrimary};--rd-focus:${t.colorPrimary};--rd-selected:${t.colorPrimaryBg};--rd-text:${t.colorText};--rd-muted:${t.colorTextSecondary};--rd-page:${t.colorBgLayout};--rd-surface:${t.colorBgContainer};--rd-line:${t.colorSplit};--rd-border:${t.colorBorder}}`;
  const nav = pages.map(([id, title]) => `<a href="#${id}" data-nav="${id}">${title}</a>`).join('');
  const script = code => `<script>${inlineScript(code)}</script>`;
  function document(mode) {
    const staticOnly = mode === 'static';
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>润思设计体系 · xRunS Design v${source.version}</title>${styles}${mode === 'split' ? '<link rel="stylesheet" href="./site.css">' : `<style>${variables}\n${css}</style>`}</head><body>
      <div id="runs-design"><header class="rd-top"><a class="rd-brand" href="${mode === 'split' ? '/' : '#overview'}"><img class="rd-brand-logo" alt="润思 xRunS" src="data:image/svg+xml;base64,${logo}"> <span>设计体系</span></a>
      <span class="rd-version">v${source.version} · DRAFT_FOR_VALIDATION</span>

      </header><div class="rd-layout"><aside class="rd-sidebar">${staticOnly ? '' : '<input class="rd-search" id="rd-search" type="search" placeholder="搜索章节或 Token" aria-label="搜索规范" disabled><div class="rd-status" id="rd-search-status" aria-live="polite"></div>'}
      <nav class="rd-nav" aria-label="规范章节">${nav}</nav></aside>
      <main class="rd-main"><p class="rd-theme-note">${staticOnly ? '静态版 · 从真实组件预渲染 Productivity 初始状态。可浏览全部说明、源码和双主题参数。' : '示例使用模拟数据和润思生产力主题。'} </p>
      ${sections.join('\n')}<footer class="rd-footer">Markdown、JSON 与实际组件源码自动生成 · v${source.version} 候选</footer></main></div></div>
      ${mode === 'split' ? '<script defer src="./site.js"></script>' : staticOnly ? '' : script(shellScript + '\n' + appScript)}
      </body></html>\n`;
  }
  await mkdir('docs', { recursive: true });
  await mkdir('dist', { recursive: true });
  await Promise.all([
    writeFile(output, document('inline')),
    writeFile('docs/static.html', document('static')),
    writeFile('dist/index.html', document('split')),
    writeFile('dist/static.html', document('static')),
    writeFile('dist/site.js', shellScript + '\n' + appScript),
    writeFile('dist/site.css', variables + '\n' + css),
  ]);
  for (const filename of [output, 'docs/static.html', 'dist/site.js']) {
    console.log(`${filename}: ${(await readFile(filename)).byteLength.toLocaleString('en')} bytes`);
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
