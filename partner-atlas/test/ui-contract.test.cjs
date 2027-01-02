const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

const html = readFileSync(join(__dirname, '../public/index.html'), 'utf8')
const css = html.split('<style>')[1].split('</style>')[0]

test('home task cards bind the real task and business context fields', () => {
  for (const field of ['t.title', 't.customer_name', 't.opportunity_title', 't.project_title', 't.due_at', 't.status', 't.id']) {
    assert.ok(html.includes(field), `task card should map ${field}`)
  }
  assert.match(html, /function taskTarget\(t\).*?查看项目.*?查看商机.*?查看伙伴/s)
  assert.match(html, /记录结果/)
  assert.match(html, /写入关联业务 Timeline/)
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
