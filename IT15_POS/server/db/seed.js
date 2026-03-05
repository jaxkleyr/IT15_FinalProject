/**
 * Seed: Only data required for
 * - Admin (Owner) Employee Management: Manager, Cashier, Accounting
 * - Super Admin User Management: Super Admin Accounts, Admin Accounts
 * All other tables are left empty.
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

  const companyId = 1
  const ownerId = 2
  const managerId = 3
  const cashierId = 4
  const accountingId = 5
  const superAdminId = 6

  // One company (for store / Admin scope)
  db.prepare(`INSERT INTO companies (company_id, company_name, address, contact_email, contact_number, status) VALUES (?, ?, ?, ?, ?, ?)`).run(companyId, 'Posera Store', '', '', '', 'active')

  // Users only:
  // - Super Admin Accounts (Super Admin User Management)
  db.prepare(`INSERT INTO users (user_id, company_id, full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(superAdminId, null, 'Super Admin', 'superadmin@posera.com', 'hash', 'SUPER ADMIN')

  // - Admin Accounts (Super Admin User Management)
  db.prepare(`INSERT INTO users (user_id, company_id, full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(ownerId, companyId, 'Admin Posera', 'admin@posera.com', 'hash', 'OWNER')

  // - Employee Management in Admin: Manager, Cashier, Accounting
  db.prepare(`INSERT INTO users (user_id, company_id, full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(managerId, companyId, 'Store Manager', 'manager@posera.com', 'hash', 'MANAGER')
  db.prepare(`INSERT INTO users (user_id, company_id, full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(cashierId, companyId, 'Store Cashier', 'cashier@posera.com', 'hash', 'CASHIER')
  db.prepare(`INSERT INTO users (user_id, company_id, full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(accountingId, companyId, 'Store Accounting', 'accounting@posera.com', 'hash', 'ACCOUNTING')

  db.close()
  console.log('Seed complete. Companies and users inserted. Log in with any seeded email and password: Posera@2026!')
}

run().catch((e) => {
  console.error('Seed failed:', e.message)
  process.exitCode = 1
})
