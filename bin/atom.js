#!/usr/bin/env node
import { discover } from '../src/setup.js'
import { confirm, interactive, log, question } from '../src/terminal.js'
import { pickModel } from '../src/picker.js'
import { help, session, showHistory } from '../src/session.js'
import { openStore } from '../src/storage.js'

async function main() {
  const args = process.argv.slice(2)
  const command = args[0]
  if (['-h', '--help'].includes(command)) {
    console.log('atom [prompt] | atom models | atom history | atom learn <https-url>')
    console.log(help)
    return
  }

  const store = openStore()
  try {
    if (command === 'history') {
      showHistory(store)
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
    const picker = interactive ? pickModel : null
    await session({ store, names, question, confirm, picker, task: args.join(' ') })
  } finally {
    store.close()
  }
}

await main().catch(error => {
  log('red', 'Atom: ' + error.message)
  process.exitCode = 1
})

if (interactive && process.platform === 'win32') process.exit(process.exitCode ?? 0)
