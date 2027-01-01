import { parse } from 'parse5'
import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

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
  if (!source) throw new Error('Provide an HTTPS documentation URL or a Markdown or text file')
  if (!source.includes('://') && /\.(md|txt)$/i.test(source)) {
    const file = resolve(source)
    const info = await stat(file)
    if (!info.isFile() || info.size > 2000000) throw new Error('Expected a file up to 2 MB')
    const text = (await readFile(file, 'utf8')).trim()
    if (!text || text.includes('\0')) throw new Error('No readable text found')
    const chunks = text.match(/[\s\S]{1,1200}/gu).slice(0, 40)
    store.learn(pathToFileURL(file).href, chunks)
    return chunks.length
  }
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
