import { chat } from './ollama.js'
import { execute, tools } from './tools.js'

export function display(value) {
  return String(value).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '')
}

export async function solve(model, messages, approve, ask = chat) {
  for (let step = 0; step < 16; step++) {
    const reply = await ask(model, messages, tools)
    messages.push(reply)
    if (!reply.tool_calls?.length) return reply.content.split('</think>').at(-1).trim()
    for (const call of reply.tool_calls.slice(0, 8)) {
      const name = call.function.name
      console.error('  → ' + display(name))
      let content
      try {
        content = await execute(call.function, approve)
      } catch (error) {
        content = 'Error: ' + error.message
      }
      messages.push({ role: 'tool', tool_name: name, content })
      if (content === 'Denied') return 'Permission denied. Stopped.'
    }
  }
  throw new Error('Reached the 16-step limit. Try a smaller task.')
}
