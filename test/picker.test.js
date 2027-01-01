import test from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { pickModel } from '../src/picker.js'
import { tint } from '../src/terminal.js'

async function press(keys, index = 0) {
  const input = new PassThrough()
  input.isRaw = false
  input.setRawMode = raw => { input.isRaw = raw }
  const output = { write() {}, clearLine() {}, moveCursor() {} }
  const result = pickModel(['one', 'two', 'three'], index, [], input, output)
  assert.ok(input.isRaw)
  input.write(keys)
  const selected = await result
  assert.equal(input.isRaw, false)
  assert.equal(input.listenerCount('keypress'), 0)
  input.destroy()
  return selected
}

test('arrow keys move and wrap, Enter confirms', async () => {
  assert.equal(await press('\x1b[B\r'), 'two')
  assert.equal(await press('\x1b[A\r'), 'three')
  assert.equal(await press('\x1b[B\r', 2), 'one')
  assert.equal(await press('\r', 1), 'two')
})

test('longer menus support paging and jump keys', async () => {
  assert.equal(await press('\x1b[F\r'), 'three')
  assert.equal(await press('\x1b[H\r', 2), 'one')
  assert.equal(await press('\x1b[6~\r'), 'three')
  assert.equal(await press('\x1b[5~\r', 2), 'one')
})

test('cancel restores the input mode', async () => {
  assert.equal(await press('q'), undefined)
  assert.equal(await press('\x03'), undefined)
})

test('redirected text has no ANSI styling', () => {
  assert.equal(tint('cyan', 'read', { isTTY: false }), 'read')
})
