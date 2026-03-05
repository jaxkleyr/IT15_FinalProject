import express from 'express'
import cors from 'cors'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { readFileSync } from 'fs'
import { init, getDb, clearDb } from './db/database.js'
import managerRoutes from './routes/manager.js'
import billingRoutes from './routes/billing.js'
import authRoutes from './routes/auth.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = process.env.PORT || 3001

const dbDir = join(__dirname, 'db')
const dbPath = join(dbDir, 'pos.db')
const schemaPath = join(dbDir, 'schema.sql')

async function ensureDatabase() {
  try {
    await init({ path: dbPath })
    const schema = readFileSync(schemaPath, 'utf8')
    const db = getDb()
    try {
      const tableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='companies'").get()
      if (!tableCheck) {
        db.exec(schema)
        console.log('Database schema applied at', dbPath)
      }
    } finally {
      db.close()
    }
  } catch (e) {
    console.error('Database init failed:', e.message)
    console.error('Run from project root: npm install  then  npm run server:init  (and  npm run server:seed  for sample data)')
    clearDb()
  }
}

async function start() {
  await ensureDatabase()

  app.use(cors({ origin: true }))
  app.use(express.json())

  // Health must not depend on DB — always return 200 so manager UI can detect server is up
  app.get('/api/v1/health', (req, res) => {
    try {
      res.status(200).json({ ok: true, status: 'healthy', timestamp: new Date().toISOString() })
    } catch (e) {
      res.status(200).json({ ok: true, status: 'degraded', timestamp: new Date().toISOString() })
    }
  })

  app.use('/api/v1/manager', managerRoutes)
  app.use('/api/manager', managerRoutes)
  app.use('/api/auth', authRoutes)
  // Mount manager at /api so frontend paths /api/products, /api/purchaseorders, /api/auditlogs, /api/suppliers work
  app.use('/api', managerRoutes)
  app.use('/api', billingRoutes)

  app.listen(PORT, () => {
    console.log(`IT15 POS API running at http://localhost:${PORT}`)
  })
}

start().catch((e) => {
  console.error('Server failed to start:', e)
  process.exitCode = 1
})
