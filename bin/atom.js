#!/usr/bin/env node
import { setImmediate } from 'node:timers/promises'
import { discover } from '../src/setup.js'
import { display, interactive, log, question, tint } from '../src/terminal.js'
import { confirm } from '../src/review.js'
import { pick, pickModel } from '../src/picker.js'
import { session, showHistory } from '../src/session.js'
import { help } from '../src/commands.js'
import pkg from '../package.json' with { type: 'json' }

async function main() {
  const args = process.argv.slice(2)
  const command = args[0]
  if (command === '--version' || command === '-v') return console.log(pkg.version)
  if (['-h', '--help'].includes(command)) {
    console.log('atom [prompt] | atom models | atom history | atom learn <https-url|file.md|file.txt>')
    console.log(help)
    return
  }

  const { openStore } = await import('../src/storage.js')
  const store = openStore()
  const menu = interactive ? pick : null
  try {
    if (command === 'history') {
      await setImmediate()
      const selected = await showHistory(store, menu)
      if (selected) {
        for (const row of store.history(selected)) {
          console.log('\n' + tint('cyan', 'You') + '\n' + display(row.question))
          console.log('\n' + tint('green', 'Atom') + '\n' + display(row.answer))
        }
      }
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
    await session({ store, names, question, confirm, picker, menu, task: args.join(' ') })
  } finally {
    store.close()
  }
}

await main().catch(error => {
  log('red', 'Atom: ' + error.message)
  process.exitCode = 1
})

if (interactive && process.platform === 'win32') process.exit(process.exitCode ?? 0)
