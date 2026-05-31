const path = require('path')
const Database = require('better-sqlite3')

const dbPath = path.join(__dirname, '..', 'test-fallback.db')
console.log('Trying to open database at:', dbPath)
try {
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.exec('CREATE TABLE IF NOT EXISTS test (id INTEGER PRIMARY KEY, name TEXT)')
  db.prepare('INSERT INTO test (name) VALUES (?)').run('hello')
  const row = db.prepare('SELECT * FROM test').get()
  console.log('Success:', row)
  db.close()
  require('fs').unlinkSync(dbPath)
} catch (err) {
  console.error('Failed:', err.message)
}
