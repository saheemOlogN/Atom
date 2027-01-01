import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { styleText } from 'node:util'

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

export async function question(prompt) {
  stdin.ref?.()
  const terminal = createInterface({ input: stdin, output: stdout })
  try {
    return await terminal.question(prompt)
  } finally {
    terminal.close()
  }
}

export async function confirm(preview) {
  if (!interactive) return false
  console.log('\n' + display(preview).trimEnd() + '\n')
  const answer = await question(tint('yellow', 'Approve once? [y/N] '))
  return /^y(es)?$/i.test(answer.trim())
}
