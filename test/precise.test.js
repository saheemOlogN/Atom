import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execute, mentionedFiles, undo } from '../src/tools.js'

test('edit changes one unique block and preserves bytes outside the previewed change', async t => {
  const cwd = process.cwd()
  const dir = mkdtempSync(join(tmpdir(), 'atom-edit-'))
  process.chdir(dir)
  t.after(() => {
    process.chdir(cwd)
    rmSync(dir, { recursive: true })
  })
  mkdirSync('src')
  const path = 'src/Card.jsx'
  const prefix = '// aaa\r\n'.repeat(2100)
  const original = prefix + 'const label = "Show"\r\nexport default label\r\n'
  writeFileSync(path, original)
  writeFileSync('Card.jsx', original)
  assert.deepEqual(mentionedFiles('Edit src/Card.jsx, skip missing.js and ../Card.jsx'), [path])
  const changes = []
  const edit = (oldText, newText, approve = assert.fail) =>
    execute({ name: 'edit', arguments: { path, oldText, newText } }, approve, changes)
  await assert.rejects(edit('', 'text'), /nonempty/)
  await assert.rejects(edit('aa', 'text'), /Multiple matches/)
  await assert.rejects(edit('Missing', 'text'), /No exact match/)
  await assert.rejects(edit('Show', '"'), /Syntax error/)
  await assert.rejects(execute({ name: 'write', arguments: { path, content: 'x' } }, assert.fail), /already exists/)
  assert.equal(changes.length, 0)
  const expected = original.replace('Show', () => '$& Reveal')
  await edit('"Show"\nexport', '"$& Reveal"\nexport', preview => {
    assert.ok(preview.before === original && preview.after === expected)
    return true
  })
  assert.ok(readFileSync(path, 'utf8') === expected)
  assert.ok(readFileSync('Card.jsx', 'utf8') === original)
  await undo(changes, () => true)
  assert.ok(readFileSync(path, 'utf8') === original)
})
