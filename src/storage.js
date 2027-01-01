import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

export function openStore(home = join(homedir(), '.atom')) {
  mkdirSync(home, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(home, 'atom.db'))
  db.exec(`CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY, workspace TEXT, question TEXT, answer TEXT, chat INTEGER
  )`)
  const columns = db.prepare('PRAGMA table_info(history)').all()
  if (!columns.some(column => column.name === 'chat')) db.exec('ALTER TABLE history ADD COLUMN chat INTEGER')
  db.exec('CREATE INDEX IF NOT EXISTS workspace_chats ON history(workspace, chat)')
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
    save(question, answer, chat = null) {
      const result = db.prepare('INSERT INTO history(workspace, question, answer, chat) VALUES (?, ?, ?, ?)')
        .run(process.cwd(), question, answer, chat)
      return chat ?? result.lastInsertRowid
    },
    chats() {
      return db.prepare(`SELECT coalesce(chat, id) AS number, count(*) AS turns,
        max(CASE WHEN chat IS NULL THEN question END) AS title
        FROM history h WHERE workspace = ? GROUP BY number ORDER BY max(id) DESC`).all(process.cwd())
    },
    history(number) {
      return db.prepare(`SELECT question, answer FROM history
        WHERE workspace = ? AND coalesce(chat, id) = ? ORDER BY id`).all(process.cwd(), number)
    },
    close() { db.close() }
  }
}
