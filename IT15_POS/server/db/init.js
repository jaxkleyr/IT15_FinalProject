import { init, getDb } from './database.js'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const dbPath = join(__dirname, 'pos.db')

async function run() {
  await init({ path: dbPath })
  const db = getDb()
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf8')
  db.exec(schema)
  db.close()
  console.log('Database initialized at', dbPath)
}

run()
