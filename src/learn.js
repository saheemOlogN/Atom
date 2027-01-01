import { parse } from 'parse5'
import { createHash } from 'node:crypto'
import { ollama, models } from './ollama.js'
import { withChroma } from './chroma.js'

export function extract(html) {
  const stack = [parse(html)]
  const text = []
  while (stack.length) {
    const node = stack.pop()
    if (['head', 'script', 'style', 'nav', 'footer', 'noscript'].includes(node.nodeName)) continue
    if (node.nodeName === '#text') text.push(node.value)
    const children = node.childNodes || []
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i])
  }
  return text.join(' ').replace(/\s+/g, ' ').trim().match(/.{1,1200}/g)?.slice(0, 40) || []
}

export async function learn(store, source) {
  const url = new URL(source)
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Provide an HTTPS documentation URL')
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  let html = ''
  for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
    html += part
    if (html.length > 2000000) throw new Error('Documentation page too large')
  }
  const chunks = extract(html)
  if (!chunks.length) throw new Error('No readable text found')
  store.learn(url.href, chunks)
  return chunks.length
}

export function keywords(rows, prompt) {
  const terms = new Set(prompt.toLowerCase().match(/[\p{L}\d_]{3,}/gu))
  return rows.map(row => ({
    ...row, score: [...terms].filter(term => row.text.toLowerCase().includes(term)).length
  })).filter(row => row.score).sort((a, b) => b.score - a.score).slice(0, 3)
}

const hash = value => createHash('sha256').update(value).digest('hex')

export async function retrieve(store, prompt) {
  const rows = store.docs()
  if (!rows.length) return []
  const model = process.env.ATOM_EMBED_MODEL || 'nomic-embed-text:latest'
  if ((await models()).includes(model)) {
    try {
      return await withChroma(store.home, async client => {
        const collection = await client.getOrCreateCollection({
          name: 'atom-' + hash(model).slice(0, 20), embeddingFunction: null
        })
        const ids = rows.map(row => hash(JSON.stringify(row)))
        const known = new Set((await collection.get({ ids, include: [] })).ids)
        for (let i = 0; i < rows.length; i += 8) {
          const batch = ids.slice(i, i + 8).filter(id => !known.has(id))
          if (!batch.length) continue
          const input = batch.map(id => rows[ids.indexOf(id)].text)
          const { embeddings } = await ollama('embed', { model, input })
          await collection.upsert({ ids: batch, embeddings })
        }
        const { embeddings } = await ollama('embed', { model, input: prompt })
        const result = await collection.query({
          queryEmbeddings: embeddings, ids, nResults: Math.min(3, rows.length)
        })
        return result.ids[0].map(id => rows[ids.indexOf(id)]).filter(Boolean)
      })
    } catch (error) {
      console.error('Using keyword search:', error.message)
    }
  }
  return keywords(rows, prompt)
}
