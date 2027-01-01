import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

export function openStore(home = join(homedir(), '.atom')) {
  mkdirSync(home, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(home, 'atom.db'))
  db.exec(`CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY, workspace TEXT, question TEXT, answer TEXT
  )`)
  db.exec('CREATE TABLE IF NOT EXISTS docs (source TEXT PRIMARY KEY, chunks TEXT)')
  return {
    home,
    learn(source, chunks) {
      db.prepare('INSERT OR REPLACE INTO docs VALUES (?, ?)').run(source, JSON.stringify(chunks))
    },
    docs() {
      return db.prepare('SELECT * FROM docs').all().flatMap(row =>
        JSON.parse(row.chunks).map(text => ({ source: row.source, text })))
    },
    save(question, answer) {
      db.prepare('INSERT INTO history(workspace, question, answer) VALUES (?, ?, ?)')
        .run(process.cwd(), question, answer)
    },
    recent() {
      return db.prepare('SELECT question, answer FROM history WHERE workspace = ? ORDER BY id DESC LIMIT 5')
        .all(process.cwd()).reverse()
    },
    close() { db.close() }
  }
}
