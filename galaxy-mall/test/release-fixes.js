import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const webBytes = name => readFile(new URL(`../web/${name}`, import.meta.url))
const web = async name => (await webBytes(name)).toString()

// V052-P2-02：非 bundled 模式按 assets-loader.js 的 pin 校验静态资源；pin 与 web/ 实际文件不一致会卡在「开街准备」页。
test('assets-loader.js 的静态资源 pin 与 web/ 实际文件一致', async () => {
  const loader = await readFile(new URL('../assets-loader.js', import.meta.url), 'utf8')
  const pins = [...loader.matchAll(/\["([^"]+)", "([0-9a-f]{64})", (\d+)\]/g)]
  assert.ok(pins.length >= 30, 'pin 清单数量异常')
  for (const [, name, sha, size] of pins) {
    const bytes = await webBytes(name)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha, `${name} 的 SHA-256 pin 过期`)
    assert.equal(bytes.length, Number(size), `${name} 的文件长度 pin 过期`)
  }
})

// V052-P1-01：act() 的 creator-* 分支依赖 readCreatorEditor()；PR #36 导出补丁时该函数丢失，页面只报 "readCreatorEditor is not defined"。
test('身份证编辑分支调用的 readCreatorEditor 已定义并读取全部编辑字段', async () => {
  const app = await web('app.js')
  assert.match(app, /\nfunction readCreatorEditor\(\)\{/, '必须定义 readCreatorEditor()')
  const body = app.slice(app.indexOf('function readCreatorEditor(){'), app.indexOf('function admin(){'))
  for (const field of ['data-creator-bio', 'data-creator-public', 'creatorName', 'creatorUrl', 'creatorLinkPublic']) {
    assert.ok(body.includes(field), `readCreatorEditor 必须读取 ${field}`)
  }
  assert.ok(body.includes('creatorEditing'), 'readCreatorEditor 必须写入编辑工作副本 creatorEditing')
  // 所有调用点都能解析到定义
  const calls = [...app.matchAll(/readCreatorEditor\(\)/g)].length
  assert.ok(calls >= 4, '保存/新增/删除/排序分支应调用 readCreatorEditor()')
})

// V052-P1-02：submitForm 中通用产品反馈与项目体验反馈共用 case 'feedback'，通用分支先命中导致项目反馈永远收不到 category。
test('submitForm 区分通用产品反馈与项目体验反馈', async () => {
  const app = await web('app.js')
  const sw = app.slice(app.indexOf('async function submitForm(f,a){'), app.indexOf('async function safe(fn){'))
  const generic = sw.indexOf("case 'feedback':if(!j){")
  assert.ok(generic > 0, '通用反馈分支必须仅在无项目 id（!j）时处理')
  assert.ok(sw.slice(0, generic).includes("const [op,j]=f.dataset.form.split(':')"), '必须以 data-form 的 id 区分两类反馈')
  const project = sw.indexOf("case 'feedback':return onProject(op,a)")
  assert.ok(project > generic, '项目体验反馈（feedback:<pid>）必须有独立分支并进入 onProject')
  // 通用分支仍带 category，服务端校验不放宽
  assert.ok(sw.slice(generic, project).includes("category:a.category"), '通用反馈必须提交 category')
})

// V052-P2-01：游客态 bio 入口曾被重定向回店铺页；放行后 profile() 对非本人只渲染公开资料且不含账户操作。
test('游客可通过 bio:<id> 打开公开居民身份证且不渲染账户操作', async () => {
  const app = await web('app.js')
  const guest = app.match(/if\(guestMode&&a==='bio'\)\{[^\n]*\n/)
  assert.ok(guest, '缺少游客态 bio 分支')
  assert.ok(!guest[0].includes("location.hash='#live/shop/'"), '游客 bio 不应再重定向到店铺页')
  assert.ok(guest[0].includes('profile(u,true)'), '游客应以只读方式打开身份证')
  const profileFn = app.slice(app.indexOf('function profile(u,guest=false,editing=false){'), app.indexOf('function readCreatorEditor(){'))
  assert.ok(profileFn.includes("links=(own?d.links:d.public?d.links.filter(v=>v.public):[])"), '游客只能看到整体公开且单条公开的链接')
  assert.ok(profileFn.includes("const account=(own?"), '账户操作仅本人视角渲染')
})

test('Toast enters the native dialog top layer while it is open and returns to the document after close', async () => {
  const app = await web('app.js')
  const source = app.slice(app.indexOf('function toast(t){'), app.indexOf('function modal('))
  assert.match(source, /if\(box\.open&&!box\.contains\(n\)\)box\.append\(n\)/)
  assert.match(source, /else if\(!box\.open&&n\.parentElement!==document\.body\)document\.body\.append\(n\)/)
  assert.match(source, /n\.className='show'/)
  assert.match(source, /setTimeout\(\(\)=>n\.className='',3300\)/)
  assert.match(await web('index.html'), /<dialog id="box"[^>]*><\/dialog><div role="status" id="note"><\/div>/)
  assert.match(await web('ui.css'), /#note\{position:fixed;z-index:30/)
})
