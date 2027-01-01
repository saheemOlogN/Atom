import test from 'node:test'
import assert from 'node:assert/strict'
import { extract } from '../src/rag/learn.js'
import { keywords, knowledge } from '../src/rag/search.js'

test('keyword RAG adds relevant documentation and skips unrelated prompts', async () => {
  const store = { docs: () => [{ text: 'Router docs', source: 'https://example.com' }] }
  const rag = knowledge(store, [])
  assert.match(await rag.context('router'), /Router docs/)
  assert.equal(await rag.context('unrelated'), '')
})

test('extracts main text and ranks matching passages', () => {
  const chunks = extract('<nav>ignore</nav><main>Use Router<script>ignore</script></main>')
  assert.deepEqual(chunks, ['Use Router'])
  assert.deepEqual(keywords([{ text: 'other' }, { text: chunks[0] }], 'router')[0].text, 'Use Router')
})
