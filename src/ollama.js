import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'

export async function ollama(route, body) {
  const response = await fetch('http://127.0.0.1:11434/api/' + route, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(route === 'tags' ? 5000 : 300000)
  })
  if (response.ok && body?.stream) return response.body
  const data = await response.json()
  if (!response.ok || data.error) throw new Error(data.error || response.statusText)
  return data
}

export async function models() {
  const { models } = await ollama('tags')
  return models.filter(model => !model.remote_host && !model.name.endsWith('cloud')).map(model => model.name)
}

export async function readReply(body, write) {
  const lines = createInterface({ input: Readable.fromWeb(body) })
  const reply = { role: 'assistant', content: '' }
  const calls = []
  for await (const line of lines) {
    if (!line.trim()) continue
    const { message, done, error } = JSON.parse(line)
    if (error) throw new Error(error)
    if (message?.thinking) reply.thinking = (reply.thinking || '') + message.thinking
    if (message?.tool_calls) calls.push(...message.tool_calls)
    if (message?.content) {
      reply.content += message.content
      write(message.content)
    }
    if (done) {
      if (calls.length) reply.tool_calls = calls
      return reply
    }
  }
  throw new Error('Ollama stopped before finishing the response.')
}

export async function chat(model, messages, tools, write, think = false, size = 4096) {
  const qwen = model.startsWith('qwen3:')
  if (qwen && !think && messages.at(-1).role === 'user') {
    const last = messages.at(-1)
    messages = [...messages.slice(0, -1), { ...last, content: last.content + '\n/no_think' }]
  }
  const body = await ollama('chat', {
    model, messages, tools, stream: true, think: qwen || think, keep_alive: '10m',
    options: { num_ctx: size }
  })
  return readReply(body, write)
}
