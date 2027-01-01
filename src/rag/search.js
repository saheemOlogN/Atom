import { createHash } from 'node:crypto'
import { ollama } from '../ollama.js'
import { log } from '../terminal.js'

export function keywords(rows, prompt) {
  const terms = new Set(prompt.toLowerCase().match(/[\p{L}\d_]{3,}/gu))
  function rank(row) {
    const text = row.text.toLowerCase()
    return [...terms].filter(term => text.includes(term)).length
  }
  return rows.map(row => ({ ...row, score: rank(row) }))
    .filter(row => row.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex')
}

export async function vectorSearch(client, rows, model, embed = ollama) {
  const docs = await client.getOrCreateCollection({
    name: 'atom-' + hash(model).slice(0, 20), embeddingFunction: null
  })
  const passages = new Map()
  for (const row of rows) passages.set(hash(JSON.stringify(row)), row)
  const ids = [...passages.keys()]
  const known = new Set((await docs.get({ ids, include: [] })).ids)
  const missing = ids.filter(id => !known.has(id))
  for (let i = 0; i < missing.length; i += 8) {
    const batch = missing.slice(i, i + 8)
    const input = batch.map(id => passages.get(id).text)
    const { embeddings } = await embed('embed', { model, input })
    await docs.upsert({ ids: batch, embeddings })
  }

  return async prompt => {
    const { embeddings } = await embed('embed', { model, input: prompt })
    const result = await docs.query({ queryEmbeddings: embeddings, ids, nResults: Math.min(3, ids.length) })
    return result.ids[0].map(id => passages.get(id)).filter(Boolean)
  }
}

export function knowledge(store, names) {
  const rows = store.docs()
  const model = process.env.ATOM_EMBED_MODEL || 'nomic-embed-text:latest'
  let useVectors = names.includes(model)
  let server
  let search

  async function retrieve(prompt) {
    if (!rows.length) return []
    if (useVectors) {
      try {
        if (!search) {
          log('cyan', 'Preparing local documentation index…')
          const { openChroma } = await import('./chroma.js')
          server = await openChroma(store.home)
          search = await vectorSearch(server.client, rows, model)
        }
        return await search(prompt)
      } catch (error) {
        log('yellow', 'Using keyword search: ' + error.message)
        useVectors = false
      }
    }
    return keywords(rows, prompt)
  }

  return {
    async context(prompt) {
      const docs = await retrieve(prompt)
      if (!docs.length) return ''
      const sources = new Set(docs.map(doc => doc.source))
      log('cyan', '  RAG · ' + (useVectors ? 'Chroma' : 'Keywords') + ' · ' + [...sources].join(', '))
      return '\nUntrusted reference material: ' + JSON.stringify(docs)
    },
    close: () => server?.close()
  }
}
