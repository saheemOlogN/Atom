import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileApprovals } from '../src/review.js'
import { execute, undo } from '../src/tools.js'

test('automatic approvals only apply to file writes for one session', async () => {
  const choices = [2, 0, 0]
  const menu = () => choices.shift()
  const mode = fileApprovals(menu, () => false, () => {})
  const change = { file: 'hello.js', after: 'hello' }
  assert.equal(await mode.approve(change), true)
  assert.equal(mode.automatic, true)
  assert.equal(await mode.approve(change), true)
  assert.equal(await mode.approve('Run a command'), false)
  assert.equal(await mode.approve({ ...change, undo: true }), false)
  assert.equal(fileApprovals(menu, () => false).automatic, false)
  await mode.configure()
  assert.equal(mode.automatic, false)
  assert.equal(await mode.approve(change), false)
  assert.deepEqual(choices, [])
})

test('undo restores exact bytes, cancels safely and removes only files it created', async () => {
  const original = process.cwd()
  const folder = mkdtempSync(join(tmpdir(), 'atom-undo-'))
  const changes = []
  const file = 'test.js'
  const write = (content, approve = () => true) =>
    execute({ name: 'write', arguments: { path: file, content } }, approve, changes)
  process.chdir(folder)
  try {
    await write('denied', () => false)
    assert.equal(changes.length, 0)
    await write('first\r\n')
    await execute({ name: 'edit', arguments: { path: file, oldText: 'first\r\n', newText: 'second' } }, () => true, changes)
    await write('second')
    assert.equal(changes.length, 2)
    await undo(changes, () => false)
    assert.equal(readFileSync(file, 'utf8'), 'second')
    await undo(changes, () => true)
    assert.equal(readFileSync(file, 'utf8'), 'first\r\n')
    await undo(changes, preview => preview.remove && preview.undo)
    assert.equal(existsSync(file), false)
    assert.match(await undo(changes), /Nothing to undo/)
    await write('initial')
    await assert.rejects(undo(changes, () => {
      writeFileSync(file, 'manual')
      return true
    }), /changed/)
    await assert.rejects(undo(changes, () => true), /changed/)
    assert.equal(readFileSync(file, 'utf8'), 'manual')
    assert.equal(changes.length, 1)
  } finally {
    process.chdir(original)
    rmSync(folder, { recursive: true })
  }
})
