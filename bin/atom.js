#!/usr/bin/env node
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { chat, models } from '../src/ollama.js'
import { openStore } from '../src/storage.js'

async function main() {
  const args = process.argv.slice(2)
  const command = args[0]
  if (['-h', '--help'].includes(command)) {
    console.log('atom [prompt] | atom models | atom history\nSet ATOM_MODEL to select an installed Ollama model.')
    return
  }
  if (command === 'models') return console.log((await models()).join('\n'))
  const store = openStore()
  if (command === 'history') {
    for (const row of store.recent()) console.log(row.question, '\n', row.answer)
    return store.close()
  }
  const model = process.env.ATOM_MODEL || (await models())[0]
  if (!model) throw new Error('Install a chat model first, e.g. ollama pull qwen3:4b')
  const terminal = createInterface({ input: stdin, output: stdout })
  const messages = []
  try {
    if (!command) console.log('Atom · ' + model + ' · /exit to quit')
    do {
      const prompt = command ? args.join(' ') : (await terminal.question('atom > ')).trim()
      if (prompt === '/exit') break
      if (!prompt) continue
      messages.push({ role: 'user', content: prompt })
      const reply = await chat(model, messages)
      messages.push(reply)
      console.log(reply.content)
      store.save(prompt, reply.content)
    } while (!command)
  } finally {
    terminal.close()
    store.close()
  }
}

main().catch(error => {
  console.error('Atom:', error.message)
  process.exitCode = 1
})
