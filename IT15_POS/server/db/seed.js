/**
 * Seed: Only the Super Admin user (superadmin@posera.com).
 * No companies or other users. All other tables remain empty.
 */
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

  // Clear all tables (child tables first to avoid FK violations)
  const tablesToClear = [
    'sale_items', 'sales', 'refunds', 'purchase_order_items', 'purchase_orders',
    'inventory_movements', 'permission_requests', 'supplier_requests', 'personal_info_requests',
    'approval_notifications', 'subscription_payments', 'subscriptions', 'expenses',
    'cash_sessions', 'audit_logs', 'petty_cash_entries', 'cash_flow_audit',
    'daily_sales_verification', 'products', 'brands', 'categories', 'suppliers',
    'company_settings', 'petty_cash_fund', 'subscription_plans',
    'users', 'companies',
  ]
  for (const table of tablesToClear) {
    try {
      db.prepare(`DELETE FROM ${table}`).run()
    } catch (e) {
      if (!e.message || !e.message.includes('no such table')) throw e
    }
  }

  const superAdminId = 1

  // Only Super Admin user (no company)
  db.prepare(`INSERT INTO users (user_id, company_id, full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(superAdminId, null, 'Super Admin', 'superadmin@posera.com', 'hash', 'SUPER ADMIN')

  db.close()
  console.log('Seed complete. Only superadmin@posera.com inserted. Log in with superadmin@posera.com and password: SuperAdmin@POSERA2024!')
}

run().catch((e) => {
  console.error('Seed failed:', e.message)
  process.exitCode = 1
})
