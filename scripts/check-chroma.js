import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { openChroma } from '../src/rag/chroma.js'
import { vectorSearch } from '../src/rag/search.js'

const dir = mkdtempSync(join(tmpdir(), 'atom-chroma-'))
try {
  const { client, close } = await openChroma(dir)
  try {
    const rows = [{ text: 'one' }, { text: 'two' }]
    let batches = 0
    function embed(route, { input }) {
      if (Array.isArray(input)) batches++
      const embeddings = [input].flat().map(text => text === 'one' ? [1, 0] : [0, 1])
      return { embeddings }
    }
    const search = await vectorSearch(client, rows, 'test', embed)
    assert.equal((await search('two'))[0].text, 'two')
    assert.equal((await search('one'))[0].text, 'one')
    await vectorSearch(client, rows, 'test', embed)
    assert.equal(batches, 1)
    console.log('Chroma vector lookup passed')
  } finally {
    await close()
  }
} finally {
  rmSync(dir, { recursive: true, maxRetries: 5 })
}
