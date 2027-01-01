import { on } from 'node:events'
import { emitKeypressEvents } from 'node:readline'
import { stdin, stdout } from 'node:process'
import { display, tint } from './terminal.js'

export async function pickModel(names, selected, embeddings = [], input = stdin, output = stdout) {
  const count = Math.min(names.length, Math.max(1, (output.rows || 24) - 5), 8)
  const width = Math.max(1, (output.columns || 80) - 5)
  const label = name => display(name).replace(/\s/g, ' ').slice(0, width)

  function draw() {
    const first = Math.max(0, selected - count + 1)
    const lines = names.slice(first, first + count).map((name, i) =>
      first + i === selected ? tint('cyan', '  › ' + label(name), output) : '    ' + label(name)
    )
    for (const line of lines) {
      output.clearLine(0)
      output.write(line + '\n')
    }
  }

  output.write('\n' + tint('bold', 'Atom  /  Local Ollama models', output) + '\n')
  if (embeddings.length) output.write('Embeddings: ' + display(embeddings.join(', ')) + '\n')
  output.write('↑ ↓ move   Enter select   Esc cancel\n')
  draw()

  const raw = input.isRaw
  input.ref?.()
  emitKeypressEvents(input)
  input.setRawMode(true)
  input.resume()
  try {
    for await (const [, key] of on(input, 'keypress')) {
      if (key.name === 'return' || key.name === 'enter') return names[selected]
      if (key.name === 'escape' || key.name === 'q' || (key.ctrl && key.name === 'c')) return
      if (key.name !== 'up' && key.name !== 'down') continue
      const direction = key.name === 'down' ? 1 : -1
      selected = (selected + direction + names.length) % names.length
      output.moveCursor(0, -count)
      draw()
    }
  } finally {
    input.pause()
    input.setRawMode(raw)
    input.unref?.()
  }
}
