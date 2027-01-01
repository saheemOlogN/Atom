import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, discover } from '../src/setup.js'

const offline = async () => { throw new Error('offline', { cause: { code: 'ECONNREFUSED' } }) }
const missing = () => ({ error: { code: 'ENOENT' } })

test('only opens the installer after explicit consent', async () => {
  let opened = 0
  for (const yes of [false, true]) {
    await discover(async () => yes, offline, missing, () => opened++)
    assert.equal(opened, Number(yes))
  }
  await assert.rejects(discover(null, offline, missing), /Install Ollama/)
})

test('stopped service offers start instructions instead of installing again', async () => {
  await assert.rejects(discover(null, offline, () => ({ status: 0 })), /ollama serve/)
})

test('empty list offers a model download', async () => {
  let names = []
  const run = () => {
    names = ['qwen3:4b']
    return { status: 0 }
  }
  assert.deepEqual(await discover(async () => true, async () => names, run), names)
})

test('picker starts at the preferred model and excludes embeddings', async () => {
  const names = ['first', 'nomic-embed-text', 'second']
  const pick = (chat, index, embeddings) => {
    assert.deepEqual(chat, ['first', 'second'])
    assert.deepEqual(embeddings, ['nomic-embed-text'])
    return chat[index]
  }
  assert.equal(await choose(names, pick, 'second'), 'second')
  assert.equal(await choose(names, null, ''), 'first')
  assert.equal(await choose(names, () => undefined, ''), undefined)
})
