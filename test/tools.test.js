import test from 'node:test'
import assert from 'node:assert/strict'
import { stripVTControlCharacters } from 'node:util'
import { execute } from '../src/tools.js'
import { solve } from '../src/agent.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('approved create, search, replace and command execution', async () => {
  const cwd = process.cwd()
  const dir = mkdtempSync(join(tmpdir(), 'atom-tools-'))
  process.chdir(dir)
  try {
    const call = (name, args) => execute({ name, arguments: args }, async () => true)
    const path = join('src', 'hello.js')
    await call('write', { path, content: 'console.log(42)' })
    assert.equal(await call('search', { query: '42' }), path)
    await call('edit', { path, oldText: '42', newText: '123' })
    const output = await call('run', { command: 'node src/hello.js' })
    assert.match(stripVTControlCharacters(output), /^Exit 0\s+123\s*$/)
  } finally {
    process.chdir(cwd)
    rmSync(dir, { recursive: true })
  }
})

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
  const chat = [{ role: 'system', content: 'Test' }, { role: 'user', content: 'Read package.json' }]
  const result = await solve('test', chat, null, { ask: async (_, messages) => {
    if (messages.length === 2) return { role: 'assistant', tool_calls: [{ function: { name: 'read', arguments: { path: 'package.json' } } }] }
    return { content: JSON.parse(messages.at(-1).content).name }
  } })
  assert.equal(result, 'atom-ollama-cli')
})
