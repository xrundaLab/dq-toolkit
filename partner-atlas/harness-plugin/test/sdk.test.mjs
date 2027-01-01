import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { applyPartnerAtlas } from '../runtime.mjs'

// Desktop: ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --test test/sdk.test.mjs
const install = process.env.DSH_INSTALL_DIR
const desktop = install?.includes('app.asar')
const skip = !install || (desktop && !process.versions.electron) ? 'Use the installed DSH runtime' : false
const sdk = name => createRequire(`${install}/package.json`)(`@deepseek-ai/${name}`)

test('installed defineTool accepts the complete Atlas tool set', { skip }, () => {
  const { defineTool } = sdk('dsh-tools')
  const names = new Set()
  applyPartnerAtlas({ connection: { rpc: { handle() {} } }, effect() {},
    tools: { register(tool) { names.add(tool.name) } } }, {}, { defineTool })
  assert.equal(names.size, 11)
  assert.ok(names.has('atlas_read_followup_draft'))
})

test('Cordis disposal and reactivation isolate the conversation dependency from the panel', { skip }, async () => {
  const { Context } = sdk('cordis')
  const root = new Context()
  const registrations = new Set()
  function record(key) { registrations.add(key) }
  const settle = () => new Promise(resolve => setImmediate(resolve))
  let plugin
  const loader = { load(module) { plugin = module.factory(() => ({})) } }
  runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), { window: { __ModuleLoader__: loader } })
  for (const name of ['connection', 'layout', 'locale']) root.provide(name, {})
  root.provide('slots', { inject: (_, cb) => cb(), register: ({ name }) => record(name) })
  const fiber = root.plugin(plugin)
  await settle()
  assert.deepEqual([...registrations].sort(), ['main', 'sidebar.panellist'])
  const conversation = { events: { register(d) { record(d.kind) } } }
  let remove = root.provide('uiConversation', conversation)
  await settle()
  assert.ok(registrations.has('conversation.chat.turnTail'))
  assert.ok(registrations.has('xruns-partner-atlas-cards'))
  registrations.clear()
  await remove()
  remove = root.provide('uiConversation', conversation)
  await settle()
  assert.deepEqual([...registrations].sort(), ['conversation.chat.turnTail', 'xruns-partner-atlas-cards'])
  await fiber.dispose()
  registrations.clear()
  await remove()
  remove = root.provide('uiConversation', conversation)
  await settle()
  assert.equal(registrations.size, 0, 'disposed plugin must not reactivate on a service change')
  await remove()
})
