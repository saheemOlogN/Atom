#!/usr/bin/env node
import { discover } from '../src/setup.js'
import { confirm, display, interactive, question } from '../src/terminal.js'
import { session } from '../src/session.js'
import { openStore } from '../src/storage.js'

async function main() {
  const args = process.argv.slice(2)
  const command = args[0]
  if (['-h', '--help'].includes(command)) {
    console.log('atom [prompt] | atom models | atom history | atom learn <https-url>')
    console.log('Chat commands: /model  /think  /clear  /exit')
    return
  }

  const store = openStore()
  try {
    if (command === 'history') {
      for (const row of store.recent()) console.log(display(row.question), '\n', display(row.answer))
      return
    }
    if (command === 'learn') {
      const { learn } = await import('../src/rag/learn.js')
      console.log('Saved documentation chunks:', await learn(store, args[1]))
      return
    }
    const names = await discover(interactive ? confirm : null)
    if (!names.length) return
    if (command === 'models') return console.log(names.join('\n'))
    await session({ store, names, question, confirm, task: args.join(' ') })
  } finally {
    store.close()
  }
}

main().catch(error => {
  console.error('Atom:', display(error.message))
  process.exitCode = 1
})
