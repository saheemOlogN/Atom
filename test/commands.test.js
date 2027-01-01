import test from 'node:test'
import assert from 'node:assert/strict'
import { commandInput } from '../src/commands.js'

function prompt() {
  const terminal = {
    line: '', get cursor() { return this.line.length },
    getCursorPos() { return { cols: this.cursor } },
    write(text, key) { this.line = key?.ctrl ? '' : this.line + text }
  }
  const output = {
    rows: 24, columns: 80, text: '',
    write(text) { this.text += text },
    clearScreenDown() { this.text = '' },
    moveCursor() {}, cursorTo() {}
  }
  const press = commandInput(terminal, output)
  function type(text) {
    for (const char of text) press(char, { name: char })
  }
  return { terminal, output, type, key: name => press('', { name }) }
}

test('slash shows commands immediately and arrows select a command', () => {
  const { terminal, output, type, key } = prompt()
  type('/')
  assert.match(output.text, /\/undo/)
  assert.match(output.text, /\/approvals/)
  key('down')
  key('return')
  assert.equal(terminal.line, '/resume\n')
})

test('filter, tab, cancel and paths behave independently', () => {
  const { terminal, output, type, key } = prompt()
  type('/un')
  assert.match(output.text, /\/undo/)
  assert.doesNotMatch(output.text, /\/history/)
  key('escape')
  assert.equal(terminal.line, '')
  type('/con')
  key('tab')
  type('8192')
  assert.equal(terminal.line, '/context 8192')
  const plain = prompt()
  plain.type('Read src/index.js')
  assert.equal(plain.output.text, '')
  assert.equal(plain.terminal.line, 'Read src/index.js')
})
