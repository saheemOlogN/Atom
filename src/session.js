import { choose } from './setup.js'
import { solve } from './agent.js'
import { display, log, tint } from './terminal.js'
import { knowledge } from './rag/search.js'
import { contextWindow, system } from './context.js'

export const help = [
  '/history       Browse this project’s chats',
  '/resume [id]   Continue a saved chat',
  '/context [n]   Inspect the window or set its size in tokens',
  '/new           Start fresh without deleting history',
  '/model         Choose another model',
  '/think         Toggle extended reasoning',
  '/exit          Leave Atom'
].join('\n')

export async function showHistory(store, menu, current) {
  const chats = store.chats()
  if (!chats.length) return console.log('No saved chats in this folder.')
  const labels = chats.map(chat => {
    const title = display(chat.title).replace(/\s+/g, ' ')
    const status = current === chat.number ? ' · active' : ''
    const turns = chat.turns === 1 ? '1 turn' : chat.turns + ' turns'
    return '#' + chat.number + status + ' · ' + turns + ' · ' + title
  })
  if (!menu) return console.log(labels.join('\n'))
  const index = await menu('Project chats · ' + chats.length, labels, { action: 'open' })
  return chats[index]?.number
}

function showContext(history, size) {
  const next = { role: 'user', content: '' }
  const { turns, used, reserve } = contextWindow([system, ...history, next], size)
  const bars = Math.round(used / size * 16)
  const meter = tint(used > size * 0.75 ? 'yellow' : 'cyan', '='.repeat(bars))
  console.log('[' + meter + ' '.repeat(16 - bars) + ']  ~' + used + ' / ' + size + ' tokens')
  console.log(turns + ' of ' + history.length / 2 + ' prior turns fit · ' + reserve + ' tokens reserved for replies')
}

export async function session({ store, names, question, confirm, picker, menu, task }) {
  let model = await choose(names, task ? null : picker)
  if (!model) return
  const rag = knowledge(store, names)
  let number
  let size = 4096
  let think = false
  const history = []
  if (!task) {
    console.log('\n' + tint('green', display(model)) + '  ·  ' + size + ' tokens  ·  /history  /new  /help')
    const last = store.chats()[0]
    if (last) console.log('Continue with /resume ' + last.number + '  ·  ' + display(last.title).replace(/\s+/g, ' ').slice(0, 52))
  }

  try {
    do {
      const label = number ? 'atom #' + number + ' > ' : 'atom > '
      const prompt = task || (await question(tint('cyan', label))).trim()
      if (!prompt) continue
      const [command, value] = prompt.split(/\s+/)
      if (command === '/exit') break
      if (command === '/help') {
        console.log(help)
        continue
      }
      if (command === '/history' || command === '/resume') {
        const selected = value ? Number(value.replace(/^#/, '')) : await showHistory(store, menu, number)
        if (selected === undefined) continue
        const rows = Number.isSafeInteger(selected) ? store.history(selected) : []
        if (!rows.length) {
          console.log('Chat not found in this folder. Try /history.')
          continue
        }
        number = selected
        history.length = 0
        for (const row of rows) {
          history.push({ role: 'user', content: row.question }, { role: 'assistant', content: row.answer })
        }
        console.log('Resumed #' + number + '\nYou: ' + display(rows.at(-1).question))
        console.log('Atom: ' + display(rows.at(-1).answer))
        showContext(history, size)
        continue
      }
      if (command === '/context') {
        if (value) {
          const requested = Number(value)
          if (!Number.isInteger(requested) || requested < 2048 || requested > 131072) {
            console.log('Choose 2048–131072 tokens within your model and memory limits.')
            continue
          }
          size = requested
        }
        showContext(history, size)
        continue
      }
      if (command === '/clear' || command === '/new') {
        number = undefined
        history.length = 0
        console.log('New chat. Saved chats are available in /history.')
        continue
      }
      if (command === '/think') {
        think = !think
        console.log(tint('magenta', think ? 'Extended reasoning requested.' : 'Short answers requested.'))
        continue
      }
      if (command === '/model') {
        model = await choose(names, picker, model) || model
        console.log(tint('green', 'Using ' + display(model)))
        continue
      }

      try {
        const docs = await rag.context(prompt)
        const user = { role: 'user', content: prompt }
        const answer = await solve(model, [system, ...history, user], confirm, { think, size, docs })
        number = store.save(prompt, answer, number)
        history.push(user, { role: 'assistant', content: answer })
      } catch (error) {
        if (task) throw error
        log('red', 'Atom: ' + error.message)
      }
    } while (!task)
  } finally {
    await rag.close()
  }
}
