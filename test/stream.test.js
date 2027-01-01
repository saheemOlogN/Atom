import test from 'node:test'
import assert from 'node:assert/strict'
import { readReply } from '../src/ollama.js'

test('streams text, handles split data and collects tool calls', async () => {
  const call = { function: { name: 'list', arguments: {} } }
  const data = [
    { message: { thinking: 'private' } },
    { message: { content: 'Hello ' } },
    { message: { content: 'world', tool_calls: [call] } },
    { done: true }
  ].map(row => JSON.stringify(row)).join('\n')
  const chunks = []
  const body = new ReadableStream({
    start(controller) {
      for (const char of data) controller.enqueue(Buffer.from(char))
      controller.close()
    }
  })
  const reply = await readReply(body, text => chunks.push(text))
  assert.deepEqual(chunks, ['Hello ', 'world'])
  assert.equal(reply.content, 'Hello world')
  assert.deepEqual(reply.tool_calls, [call])
})

test('incomplete streams do not become final answers', async () => {
  await assert.rejects(readReply(new Response('{}').body), /stopped/)
  await assert.rejects(readReply(new Response('{"error":"failed"}').body), /failed/)
})
