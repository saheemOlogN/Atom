import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore } from '../src/storage.js'
import { session } from '../src/session.js'

test('resuming sends saved turns to Ollama and starting fresh isolates the next chat', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'atom-session-'))
  const store = openStore(dir)
  const id = store.save('Use blue', 'Understood')
  const inputs = ['', '/resume ' + id, '/context 8192', 'What color?', '/new', 'Hello', '/exit']
  const requests = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    requests.push(JSON.parse(options.body))
    return new Response(JSON.stringify({ done: true, message: { content: 'Answer' } }))
  })
  try {
    await session({
      store, names: [process.env.ATOM_MODEL || 'test-model'],
      question: async () => inputs.shift(), confirm: async () => false
    })
    assert.equal(requests.length, 2)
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
