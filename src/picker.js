import { on } from 'node:events'
import { emitKeypressEvents } from 'node:readline'
import { stdin, stdout } from 'node:process'
import { setImmediate } from 'node:timers/promises'
import { display, tint } from './terminal.js'

export async function pick(title, names, { selected = 0, input = stdin, output = stdout, colors, action = 'select' } = {}) {
  if (!names.length) return
  const count = Math.min(names.length, Math.max(1, (output.rows || 24) - 5), 8)
  const width = Math.max(1, (output.columns || 80) - 5)
  function label(name) {
    const text = display(name).replace(/\s/g, ' ')
    return text.length > width ? text.slice(0, width - 1) + '…' : text
  }

  function draw() {
    const first = Math.min(names.length - count, Math.max(0, selected - Math.floor(count / 2)))
    const lines = names.slice(first, first + count).map((name, i) =>
      first + i === selected ? tint(colors?.[selected] || 'cyan', '  › ' + label(name), output) : '    ' + label(name)
    )
    for (const line of lines) {
      output.clearLine(0)
      output.write(line + '\n')
    }
  }

  output.write('\n' + tint('bold', display(title), output) + '\n')
  output.write('↑ ↓ move   Enter ' + action + '   Esc cancel\n')
  draw()

  const raw = input.isRaw
  emitKeypressEvents(input)
  input.setRawMode(true)
  input.resume()
  try {
    for await (const [, key] of on(input, 'keypress')) {
      if (key.name === 'return' || key.name === 'enter') return selected
      if (key.name === 'escape' || key.name === 'q' || (key.ctrl && key.name === 'c')) return
      if (key.name === 'up') selected = (selected + names.length - 1) % names.length
      else if (key.name === 'down') selected = (selected + 1) % names.length
      else if (key.name === 'home') selected = 0
      else if (key.name === 'end') selected = names.length - 1
      else if (key.name === 'pageup') selected = Math.max(0, selected - count)
      else if (key.name === 'pagedown') selected = Math.min(names.length - 1, selected + count)
      else continue
      output.moveCursor(0, -count)
      draw()
    }
  } finally {
    input.pause()
    await setImmediate()
    input.setRawMode(raw)
  }
}

export async function pickModel(names, selected, embeddings = [], input = stdin, output = stdout) {
  const details = embeddings.length ? '\nEmbeddings: ' + embeddings.join(', ') : ''
  const index = await pick('Atom  /  Local Ollama models' + details, names, { selected, input, output })
  return names[index]
}
