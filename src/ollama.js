export async function ollama(route, body) {
  const response = await fetch('http://127.0.0.1:11434/api/' + route, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(300000)
  }).catch(error => {
    throw new Error('Check that Ollama is running. ' + error.message)
  })
  const data = await response.json()
  if (!response.ok || data.error) throw new Error(data.error || response.statusText)
  return data
}

export async function models() {
  const { models } = await ollama('tags')
  return models.filter(model => !model.remote_host && !model.name.endsWith('cloud')).map(model => model.name)
}

export async function chat(model, messages, tools) {
  const result = await ollama('chat', {
    model, messages, tools, stream: false, think: false
  })
  return result.message
}
