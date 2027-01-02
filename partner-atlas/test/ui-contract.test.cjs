const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

const html = readFileSync(join(__dirname, '../public/index.html'), 'utf8')
const css = html.split('<style>')[1].split('</style>')[0]
const server = readFileSync(join(__dirname, '../server.mjs'), 'utf8')
const client = readFileSync(join(__dirname, '../harness-plugin/client.js'), 'utf8')
const plugin = JSON.parse(readFileSync(join(__dirname, '../harness-plugin/package.json'), 'utf8'))

test('home task cards bind the real task and business context fields', () => {
  for (const field of ['t.title', 't.customer_name', 't.opportunity_title', 't.project_title', 't.due_at', 't.status', 't.id']) {
    assert.ok(html.includes(field), `task card should map ${field}`)
  }
  assert.match(html, /function taskTarget\(t\).*?查看项目.*?查看商机.*?查看伙伴/s)
  assert.match(html, /记录结果/)
  assert.match(html, /写入关联业务 Timeline/)
  assert.match(html, /onclick="actionCenter\(\)">查看全部/)
  assert.match(html, /function actionCenter\(\)/)
})

test('business detail pages foreground next steps and show linked project and timeline', () => {
  assert.match(html, /经营下一步/)
  assert.match(html, /商机推进/)
  assert.match(html, /项目交付/)
  assert.match(html, /经营 Timeline/)
  assert.match(html, /c\.projects\|\|\[\]/)
  assert.match(html, /来源商机与商务状态/)
})

test('overview uses independent columns and layout rules prevent stretch and long-text overflow', () => {
  assert.match(html, /class="overview-columns"/)
  assert.match(css, /\.overview-columns\{[^}]*align-items:start/)
  assert.match(css, /\.detail-layout\{[^}]*align-items:start/)
  assert.match(css, /overflow-wrap:anywhere/)
  assert.match(css, /@media\(max-width:900px\)/)
  assert.match(css, /@media\(max-width:600px\)/)
  assert.match(html, /<details class="metric-definition">/)
})


test('release versions match and account/auth controls live behind Settings', () => {
  const pageVersion = html.match(/name="partner-atlas-version" content="([^"]+)"/)?.[1]
  const serviceVersion = server.match(/const APP_VERSION = '([^']+)'/)?.[1]
  assert.equal(pageVersion, plugin.version)
  assert.equal(serviceVersion, plugin.version)
  assert.match(server, /path === '\/api\/version'/)
  assert.match(html, /async function settings\(\)/)
  assert.match(html, /id="loginName"/)
  assert.match(html, /route\('settings'\)/)
  assert.doesNotMatch(html.slice(html.indexOf('<header>'), html.indexOf('</header>')), /账户与设置|当前账号|已连接|撤销连接/)
  assert.doesNotMatch(client, /settingsOpen && h\('section'/)
  assert.match(client, /partner-atlas:harness-auth-command/)
  assert.match(client, /partner-atlas:harness-auth-ready/)
  assert.match(html, /id="harnessAuthControls"/)
  assert.match(html, /renderHarnessAuthState/)
  assert.match(html, /harnessAuthCommand\('refresh'\)/)
  assert.match(html, /partner-atlas:harness-auth-ready/)
  assert.match(client, /event\.data\.path === '\/app\/settings'/)
})

test('internal trial account and container contracts stay scoped', () => {
  assert.match(server, /path==='\/api\/admin\/users'/)
  assert.match(server, /if\(!actor\.is_admin\)/)
  assert.match(server, /must_change_password/)
  assert.match(server, /ATLAS_HOST\|\|'127\.0\.0\.1'/)
  assert.match(html, /id="loginName" autocomplete="username"/)
  assert.match(html, /createTeamAccount\(\)/)
  assert.doesNotMatch(html, /option value="a"|option value="b"|option value="c"/)
  const dockerfile = readFileSync(join(__dirname, '../Dockerfile'), 'utf8')
  assert.match(dockerfile, /node:24-bookworm-slim/)
  assert.match(dockerfile, /ATLAS_HOST=0\.0\.0\.0/)
  assert.match(dockerfile, /ATLAS_DB=\/data\/partner-atlas\.sqlite/)
  assert.match(dockerfile, /\/api\/health/)
})

test('overview layout and filters keep actions horizontal and data-backed', () => {
  assert.match(css, /\.activity-row>\.click\{[^}]*white-space:nowrap/)
  assert.match(css, /\.pie\{[^}]*minmax\(0,1fr\)/)
  assert.match(css, /\.legend\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
  assert.match(html, /owner_name/)
  assert.match(html, /relationship_status/)
  assert.match(html, /partnerFilter/)
  assert.match(html, /全部负责人/)
  assert.match(html, /全部关联伙伴/)
  assert.match(html, /function resetFilters\(type\)/)
  assert.match(html, /x\.task_title\|\|x\.summary\|\|x\.customer_name/)
})
