import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { withChroma } from '../src/chroma.js'

const dir = mkdtempSync(join(tmpdir(), 'atom-chroma-'))
try {
  await withChroma(dir, async client => {
    const docs = await client.getOrCreateCollection({ name: 'docs', embeddingFunction: null })
    const ids = ['a', 'b']
    await docs.upsert({ ids, embeddings: [[1, 0], [0, 1]] })
    assert.equal((await docs.get({ ids, include: [] })).ids.length, 2)
    const result = await docs.query({ queryEmbeddings: [[0, 1]], ids, nResults: 1 })
    assert.deepEqual(result.ids, [['b']])
    console.log('Chroma vector lookup passed')
  })
} finally {
  rmSync(dir, { recursive: true, maxRetries: 5 })
}
