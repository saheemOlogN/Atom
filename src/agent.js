import { chat } from './ollama.js'
import { execute, workspaceHint, tools } from './tools.js'
import { display, log } from './terminal.js'
import { contextWindow } from './context.js'
import { designGuide } from './skills.js'

export async function solve(model, messages, approve, { ask = chat, think = false, size = 4096, docs = '', changes } = {}) {
  let lastAction
  let lastError
  let failedChange
  let finish = false
  const prompt = messages.at(-1).content
  const guide = designGuide(prompt)
  if (guide) {
    log('cyan', guide.startsWith('Impeccable') ? '  Design · Impeccable' : '  Design · built-in')
    messages = [{ ...messages[0], content: messages[0].content + '\n' + guide }, ...messages.slice(1)]
  }
  for (let step = 0; step < 16; step++) {
    const context = contextWindow(messages, size, workspaceHint(prompt) + docs)
    const start = Date.now()
    if (process.stderr.isTTY) log('magenta', 'Thinking…')
    const write = text => {
      if (!failedChange) process.stdout.write(display(text))
    }
    const reply = await ask(model, context.messages, finish ? [] : tools, write, think, size)
    if (reply.content) console.log()
    messages.push(reply)
    if (!reply.tool_calls?.length) {
      if (failedChange) throw new Error('Change was not applied. ' + failedChange)
      if (process.stderr.isTTY) log('green', 'Reply in ' + ((Date.now() - start) / 1000).toFixed(1) + 's')
      return reply.content
    }

    for (const call of reply.tool_calls.slice(0, 8)) {
      if (finish) throw new Error('Stopped repeated tool calls. Try a smaller task.')
      const { name, arguments: args } = call.function
      const fileChange = name === 'write' || name === 'edit'
      const action = JSON.stringify(call.function)
      if (action === lastAction) {
        if (lastError) throw new Error('Repeated failed action stopped. ' + lastError)
        messages.push({ role: 'tool', tool_name: name, content: 'Duplicate action skipped. Summarize the previous result and any unresolved errors.' })
        finish = true
        break
      }
      lastAction = action
      lastError = undefined
      log('cyan', '  → ' + name + ' ' + (args?.path || args?.query || ''))
      let content
      try {
        content = await execute(call.function, approve, changes)
        if (fileChange && content.startsWith('Saved ')) failedChange = undefined
      } catch (error) {
        lastError = error.message.split('\n')[0]
        if (fileChange) failedChange = lastError
        content = 'Error: ' + error.message
      }
      messages.push({ role: 'tool', tool_name: name, content })
      if (content === 'Denied') {
        const result = fileChange ? 'Change rejected. File left untouched.' : 'Permission denied. Stopped.'
        log('yellow', result)
        return result
      }
      if (content.startsWith('Error:')) log('red', content.split('\n')[0])
      else if (name === 'run') log(content.startsWith('Exit 0\n') ? 'green' : 'red', content.split('\n')[0])
      else log('green', fileChange ? '    ' + content : '    Done')
    }
  }
  throw new Error('Reached the 16-step limit. Try a smaller task.')
}
