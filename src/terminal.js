import { createInterface } from 'node:readline/promises'
import { emitKeypressEvents } from 'node:readline'
import { stdin, stdout } from 'node:process'
import { styleText } from 'node:util'
import { PassThrough } from 'node:stream'
import { setImmediate } from 'node:timers/promises'

export const interactive = Boolean(stdin.isTTY && stdout.isTTY)

export function tint(color, text, stream = stdout) {
  if (!stream.isTTY || process.env.NO_COLOR || process.env.TERM === 'dumb') return text
  return styleText(color, text, { stream })
}

export function log(color, text) {
  console.error(tint(color, display(text), process.stderr))
}

export function display(value) {
  return String(value).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '')
}

export async function question(prompt, handleKeys) {
  const input = interactive ? new PassThrough() : stdin
  const terminal = createInterface({ input, output: stdout })
  const onKey = interactive && handleKeys?.(terminal)
  if (interactive) {
    stdin.setRawMode(true)
    if (onKey) {
      emitKeypressEvents(stdin)
      stdin.on('keypress', onKey)
      stdin.resume()
    } else stdin.pipe(input)
  }
  const cancel = new AbortController()
  terminal.once('close', () => cancel.abort())
  try {
    return await terminal.question(prompt, { signal: cancel.signal })
  } catch (error) {
    if (error.name === 'AbortError') return '/exit'
    throw error
  } finally {
    terminal.close()
    if (interactive) {
      if (onKey) stdin.off('keypress', onKey)
      else stdin.unpipe(input)
      stdin.pause()
      await setImmediate()
      stdin.setRawMode(false)
    }
  }
}
