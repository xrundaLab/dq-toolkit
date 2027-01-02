import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'

// Capture the definition only; no DOM, React rendering or business requests.
let definition, tail
const ctx = {
  inject: (_, install) => install(ctx),
  slots: { inject: (_, install) => install(), register({ name }, fn) {
    if (name === 'conversation.chat.turnTail') tail = fn
  } },
  uiConversation: { events: { register(d) { definition = d } } },
}
const loader = { load: m => m.factory(() => ({})).apply(ctx) }
runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), { window: { __ModuleLoader__: loader } })
function replay() {
  let state
  function send(type, data = {}, surfaceOp = 'append') {
    const event = { type, data: { turn: 3, ...data }, surfaceOp }
    const match = definition.match(event)
    if (match) state = definition[match.role]({ state }, { event })
  }
  send('turn/start')
  return {
    send,
    call: (name, callId = 'a') => send('tool/call', { name, callId }),
    result: (text, callId = 'a', isError = false) => send('tool/result', {
      message: { source: { callId }, isError, content: [{ type: 'text', text }] },
    }),
    data: (scope = 'turn', previous = null) => definition.buildLocationData({ state }, scope, previous),
  }
}
test('ordinary turns, unrelated calls, malformed and failed results publish nothing', () => {
  const r = replay()
  r.send('assistant/message')
  r.call('atlas_team_tasks'); r.result('{"items":[]}')
  r.call('atlas_my_tasks'); r.result('null')
  r.call('atlas_my_tasks'); r.result('{')
  r.call('atlas_my_tasks'); r.result('{"items":[]}', 'a', true)
  r.call('atlas_create_followup_draft'); r.result('{"id":-1,"status":"pending_confirmation"}')
  assert.equal(r.data(), null)
  assert.equal(tail({ turn: { data: new Map() } }), null)
})
test('parallel results and stable historical drafts use the owned key and only references', () => {
  const r = replay()
  r.call('atlas_my_tasks'); r.call('atlas_create_followup_draft', 'b')
  r.result('{"id":8,"status":"pending_confirmation","confirmation_url":"untrusted"}', 'b')
  r.result('{"items":[{"title":"private"}]}')
  r.call('atlas_read_followup_draft', 'c'); r.result('{"id":8,"status":"pending_confirmation"}', 'c')
  assert.equal(r.data('step'), null)
  const data = r.data()
  assert.equal(data.key, definition.kind)
  assert.equal(data.turn, 3)
  assert.equal(data.kind, 'turn')
  assert.equal(r.data('turn', data), data)
  assert.deepEqual(JSON.parse(JSON.stringify(data.value)), [{ kind: 'draft', id: 8 }, { kind: 'tasks' }])
})
