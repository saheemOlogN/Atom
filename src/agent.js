import { chat } from './ollama.js'
import { execute, tools } from './tools.js'
import { display, log } from './terminal.js'
import { contextWindow } from './context.js'

export async function solve(model, messages, approve, { ask = chat, think = false, size = 4096, docs = '', changes } = {}) {
  for (let step = 0; step < 16; step++) {
    const context = contextWindow(messages, size, docs)
    const start = Date.now()
    if (process.stderr.isTTY) log('magenta', 'Thinking…')
    const write = text => process.stdout.write(display(text))
    const reply = await ask(model, context.messages, tools, write, think, size)
    if (reply.content) console.log()
    messages.push(reply)
    if (!reply.tool_calls?.length) {
      if (process.stderr.isTTY) log('green', 'Reply in ' + ((Date.now() - start) / 1000).toFixed(1) + 's')
      return reply.content
    }

    for (const call of reply.tool_calls.slice(0, 8)) {
      const { name, arguments: args } = call.function
      log('cyan', '  → ' + name + ' ' + (args?.path || args?.query || ''))
      let content
      try {
        content = await execute(call.function, approve, changes)
      } catch (error) {
        content = 'Error: ' + error.message
      }
      messages.push({ role: 'tool', tool_name: name, content })
      if (content === 'Denied') {
        const result = name === 'write' ? 'Change rejected. File left untouched.' : 'Permission denied. Stopped.'
        log('yellow', result)
        return result
      }
      if (content.startsWith('Error:')) log('red', content.split('\n')[0])
      else if (name === 'run') log(content.startsWith('Exit 0\n') ? 'green' : 'red', content.split('\n')[0])
      else log('green', name === 'write' ? '    ' + content : '    Done')
    }
  }
  throw new Error('Reached the 16-step limit. Try a smaller task.')
}
