import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore } from '../src/storage.js'
import { session, showHistory } from '../src/session.js'

test('history opens the highlighted chat by id and respects cancellation', async () => {
  const store = { chats: () => [
    { number: 12, title: 'First', turns: 2 },
    { number: 3, title: 'Second', turns: 1 }
  ] }
  assert.equal(await showHistory(store, () => 1), 3)
  assert.equal(await showHistory(store, () => undefined), undefined)
  assert.equal(await showHistory(store, () => 0), 12)
})

test('resuming sends saved turns to Ollama and starting fresh isolates the next chat', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'atom-session-'))
  const store = openStore(dir)
  const id = store.save('Use blue', 'Understood')
  const inputs = ['/model', '/history', '/context 8192', 'What color?', '/new', 'Hello', '/exit']
  let picks = 0
  const requests = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    requests.push(JSON.parse(options.body))
    return new Response(JSON.stringify({ done: true, message: { content: 'Answer' } }))
  })
  try {
    await session({
      store, names: [process.env.ATOM_MODEL || 'test-model'],
      picker: names => picks++ === 0 ? names[0] : undefined,
      menu: () => 0,
      question: async () => inputs.shift(), confirm: async () => false
    })
    assert.equal(requests.length, 2)
    assert.equal(picks, 2)
    assert.equal(requests[0].model, process.env.ATOM_MODEL || 'test-model')
    assert.equal(requests[0].options.num_ctx, 8192)
    assert.equal(requests[0].messages[1].content, 'Use blue')
    assert.equal(requests[0].messages[2].content, 'Understood')
    assert.equal(requests[1].messages.length, 2)
    assert.equal(store.history(id).length, 2)
    assert.equal(store.chats().length, 2)
  } finally {
    store.close()
    rmSync(dir, { recursive: true })
  }
})
