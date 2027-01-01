import test from 'node:test'
import assert from 'node:assert/strict'
import { chat, readReply } from '../src/ollama.js'
import { solve } from '../src/agent.js'
import { tools, execute } from '../src/tools.js'
import { system } from '../src/context.js'

const input = [system, { role: 'user', content: 'What is here?' }]

test('a failed edit cannot be reported as saved by the model', async () => {
  const ask = async (_, messages, tools, write) => {
    if (messages.length === 2) return {
      role: 'assistant', tool_calls: [{ function: {
        name: 'edit', arguments: { path: 'package.json', oldText: 'not-present-here', newText: 'changed' }
      } }]
    }
    write('Saved')
    return { role: 'assistant', content: 'Saved' }
  }
  await assert.rejects(solve('demo', [...input], assert.fail, { ask }), /Change was not applied.*No exact match/)
})

function stream(text) {
  return new Response([...text].map(content => JSON.stringify({ message: { content } })).join('\n') + '\n{"done":true}')
}

test('fast replies preserve escapes and stream text without the JSON envelope', async () => {
  const content = 'Two lines\n"quoted" \\ tail'
  const chunks = []
  const response = stream(JSON.stringify({ action: 'reply', content }))
  const reply = await readReply(response.body, text => chunks.push(text), true)
  assert.equal(reply.content, content)
  assert.equal(chunks.join(''), content)
  assert.ok(chunks.length > 1)
})

test('default Qwen requests use typed tools and never print proposed actions as answers', async t => {
  const action = { action: 'read', path: 'package.json' }
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const body = JSON.parse(options.body)
    assert.equal(body.think, false)
    assert.equal(body.format.anyOf.length, tools.length + 1)
    return stream(JSON.stringify(action))
  })
  const reply = await chat('qwen3:4b', input, tools, () => assert.fail('leaked action'))
  assert.deepEqual(reply.tool_calls[0].function, { name: 'read', arguments: { path: action.path } })
})

test('extended thinking retains native Ollama chat', async t => {
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const body = JSON.parse(options.body)
    assert.equal(body.think, true)
    assert.equal(body.format, undefined)
    assert.deepEqual(body.tools, tools)
    return stream('hello')
  })
  assert.equal((await chat('qwen3:4b', input, tools, () => {}, true)).content, 'hello')
})

test('a repeated action is skipped and the next request can only summarize', async () => {
  const messages = [...input]
  const ask = async (model, history, available) => available.length
    ? { role: 'assistant', content: '', tool_calls: [{ function: { name: 'read', arguments: { path: 'package.json' } } }] }
    : { role: 'assistant', content: 'summary' }
  assert.equal(await solve('demo', messages, null, { ask }), 'summary')
  assert.match(messages.at(-2).content, /Duplicate action skipped/)
})

test('invalid JSX fails before approval and valid TSX reaches approval', async () => {
  const write = (path, content, approve) => execute({ name: 'write', arguments: { path, content } }, approve)
  await assert.rejects(write('fixture.jsx', 'const el = <h2>A</h2><p>B</p>', () => assert.fail()), /Syntax error/)
  assert.equal(await write('fixture.tsx', 'const el = (x: string) => <p>{x}</p>', () => false), 'Denied')
})

test('a repeated failed write reports failure instead of claiming success', async () => {
  const ask = async () => ({
    role: 'assistant', content: '',
    tool_calls: [{ function: { name: 'write', arguments: { path: 'bad.jsx', content: 'const x = <' } } }]
  })
  await assert.rejects(solve('demo', [...input], () => assert.fail(), { ask }), /Repeated failed action stopped.*Syntax error/)
})
