import { chat } from './ollama.js'
import { execute, tools } from './tools.js'
import { display } from './terminal.js'
import { contextWindow } from './context.js'

export async function solve(model, messages, approve, { ask = chat, think = false, size = 4096, docs = '' } = {}) {
  for (let step = 0; step < 16; step++) {
    const context = contextWindow(messages, size, docs)
    const start = Date.now()
    if (process.stderr.isTTY) console.error('Thinking…')
    const write = text => process.stdout.write(display(text))
    const reply = await ask(model, context.messages, tools, write, think, size)
    if (reply.content) console.log()
    messages.push(reply)
    if (!reply.tool_calls?.length) {
      if (process.stderr.isTTY) console.error('Reply in ' + ((Date.now() - start) / 1000).toFixed(1) + 's')
      return reply.content
    }

    for (const call of reply.tool_calls.slice(0, 8)) {
      const { name, arguments: args } = call.function
      console.error('  → ' + display(name) + ' ' + display(args?.path || args?.query || ''))
      let content
      try {
        content = await execute(call.function, approve)
      } catch (error) {
        content = 'Error: ' + error.message
      }
      messages.push({ role: 'tool', tool_name: name, content })
      if (content === 'Denied') {
        console.error('Permission denied. Stopped.')
        return 'Permission denied. Stopped.'
      }
      if (content.startsWith('Error:') || name === 'run') console.error(display(content.split('\n')[0]))
      else console.error(name === 'write' ? '    ' + display(content) : '    Done')
    }
  }
  throw new Error('Reached the 16-step limit. Try a smaller task.')
}
