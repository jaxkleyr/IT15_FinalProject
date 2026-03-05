-- IT15 POS Schema (from DATA_DIAGRAM.md)
-- SQLite compatible

CREATE TABLE IF NOT EXISTS companies (
  company_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_name VARCHAR(50),
  address VARCHAR(100),
  contact_email VARCHAR(80),
  contact_number VARCHAR(11),
  logo_url VARCHAR(255),
  status VARCHAR(20),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  user_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  full_name VARCHAR(50),
  email VARCHAR(80) UNIQUE,
  contact_number VARCHAR(11),
  address VARCHAR(200),
  password_hash VARCHAR(60),
  role VARCHAR(20),
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(company_id)
);

CREATE TABLE IF NOT EXISTS company_settings (
  company_id INTEGER PRIMARY KEY,
  tax_rate DECIMAL(5,2) DEFAULT 0,
  receipt_footer VARCHAR(500),
  currency VARCHAR(10) DEFAULT 'PHP',
  timezone VARCHAR(40),
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(company_id)
);

CREATE TABLE IF NOT EXISTS subscription_plans (
  plan_id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_name VARCHAR(30),
  price DECIMAL(7,2),
  duration_days INTEGER,
  enabled_modules VARCHAR(255),
  is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS subscriptions (
  subscription_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  plan_id INTEGER,
  start_date DATE,
  end_date DATE,
  payment_method VARCHAR(20),
  status VARCHAR(20),
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (plan_id) REFERENCES subscription_plans(plan_id)
);

CREATE TABLE IF NOT EXISTS categories (
  category_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  category_name VARCHAR(40),
  description VARCHAR(255),
  status VARCHAR(20) DEFAULT 'active',
  FOREIGN KEY (company_id) REFERENCES companies(company_id)
);

CREATE TABLE IF NOT EXISTS brands (
  brand_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  category_id INTEGER,
  brand_name VARCHAR(40),
  status VARCHAR(20) DEFAULT 'active',
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (category_id) REFERENCES categories(category_id)
);

CREATE TABLE IF NOT EXISTS products (
  product_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  category_id INTEGER,
  brand_id INTEGER,
  product_name VARCHAR(50),
  cost_price DECIMAL(7,2),
  selling_price DECIMAL(7,2),
  expiry_date DATE,
  current_stock INTEGER DEFAULT 0,
  min_level INTEGER DEFAULT 0,
  status VARCHAR(20) DEFAULT 'active',
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (category_id) REFERENCES categories(category_id),
  FOREIGN KEY (brand_id) REFERENCES brands(brand_id)
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  inventory_movement_id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER,
  quantity_change INTEGER,
  movement_type VARCHAR(20),
  reference_type VARCHAR(30),
  reference_id VARCHAR(50),
  reason VARCHAR(255),
  created_by INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(product_id),
  FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS suppliers (
  supplier_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  supplier_name VARCHAR(60),
  contact_person VARCHAR(60),
  contact_info VARCHAR(80),
  contact_details VARCHAR(120),
  address VARCHAR(100),
  status VARCHAR(20) DEFAULT 'active',
  FOREIGN KEY (company_id) REFERENCES companies(company_id)
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  purchase_order_id INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_id INTEGER,
  company_id INTEGER,
  created_by INTEGER,
  total_amount DECIMAL(10,2),
  status VARCHAR(20) DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  paid_at DATETIME,
  FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  po_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_order_id INTEGER,
  product_id INTEGER,
  quantity INTEGER,
  unit_cost DECIMAL(10,2),
  line_total DECIMAL(10,2),
  FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(purchase_order_id),
  FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE IF NOT EXISTS sales (
  sale_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  cashier_id INTEGER,
  total_amount DECIMAL(10,2),
  payment_method VARCHAR(20),
  sale_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(20) DEFAULT 'completed',
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (cashier_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS sale_items (
  sale_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER,
  product_id INTEGER,
  quantity INTEGER,
  price DECIMAL(10,2),
  FOREIGN KEY (sale_id) REFERENCES sales(sale_id),
  FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE IF NOT EXISTS refunds (
  refund_id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER,
  amount DECIMAL(10,2),
  reason VARCHAR(150),
  request_type VARCHAR(20) DEFAULT 'Refund',
  status VARCHAR(20) DEFAULT 'pending',
  approved_by INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (sale_id) REFERENCES sales(sale_id),
  FOREIGN KEY (approved_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS cash_sessions (
  cash_session_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  opening_cash DECIMAL(10,2),
  closing_cash DECIMAL(10,2),
  expected_closing DECIMAL(10,2),
  variance DECIMAL(10,2),
  opened_at DATETIME,
  closed_at DATETIME,
  status VARCHAR(20),
  FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS expenses (
  expense_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  expense_date DATE,
  category VARCHAR(40),
  description VARCHAR(255),
  amount DECIMAL(10,2),
  payment_method VARCHAR(20),
  receipt_attached INTEGER DEFAULT 0,
  status VARCHAR(20),
  created_by INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS supplier_requests (
  request_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  requested_by INTEGER,
  supplier_name VARCHAR(60),
  contact_person VARCHAR(60),
  contact_info VARCHAR(80),
  contact_details VARCHAR(120),
  address VARCHAR(100),
  reason VARCHAR(255),
  status VARCHAR(20) DEFAULT 'Pending',
  reviewed_by INTEGER,
  reviewed_at DATETIME,
  notes VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (requested_by) REFERENCES users(user_id),
  FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
);

-- Permission_Requests: request_type PRICE_CHANGE, STOCK_ADJUSTMENT, REFUND
-- Extended with product_id, current_price, requested_price, reason, source for PRICE_CHANGE
CREATE TABLE IF NOT EXISTS permission_requests (
  request_id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  requested_by INTEGER,
  request_type VARCHAR(30),
  status VARCHAR(20) DEFAULT 'pending',
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  product_id INTEGER,
  product_name VARCHAR(50),
  current_price DECIMAL(10,2),
  requested_price DECIMAL(10,2),
  discount_pct INTEGER,
  reason VARCHAR(500),
  source VARCHAR(80),
  reviewed_by INTEGER,
  reviewed_at DATETIME,
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (requested_by) REFERENCES users(user_id),
  FOREIGN KEY (product_id) REFERENCES products(product_id),
  FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS daily_sales_verification (
  company_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  verified_by INTEGER,
  verified_at DATETIME,
  PRIMARY KEY (company_id, date),
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  FOREIGN KEY (verified_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS cash_flow_audit (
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
);

CREATE TABLE IF NOT EXISTS petty_cash_entries (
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
);

CREATE TABLE IF NOT EXISTS petty_cash_fund (
  company_id INTEGER PRIMARY KEY,
  balance DECIMAL(10,2) DEFAULT 0,
  ceiling DECIMAL(10,2) DEFAULT 5000,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(company_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  audit_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  company_id INTEGER,
  module_name VARCHAR(40),
  submodule_name VARCHAR(40),
  action_type VARCHAR(20),
  reference_id INTEGER,
  details TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id),
  FOREIGN KEY (company_id) REFERENCES companies(company_id)
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_products_company ON products(company_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_product ON inventory_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_sales_company_date ON sales(company_id, sale_date);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_refunds_sale ON refunds(sale_id);
CREATE INDEX IF NOT EXISTS idx_permission_requests_company ON permission_requests(company_id);
CREATE INDEX IF NOT EXISTS idx_permission_requests_type ON permission_requests(request_type);

-- Notifications: for manager/cashier when admin approves or rejects requests (price, discount, supplier)
CREATE TABLE IF NOT EXISTS approval_notifications (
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
);
CREATE INDEX IF NOT EXISTS idx_approval_notifications_company ON approval_notifications(company_id);
CREATE INDEX IF NOT EXISTS idx_approval_notifications_target ON approval_notifications(target_user_id);
CREATE INDEX IF NOT EXISTS idx_approval_notifications_unread ON approval_notifications(target_user_id, read_at);

-- Personal info change requests (cashier/manager/accounting request profile updates; admin approves)
CREATE TABLE IF NOT EXISTS personal_info_requests (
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
);
CREATE INDEX IF NOT EXISTS idx_personal_info_requests_company ON personal_info_requests(company_id);
CREATE INDEX IF NOT EXISTS idx_personal_info_requests_status ON personal_info_requests(status);

-- Subscription payments (PayPal)
CREATE TABLE IF NOT EXISTS subscription_payments (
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
);
