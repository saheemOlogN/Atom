import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { formatDiff, review } from '../src/review.js'
import { execute } from '../src/tools.js'

const update = { file: 'code.js', before: 'a\nb\nc\n', after: 'a\nx\nc\n' }

test('diff marks additions and removals with colors and line numbers', () => {
  const diff = formatDiff(update, (color, text) => color + ':' + text)
  assert.match(diff, /green:\+1  red:-1/)
  assert.match(diff, /red:\s+2\s+- b/)
  assert.match(diff, /green:\s+2\s+\+ x/)
  assert.match(diff, /3\s+3\s+c/)
})

test('new files, line ending changes and terminal controls are visible', () => {
  const diff = formatDiff({ file: 'new', after: 'first\n\x1b[2J' })
  assert.match(diff, /Create new/)
  assert.match(diff, /\\u001b/)
  assert.ok(!diff.includes('\x1b[2J'))
  assert.match(diff, /No newline/)
  assert.match(formatDiff({ file: 'x', before: 'a\r\n', after: 'a\n' }), /CRLF → LF/)
})

test('review displays the changes before asking and only accepts explicit approval', async () => {
  for (const choice of [undefined, 0, 1]) {
    let preview
    const approved = await review(update, (title, labels) => {
      assert.match(preview, /Update code.js/)
      assert.deepEqual(labels, ['Reject change', 'Accept change'])
      return choice
    }, text => { preview = text })
    assert.equal(approved, choice === 1)
  }
})

test('reject, cancel, accept and concurrent edits preserve the right file contents', async () => {
  const cwd = process.cwd()
  const dir = mkdtempSync(join(tmpdir(), 'atom-write-'))
  process.chdir(dir)
  const write = (path, content, approve) => execute({ name: 'write', arguments: { path, content } }, approve)
  try {
    const { file, before, after } = update
    const edit = (oldText, newText, approve) =>
      execute({ name: 'edit', arguments: { path: file, oldText, newText } }, approve)
    writeFileSync(file, before)
    await write('new/file.js', after, () => false)
    assert.equal(existsSync('new'), false)
    for (const choice of [undefined, 0]) {
      await edit('b', 'x', change => review(change, () => choice, () => {}))
      assert.equal(readFileSync(file, 'utf8'), before)
    }
    await edit('b', 'x', change => {
      assert.deepEqual(change, update)
      return true
    })
    assert.equal(readFileSync(file, 'utf8'), after)
    await assert.rejects(edit('x', 'b', () => {
      writeFileSync(file, 'another edit')
      return true
    }), /changed during review/)
    assert.equal(readFileSync(file, 'utf8'), 'another edit')
  } finally {
    process.chdir(cwd)
    rmSync(dir, { recursive: true })
  }
})
