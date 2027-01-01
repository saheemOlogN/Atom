import test from 'node:test'
import assert from 'node:assert/strict'
import { system, contextWindow } from '../src/context.js'

const user = content => ({ role: 'user', content })
const assistant = content => ({ role: 'assistant', content })

test('keeps the newest complete turns and protects the prompt and reply space', () => {
  const recent = [user('Remember blue'), assistant('OK')]
  const prompt = user('Which color?')
  const all = [system, user('old'), assistant('x'.repeat(6000)), ...recent, prompt]
  const small = contextWindow(all, 2048)
  assert.deepEqual(small.messages, [system, ...recent, prompt])
  assert.equal(small.turns, 1)
  assert.ok(small.used + small.reserve <= 2048)
  assert.equal(contextWindow(all, 8192).turns, 2)
  assert.throws(() => contextWindow([system, user('x'.repeat(10000))], 2048), /Prompt too long/)
})

test('clips oversized tool output without changing the saved text or orphaning calls', () => {
  const request = { ...assistant(''), tool_calls: [{ function: { name: 'read', arguments: { path: 'x' } } }] }
  const tool = { role: 'tool', tool_name: 'read', content: 'x'.repeat(16000) }
  const input = [system, user('read x'), request, tool]
  const result = contextWindow(input, 4096)
  assert.equal(result.messages[2].tool_calls[0].function.name, 'read')
  assert.match(result.messages[3].content, /Partial tool output/)
  assert.equal(tool.content.length, 16000)
  assert.ok(result.used + result.reserve <= 4096)
})

test('retrieved passages stay out of persisted prompts', () => {
  const prompt = user('Question')
  const result = contextWindow([system, prompt], 4096, ' References')
  assert.equal(result.messages.at(-1).content, 'Question References')
  assert.equal(prompt.content, 'Question')
})
