import { stdout } from 'node:process'
import { tint } from './terminal.js'

const commands = [
  '/history       Browse this project’s chats',
  '/resume [id]   Continue a saved chat',
  '/context [n]   Inspect or resize the context window',
  '/new           Start a fresh chat',
  '/clear         Start fresh and keep saved chats',
  '/model         Choose another model',
  '/think         Toggle extended reasoning',
  '/approvals     Change file approval mode',
  '/undo          Revert the last file change',
  '/help          Show all commands',
  '/exit          Leave Atom'
]

export const help = commands.join('\n')

export function commandInput(terminal, output = stdout) {
  let matches = []
  let index = 0

  function draw() {
    const count = Math.min(matches.length, Math.max(1, output.rows - 3))
    const first = Math.min(matches.length - count, Math.max(0, index - count + 1))
    for (let i = first; i < first + count; i++) {
      const label = matches[i].slice(0, Math.max(1, output.columns - 5))
      output.write('\n' + (i === index ? tint('cyan', '  › ' + label, output) : '    ' + label))
    }
    output.moveCursor(0, -count)
    output.cursorTo(terminal.getCursorPos().cols)
  }

  return (text, key) => {
    if (matches.length) {
      output.clearScreenDown()
      if (key.name === 'up' || key.name === 'down') {
        const step = key.name === 'down' ? 1 : -1
        index = (index + step + matches.length) % matches.length
        return draw()
      }
      const enter = key.name === 'return' || key.name === 'enter'
      if (enter || key.name === 'escape' || key.name === 'tab') {
        const name = matches[index].split(' ')[0]
        matches = []
        terminal.write(null, { ctrl: true, name: 'u' })
        if (key.name !== 'escape') terminal.write(name + (enter ? '\n' : ' '))
        return
      }
    }
    terminal.write(text, key)
    const line = terminal.line
    index = 0
    matches = /^\/[a-z]*$/.test(line) && terminal.cursor === line.length
      ? commands.filter(command => command.startsWith(line))
      : []
    if (matches.length) draw()
  }
}
