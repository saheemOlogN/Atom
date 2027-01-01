import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore } from '../src/storage.js'
import { DatabaseSync } from 'node:sqlite'

test('upgrades legacy messages without merging chats or exposing other projects', () => {
  const dir = mkdtempSync(join(tmpdir(), 'atom-old-'))
  const db = new DatabaseSync(join(dir, 'atom.db'))
  db.exec('CREATE TABLE history (id INTEGER PRIMARY KEY, workspace TEXT, question TEXT, answer TEXT)')
  const add = db.prepare('INSERT INTO history VALUES (?, ?, ?, ?)')
  add.run(1, process.cwd(), 'original', 'first')
  add.run(2, 'other workspace', 'private', 'private')
  db.close()
  const store = openStore(dir)
  try {
    assert.equal(store.chats().length, 1)
    assert.equal(store.history(1)[0].answer, 'first')
    assert.deepEqual(store.history(2), [])
    store.save('follow up', 'second', 1)
    assert.equal(store.chats()[0].turns, 2)
  } finally {
    store.close()
    rmSync(dir, { recursive: true })
  }
})

test('history persists across restarts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'atom-'))
  const store = openStore(dir)
  const chat = store.save('hello', 'world')
  store.save('more', 'answers', chat)
  const other = store.save('new', 'chat')
  store.close()
  const reopened = openStore(dir)
  assert.equal(reopened.chats()[0].number, other)
  assert.equal(reopened.chats()[1].title, 'hello')
  assert.equal(reopened.chats()[1].turns, 2)
  assert.deepEqual(reopened.history(chat).map(row => row.answer), ['world', 'answers'])
  reopened.close()
  rmSync(dir, { recursive: true })
})
