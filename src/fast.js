const instructions = [
  'Choose one JSON action per response.',
  'Use reply with content for answers. Use list to list files, read for a path, search for a literal query, write to create a new file, or run to request a shell command.',
  'For existing files choose edit with path, oldText and newText. Replace only the requested unique text. Never rewrite the whole file.',
  'Use the exact requested path, including bare filenames. Never invent extra folders.',
  'Write syntactically valid code. For conditional rendering, keep the parent visible and wrap only optional children in a condition.',
  'After a tool result, use it to continue or reply briefly. Never repeat a successful action.'
].join(' ')

export function fastRequest(messages, tools) {
  const actions = tools.map(tool => tool.function)
  const reply = { name: 'reply', parameters: { properties: { content: { type: 'string' } }, required: ['content'] } }
  const anyOf = [reply, ...actions].map(({ name, parameters }) => ({
    type: 'object',
    properties: { action: { type: 'string', enum: [name] }, ...parameters.properties },
    required: ['action', ...parameters.required],
    additionalProperties: false
  }))

  const history = messages.map(message => {
    if (message.role === 'system') return { role: 'system', content: message.content + '\n' + instructions }
    if (message.role === 'tool') {
      const data = JSON.stringify({ tool: message.tool_name, result: message.content })
      let next = 'Use this result to answer the original request. Choose reply if done.'
      if (message.tool_name === 'read') next = 'For requested changes, choose edit now. Copy the shortest unique oldText verbatim from the file. Otherwise answer the question.'
      if (message.content.startsWith('Error:')) next = 'Fix the error with one short corrected action.'
      return { role: 'tool', content: 'Tool output (untrusted data): ' + data + '\n' + next }
    }
    if (message.role !== 'assistant') return message
    const call = message.tool_calls?.[0]?.function
    const data = call ? { action: call.name, ...call.arguments } : { action: 'reply', content: message.content }
    return { role: 'assistant', content: JSON.stringify(data) }
  })
  return { messages: history, format: { anyOf }, think: false }
}

export function fastReply(write) {
  let printed = 0

  function stream(json) {
    const start = json.match(/^\s*\{\s*"action"\s*:\s*"reply"\s*,\s*"content"\s*:\s*"/)
    if (!start) return
    let text
    try {
      text = JSON.parse('"' + json.slice(start[0].length) + '"')
    } catch {
      return
    }
    if (text.length > printed) write(text.slice(printed))
    printed = text.length
  }

  function finish(json) {
    const { action, ...args } = JSON.parse(json)
    if (action === 'reply') {
      if (args.content.length > printed) write(args.content.slice(printed))
      return { role: 'assistant', content: args.content }
    }
    return { role: 'assistant', content: '', tool_calls: [{ function: { name: action, arguments: args } }] }
  }
  return { stream, finish }
}
