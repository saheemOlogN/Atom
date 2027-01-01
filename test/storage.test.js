import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore } from '../src/storage.js'

test('history persists across restarts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'atom-'))
  const store = openStore(dir)
  store.save('hello', 'world')
  store.close()
  const reopened = openStore(dir)
  assert.equal(reopened.recent()[0].answer, 'world')
  reopened.close()
  rmSync(dir, { recursive: true })
})
