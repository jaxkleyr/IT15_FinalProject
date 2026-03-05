/**
 * SQLite via sql.js (pure JS, no native build). Compatible API with better-sqlite3
 * so routes can use getDb(), db.prepare().all/get/run(), db.exec(), db.close().
 */
import initSqlJs from 'sql.js'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const defaultDbPath = join(__dirname, 'pos.db')

let SQL = null
let db = null
let dbPath = defaultDbPath

function createWrapper(innerDb, path) {
  return {
    exec(sql) {
      innerDb.exec(sql)
    },
    prepare(sql) {
      return {
        all(...params) {
          const stmt = innerDb.prepare(sql)
          stmt.bind(params)
          const rows = []
          while (stmt.step()) rows.push(stmt.getAsObject())
          stmt.free();
          return rows
        },
        get(...params) {
          const stmt = innerDb.prepare(sql)
          stmt.bind(params)
          const row = stmt.step() ? stmt.getAsObject() : undefined
          stmt.free();
          return row
        },
        run(...params) {
          innerDb.run(sql, params)
          const result = innerDb.exec('SELECT last_insert_rowid() AS id')
          const lastInsertRowid = result.length && result[0].values && result[0].values[0]
            ? result[0].values[0][0]
            : 0
          return { lastInsertRowid }
        },
      }
    },
    close() {
      try {
        const data = innerDb.export();
        writeFileSync(path, Buffer.from(data))
      } catch (e) {
        console.error('Failed to persist database:', e.message)
      }
    },
  }
}

/**
 * Initialize the database. Load from file or create new. Must be called before getDb().
 * @param {{ path?: string }} options - optional path to pos.db (default: server/db/pos.db)
 */
export async function init(options = {}) {
  const path = options.path ?? defaultDbPath
  dbPath = path
  if (!SQL) {
    SQL = await initSqlJs()
  }
  const fileBuffer = existsSync(path)
    ? readFileSync(path)
    : null
  db = new SQL.Database(fileBuffer)
  return db
}

/**
 * Return a wrapper with prepare/exec/close. Use after init().
 */
export function getDb() {
  if (!db) {
    throw new Error('Database not initialized. Call init() first (e.g. server startup or npm run server:init).')
  }
  return createWrapper(db, dbPath)
}

/** Clear the db reference so getDb() will throw until init() is called again. Used when startup init fails. */
export function clearDb() {
  db = null
}
