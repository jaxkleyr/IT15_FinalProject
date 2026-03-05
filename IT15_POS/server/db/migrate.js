/**
 * One-time migration: add new columns and tables for Permission Requests (personal info),
 * Categories description, Brands category, Supplier contact_person/contact_details, Users address,
 * and subscription_payments. Safe to run multiple times (skips if column/table exists).
 */
import { init, getDb } from './database.js'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const dbPath = join(__dirname, 'pos.db')

function runSql(db, sql) {
  try {
    db.exec(sql)
    return true
  } catch (e) {
    if (e.message && (e.message.includes('duplicate column') || e.message.includes('already exists'))) return false
    throw e
  }
}

async function run() {
  await init({ path: dbPath })
  const db = getDb()
  try {
    runSql(db, 'ALTER TABLE categories ADD COLUMN description VARCHAR(255)')
    runSql(db, 'ALTER TABLE brands ADD COLUMN category_id INTEGER REFERENCES categories(category_id)')
    runSql(db, 'ALTER TABLE suppliers ADD COLUMN contact_person VARCHAR(60)')
    runSql(db, 'ALTER TABLE suppliers ADD COLUMN contact_details VARCHAR(120)')
    runSql(db, 'ALTER TABLE supplier_requests ADD COLUMN contact_person VARCHAR(60)')
    runSql(db, 'ALTER TABLE supplier_requests ADD COLUMN contact_details VARCHAR(120)')
    runSql(db, 'ALTER TABLE users ADD COLUMN address VARCHAR(200)')
    const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf8')
    if (schema.includes('personal_info_requests')) {
      runSql(db, `CREATE TABLE IF NOT EXISTS personal_info_requests (
        request_id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        requested_by INTEGER NOT NULL,
        status VARCHAR(20) DEFAULT 'pending',
        current_full_name VARCHAR(50),
        requested_full_name VARCHAR(50),
        current_email VARCHAR(80),
        requested_email VARCHAR(80),
        current_contact_number VARCHAR(11),
        requested_contact_number VARCHAR(11),
        current_address VARCHAR(200),
        requested_address VARCHAR(200),
        reason VARCHAR(500),
        reviewed_by INTEGER,
        reviewed_at DATETIME,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(company_id),
        FOREIGN KEY (requested_by) REFERENCES users(user_id),
        FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
      )`)
      runSql(db, 'CREATE INDEX IF NOT EXISTS idx_personal_info_requests_company ON personal_info_requests(company_id)')
      runSql(db, 'CREATE INDEX IF NOT EXISTS idx_personal_info_requests_status ON personal_info_requests(status)')
    }
    runSql(db, `CREATE TABLE IF NOT EXISTS approval_notifications (
      notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL,
      target_user_id INTEGER,
      target_role VARCHAR(20),
      request_type VARCHAR(30),
      reference_id VARCHAR(50),
      title VARCHAR(100),
      message TEXT,
      read_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (company_id) REFERENCES companies(company_id),
      FOREIGN KEY (target_user_id) REFERENCES users(user_id)
    )`)
    runSql(db, 'CREATE INDEX IF NOT EXISTS idx_approval_notifications_company ON approval_notifications(company_id)')
    runSql(db, 'CREATE INDEX IF NOT EXISTS idx_approval_notifications_target ON approval_notifications(target_user_id)')
    runSql(db, `CREATE TABLE IF NOT EXISTS subscription_payments (
      payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER,
      subscription_id INTEGER,
      amount DECIMAL(10,2),
      currency VARCHAR(10) DEFAULT 'PHP',
      payment_method VARCHAR(20),
      paypal_order_id VARCHAR(100),
      paypal_payer_id VARCHAR(100),
      status VARCHAR(30),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (company_id) REFERENCES companies(company_id),
      FOREIGN KEY (subscription_id) REFERENCES subscriptions(subscription_id)
    )`)
    runSql(db, `CREATE TABLE IF NOT EXISTS daily_sales_verification (
      company_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      verified_by INTEGER,
      verified_at DATETIME,
      PRIMARY KEY (company_id, date),
      FOREIGN KEY (company_id) REFERENCES companies(company_id),
      FOREIGN KEY (verified_by) REFERENCES users(user_id)
    )`)
    runSql(db, 'ALTER TABLE purchase_orders ADD COLUMN paid_at DATETIME')
    runSql(db, `CREATE TABLE IF NOT EXISTS cash_flow_audit (
      entry_id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL,
      entry_type VARCHAR(20) NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      description VARCHAR(255),
      justification TEXT,
      status VARCHAR(20) DEFAULT 'pending',
      created_by INTEGER,
      approved_by INTEGER,
      approved_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (company_id) REFERENCES companies(company_id),
      FOREIGN KEY (created_by) REFERENCES users(user_id),
      FOREIGN KEY (approved_by) REFERENCES users(user_id)
    )`)
    runSql(db, `CREATE TABLE IF NOT EXISTS petty_cash_entries (
      entry_id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL,
      entry_type VARCHAR(20) NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      description VARCHAR(255),
      status VARCHAR(20) DEFAULT 'pending',
      receipt_available INTEGER DEFAULT 0,
      source VARCHAR(80),
      note VARCHAR(255),
      requested_by INTEGER,
      created_by INTEGER,
      approved_by INTEGER,
      approved_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (company_id) REFERENCES companies(company_id),
      FOREIGN KEY (requested_by) REFERENCES users(user_id),
      FOREIGN KEY (created_by) REFERENCES users(user_id),
      FOREIGN KEY (approved_by) REFERENCES users(user_id)
    )`)
    runSql(db, `CREATE TABLE IF NOT EXISTS petty_cash_fund (
      company_id INTEGER PRIMARY KEY,
      balance DECIMAL(10,2) DEFAULT 0,
      ceiling DECIMAL(10,2) DEFAULT 5000,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (company_id) REFERENCES companies(company_id)
    )`)
    console.log('Migration completed.')
  } finally {
    db.close()
  }
}

run().catch((e) => {
  console.error('Migration failed:', e.message)
  process.exitCode = 1
})
