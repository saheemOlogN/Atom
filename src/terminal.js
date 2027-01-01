import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'

export const interactive = Boolean(stdin.isTTY && stdout.isTTY)

export function display(value) {
  return String(value).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '')
}

export async function question(prompt) {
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
  const answer = await question('Approve once? [y/N] ')
  return /^y(es)?$/i.test(answer.trim())
}
