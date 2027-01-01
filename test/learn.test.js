import test from 'node:test'
import assert from 'node:assert/strict'
import { extract, keywords } from '../src/learn.js'

test('extracts main text and ranks matching passages', () => {
  const chunks = extract('<nav>ignore</nav><main>Use Router<script>ignore</script></main>')
  assert.deepEqual(chunks, ['Use Router'])
  assert.deepEqual(keywords([{ text: 'other' }, { text: chunks[0] }], 'router')[0].text, 'Use Router')
})
