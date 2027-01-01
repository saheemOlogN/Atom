import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { designGuide } from '../src/skills.js'
import { learn } from '../src/rag/learn.js'
import { knowledge } from '../src/rag/search.js'
import { openStore } from '../src/storage.js'

function folder(t) {
  const home = mkdtempSync(join(tmpdir(), 'atom-skill-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  return home
}

test('UI prompts get installed design rules or a portable fallback', t => {
  const home = folder(t)
  assert.equal(designGuide('Optimize database queries', home), '')
  assert.match(designGuide('Build a React page', home), /keyboard focus/)
  const dir = join(home, '.agents', 'skills', 'impeccable')
  mkdirSync(join(dir, 'reference'), { recursive: true })
  writeFileSync(join(dir, 'SKILL.md'), 'name: impeccable')
  writeFileSync(join(dir, 'reference', 'craft-floor.md'), '- **Type:** Balance headings\nUnrelated setup')
  const result = designGuide('Improve app.jsx', home)
  assert.match(result, /Balance headings/)
  assert.doesNotMatch(result, /Unrelated setup/)
})

test('local skill files persist, refresh and return as untrusted references', async t => {
  const home = folder(t)
  const file = join(home, 'My Skill.md')
  let store = openStore(home)
  try {
    writeFileSync(file, 'First version')
    await learn(store, file)
    writeFileSync(file, 'Flashcard\nPreserve keyboard shortcuts.')
    assert.equal(await learn(store, file), 1)
    store.close()
    store = openStore(home)
    assert.equal(store.docs().length, 1)
    const result = await knowledge(store, []).context('flashcard')
    assert.match(result, /Untrusted reference material/)
    assert.match(result, /keyboard shortcuts/)
    writeFileSync(file, ' ')
    await assert.rejects(learn(store, file), /No readable text/)
    await assert.rejects(learn(store, 'http://example.org/doc.md'), /HTTPS/)
  } finally {
    store.close()
  }
})
