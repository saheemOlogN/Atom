import test from 'node:test'
import assert from 'node:assert/strict'
import { execute } from '../src/tools.js'
import { solve } from '../src/agent.js'

test('blocks traversal, hidden files and absolute paths', async () => {
  for (const path of ['../outside', '.env', 'C:\\file', '/etc/passwd', 'src/../../x']) {
    await assert.rejects(execute({ name: 'read', arguments: { path } }), /relative/)
  }
})

test('write and shell both require consent', async () => {
  for (const name of ['write', 'run']) {
    const args = { path: 'new.txt', content: 'x', command: 'echo test' }
    assert.equal(await execute({ name, arguments: args }, async () => false), 'Denied')
  }
})

test('model receives real tool result', async () => {
  const result = await solve('test', [], null, async (_, messages) => {
    if (!messages.length) return { tool_calls: [{ function: { name: 'read', arguments: { path: 'package.json' } } }] }
    return { content: JSON.parse(messages.at(-1).content).name }
  })
  assert.equal(result, 'atom-ollama-cli')
})
