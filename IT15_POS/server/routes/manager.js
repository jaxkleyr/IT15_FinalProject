import { Router } from 'express'
import { getDb } from '../db/database.js'

const router = Router()
const COMPANY_ID = 1
const MANAGER_ID = 3

function getCompanyId(req) {
  const h = req.headers
  return Number(h['x-company-id'] || h['X-Company-Id'] || h['x-tenant-id']) || COMPANY_ID
}

// If DB unavailable (not initialized or any error), return 503 so UI shows clear instructions
router.use((req, res, next) => {
  try {
    getDb()
    next()
  } catch (e) {
    console.error('[Manager API] getDb failed:', e && e.message)
    return res.status(503).json({
      error: 'Database unavailable.',
      hint: 'From project root run: npm run server:init  then  npm run server:seed  then  npm run server',
    })
  }
})

// Catch any thrown error in routes and return 500 with message (so frontend can show it)
router.use((err, req, res, next) => {
  console.error('[Manager API] Route error:', err && err.message)
  res.status(500).json({ error: (err && err.message) || 'Internal server error' })
})

// ----- Products (CRUD, brands/categories from admin) -----
router.get('/products', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT p.product_id, p.product_name, p.cost_price, p.selling_price, p.expiry_date, p.current_stock, p.min_level,
             p.status, c.category_name, b.brand_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.category_id
      LEFT JOIN brands b ON p.brand_id = b.brand_id
      WHERE p.company_id = ?
    `).all(companyId)
    db.close()
    const list = rows.map(r => ({
      product_id: r.product_id,
      product_name: r.product_name,
      category_name: r.category_name || '',
      brand_name: r.brand_name || '',
      cost_price: r.cost_price,
      selling_price: r.selling_price,
      expiry_date: r.expiry_date || '',
      current_stock: r.current_stock ?? 0,
      min_level: r.min_level ?? 0,
      status: r.status === 'inactive' ? 'Archived' : (r.status === 'active' ? 'Active' : r.status),
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/brands', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT b.brand_id, b.brand_name, b.category_id, c.category_name
      FROM brands b
      LEFT JOIN categories c ON b.category_id = c.category_id
      WHERE b.company_id = ? AND b.status = ?
    `).all(companyId, 'active')
    db.close()
    res.json(rows.map(r => ({ brand_id: r.brand_id, brand_name: r.brand_name, category_id: r.category_id ?? null, category_name: r.category_name ?? '' })))
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/categories', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare('SELECT category_id, category_name, description FROM categories WHERE company_id = ? AND status = ?').all(companyId, 'active')
    db.close()
    res.json(rows.map(r => ({ category_id: r.category_id, category_name: r.category_name, description: r.description ?? '' })))
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

function resolveCategoryId(db, companyId, categoryIdOrName) {
  if (categoryIdOrName == null || categoryIdOrName === '') return null
  const n = Number(categoryIdOrName)
  if (Number.isInteger(n)) return n
  const name = String(categoryIdOrName).trim()
  if (!name) return null
  const r = db.prepare('SELECT category_id FROM categories WHERE company_id = ? AND LOWER(TRIM(category_name)) = LOWER(?)').get(companyId, name)
  return r?.category_id ?? null
}
function resolveBrandId(db, companyId, brandIdOrName) {
  if (brandIdOrName == null || brandIdOrName === '') return null
  const n = Number(brandIdOrName)
  if (Number.isInteger(n)) return n
  const name = String(brandIdOrName).trim()
  if (!name) return null
  const r = db.prepare('SELECT brand_id FROM brands WHERE company_id = ? AND LOWER(TRIM(brand_name)) = LOWER(?)').get(companyId, name)
  return r?.brand_id ?? null
}

router.post('/products', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { product_name, category_id, brand_id, category_name, brand_name, cost_price, selling_price, expiry_date, status } = req.body
    const catId = resolveCategoryId(db, companyId, category_id ?? category_name)
    const brId = resolveBrandId(db, companyId, brand_id ?? brand_name)
    const hasCategory = category_id != null || (category_name != null && category_name !== '')
    const hasBrand = brand_id != null || (brand_name != null && brand_name !== '')
    if (hasCategory && catId == null) {
      db.close()
      return res.status(400).json({ error: 'Category not found. Ensure the category exists in the system (e.g. create it in Admin first or use the Manager seed).' })
    }
    if (hasBrand && brId == null) {
      db.close()
      return res.status(400).json({ error: 'Brand not found. Ensure the brand exists in the system (e.g. create it in Admin first or use the Manager seed).' })
    }
    const result = db.prepare(`
      INSERT INTO products (company_id, category_id, brand_id, product_name, cost_price, selling_price, expiry_date, current_stock, min_level, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
    `).run(companyId, catId, brId, product_name, cost_price, selling_price, expiry_date || null, (status || 'active').toLowerCase())
    db.close()
    res.status(201).json({ product_id: result.lastInsertRowid })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.put('/products/:id', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = Number(req.params.id)
    const { product_name, category_id, brand_id, category_name, brand_name, cost_price, selling_price, expiry_date, status } = req.body
    const catId = resolveCategoryId(db, companyId, category_id ?? category_name)
    const brId = resolveBrandId(db, companyId, brand_id ?? brand_name)
    const hasCategory = category_id != null || (category_name != null && category_name !== '')
    const hasBrand = brand_id != null || (brand_name != null && brand_name !== '')
    if (hasCategory && catId == null) {
      db.close()
      return res.status(400).json({ error: 'Category not found. Ensure the category exists in the system.' })
    }
    if (hasBrand && brId == null) {
      db.close()
      return res.status(400).json({ error: 'Brand not found. Ensure the brand exists in the system.' })
    }
    const st = (status || 'active').toLowerCase()
    const statusVal = st === 'archived' ? 'inactive' : st
    db.prepare(`
      UPDATE products SET product_name=?, category_id=?, brand_id=?, cost_price=?, selling_price=?, expiry_date=?, status=?
      WHERE product_id = ? AND company_id = ?
    `).run(product_name, catId, brId, cost_price, selling_price, expiry_date || null, statusVal, id, companyId)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/products/:id/status', (req, res) => {
  try {
    const db = getDb()
    const id = Number(req.params.id)
    const { status } = req.body
    const s = (status === 'Archived' || status === 'inactive') ? 'inactive' : 'active'
    db.prepare('UPDATE products SET status = ? WHERE product_id = ? AND company_id = ?').run(s, id, getCompanyId(req))
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Inventory: stock overview, expiry, movements, adjustments -----
function stockStatus(current, minLevel) {
  if (current <= 0 || current < minLevel * 0.5) return 'Critical'
  if (current < minLevel) return 'Low'
  return 'Normal'
}

router.get('/inventory', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT p.product_id, p.product_name, p.current_stock, p.min_level, p.expiry_date
      FROM products p WHERE p.company_id = ?
    `).all(companyId)
    db.close()
    const list = rows.map(r => ({
      product_id: r.product_id,
      product_name: r.product_name,
      current_stock: r.current_stock ?? 0,
      min_level: r.min_level ?? 0,
      expiry_date: r.expiry_date || '',
      status: stockStatus(r.current_stock ?? 0, r.min_level ?? 0),
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/inventory/movements', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT m.inventory_movement_id AS movement_id, p.product_name, m.movement_type, m.quantity_change, m.reference_id AS reference, m.created_at
      FROM inventory_movements m
      JOIN products p ON m.product_id = p.product_id
      WHERE p.company_id = ?
      ORDER BY m.created_at DESC
    `).all(companyId)
    db.close()
    const list = rows.map(r => ({
      movement_id: r.movement_id,
      product_name: r.product_name,
      movement_type: r.movement_type === 'STOCK_IN' ? 'IN' : r.movement_type === 'STOCK_OUT' ? 'OUT' : r.movement_type,
      quantity_change: r.quantity_change,
      reference: r.reference || '',
      created_at: r.created_at,
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/inventory/adjustments', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { product_id, quantity_change, type, reason } = req.body
    const product = db.prepare('SELECT product_id, current_stock FROM products WHERE product_id = ? AND company_id = ?').get(product_id, companyId)
    if (!product) {
      db.close()
      return res.status(404).json({ error: 'Product not found' })
    }
    const newStock = Math.max(0, (product.current_stock || 0) + Number(quantity_change))
    db.prepare('UPDATE products SET current_stock = ? WHERE product_id = ?').run(newStock, product_id)
    const refId = 'ADJ-' + Date.now()
    db.prepare(`
      INSERT INTO inventory_movements (product_id, quantity_change, movement_type, reference_type, reference_id, reason, created_by)
      VALUES (?, ?, 'ADJUSTMENT', 'ADJUSTMENT', ?, ?, ?)
    `).run(product_id, Number(quantity_change), refId, reason || '', MANAGER_ID)
    db.close()
    res.status(201).json({ ok: true, adjustment_id: refId })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/inventory/adjustments', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT m.inventory_movement_id, m.reference_id, p.product_name, p.current_stock AS current_stock, m.quantity_change, m.reason, m.created_at
      FROM inventory_movements m
      JOIN products p ON m.product_id = p.product_id
      WHERE p.company_id = ? AND m.movement_type = 'ADJUSTMENT'
      ORDER BY m.created_at DESC
    `).all(companyId)
    const user = db.prepare('SELECT full_name FROM users WHERE user_id = ?').get(MANAGER_ID)
    db.close()
    const list = rows.map(r => ({
      adjustment_id: r.reference_id || 'ADJ-' + r.inventory_movement_id,
      product_name: r.product_name,
      current_stock: r.current_stock,
      quantity_change: r.quantity_change,
      reason: r.reason || '—',
      type: 'Correction',
      adjusted_by: user?.full_name || 'Manager',
      created_at: r.created_at,
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// Expiry: products with expiry_date, days_left, suggested_action, cost_price for estimated_loss
router.get('/expiry', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT product_id, product_name, expiry_date, current_stock AS stock_remaining, cost_price, selling_price
      FROM products WHERE company_id = ? AND expiry_date IS NOT NULL AND expiry_date != ''
      AND (current_stock IS NULL OR current_stock > 0)
    `).all(companyId)
    db.close()
    const today = new Date().toISOString().slice(0, 10)
    const list = rows.map(r => {
      const exp = r.expiry_date || ''
      const daysLeft = exp ? Math.floor((new Date(exp) - new Date(today)) / 86400000) : 999
      let category = '30days'
      if (daysLeft <= 0) category = 'expired'
      else if (daysLeft <= 7) category = '7days'
      const suggested_action = daysLeft <= 0 ? 'Dispose' : (daysLeft <= 7 ? 'Dispose' : 'Discount')
      const cost_price = r.cost_price ?? 0
      const stock_remaining = r.stock_remaining ?? 0
      return {
        product_id: r.product_id,
        product_name: r.product_name,
        expiry_date: exp,
        stock_remaining,
        cost_price,
        selling_price: r.selling_price ?? 0,
        days_left: daysLeft,
        category,
        suggested_action,
        estimated_loss: stock_remaining * cost_price,
      }
    })
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Dynamic Pricing (Permission_Requests PRICE_CHANGE) -----
router.get('/price-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT pr.request_id, pr.product_name, pr.current_price, pr.requested_price, pr.discount_pct, pr.reason, pr.source, pr.status, pr.notes, pr.created_at AS submitted_at,
             u1.full_name AS submitted_by, u2.full_name AS reviewed_by, pr.reviewed_at
      FROM permission_requests pr
      LEFT JOIN users u1 ON pr.requested_by = u1.user_id
      LEFT JOIN users u2 ON pr.reviewed_by = u2.user_id
      WHERE pr.company_id = ? AND pr.request_type = 'PRICE_CHANGE'
      ORDER BY CASE WHEN LOWER(TRIM(pr.status)) = 'pending' THEN 0 ELSE 1 END, pr.created_at DESC
    `).all(companyId)
    db.close()
    const list = rows.map(r => ({
      request_id: 'PAR-' + r.request_id,
      product_name: r.product_name || '',
      current_price: r.current_price,
      requested_price: r.requested_price,
      discount_pct: r.discount_pct ?? 0,
      reason: r.reason || '',
      source: r.source || 'Manual Request',
      status: (r.status && r.status.toLowerCase()) === 'pending' ? 'Pending' : (r.status && r.status.toLowerCase()) === 'approved' ? 'Approved' : (r.status && r.status.toLowerCase()) === 'rejected' ? 'Rejected' : r.status,
      submitted_by: r.submitted_by || 'Manager',
      submitted_at: r.submitted_at,
      reviewed_by: r.reviewed_by || null,
      reviewed_at: r.reviewed_at || null,
      notes: r.notes || '',
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/price-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { product_name, current_price, requested_price, reason, source, requested_by } = req.body
    const requesterId = Number(requested_by) || MANAGER_ID
    const discount_pct = current_price ? Math.round(((Number(current_price) - Number(requested_price)) / Number(current_price)) * 100) : 0
    db.prepare(`
      INSERT INTO permission_requests (company_id, requested_by, request_type, status, product_name, current_price, requested_price, discount_pct, reason, source)
      VALUES (?, ?, 'PRICE_CHANGE', 'pending', ?, ?, ?, ?, ?, ?)
    `).run(companyId, requesterId, product_name, current_price, requested_price, discount_pct, reason || '', source || 'Manual Request')
    const idRow = db.prepare('SELECT last_insert_rowid() AS id').get()
    const id = idRow?.id ?? idRow?.ID ?? 0
    db.close()
    res.status(201).json({ request_id: 'PAR-' + id })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

const OWNER_ID = 2 // admin/owner user_id in seed for reviewed_by

// Notifications: when admin approves/rejects, notify requester (manager) and optionally cashiers (price/discount)
function notifyApproval(db, companyId, { requestType, referenceId, requestedBy, productName, supplierName, approved }) {
  const title = approved ? 'Request approved' : 'Request rejected'
  const productOrSupplier = productName || supplierName || 'Item'
  const message = approved
    ? (requestType === 'PRICE_CHANGE' ? `Price change for "${productOrSupplier}" was approved.` : requestType === 'DISCOUNT_REQUEST' ? `Discount request for "${productOrSupplier}" was approved.` : requestType === 'supplier' ? `Supplier request for "${productOrSupplier}" was approved.` : 'Your request was approved.')
    : (requestType === 'PRICE_CHANGE' ? `Price change for "${productOrSupplier}" was rejected.` : requestType === 'DISCOUNT_REQUEST' ? `Discount request for "${productOrSupplier}" was rejected.` : requestType === 'supplier' ? `Supplier request for "${productOrSupplier}" was rejected.` : 'Your request was rejected.')
  try {
    db.prepare(`
      INSERT INTO approval_notifications (company_id, target_user_id, target_role, request_type, reference_id, title, message)
      VALUES (?, ?, NULL, ?, ?, ?, ?)
    `).run(companyId, requestedBy, requestType, referenceId, title, message)
    if ((requestType === 'PRICE_CHANGE' || requestType === 'DISCOUNT_REQUEST') && productOrSupplier) {
      db.prepare(`
        INSERT INTO approval_notifications (company_id, target_user_id, target_role, request_type, reference_id, title, message)
        VALUES (?, NULL, 'CASHIER', ?, ?, ?, ?)
      `).run(companyId, requestType, referenceId, approved ? 'Price update' : 'Request rejected', approved ? `Price for "${productOrSupplier}" has been updated.` : `A ${requestType === 'DISCOUNT_REQUEST' ? 'discount' : 'price'} request was rejected.`)
    }
  } catch (e) {
    console.error('[Manager API] notifyApproval failed:', e.message)
  }
}

router.patch('/price-requests/:id/approve', (req, res) => {
  try {
    const db = getDb()
    const id = Number(String(req.params.id).replace(/^PAR-/, ''))
    if (!Number.isFinite(id)) {
      db.close()
      return res.status(400).json({ error: 'Invalid request id' })
    }
    const row = db.prepare('SELECT company_id, product_id, product_name, requested_price, requested_by FROM permission_requests WHERE request_id = ? AND request_type = ?').get(id, 'PRICE_CHANGE')
    if (!row || row.requested_price == null) {
      db.close()
      return res.status(404).json({ error: 'Price change request not found' })
    }
    const requestedPrice = Number(row.requested_price)
    if (row.product_id != null && Number.isFinite(row.product_id)) {
      db.prepare('UPDATE products SET selling_price = ? WHERE product_id = ? AND company_id = ?').run(requestedPrice, row.product_id, row.company_id)
    } else if (row.product_name != null && String(row.product_name).trim()) {
      db.prepare('UPDATE products SET selling_price = ? WHERE company_id = ? AND LOWER(TRIM(product_name)) = LOWER(TRIM(?))').run(requestedPrice, row.company_id, row.product_name)
    }
    db.prepare('UPDATE permission_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE request_id = ? AND request_type = ?').run('approved', OWNER_ID, new Date().toISOString(), id, 'PRICE_CHANGE')
    notifyApproval(db, row.company_id, { requestType: 'PRICE_CHANGE', referenceId: 'PAR-' + id, requestedBy: row.requested_by, productName: row.product_name, approved: true })
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/price-requests/:id/reject', (req, res) => {
  try {
    const db = getDb()
    const id = Number(String(req.params.id).replace(/^PAR-/, ''))
    if (!Number.isFinite(id)) {
      db.close()
      return res.status(400).json({ error: 'Invalid request id' })
    }
    const row = db.prepare('SELECT company_id, requested_by, product_name FROM permission_requests WHERE request_id = ? AND request_type = ?').get(id, 'PRICE_CHANGE')
    db.prepare('UPDATE permission_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE request_id = ? AND request_type = ?').run('rejected', OWNER_ID, new Date().toISOString(), id, 'PRICE_CHANGE')
    if (row) notifyApproval(db, row.company_id, { requestType: 'PRICE_CHANGE', referenceId: 'PAR-' + id, requestedBy: row.requested_by, productName: row.product_name, approved: false })
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Discount Requests (from Manager Expiry Monitoring; same flow as price, pending first) -----
function parseDiscountRequestId(param) {
  if (param == null) return NaN
  const s = String(param).trim().replace(/^DAR-/, '')
  return parseInt(s, 10)
}

router.get('/discount-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT pr.request_id, pr.product_name, pr.current_price, pr.requested_price, pr.discount_pct, pr.reason, pr.source, pr.status, pr.notes, pr.created_at AS submitted_at,
             u1.full_name AS submitted_by, u2.full_name AS reviewed_by, pr.reviewed_at
      FROM permission_requests pr
      LEFT JOIN users u1 ON pr.requested_by = u1.user_id
      LEFT JOIN users u2 ON pr.reviewed_by = u2.user_id
      WHERE pr.company_id = ? AND pr.request_type = 'DISCOUNT_REQUEST'
      ORDER BY CASE WHEN LOWER(TRIM(pr.status)) = 'pending' THEN 0 ELSE 1 END, pr.created_at DESC
    `).all(companyId)
    db.close()
    const list = rows.map(r => ({
      request_id: 'DAR-' + r.request_id,
      product_name: r.product_name || '',
      current_price: r.current_price,
      requested_price: r.requested_price,
      discount_pct: r.discount_pct ?? 0,
      reason: r.reason || '',
      source: r.source || 'Expiry Monitoring',
      status: (r.status && r.status.toLowerCase()) === 'pending' ? 'Pending' : (r.status && r.status.toLowerCase()) === 'approved' ? 'Approved' : (r.status && r.status.toLowerCase()) === 'rejected' ? 'Rejected' : r.status,
      submitted_by: r.submitted_by || 'Manager',
      submitted_at: r.submitted_at,
      reviewed_by: r.reviewed_by || null,
      reviewed_at: r.reviewed_at || null,
      notes: r.notes || '',
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/discount-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { product_name, current_price, requested_price, reason, source } = req.body
    const requestedBy = Number(req.headers['x-user-id'] || req.body.requested_by) || MANAGER_ID
    const discount_pct = current_price ? Math.round(((Number(current_price) - Number(requested_price)) / Number(current_price)) * 100) : 0
    db.prepare(`
      INSERT INTO permission_requests (company_id, requested_by, request_type, status, product_name, current_price, requested_price, discount_pct, reason, source)
      VALUES (?, ?, 'DISCOUNT_REQUEST', 'pending', ?, ?, ?, ?, ?, ?)
    `).run(companyId, requestedBy, product_name, current_price, requested_price, discount_pct, reason || '', source || 'Expiry Monitoring')
    const idRow = db.prepare('SELECT last_insert_rowid() AS id').get()
    const id = idRow?.id ?? idRow?.ID ?? 0
    db.close()
    res.status(201).json({ request_id: 'DAR-' + id })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/discount-requests/:id/approve', (req, res) => {
  try {
    const db = getDb()
    const id = parseDiscountRequestId(req.params.id)
    if (!Number.isFinite(id) || id < 1) {
      db.close()
      return res.status(400).json({ error: 'Invalid request id' })
    }
    const row = db.prepare('SELECT company_id, product_id, product_name, requested_price, requested_by FROM permission_requests WHERE request_id = ? AND request_type = ?').get(id, 'DISCOUNT_REQUEST')
    if (!row || row.requested_price == null) {
      db.close()
      return res.status(404).json({ error: 'Discount request not found' })
    }
    const requestedPrice = Number(row.requested_price)
    if (row.product_id != null && Number.isFinite(row.product_id)) {
      db.prepare('UPDATE products SET selling_price = ? WHERE product_id = ? AND company_id = ?').run(requestedPrice, row.product_id, row.company_id)
    } else if (row.product_name != null && String(row.product_name).trim()) {
      db.prepare('UPDATE products SET selling_price = ? WHERE company_id = ? AND LOWER(TRIM(product_name)) = LOWER(TRIM(?))').run(requestedPrice, row.company_id, row.product_name)
    }
    db.prepare('UPDATE permission_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE request_id = ? AND request_type = ?').run('approved', OWNER_ID, new Date().toISOString(), id, 'DISCOUNT_REQUEST')
    notifyApproval(db, row.company_id, { requestType: 'DISCOUNT_REQUEST', referenceId: 'DAR-' + id, requestedBy: row.requested_by, productName: row.product_name, approved: true })
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/discount-requests/:id/reject', (req, res) => {
  try {
    const db = getDb()
    const id = parseDiscountRequestId(req.params.id)
    if (!Number.isFinite(id) || id < 1) {
      db.close()
      return res.status(400).json({ error: 'Invalid request id' })
    }
    const row = db.prepare('SELECT company_id, requested_by, product_name FROM permission_requests WHERE request_id = ? AND request_type = ?').get(id, 'DISCOUNT_REQUEST')
    db.prepare('UPDATE permission_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE request_id = ? AND request_type = ?').run('rejected', OWNER_ID, new Date().toISOString(), id, 'DISCOUNT_REQUEST')
    if (row) notifyApproval(db, row.company_id, { requestType: 'DISCOUNT_REQUEST', referenceId: 'DAR-' + id, requestedBy: row.requested_by, productName: row.product_name, approved: false })
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Permission Requests: Personal Info (employee profile change requests; admin approve/reject) -----
function parsePersonalInfoRequestId(param) {
  if (param == null) return NaN
  const s = String(param).trim()
  const num = s.replace(/^PIR-/, '')
  return parseInt(num, 10)
}

router.get('/personal-info-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const mine = req.query.mine === '1' || req.query.mine === 'true'
    const requestedBy = mine ? Number(req.query.user_id) || null : null
    let rows
    if (mine && requestedBy) {
      rows = db.prepare(`
        SELECT pir.request_id, pir.requested_by, pir.status, pir.current_full_name, pir.requested_full_name,
               pir.current_email, pir.requested_email, pir.current_contact_number, pir.requested_contact_number,
               pir.current_address, pir.requested_address, pir.reason, pir.notes, pir.created_at AS submitted_at, pir.reviewed_at,
               u1.full_name AS requester_name, u2.full_name AS reviewed_by_name
        FROM personal_info_requests pir
        LEFT JOIN users u1 ON pir.requested_by = u1.user_id
        LEFT JOIN users u2 ON pir.reviewed_by = u2.user_id
        WHERE pir.company_id = ? AND pir.requested_by = ?
        ORDER BY CASE WHEN LOWER(TRIM(pir.status)) = 'pending' THEN 0 ELSE 1 END, pir.created_at DESC
      `).all(companyId, requestedBy)
    } else {
      rows = db.prepare(`
        SELECT pir.request_id, pir.requested_by, pir.status, pir.current_full_name, pir.requested_full_name,
               pir.current_email, pir.requested_email, pir.current_contact_number, pir.requested_contact_number,
               pir.current_address, pir.requested_address, pir.reason, pir.notes, pir.created_at AS submitted_at, pir.reviewed_at,
               u1.full_name AS requester_name, u2.full_name AS reviewed_by_name
        FROM personal_info_requests pir
        LEFT JOIN users u1 ON pir.requested_by = u1.user_id
        LEFT JOIN users u2 ON pir.reviewed_by = u2.user_id
        WHERE pir.company_id = ?
        ORDER BY CASE WHEN LOWER(TRIM(pir.status)) = 'pending' THEN 0 ELSE 1 END, pir.created_at DESC
      `).all(companyId)
    }
    db.close()
    const list = rows.map(r => ({
      request_id: 'PIR-' + r.request_id,
      requested_by: r.requested_by,
      requester_name: r.requester_name || '',
      status: (r.status && r.status.toLowerCase()) === 'pending' ? 'Pending' : (r.status && r.status.toLowerCase()) === 'approved' ? 'Approved' : (r.status && r.status.toLowerCase()) === 'rejected' ? 'Rejected' : r.status || 'Pending',
      current_full_name: r.current_full_name ?? '',
      requested_full_name: r.requested_full_name ?? '',
      current_email: r.current_email ?? '',
      requested_email: r.requested_email ?? '',
      current_contact_number: r.current_contact_number ?? '',
      requested_contact_number: r.requested_contact_number ?? '',
      current_address: r.current_address ?? '',
      requested_address: r.requested_address ?? '',
      reason: r.reason ?? '',
      notes: r.notes ?? '',
      submitted_at: r.submitted_at,
      reviewed_by_name: r.reviewed_by_name || null,
      reviewed_at: r.reviewed_at || null,
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/personal-info-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const requestedBy = Number(req.headers['x-user-id'] || req.body.requested_by) || MANAGER_ID
    const { full_name, email, contact_number, address, reason } = req.body
    const user = db.prepare('SELECT user_id, full_name, email, contact_number, address FROM users WHERE user_id = ? AND company_id = ?').get(requestedBy, companyId)
    if (!user) {
      db.close()
      return res.status(404).json({ error: 'User not found' })
    }
    const currentFullName = user.full_name ?? ''
    const currentEmail = user.email ?? ''
    const currentContact = (user.contact_number ?? '').toString()
    const currentAddress = (user.address ?? '').toString()
    db.prepare(`
      INSERT INTO personal_info_requests (company_id, requested_by, status, current_full_name, requested_full_name, current_email, requested_email, current_contact_number, requested_contact_number, current_address, requested_address, reason)
      VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(companyId, requestedBy, currentFullName, full_name ?? currentFullName, currentEmail, email ?? currentEmail, currentContact, (contact_number ?? currentContact).toString(), currentAddress, (address ?? currentAddress).toString(), reason ?? '')
    const idRow = db.prepare('SELECT last_insert_rowid() AS id').get()
    const id = idRow?.id ?? idRow?.ID ?? 0
    db.close()
    res.status(201).json({ request_id: 'PIR-' + id })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/personal-info-requests/:id/approve', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = parsePersonalInfoRequestId(req.params.id)
    if (!Number.isFinite(id) || id < 1) {
      db.close()
      return res.status(400).json({ error: 'Invalid request id' })
    }
    const row = db.prepare('SELECT request_id, company_id, requested_by, requested_full_name, requested_email, requested_contact_number, requested_address, status FROM personal_info_requests WHERE request_id = ? AND company_id = ?').get(id, companyId)
    if (!row) {
      db.close()
      return res.status(404).json({ error: 'Personal info request not found' })
    }
    if ((row.status || '').toLowerCase() !== 'pending') {
      db.close()
      return res.status(400).json({ error: 'Request already reviewed', currentStatus: row.status })
    }
    db.prepare(`
      UPDATE users SET full_name = COALESCE(NULLIF(?, ''), full_name), email = COALESCE(NULLIF(?, ''), email), contact_number = COALESCE(NULLIF(?, ''), contact_number), address = COALESCE(NULLIF(?, ''), address)
      WHERE user_id = ? AND company_id = ?
    `).run(row.requested_full_name || '', row.requested_email || '', (row.requested_contact_number || '').toString(), (row.requested_address || '').toString(), row.requested_by, companyId)
    db.prepare('UPDATE personal_info_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE request_id = ?').run('approved', OWNER_ID, new Date().toISOString(), id)
    db.close()
    res.json({ ok: true, message: 'Profile updated; requester will see changes on next refresh.' })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/personal-info-requests/:id/reject', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = parsePersonalInfoRequestId(req.params.id)
    if (!Number.isFinite(id) || id < 1) {
      db.close()
      return res.status(400).json({ error: 'Invalid request id' })
    }
    const row = db.prepare('SELECT request_id, status FROM personal_info_requests WHERE request_id = ? AND company_id = ?').get(id, companyId)
    if (!row) {
      db.close()
      return res.status(404).json({ error: 'Personal info request not found' })
    }
    if ((row.status || '').toLowerCase() !== 'pending') {
      db.close()
      return res.status(400).json({ error: 'Request already reviewed', currentStatus: row.status })
    }
    db.prepare('UPDATE personal_info_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE request_id = ?').run('rejected', OWNER_ID, new Date().toISOString(), id)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// Price suggestions (algorithm-derived from products + sales - simplified server-side)
// Excludes products that already have a pending price-change request so submitted suggestions don't keep reappearing
router.get('/price-suggestions', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    // Only exclude products with a PENDING request — once resolved (approved/rejected) they can reappear
    const pendingNames = db.prepare(`
      SELECT DISTINCT LOWER(TRIM(JSON_EXTRACT(notes, '$.productName'))) AS pname
      FROM permission_requests
      WHERE company_id = ? AND request_type IN ('PRICE_CHANGE','price_change','discount_request','DISCOUNT_REQUEST')
        AND LOWER(TRIM(status)) = 'pending' AND notes IS NOT NULL
    `).all(companyId).map(r => r.pname).filter(Boolean)
    const pendingSet = new Set(pendingNames)
    const allProducts = db.prepare(`
      SELECT p.product_id, p.product_name, p.cost_price, p.selling_price AS current_price, p.current_stock, p.expiry_date, p.min_level
      FROM products p WHERE p.company_id = ? AND p.status = 'active'
    `).all(companyId)
    const products = allProducts.filter(p => !pendingSet.has((p.product_name || '').trim().toLowerCase()))
    const saleCounts = db.prepare(`
      SELECT product_id, SUM(quantity) AS sold FROM sale_items si
      JOIN sales s ON si.sale_id = s.sale_id WHERE s.company_id = ? AND s.sale_date >= datetime('now','-30 days')
      GROUP BY product_id
    `).all(companyId)
    const soldMap = Object.fromEntries(saleCounts.map(s => [s.product_id, s.sold]))
    db.close()
    const today = new Date().toISOString().slice(0, 10)
    const priorityOrder = { Critical: 0, High: 1, Medium: 2 }
    // Evaluate ALL active products (not just first 8) so no near-expiry/low-stock product is missed
    const evaluated = products.map((p) => {
      const sold = soldMap[p.product_id] || 0
      const daysToExpiry = p.expiry_date ? Math.floor((new Date(p.expiry_date) - new Date(today)) / 86400000) : null
      let suggested = p.current_price
      let reason = null
      let priority = null
      if (daysToExpiry != null && daysToExpiry <= 30 && p.current_stock > 0) {
        suggested = Math.round(p.current_price * 0.85)
        reason = `Expiring in ${daysToExpiry} days. Recommend discount to reduce waste risk.`
        priority = daysToExpiry <= 7 ? 'Critical' : 'High'
      } else if (p.current_stock < (p.min_level || 10) && sold > 5) {
        suggested = Math.round(p.current_price * 1.05)
        reason = 'Low stock and strong demand. Slight increase recommended.'
        priority = 'Medium'
      }
      return { p, sold, daysToExpiry, suggested, reason, priority }
    })
    // Keep only products that actually need a recommendation, sorted most-urgent first
    const actionable = evaluated
      .filter(e => e.priority !== null)
      .sort((a, b) => (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9))
      .slice(0, 20)
    const list = actionable.map(({ p, daysToExpiry, suggested, reason, priority }, idx) => {
      const discount_pct = p.current_price ? Math.round(((p.current_price - suggested) / p.current_price) * 100) : 0
      return {
        id: 'SUG-' + String(idx + 1).padStart(3, '0'),
        product_name: p.product_name,
        current_price: p.current_price,
        suggested_price: suggested,
        discount_pct,
        reason,
        source: priority === 'Critical' || priority === 'High' ? 'Waste Risk + Expiry Monitoring' : 'Sales Trend',
        priority,
        estimated_loss_if_unsold: daysToExpiry != null && daysToExpiry <= 30 ? (p.current_stock * p.cost_price) : 0,
        confidence: 75,
        current_margin: p.cost_price ? Math.round((p.current_price - p.cost_price) / p.current_price * 100) : 0,
        projected_margin: p.cost_price ? Math.round((suggested - p.cost_price) / suggested * 100) : 0,
        algorithm: 'Weighted + TS',
        market_avg_price: null,
        market_position: null,
        market_diff_pct: null,
        competitors: [],
        demand_index: null,
        market_trend: null,
        price_history_30d: null,
      }
    })
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Suppliers & Supplier Requests -----
router.get('/suppliers', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare('SELECT supplier_id, supplier_name, contact_person, contact_info, contact_details, address, status FROM suppliers WHERE company_id = ?').all(companyId)
    const counts = db.prepare('SELECT supplier_id, COUNT(*) AS total FROM purchase_orders WHERE company_id = ? GROUP BY supplier_id').all(companyId)
    const countMap = Object.fromEntries(counts.map(c => [c.supplier_id, c.total]))
    db.close()
    const list = rows.map(r => ({
      supplier_id: r.supplier_id,
      supplier_name: r.supplier_name,
      contact_person: r.contact_person ?? '',
      contact_info: r.contact_info || '',
      contact_details: r.contact_details ?? '',
      address: r.address || '',
      status: r.status === 'active',
      total_orders: countMap[r.supplier_id] || 0,
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/supplier-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT sr.request_id, sr.supplier_name, sr.contact_person, sr.contact_info, sr.contact_details, sr.address, sr.reason, sr.status, sr.notes, sr.created_at AS submitted_at, sr.reviewed_at,
             u1.full_name AS submitted_by, u2.full_name AS reviewed_by
      FROM supplier_requests sr
      LEFT JOIN users u1 ON sr.requested_by = u1.user_id
      LEFT JOIN users u2 ON sr.reviewed_by = u2.user_id
      WHERE sr.company_id = ?
      ORDER BY CASE WHEN LOWER(TRIM(sr.status)) = 'pending' THEN 0 ELSE 1 END, sr.created_at DESC
    `).all(companyId)
    db.close()
    const list = rows.map(r => ({
      request_id: 'SR-' + r.request_id,
      supplier_name: r.supplier_name ?? '',
      contact_person: r.contact_person ?? '',
      contact_info: r.contact_info || '',
      contact_details: r.contact_details ?? '',
      address: r.address || '',
      reason: r.reason || '',
      status: r.status,
      submitted_by: r.submitted_by || 'Manager',
      submitted_at: r.submitted_at,
      reviewed_by: r.reviewed_by || null,
      reviewed_at: r.reviewed_at || null,
      notes: r.notes || '',
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/supplier-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { supplier_name, contact_person, contact_info, contact_details, address, reason, requested_by } = req.body
    const contactPerson = contact_person ?? ''
    const contactInfo = contact_info ?? ''
    const contactDetails = contact_details ?? ''
    const requesterId = Number(requested_by) || MANAGER_ID
    db.prepare(`
      INSERT INTO supplier_requests (company_id, requested_by, supplier_name, contact_person, contact_info, contact_details, address, reason, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
    `).run(companyId, requesterId, supplier_name ?? '', contactPerson, contactInfo, contactDetails, address ?? '', reason ?? '')
    const idRow = db.prepare('SELECT last_insert_rowid() AS id').get()
    const id = idRow?.id ?? idRow?.ID ?? 0
    db.close()
    res.status(201).json({ request_id: 'SR-' + id })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

const OWNER_ID_SUPPLIER = 2

function parseSupplierRequestId(param) {
  if (param == null) return NaN
  const s = String(param).trim()
  const num = s.replace(/^SR-/, '')
  return parseInt(num, 10)
}

router.patch('/supplier-requests/:id/approve', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = parseSupplierRequestId(req.params.id)
    if (!Number.isFinite(id) || id < 1) {
      db.close()
      return res.status(400).json({ error: 'Invalid request id' })
    }
    const row = db.prepare(`
      SELECT request_id, company_id, requested_by, supplier_name, contact_person, contact_info, contact_details, address, status
      FROM supplier_requests WHERE request_id = ? AND company_id = ?
    `).get(id, companyId)
    if (!row) {
      db.close()
      return res.status(404).json({ error: 'Supplier request not found' })
    }
    const statusLower = (row.status || '').toLowerCase()
    if (statusLower !== 'pending') {
      db.close()
      return res.status(400).json({ error: 'Request already reviewed', currentStatus: row.status })
    }
    const contactInfo = (row.contact_info || row.contact_details || '').trim() || (row.contact_person || '')
    db.prepare(`
      INSERT INTO suppliers (company_id, supplier_name, contact_person, contact_info, contact_details, address, status)
      VALUES (?, ?, ?, ?, ?, ?, 'active')
    `).run(row.company_id, row.supplier_name || '', row.contact_person || '', contactInfo || row.contact_info || '', row.contact_details || '', row.address || '')
    db.prepare('UPDATE supplier_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE request_id = ?').run('Approved', OWNER_ID_SUPPLIER, new Date().toISOString(), id)
    notifyApproval(db, row.company_id, { requestType: 'supplier', referenceId: 'SR-' + id, requestedBy: row.requested_by, supplierName: row.supplier_name, approved: true })
    db.close()
    res.json({ ok: true, message: 'Supplier added to directory.' })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/supplier-requests/:id/reject', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = parseSupplierRequestId(req.params.id)
    if (!Number.isFinite(id) || id < 1) {
      db.close()
      return res.status(400).json({ error: 'Invalid request id' })
    }
    const row = db.prepare(`
      SELECT request_id, company_id, requested_by, supplier_name, status FROM supplier_requests WHERE request_id = ? AND company_id = ?
    `).get(id, companyId)
    if (!row) {
      db.close()
      return res.status(404).json({ error: 'Supplier request not found' })
    }
    const statusLower = (row.status || '').toLowerCase()
    if (statusLower !== 'pending') {
      db.close()
      return res.status(400).json({ error: 'Request already reviewed', currentStatus: row.status })
    }
    db.prepare('UPDATE supplier_requests SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE request_id = ?').run('Rejected', OWNER_ID_SUPPLIER, new Date().toISOString(), id)
    notifyApproval(db, row.company_id, { requestType: 'supplier', referenceId: 'SR-' + id, requestedBy: row.requested_by, supplierName: row.supplier_name, approved: false })
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Notifications (manager/cashier: auto-update when admin approves/rejects) -----
router.get('/notifications', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const userId = Number(req.query.user_id || req.headers['x-user-id'])
    const role = (req.query.role || req.headers['x-user-role'] || '').toString().toLowerCase()
    const unreadOnly = req.query.unread === '1' || req.query.unread === 'true'
    let rows
    if (userId) {
      rows = db.prepare(`
        SELECT notification_id, target_user_id, target_role, request_type, reference_id, title, message, read_at, created_at
        FROM approval_notifications
        WHERE company_id = ? AND (target_user_id = ? OR target_role = ?)
        ${unreadOnly ? 'AND read_at IS NULL' : ''}
        ORDER BY created_at DESC LIMIT 50
      `).all(companyId, userId, role || null)
    } else if (role) {
      rows = db.prepare(`
        SELECT notification_id, target_user_id, target_role, request_type, reference_id, title, message, read_at, created_at
        FROM approval_notifications
        WHERE company_id = ? AND target_role = ?
        ${unreadOnly ? 'AND read_at IS NULL' : ''}
        ORDER BY created_at DESC LIMIT 50
      `).all(companyId, role)
    } else {
      rows = db.prepare(`
        SELECT notification_id, target_user_id, target_role, request_type, reference_id, title, message, read_at, created_at
        FROM approval_notifications WHERE company_id = ?
        ${unreadOnly ? 'AND read_at IS NULL' : ''}
        ORDER BY created_at DESC LIMIT 50
      `).all(companyId)
    }
    db.close()
    const list = rows.map(r => ({
      notification_id: r.notification_id,
      target_user_id: r.target_user_id,
      target_role: r.target_role,
      request_type: r.request_type,
      reference_id: r.reference_id,
      title: r.title,
      message: r.message,
      read: !!r.read_at,
      read_at: r.read_at,
      created_at: r.created_at,
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/notifications/:id/read', (req, res) => {
  try {
    const db = getDb()
    const id = Number(req.params.id)
    db.prepare('UPDATE approval_notifications SET read_at = ? WHERE notification_id = ?').run(new Date().toISOString(), id)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Purchase Orders -----
router.get('/purchase-orders', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const pos = db.prepare(`
      SELECT po.purchase_order_id, po.total_amount, po.status, po.created_at, s.supplier_name
      FROM purchase_orders po
      JOIN suppliers s ON po.supplier_id = s.supplier_id
      WHERE po.company_id = ?
      ORDER BY CASE WHEN LOWER(TRIM(COALESCE(po.status, ''))) = 'pending' THEN 0 ELSE 1 END, po.created_at DESC
    `).all(companyId)
    const items = db.prepare(`
      SELECT poi.purchase_order_id, p.product_name, poi.quantity, poi.unit_cost
      FROM purchase_order_items poi
      JOIN products p ON poi.product_id = p.product_id
    `).all()
    const byPo = {}
    items.forEach(i => {
      if (!byPo[i.purchase_order_id]) byPo[i.purchase_order_id] = []
      byPo[i.purchase_order_id].push({ product: i.product_name, qty: i.quantity, cost: i.unit_cost })
    })
    db.close()
    const list = pos.map(po => ({
      purchase_order_id: 'PO-' + po.purchase_order_id,
      supplier_name: po.supplier_name,
      total_amount: po.total_amount,
      status: po.status.charAt(0).toUpperCase() + po.status.slice(1),
      created_at: po.created_at,
      items: byPo[po.purchase_order_id] || [],
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/purchase-orders', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { supplier_id, supplier_name, items } = req.body
    let supplierId = supplier_id
    if (!supplierId && supplier_name) {
      const s = db.prepare('SELECT supplier_id FROM suppliers WHERE supplier_name = ? AND company_id = ?').get(supplier_name, companyId)
      supplierId = s?.supplier_id
    }
    if (!supplierId) {
      db.close()
      return res.status(400).json({ error: 'Supplier required' })
    }
    let total = 0
    const itemRows = []
    for (const it of items || []) {
      const name = (it.product != null && String(it.product).trim()) ? String(it.product).trim() : ''
      if (!name) continue
      const product = db.prepare('SELECT product_id, cost_price FROM products WHERE company_id = ? AND (LOWER(TRIM(product_name)) = LOWER(?) OR product_name = ?)').get(companyId, name, name)
      if (!product) continue
      const qty = Number(it.quantity) || 0
      if (qty <= 0) continue
      const cost = Number(it.cost_price) || product.cost_price
      const line = qty * cost
      total += line
      itemRows.push({ product_id: product.product_id, quantity: qty, unit_cost: cost, line_total: line })
    }
    if (itemRows.length === 0) {
      db.close()
      return res.status(400).json({ error: 'No valid product/quantity in items. Check product name and quantity.' })
    }
    const poResult = db.prepare(`
      INSERT INTO purchase_orders (supplier_id, company_id, created_by, total_amount, status)
      VALUES (?, ?, ?, ?, 'pending')
    `).run(supplierId, companyId, MANAGER_ID, total)
    const poId = poResult.lastInsertRowid
    const insItem = db.prepare('INSERT INTO purchase_order_items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES (?, ?, ?, ?, ?)')
    itemRows.forEach(i => insItem.run(poId, i.product_id, i.quantity, i.unit_cost, i.line_total))
    db.close()
    res.status(201).json({ purchase_order_id: 'PO-' + poId })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/purchase-orders/:id/receive', (req, res) => {
  try {
    const db = getDb()
    const id = Number(String(req.params.id).replace(/^PO-/, ''))
    const companyId = getCompanyId(req)
    const po = db.prepare('SELECT purchase_order_id FROM purchase_orders WHERE purchase_order_id = ? AND company_id = ?').get(id, companyId)
    if (!po) {
      db.close()
      return res.status(404).json({ error: 'PO not found' })
    }
    db.prepare('UPDATE purchase_orders SET status = ? WHERE purchase_order_id = ?').run('received', id)
    const items = db.prepare('SELECT product_id, quantity FROM purchase_order_items WHERE purchase_order_id = ?').all(id)
    for (const it of items) {
      db.prepare('UPDATE products SET current_stock = current_stock + ? WHERE product_id = ?').run(it.quantity, it.product_id)
      db.prepare(`
        INSERT INTO inventory_movements (product_id, quantity_change, movement_type, reference_type, reference_id, created_by)
        VALUES (?, ?, 'STOCK_IN', 'PURCHASE_ORDER', ?, ?)
      `).run(it.product_id, it.quantity, 'PO-' + id, MANAGER_ID)
    }
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/purchase-orders/:id/cancel', (req, res) => {
  try {
    const db = getDb()
    const id = Number(String(req.params.id).replace(/^PO-/, ''))
    const companyId = getCompanyId(req)
    db.prepare('UPDATE purchase_orders SET status = ? WHERE purchase_order_id = ? AND company_id = ?').run('cancelled', id, companyId)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Refund & Void (Refunds table; cashier creates, manager approve/reject) -----
router.get('/refund-void-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT r.refund_id, r.sale_id, r.amount, r.reason, r.request_type AS type, r.status, r.approved_by, r.created_at AS requested_at,
             u.full_name AS cashier, u2.full_name AS approved_by_name
      FROM refunds r
      JOIN sales s ON r.sale_id = s.sale_id
      LEFT JOIN users u ON s.cashier_id = u.user_id
      LEFT JOIN users u2 ON r.approved_by = u2.user_id
      WHERE s.company_id = ?
      ORDER BY CASE WHEN LOWER(TRIM(COALESCE(r.status, ''))) = 'pending' THEN 0 ELSE 1 END, r.created_at DESC
    `).all(companyId)
    db.close()
    const list = rows.map(r => {
      const s = (r.status || 'pending').toLowerCase()
      const statusDisplay = s === 'approved' ? 'Approved' : s === 'rejected' ? 'Rejected' : 'Pending'
      return {
        request_id: 'RV-' + String(r.refund_id).padStart(3, '0'),
        refund_id: r.refund_id,
        sale_id: r.sale_id,
        cashier: r.cashier || '—',
        amount: r.amount,
        type: r.type || 'Refund',
        reason: r.reason || '',
        status: statusDisplay,
        requested_at: r.requested_at,
        approved_by: r.approved_by,
        approved_by_name: r.approved_by_name || null,
      }
    })
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/refund-void-requests', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { sale_id, amount, reason, request_type } = req.body
    const saleId = Number(sale_id)
    if (!Number.isFinite(saleId) || !Number.isFinite(Number(amount))) {
      db.close()
      return res.status(400).json({ error: 'Valid sale_id and amount required' })
    }
    const sale = db.prepare('SELECT sale_id, company_id FROM sales WHERE sale_id = ? AND company_id = ?').get(saleId, companyId)
    if (!sale) {
      db.close()
      return res.status(404).json({ error: 'Sale not found for this company' })
    }
    db.prepare(`
      INSERT INTO refunds (sale_id, amount, reason, request_type, status)
      VALUES (?, ?, ?, ?, 'pending')
    `).run(saleId, Number(amount), (reason || '').trim(), (request_type || 'Refund').trim())
    const idRow = db.prepare('SELECT last_insert_rowid() AS id').get()
    const id = idRow?.id ?? idRow?.ID ?? 0
    db.close()
    res.status(201).json({ request_id: 'RV-' + String(id).padStart(3, '0'), refund_id: id })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/refund-void-requests/:id/approve', (req, res) => {
  try {
    const db = getDb()
    const id = Number(String(req.params.id).replace(/^RV-/, ''))
    db.prepare('UPDATE refunds SET status = ?, approved_by = ? WHERE refund_id = ?').run('approved', MANAGER_ID, id)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/refund-void-requests/:id/reject', (req, res) => {
  try {
    const db = getDb()
    const id = Number(String(req.params.id).replace(/^RV-/, ''))
    db.prepare('UPDATE refunds SET status = ? WHERE refund_id = ?').run('rejected', id)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Daily Sales Verification (Accounting: discrepancy first, then refetch after verify) -----
router.get('/daily-sales-verification', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const today = new Date().toISOString().slice(0, 10)
    const salesByDate = db.prepare(`
      SELECT date(sale_date) AS d, COALESCE(SUM(CASE WHEN status = 'completed' THEN total_amount ELSE 0 END), 0) AS pos_total
      FROM sales WHERE company_id = ? AND sale_date >= date('now', '-60 days')
      GROUP BY date(sale_date)
    `).all(companyId)
    const verified = db.prepare('SELECT date, verified_by FROM daily_sales_verification WHERE company_id = ?').all(companyId)
    const verifiedMap = Object.fromEntries((verified || []).map(v => [v.date, v]))
    const sessionsByDate = db.prepare(`
      SELECT date(opened_at) AS d, closing_cash AS cash_count, variance
      FROM cash_sessions cs
      JOIN users u ON cs.user_id = u.user_id
      WHERE u.company_id = ?
    `).all(companyId)
    const sessionByDate = {}
    sessionsByDate.forEach(s => {
      if (s.d) sessionByDate[s.d] = { cash_count: s.cash_count ?? 0, variance: s.variance ?? 0 }
    })
    const userNames = {}
    const users = db.prepare('SELECT user_id, full_name FROM users').all()
    users.forEach(u => { userNames[u.user_id] = u.full_name || '—' })
    const rows = salesByDate.map(r => {
      const d = r.d
      const posTotal = Number(r.pos_total) || 0
      const sess = sessionByDate[d]
      const cashCount = sess ? Number(sess.cash_count) : posTotal
      const variance = sess ? Number(sess.variance) : (cashCount - posTotal)
      const isVerified = verifiedMap[d]
      const status = isVerified ? 'Matched' : (Math.abs(variance) > 0.01 ? 'Discrepancy' : 'Matched')
      const verifiedBy = isVerified && isVerified.verified_by ? (userNames[isVerified.verified_by] || '—') : '—'
      return {
        date: d,
        posTotal: posTotal.toFixed(2),
        cashCount: cashCount.toFixed(2),
        variance: variance >= 0 ? `₱${variance.toFixed(2)}` : `-₱${Math.abs(variance).toFixed(2)}`,
        status,
        verifiedBy,
      }
    })
    rows.sort((a, b) => {
      const order = { Discrepancy: 0, Matched: 1 }
      const ao = order[a.status] ?? 1
      const bo = order[b.status] ?? 1
      if (ao !== bo) return ao - bo
      return (b.date > a.date) ? 1 : -1
    })
    db.close()
    res.json(rows)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/daily-sales-verification/:date/verify', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const date = String(req.params.date).slice(0, 10)
    db.prepare(`
      INSERT INTO daily_sales_verification (company_id, date, verified_by, verified_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(company_id, date) DO UPDATE SET verified_by = ?, verified_at = ?
    `).run(companyId, date, MANAGER_ID, new Date().toISOString(), MANAGER_ID, new Date().toISOString())
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Expenses (Accounting: full CRUD from database) -----
router.get('/expenses', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT expense_id, expense_date, category, description, amount, payment_method, receipt_attached, status, created_at
      FROM expenses WHERE company_id = ?
      ORDER BY expense_date DESC, expense_id DESC
    `).all(companyId)
    db.close()
    const list = rows.map(r => ({
      id: 'EXP-' + String(r.expense_id).padStart(4, '0'),
      expense_id: r.expense_id,
      date: (r.expense_date || '').toString().slice(0, 10),
      category: r.category || '—',
      description: r.description || '—',
      amount: Number(r.amount) || 0,
      paymentMethod: r.payment_method || 'Cash',
      receipt: r.receipt_attached ? 'Yes' : 'No',
      status: (r.status || 'paid').toLowerCase() === 'paid' ? 'Paid' : 'Unpaid',
      created_at: r.created_at,
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/expenses', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { category, description, amount, payment_method, paymentMethod, receipt_attached, receipt, status } = req.body
    const amt = Number(amount)
    if (!Number.isFinite(amt) || amt < 0) {
      db.close()
      return res.status(400).json({ error: 'Valid amount required' })
    }
    const payMethod = payment_method || paymentMethod || 'Cash'
    const hasReceipt = receipt_attached === true || receipt_attached === 1 || (String(receipt || '').toLowerCase() === 'yes')
    const st = (status || 'Unpaid').toString().toLowerCase()
    const statusVal = st === 'paid' ? 'paid' : 'unpaid'
    db.prepare(`
      INSERT INTO expenses (company_id, expense_date, category, description, amount, payment_method, receipt_attached, status, created_by)
      VALUES (?, date('now'), ?, ?, ?, ?, ?, ?, ?)
    `).run(companyId, (category || '').trim(), (description || '').trim(), amt, payMethod, hasReceipt ? 1 : 0, statusVal, MANAGER_ID)
    const idRow = db.prepare('SELECT last_insert_rowid() AS id').get()
    const id = idRow?.id ?? idRow?.ID ?? 0
    db.close()
    res.status(201).json({ expense_id: id, id: 'EXP-' + String(id).padStart(4, '0') })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.put('/expenses/:id', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = Number(String(req.params.id).replace(/^EXP-/, ''))
    const { category, description, amount, payment_method, paymentMethod, receipt_attached, receipt, status } = req.body
    const existing = db.prepare('SELECT expense_id FROM expenses WHERE expense_id = ? AND company_id = ?').get(id, companyId)
    if (!existing) {
      db.close()
      return res.status(404).json({ error: 'Expense not found' })
    }
    const amt = Number(amount)
    if (amount != null && !Number.isFinite(amt)) {
      db.close()
      return res.status(400).json({ error: 'Invalid amount' })
    }
    const payMethod = payment_method || paymentMethod
    const hasReceipt = receipt_attached === true || receipt_attached === 1 || (String(receipt || '').toLowerCase() === 'yes')
    const st = status != null ? String(status).toLowerCase() : null
    const updates = []
    const values = []
    if (category != null) { updates.push('category = ?'); values.push(String(category).trim()) }
    if (description != null) { updates.push('description = ?'); values.push(String(description).trim()) }
    if (amount != null && Number.isFinite(amt)) { updates.push('amount = ?'); values.push(amt) }
    if (payMethod != null) { updates.push('payment_method = ?'); values.push(payMethod) }
    if (receipt_attached !== undefined || receipt !== undefined) { updates.push('receipt_attached = ?'); values.push(hasReceipt ? 1 : 0) }
    if (st !== null) { updates.push('status = ?'); values.push(st === 'paid' ? 'paid' : 'unpaid') }
    if (updates.length === 0) {
      db.close()
      return res.json({ ok: true })
    }
    values.push(id, companyId)
    db.prepare(`UPDATE expenses SET ${updates.join(', ')} WHERE expense_id = ? AND company_id = ?`).run(...values)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.delete('/expenses/:id', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = Number(String(req.params.id).replace(/^EXP-/, ''))
    const r = db.prepare('DELETE FROM expenses WHERE expense_id = ? AND company_id = ?').run(id, companyId)
    db.close()
    if (r.changes === 0) return res.status(404).json({ error: 'Expense not found' })
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Supplier Payments (Accounting: unpaid/overdue first; after mark paid, refetch) -----
router.get('/supplier-payments', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const today = new Date().toISOString().slice(0, 10)
    const pos = db.prepare(`
      SELECT po.purchase_order_id, po.total_amount, po.status, po.created_at, po.paid_at, s.supplier_name
      FROM purchase_orders po
      JOIN suppliers s ON po.supplier_id = s.supplier_id
      WHERE po.company_id = ? AND LOWER(TRIM(COALESCE(po.status, ''))) = 'received'
    `).all(companyId)
    const list = pos.map(po => {
      const created = (po.created_at || '').toString().slice(0, 10)
      const dueDate = new Date(po.created_at)
      dueDate.setDate(dueDate.getDate() + 7)
      const dueStr = dueDate.toISOString().slice(0, 10)
      let status = 'Unpaid'
      if (po.paid_at) status = 'Paid'
      else if (dueStr < today) status = 'Overdue'
      return {
        id: 'SP-' + String(po.purchase_order_id).padStart(4, '0'),
        purchase_order_id: po.purchase_order_id,
        supplier: po.supplier_name || '—',
        poRef: 'PO-' + po.purchase_order_id,
        date: created,
        amount: Number(po.total_amount) || 0,
        method: 'Bank Transfer',
        dueDate: dueStr,
        status,
      }
    })
    list.sort((a, b) => {
      const order = { Overdue: 0, Unpaid: 1, Paid: 2 }
      const ao = order[a.status] ?? 2
      const bo = order[b.status] ?? 2
      if (ao !== bo) return ao - bo
      return (b.date > a.date) ? 1 : -1
    })
    db.close()
    res.json(list.map(l => ({ ...l, amount: `₱${Number(l.amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` })))
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/supplier-payments/:id/paid', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = Number(String(req.params.id).replace(/^SP-/, ''))
    const po = db.prepare('SELECT purchase_order_id FROM purchase_orders WHERE purchase_order_id = ? AND company_id = ?').get(id, companyId)
    if (!po) {
      db.close()
      return res.status(404).json({ error: 'Supplier payment / PO not found' })
    }
    db.prepare('UPDATE purchase_orders SET paid_at = ? WHERE purchase_order_id = ? AND company_id = ?').run(new Date().toISOString(), id, companyId)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Income Breakdown (Accounting: real data from sales by category) -----
router.get('/reports/income-breakdown', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const from = (req.query.from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10))
    const to = (req.query.to || new Date().toISOString().slice(0, 10))
    const categorySales = db.prepare(`
      SELECT c.category_name AS name, SUM(si.quantity * si.price) AS revenue, SUM(si.quantity) AS units
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.sale_id
      JOIN products p ON si.product_id = p.product_id
      JOIN categories c ON p.category_id = c.category_id
      WHERE s.company_id = ? AND s.status = 'completed' AND date(s.sale_date) >= ? AND date(s.sale_date) <= ?
      GROUP BY c.category_id
      ORDER BY revenue DESC
    `).all(companyId, from, to)
    const totalRev = categorySales.reduce((sum, r) => sum + (Number(r.revenue) || 0), 0)
    const categories = categorySales.map((c, i) => ({
      name: c.name || 'Uncategorized',
      revenue: `₱${Number(c.revenue || 0).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`,
      pct: totalRev ? Math.round((Number(c.revenue) / totalRev) * 100) : 0,
      trend: '+0%',
      trendDir: 'up',
    }))
    db.close()
    res.json({ categories, totalRevenue: totalRev, totalRevenueFormatted: `₱${totalRev.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Cash Flow: Cash In/Out Audit (Pending first; after approve refetch) -----
router.get('/cash-flow-audit', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT a.entry_id, a.entry_type, a.amount, a.description, a.justification, a.status, a.created_at, u.full_name AS created_by_name
      FROM cash_flow_audit a
      LEFT JOIN users u ON a.created_by = u.user_id
      WHERE a.company_id = ?
      ORDER BY CASE WHEN LOWER(TRIM(COALESCE(a.status, ''))) = 'pending' THEN 0 ELSE 1 END, a.created_at DESC
    `).all(companyId)
    db.close()
    const list = rows.map(r => {
      const d = (r.created_at || '').toString()
      const date = d.slice(0, 10)
      const time = d.length >= 16 ? d.slice(11, 16) : '—'
      return {
        id: 'CA-' + String(r.entry_id).padStart(4, '0'),
        entry_id: r.entry_id,
        date,
        time,
        type: (r.entry_type || 'Cash In').replace(/_/g, ' '),
        description: r.description || '—',
        amount: `₱${Number(r.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
        authorizedBy: r.created_by_name || '—',
        justification: r.justification || '—',
        status: (r.status || 'pending').toLowerCase() === 'approved' ? 'Approved' : 'Pending',
      }
    })
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/cash-flow-audit', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { type, amount, description, justification } = req.body
    const amt = Number(amount)
    if (!Number.isFinite(amt) || amt <= 0) {
      db.close()
      return res.status(400).json({ error: 'Valid positive amount required' })
    }
    const entryType = (type || 'Cash In').replace(/\s+/g, '_').toLowerCase()
    const validType = entryType === 'cash_out' ? 'Cash Out' : 'Cash In'
    db.prepare(`
      INSERT INTO cash_flow_audit (company_id, entry_type, amount, description, justification, status, created_by)
      VALUES (?, ?, ?, ?, ?, 'pending', ?)
    `).run(companyId, validType, amt, (description || '').trim(), (justification || '').trim(), MANAGER_ID)
    const idRow = db.prepare('SELECT last_insert_rowid() AS id').get()
    const id = idRow?.id ?? idRow?.ID ?? 0
    db.close()
    res.status(201).json({ entry_id: id, id: 'CA-' + String(id).padStart(4, '0') })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/cash-flow-audit/:id/approve', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = Number(String(req.params.id).replace(/^CA-/, ''))
    const r = db.prepare('SELECT entry_id FROM cash_flow_audit WHERE entry_id = ? AND company_id = ?').get(id, companyId)
    if (!r) {
      db.close()
      return res.status(404).json({ error: 'Entry not found' })
    }
    db.prepare('UPDATE cash_flow_audit SET status = ?, approved_by = ?, approved_at = ? WHERE entry_id = ? AND company_id = ?')
      .run('approved', MANAGER_ID, new Date().toISOString(), id, companyId)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Cash Flow: Petty Cash (Pending first; after approve refetch) -----
router.get('/petty-cash', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT p.entry_id, p.entry_type, p.amount, p.description, p.status, p.receipt_available, p.source, p.note, p.created_at, u.full_name AS requested_by_name
      FROM petty_cash_entries p
      LEFT JOIN users u ON p.requested_by = u.user_id
      WHERE p.company_id = ?
      ORDER BY CASE WHEN LOWER(TRIM(COALESCE(p.status, ''))) = 'pending' THEN 0 ELSE 1 END, p.created_at DESC
    `).all(companyId)
    db.close()
    const list = rows.map(r => {
      const date = (r.created_at || '').toString().slice(0, 10)
      return {
        id: 'PC-' + String(r.entry_id).padStart(4, '0'),
        entry_id: r.entry_id,
        date,
        description: r.description || '—',
        amount: `₱${Number(r.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
        type: (r.entry_type || 'Expense') === 'Replenished' ? 'Replenished' : 'Expense',
        requestedBy: r.requested_by_name || '—',
        status: (r.status || 'pending').toLowerCase() === 'approved' ? 'Approved' : 'Pending',
      }
    })
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/petty-cash/balance', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const fund = db.prepare('SELECT balance, ceiling FROM petty_cash_fund WHERE company_id = ?').get(companyId)
    const balance = fund ? Number(fund.balance) : 0
    const ceiling = fund ? Number(fund.ceiling) : 5000
    db.close()
    res.json({ balance, ceiling })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.post('/petty-cash', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { type, amount, description, receipt_available, receipt, source, note } = req.body
    const amt = Number(amount)
    if (!Number.isFinite(amt) || amt <= 0) {
      db.close()
      return res.status(400).json({ error: 'Valid positive amount required' })
    }
    const entryType = (type || 'Expense').toLowerCase()
    const validType = entryType === 'replenished' ? 'Replenished' : 'Expense'
    const hasReceipt = receipt_available === true || receipt_available === 1 || (String(receipt || '').toLowerCase() === 'yes')
    db.prepare(`
      INSERT INTO petty_cash_entries (company_id, entry_type, amount, description, status, receipt_available, source, note, requested_by, created_by)
      VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)
    `).run(companyId, validType, amt, (description || '').trim(), hasReceipt ? 1 : 0, (source || '').trim(), (note || '').trim(), MANAGER_ID, MANAGER_ID)
    const idRow = db.prepare('SELECT last_insert_rowid() AS id').get()
    const id = idRow?.id ?? idRow?.ID ?? 0
    db.close()
    res.status(201).json({ entry_id: id, id: 'PC-' + String(id).padStart(4, '0') })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.patch('/petty-cash/:id/approve', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const id = Number(String(req.params.id).replace(/^PC-/, ''))
    const row = db.prepare('SELECT entry_id, entry_type, amount FROM petty_cash_entries WHERE entry_id = ? AND company_id = ?').get(id, companyId)
    if (!row) {
      db.close()
      return res.status(404).json({ error: 'Entry not found' })
    }
    db.prepare('UPDATE petty_cash_entries SET status = ?, approved_by = ?, approved_at = ? WHERE entry_id = ? AND company_id = ?')
      .run('approved', MANAGER_ID, new Date().toISOString(), id, companyId)
    const fund = db.prepare('SELECT balance, ceiling FROM petty_cash_fund WHERE company_id = ?').get(companyId)
    const currentBalance = fund ? Number(fund.balance) : 0
    const ceiling = fund ? Number(fund.ceiling) : 5000
    const amount = Number(row.amount) || 0
    if ((row.entry_type || '').toLowerCase() === 'replenished') {
      db.prepare(`
        INSERT INTO petty_cash_fund (company_id, balance, ceiling, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT(company_id) DO UPDATE SET balance = balance + ?, updated_at = ?
      `).run(companyId, currentBalance + amount, ceiling, new Date().toISOString(), amount, new Date().toISOString())
    } else {
      const newBal = Math.max(0, currentBalance - amount)
      db.prepare(`
        INSERT INTO petty_cash_fund (company_id, balance, ceiling, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT(company_id) DO UPDATE SET balance = ?, updated_at = ?
      `).run(companyId, newBal, ceiling, new Date().toISOString(), newBal, new Date().toISOString())
    }
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Dashboard -----
router.get('/dashboard', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const today = new Date().toISOString().slice(0, 10)
    const todaySales = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) AS total FROM sales WHERE company_id = ? AND date(sale_date) = date(?)
    `).get(companyId, today)
    const products = db.prepare('SELECT product_id, current_stock, min_level FROM products WHERE company_id = ?').all(companyId)
    let lowStockCount = 0
    products.forEach(p => {
      const status = stockStatus(p.current_stock ?? 0, p.min_level ?? 0)
      if (status === 'Low' || status === 'Critical') lowStockCount++
    })
    const expiryRows = db.prepare(`
      SELECT product_id FROM products WHERE company_id = ? AND expiry_date IS NOT NULL AND expiry_date != ''
      AND julianday(expiry_date) - julianday(?) <= 30 AND julianday(expiry_date) - julianday(?) >= 0
    `).all(companyId, today, today)
    const expiringSoon = expiryRows.length
    const pendingPriceRow = db.prepare("SELECT COUNT(*) AS c FROM permission_requests WHERE company_id = ? AND request_type = 'PRICE_CHANGE' AND status = 'pending'").get(companyId)
    const pendingPrice = pendingPriceRow?.c ?? pendingPriceRow?.C ?? 0
    const pendingPORow = db.prepare("SELECT COUNT(*) AS c FROM purchase_orders WHERE company_id = ? AND status IN ('pending','approved')").get(companyId)
    const pendingPO = pendingPORow?.c ?? pendingPORow?.C ?? 0
    const weeklySales = db.prepare(`
      SELECT strftime('%w', sale_date) AS dow, COALESCE(SUM(total_amount), 0) AS amount
      FROM sales WHERE company_id = ? AND sale_date >= datetime('now','-7 days')
      GROUP BY strftime('%w', sale_date)
    `).all(companyId)
    const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
    const salesByDay = dayNames.map((d, i) => ({ date: d, amount: weeklySales.find(w => Number(w.dow) === i)?.amount || 0 }))
    const lowStockItems = products.filter(p => {
      const s = stockStatus(p.current_stock ?? 0, p.min_level ?? 0)
      return s === 'Low' || s === 'Critical'
    }).slice(0, 10).map(p => {
      const prod = db.prepare('SELECT product_name, min_level, current_stock FROM products WHERE product_id = ?').get(p.product_id)
      return { product_id: p.product_id, product_name: prod?.product_name, current_stock: prod?.current_stock, min_level: prod?.min_level, status: stockStatus(prod?.current_stock ?? 0, prod?.min_level ?? 0) }
    })
    const expiryAlerts = db.prepare(`
      SELECT p.product_id, p.product_name, p.expiry_date, p.current_stock AS stock_remaining
      FROM products p WHERE p.company_id = ? AND p.expiry_date IS NOT NULL AND p.expiry_date != ''
      AND julianday(p.expiry_date) - julianday(?) <= 7
    `).all(companyId, today)
    const todayStr = new Date().toISOString().slice(0, 10)
    const expiryWithDays = expiryAlerts.map(e => {
      const days = Math.floor((new Date(e.expiry_date) - new Date(todayStr)) / 86400000)
      return { ...e, days_left: days, suggested_action: days <= 0 ? 'Dispose' : 'Discount' }
    })
    const movements = db.prepare(`
      SELECT m.quantity_change, m.movement_type, m.reference_id, m.created_at, p.product_name
      FROM inventory_movements m JOIN products p ON m.product_id = p.product_id
      WHERE p.company_id = ? ORDER BY m.created_at DESC LIMIT 5
    `).all(companyId)
    const priceRequests = db.prepare(`
      SELECT pr.request_id, pr.product_name, pr.current_price, pr.requested_price, pr.source, pr.status, pr.created_at
      FROM permission_requests pr WHERE pr.company_id = ? AND pr.request_type = 'PRICE_CHANGE' ORDER BY pr.created_at DESC LIMIT 3
    `).all(companyId)
    const recentPOs = db.prepare(`
      SELECT po.purchase_order_id, po.total_amount, po.status, po.created_at, s.supplier_name
      FROM purchase_orders po JOIN suppliers s ON po.supplier_id = s.supplier_id
      WHERE po.company_id = ? ORDER BY po.created_at DESC LIMIT 3
    `).all(companyId)
    db.close()
    res.json({
      totalSalesToday: todaySales?.total ?? todaySales?.Total ?? 0,
      lowStockCount,
      expiringSoon,
      pendingPriceRequests: pendingPrice,
      pendingPOs: pendingPO,
      salesChart: salesByDay,
      lowStockItems,
      expiryAlerts: expiryWithDays,
      inventoryMovements: movements.map(m => ({
        product_name: m.product_name,
        movement_type: m.movement_type === 'STOCK_IN' ? 'IN' : m.movement_type === 'STOCK_OUT' ? 'OUT' : m.movement_type,
        quantity_change: m.quantity_change,
        reference: m.reference_id,
        created_at: m.created_at,
      })),
      priceRequests: priceRequests.map(r => ({
        request_id: 'PAR-' + r.request_id,
        product_name: r.product_name,
        current_price: r.current_price,
        requested_price: r.requested_price,
        source: r.source,
        status: r.status,
        submitted_at: r.created_at,
      })),
      recentPOs: recentPOs.map(po => ({
        purchase_order_id: 'PO-' + po.purchase_order_id,
        supplier_name: po.supplier_name,
        total_amount: po.total_amount,
        status: po.status,
        created_at: po.created_at,
      })),
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// Frontend getDashboard expects /api/dashboard/stats and /api/dashboard/charts
router.get('/dashboard/stats', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const startOfMonth = new Date()
    startOfMonth.setDate(1)
    startOfMonth.setHours(0, 0, 0, 0)
    const from = startOfMonth.toISOString().slice(0, 10)
    const to = new Date().toISOString().slice(0, 10)
    const rev = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) AS total FROM sales WHERE company_id = ? AND status = 'completed' AND date(sale_date) >= ? AND date(sale_date) <= ?
    `).get(companyId, from, to)
    const products = db.prepare('SELECT product_id, current_stock, min_level FROM products WHERE company_id = ?').all(companyId)
    const today = new Date().toISOString().slice(0, 10)
    let alerts = 0
    products.forEach(p => {
      const s = stockStatus(p.current_stock ?? 0, p.min_level ?? 0)
      if (s === 'Low' || s === 'Critical') alerts++
    })
    const expiring = db.prepare(`
      SELECT COUNT(*) AS c FROM products WHERE company_id = ? AND expiry_date IS NOT NULL AND expiry_date != ''
      AND julianday(expiry_date) - julianday(?) <= 30 AND julianday(expiry_date) - julianday(?) >= 0
    `).get(companyId, today, today)
    alerts += expiring?.c ?? expiring?.C ?? 0
    db.close()
    res.json({ monthlyRevenue: rev?.total ?? rev?.Total ?? 0, systemAlertsCount: alerts })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/dashboard/charts', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const period = req.query.period || 'weekly'
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    let labels = dayNames
    let series
    if (period === 'weekly') {
      const weeklySales = db.prepare(`
        SELECT strftime('%w', sale_date) AS dow, COALESCE(SUM(total_amount), 0) AS amount
        FROM sales WHERE company_id = ? AND status = 'completed' AND sale_date >= datetime('now','-7 days')
        GROUP BY strftime('%w', sale_date)
      `).all(companyId)
      series = dayNames.map((_, i) => weeklySales.find(w => Number(w.dow) === i)?.amount ?? 0)
    } else {
      const sales = db.prepare(`
        SELECT strftime('%Y-%m', sale_date) AS label, COALESCE(SUM(total_amount), 0) AS amount
        FROM sales WHERE company_id = ? AND status = 'completed' AND sale_date >= datetime('now','-12 months')
        GROUP BY strftime('%Y-%m', sale_date) ORDER BY label
      `).all(companyId)
      labels = sales.map(s => s.label)
      series = sales.map(s => s.amount)
    }
    db.close()
    res.json({ revenueLabels: labels, revenueSeries: series })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Analytics -----
router.get('/analytics/sales-trend', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const period = req.query.period || 'weekly'
    let groupBy = "strftime('%w', s.sale_date)"
    if (period === 'daily') groupBy = "strftime('%Y-%m-%d', s.sale_date)"
    if (period === 'monthly') groupBy = "strftime('%Y-%m', s.sale_date)"
    const sales = db.prepare(`
      SELECT ${groupBy} AS label, COALESCE(SUM(s.total_amount), 0) AS amount
      FROM sales s WHERE s.company_id = ? AND s.status = 'completed'
      AND s.sale_date >= datetime('now','-30 days')
      GROUP BY ${groupBy} ORDER BY label
    `).all(companyId)
    const bestSelling = db.prepare(`
      SELECT p.product_name AS name, SUM(si.quantity) AS sold, SUM(si.quantity * si.price) AS revenue
      FROM sale_items si JOIN sales s ON si.sale_id = s.sale_id JOIN products p ON si.product_id = p.product_id
      WHERE s.company_id = ? AND s.sale_date >= datetime('now','-30 days')
      GROUP BY si.product_id ORDER BY sold DESC LIMIT 5
    `).all(companyId)
    const totals = db.prepare(`
      SELECT COUNT(*) AS transaction_count, COALESCE(SUM(total_amount), 0) AS total_revenue
      FROM sales WHERE company_id = ? AND status = 'completed' AND sale_date >= datetime('now','-30 days')
    `).get(companyId)
    db.close()
    const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
    const categories = period === 'weekly' ? dayNames : sales.map(s => s.label)
    const series = period === 'weekly' ? dayNames.map((_, i) => sales.find(s => Number(s.label) === i)?.amount || 0) : sales.map(s => s.amount)
    const totalRevenue = series.reduce((a, b) => a + b, 0)
    const transactionCount = totals?.transaction_count ?? 0
    res.json({
      categories,
      series,
      totalRevenue,
      transactionCount,
      averageOrderValue: transactionCount > 0 ? Math.round((totalRevenue / transactionCount) * 100) / 100 : 0,
      periodDays: 30,
      bestSelling: bestSelling.map(b => ({ name: b.name, sold: b.sold, revenue: b.revenue })),
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/analytics/pricing-impact', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const approved = db.prepare(`
      SELECT product_name AS product, current_price AS old_price, requested_price AS new_price, reviewed_at
      FROM permission_requests WHERE company_id = ? AND request_type = 'PRICE_CHANGE' AND (status = 'Approved' OR status = 'approved')
    `).all(companyId)
    const list = approved.map(p => {
      const prod = db.prepare('SELECT product_id, cost_price FROM products WHERE product_name = ? AND company_id = ?').get(p.product, companyId)
      const cost = prod?.cost_price || 0
      let salesBefore = 0
      let salesAfter = 0
      if (prod && p.reviewed_at) {
        const before = db.prepare('SELECT SUM(si.quantity) AS q FROM sale_items si JOIN sales s ON si.sale_id = s.sale_id WHERE s.company_id = ? AND si.product_id = ? AND s.sale_date < ?').get(companyId, prod.product_id, p.reviewed_at)
        const after = db.prepare('SELECT SUM(si.quantity) AS q FROM sale_items si JOIN sales s ON si.sale_id = s.sale_id WHERE s.company_id = ? AND si.product_id = ? AND s.sale_date >= ?').get(companyId, prod.product_id, p.reviewed_at)
        salesBefore = before?.q || 0
        salesAfter = after?.q || 0
      } else if (prod) {
        const tot = db.prepare('SELECT SUM(si.quantity) AS q FROM sale_items si JOIN sales s ON si.sale_id = s.sale_id WHERE s.company_id = ? AND si.product_id = ?').get(companyId, prod.product_id)
        salesBefore = tot?.q || 0
        salesAfter = salesBefore
      }
      const marginBefore = p.old_price ? Math.round((p.old_price - cost) / p.old_price * 1000) / 10 : 0
      const marginAfter = p.new_price ? Math.round((p.new_price - cost) / p.new_price * 1000) / 10 : 0
      return {
        product: p.product,
        old_price: p.old_price,
        new_price: p.new_price,
        sales_before: salesBefore,
        sales_after: salesAfter,
        margin_before: marginBefore,
        margin_after: marginAfter,
      }
    })
    db.close()
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

router.get('/analytics/waste-risk', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT p.product_id, p.product_name, p.expiry_date, p.current_stock AS stock_remaining, p.cost_price
      FROM products p WHERE p.company_id = ? AND p.expiry_date IS NOT NULL AND p.expiry_date != ''
      AND julianday(p.expiry_date) - julianday('now') <= 30
    `).all(companyId)
    const today = new Date().toISOString().slice(0, 10)
    db.close()
    const list = rows.map(r => {
      const daysLeft = Math.floor((new Date(r.expiry_date) - new Date(today)) / 86400000)
      return {
        product_name: r.product_name,
        expiry_date: r.expiry_date,
        days_left: daysLeft,
        stock_remaining: r.stock_remaining ?? 0,
        cost_price: r.cost_price,
        estimated_loss: (r.stock_remaining ?? 0) * (r.cost_price ?? 0),
      }
    })
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Reports: transactions (sales with cashier and items) -----
router.get('/reports/transactions', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const sales = db.prepare(`
      SELECT s.sale_id, s.sale_date, s.total_amount, s.payment_method, s.status, u.full_name AS cashier
      FROM sales s
      LEFT JOIN users u ON s.cashier_id = u.user_id
      WHERE s.company_id = ?
      ORDER BY s.sale_date DESC
    `).all(companyId)
    const saleIds = sales.map(s => s.sale_id)
    let items = []
    if (saleIds.length > 0) {
      const placeholders = saleIds.map(() => '?').join(',')
      items = db.prepare(`
        SELECT si.sale_id, p.product_name AS name, si.quantity AS qty, si.price
        FROM sale_items si
        JOIN products p ON si.product_id = p.product_id
        WHERE si.sale_id IN (${placeholders})
      `).all(...saleIds)
    }
    const itemsBySale = {}
    items.forEach(i => {
      if (!itemsBySale[i.sale_id]) itemsBySale[i.sale_id] = []
      itemsBySale[i.sale_id].push({ name: i.name, qty: i.qty, price: i.price })
    })
    db.close()
    const list = sales.map(s => ({
      sale_id: s.sale_id,
      sale_date: s.sale_date,
      cashier: s.cashier || '—',
      total_amount: s.total_amount,
      payment_method: s.payment_method || 'Cash',
      status: (s.status || 'completed').charAt(0).toUpperCase() + (s.status || 'completed').slice(1),
      items_count: (itemsBySale[s.sale_id] || []).length,
      items: (itemsBySale[s.sale_id] || []).map(i => ({ name: i.name, qty: i.qty, price: i.price })),
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Reports: cashier sessions (cash_sessions + sales agg by session) -----
router.get('/reports/cashier-sessions', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const sessions = db.prepare(`
      SELECT cs.cash_session_id AS session_id, u.full_name AS cashier, u.email,
             cs.opening_cash AS opening_cash, cs.closing_cash, cs.expected_closing, cs.variance,
             cs.opened_at, cs.closed_at, cs.status, cs.user_id
      FROM cash_sessions cs
      JOIN users u ON cs.user_id = u.user_id
      WHERE u.company_id = ?
      ORDER BY cs.opened_at DESC
    `).all(companyId)
    const list = sessions.map(ses => {
      let transactions = 0
      let total_sales = 0
      const opened = ses.opened_at || ''
      const closed = ses.closed_at || '9999-12-31'
      const sales = db.prepare(`
        SELECT sale_id, total_amount, status FROM sales
        WHERE cashier_id = ? AND company_id = ? AND sale_date >= ? AND sale_date <= ?
      `).all(ses.user_id, companyId, opened, closed)
      transactions = sales.length
      total_sales = sales.filter(s => (s.status || '').toLowerCase() === 'completed').reduce((sum, s) => sum + (s.total_amount || 0), 0)
      const refunds = db.prepare(`
        SELECT COUNT(*) AS c, COALESCE(SUM(amount), 0) AS total FROM refunds r
        JOIN sales s ON r.sale_id = s.sale_id
        WHERE s.cashier_id = ? AND s.company_id = ? AND r.status = 'approved'
        AND s.sale_date >= ? AND s.sale_date <= ?
      `).get(ses.user_id, companyId, opened, closed)
      const returns = refunds?.c || 0
      const return_amount = refunds?.total || 0
      return {
        session_id: ses.session_id,
        cashier: ses.cashier || '—',
        email: ses.email || '',
        status: (ses.status || 'closed').charAt(0).toUpperCase() + (ses.status || 'closed').slice(1),
        opened_at: ses.opened_at,
        closed_at: ses.closed_at,
        opening_cash: ses.opening_cash || 0,
        transactions,
        total_sales,
        returns,
        return_amount,
        variance: ses.variance ?? 0,
      }
    })
    db.close()
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Reports: supplier (aggregated per-supplier metrics) -----
router.get('/reports/supplier', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const suppliers = db.prepare('SELECT supplier_id, supplier_name, status FROM suppliers WHERE company_id = ?').all(companyId)
    const pos = db.prepare(`
      SELECT po.supplier_id, po.total_amount, po.status, po.created_at
      FROM purchase_orders po WHERE po.company_id = ?
    `).all(companyId)
    const bySup = {}
    pos.forEach(po => {
      if (!bySup[po.supplier_id]) bySup[po.supplier_id] = []
      bySup[po.supplier_id].push(po)
    })
    const list = suppliers.map(s => {
      const orders = bySup[s.supplier_id] || []
      const totalSpending = orders.reduce((sum, o) => sum + (o.total_amount || 0), 0)
      const received = orders.filter(o => (o.status || '').toLowerCase() === 'received').length
      const fulfillmentRate = orders.length > 0 ? Math.round((received / orders.length) * 100) : 0
      const lastOrder = orders.length > 0 ? orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0].created_at : null
      return {
        supplier_id: s.supplier_id,
        supplier_name: s.supplier_name,
        status: s.status,
        total_orders: orders.length,
        received_orders: received,
        fulfillment_rate: fulfillmentRate,
        total_spending: totalSpending,
        avg_order_value: orders.length > 0 ? Math.round(totalSpending / orders.length) : 0,
        last_order_date: lastOrder ? new Date(lastOrder).toLocaleDateString() : '—',
      }
    })
    db.close()
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Reports: store sales (with optional from/to) -----
router.get('/reports/store-sales', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const from = req.query.from || new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = req.query.to || new Date().toISOString().slice(0, 10)
    const weekly = db.prepare(`
      SELECT strftime('%Y-%W', sale_date) AS week, SUM(total_amount) AS revenue, COUNT(*) AS transactions, SUM(total_amount)/COUNT(*) AS avg_transaction
      FROM sales WHERE company_id = ? AND status = 'completed' AND date(sale_date) >= ? AND date(sale_date) <= ?
      GROUP BY strftime('%Y-%W', sale_date) ORDER BY week DESC LIMIT 12
    `).all(companyId, from, to)
    const unitsByWeek = db.prepare(`
      SELECT strftime('%Y-%W', s.sale_date) AS week, SUM(si.quantity) AS units_sold
      FROM sale_items si JOIN sales s ON si.sale_id = s.sale_id
      WHERE s.company_id = ? AND s.status = 'completed' AND date(s.sale_date) >= ? AND date(s.sale_date) <= ?
      GROUP BY strftime('%Y-%W', s.sale_date)
    `).all(companyId, from, to)
    const unitsMap = Object.fromEntries((unitsByWeek || []).map(u => [u.week, u.units_sold || 0]))
    const categorySales = db.prepare(`
      SELECT c.category_name AS category, SUM(si.quantity * si.price) AS revenue, SUM(si.quantity) AS units
      FROM sale_items si JOIN sales s ON si.sale_id = s.sale_id JOIN products p ON si.product_id = p.product_id
      JOIN categories c ON p.category_id = c.category_id
      WHERE s.company_id = ? AND date(s.sale_date) >= ? AND date(s.sale_date) <= ? AND s.status = 'completed'
      GROUP BY c.category_id
    `).all(companyId, from, to)
    const totalRev = categorySales.reduce((a, b) => a + (b.revenue || 0), 0)
    const topProducts = db.prepare(`
      SELECT p.product_name AS name, c.category_name AS category, SUM(si.quantity) AS sold, SUM(si.quantity * si.price) AS revenue
      FROM sale_items si JOIN sales s ON si.sale_id = s.sale_id JOIN products p ON si.product_id = p.product_id
      LEFT JOIN categories c ON p.category_id = c.category_id
      WHERE s.company_id = ? AND date(s.sale_date) >= ? AND date(s.sale_date) <= ? AND s.status = 'completed'
      GROUP BY si.product_id ORDER BY sold DESC LIMIT 5
    `).all(companyId, from, to)
    const summary = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) AS totalRevenue, COUNT(*) AS totalTransactions
      FROM sales WHERE company_id = ? AND status = 'completed' AND date(sale_date) >= ? AND date(sale_date) <= ?
    `).get(companyId, from, to)
    const avgTicket = summary?.totalTransactions > 0 ? (summary.totalRevenue / summary.totalTransactions) : 0
    db.close()
    res.json({
      from,
      to,
      weeklySales: weekly.map((w, i) => ({
        period: `Week ${weekly.length - i}`,
        revenue: w.revenue,
        transactions: w.transactions,
        avg_transaction: Math.round(w.avg_transaction || 0),
        units_sold: unitsMap[w.week] || 0,
        growth: i === 0 ? '+' : '-',
      })),
      totalRevenue: summary?.totalRevenue ?? totalRev,
      totalTransactions: summary?.totalTransactions ?? 0,
      avgTicketSize: avgTicket,
      categorySales: categorySales.map(c => ({
        category: c.category,
        revenue: c.revenue,
        pct: totalRev ? Math.round((c.revenue / totalRev) * 1000) / 10 : 0,
        units: c.units,
        top_product: '',
        growth: '-',
      })),
      topProducts: topProducts.map(p => ({
        name: p.name,
        category: p.category,
        sold: p.sold,
        revenue: p.revenue,
        margin: 0,
        trend: 'stable',
      })),
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Reports: daily sales (read-only, same as daily-sales-verification) -----
router.get('/reports/daily-sales', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const salesByDate = db.prepare(`
      SELECT date(sale_date) AS d, COALESCE(SUM(CASE WHEN status = 'completed' THEN total_amount ELSE 0 END), 0) AS pos_total
      FROM sales WHERE company_id = ? AND sale_date >= date('now', '-60 days')
      GROUP BY date(sale_date)
    `).all(companyId)
    const verified = db.prepare('SELECT date, verified_by FROM daily_sales_verification WHERE company_id = ?').all(companyId)
    const verifiedMap = Object.fromEntries((verified || []).map(v => [v.date, v]))
    const sessionsByDate = db.prepare(`
      SELECT date(opened_at) AS d, closing_cash AS cash_count, variance
      FROM cash_sessions cs JOIN users u ON cs.user_id = u.user_id WHERE u.company_id = ?
    `).all(companyId)
    const sessionByDate = {}
    sessionsByDate.forEach(s => { if (s.d) sessionByDate[s.d] = { cash_count: s.cash_count ?? 0, variance: s.variance ?? 0 } })
    const userNames = {}
    db.prepare('SELECT user_id, full_name FROM users').all().forEach(u => { userNames[u.user_id] = u.full_name || '—' })
    const rows = salesByDate.map(r => {
      const d = r.d
      const posTotal = Number(r.pos_total) || 0
      const sess = sessionByDate[d]
      const cashCount = sess ? Number(sess.cash_count) : posTotal
      const variance = sess ? Number(sess.variance) : (cashCount - posTotal)
      const isVerified = verifiedMap[d]
      const status = isVerified ? 'Matched' : (Math.abs(variance) > 0.01 ? 'Discrepancy' : 'Matched')
      const verifiedBy = isVerified && isVerified.verified_by ? (userNames[isVerified.verified_by] || '—') : '—'
      return { date: d, posTotal, cashCount, variance, status, verifiedBy }
    })
    rows.sort((a, b) => (b.date > a.date ? 1 : -1))
    db.close()
    res.json(rows.map(r => ({
      date: r.date,
      posTotal: `₱${r.posTotal.toFixed(2)}`,
      cashCount: `₱${r.cashCount.toFixed(2)}`,
      variance: r.variance >= 0 ? `₱${r.variance.toFixed(2)}` : `-₱${Math.abs(r.variance).toFixed(2)}`,
      status: r.status,
      verifiedBy: r.verifiedBy,
    })))
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Reports: expenses (by category, date range) -----
router.get('/reports/expenses', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const from = req.query.from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = req.query.to || new Date().toISOString().slice(0, 10)
    const byCategory = db.prepare(`
      SELECT category, SUM(amount) AS amount, COUNT(*) AS cnt
      FROM expenses WHERE company_id = ? AND date(expense_date) >= ? AND date(expense_date) <= ?
      GROUP BY category ORDER BY amount DESC
    `).all(companyId, from, to)
    const totals = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) AS total, SUM(CASE WHEN LOWER(TRIM(COALESCE(status,''))) = 'unpaid' THEN amount ELSE 0 END) AS unpaid
      FROM expenses WHERE company_id = ? AND date(expense_date) >= ? AND date(expense_date) <= ?
    `).get(companyId, from, to)
    const total = Number(totals?.total) || 0
    const unpaid = Number(totals?.unpaid) || 0
    const entryCount = byCategory.reduce((s, r) => s + (r.cnt || 0), 0)
    db.close()
    res.json({
      from,
      to,
      categories: byCategory.map(c => ({
        category: c.category || 'Uncategorized',
        amount: Number(c.amount) || 0,
        pct: total ? Math.round((Number(c.amount) / total) * 1000) / 10 : 0,
      })),
      totalExpenses: total,
      unpaidExpenses: unpaid,
      entryCount,
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Reports: profit & loss (revenue + expenses for date range) -----
router.get('/reports/profit-loss', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const from = req.query.from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = req.query.to || new Date().toISOString().slice(0, 10)
    const revenueByCat = db.prepare(`
      SELECT c.category_name AS label, SUM(si.quantity * si.price) AS amount
      FROM sale_items si JOIN sales s ON si.sale_id = s.sale_id JOIN products p ON si.product_id = p.product_id
      JOIN categories c ON p.category_id = c.category_id
      WHERE s.company_id = ? AND s.status = 'completed' AND date(s.sale_date) >= ? AND date(s.sale_date) <= ?
      GROUP BY c.category_id
    `).all(companyId, from, to)
    const expenseByCat = db.prepare(`
      SELECT category AS label, SUM(amount) AS amount
      FROM expenses WHERE company_id = ? AND date(expense_date) >= ? AND date(expense_date) <= ?
      GROUP BY category
    `).all(companyId, from, to)
    const totalRevenue = revenueByCat.reduce((s, r) => s + (Number(r.amount) || 0), 0)
    const totalExpenses = expenseByCat.reduce((s, r) => s + (Number(r.amount) || 0), 0)
    const netProfit = totalRevenue - totalExpenses
    db.close()
    res.json({
      from,
      to,
      revenue: revenueByCat.map(r => ({ label: r.label || 'Uncategorized', amount: Number(r.amount) || 0 })),
      expenses: expenseByCat.map(r => ({ label: r.label || 'Uncategorized', amount: Number(r.amount) || 0 })),
      totalRevenue,
      totalExpenses,
      netProfit,
      grossMarginPct: totalRevenue ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0,
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Reports: tax (taxable sales, VAT from company_settings) -----
router.get('/reports/tax', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const from = req.query.from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = req.query.to || new Date().toISOString().slice(0, 10)
    const settings = db.prepare('SELECT tax_rate FROM company_settings WHERE company_id = ?').get(companyId)
    const taxRate = Number(settings?.tax_rate) || 12
    const taxableSales = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) AS total
      FROM sales WHERE company_id = ? AND status = 'completed' AND date(sale_date) >= ? AND date(sale_date) <= ?
    `).get(companyId, from, to)
    const totalSales = Number(taxableSales?.total) || 0
    const outputVat = totalSales * (taxRate / 100)
    const expenseTotal = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE company_id = ? AND date(expense_date) >= ? AND date(expense_date) <= ?
    `).get(companyId, from, to)
    const inputVat = (Number(expenseTotal?.total) || 0) * (taxRate / 100)
    const netVatPayable = Math.max(0, outputVat - inputVat)
    db.close()
    res.json({
      from,
      to,
      taxRate,
      taxableSales: totalSales,
      outputVat,
      vatExemptSales: 0,
      zeroRatedSales: 0,
      inputVat: inputVat,
      deductions: inputVat,
      netVatPayable: netVatPayable,
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ----- Audit logs -----
function handleAuditLogs(req, res) {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const rows = db.prepare(`
      SELECT audit_log_id, module_name, action_type, details, created_at
      FROM audit_logs WHERE company_id = ? ORDER BY created_at DESC LIMIT 100
    `).all(companyId)
    db.close()
    res.json(rows.map(r => ({ audit_log_id: r.audit_log_id, module_name: r.module_name, action_type: r.action_type, details: r.details, created_at: r.created_at })))
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
router.get('/audit-logs', handleAuditLogs)

// Frontend calls /api/auditlogs (no hyphen)
router.get('/auditlogs', handleAuditLogs)

// Frontend calls /api/purchaseorders (no hyphen) - duplicate handlers so both path styles work
router.get('/purchaseorders', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const pos = db.prepare(`
      SELECT po.purchase_order_id, po.total_amount, po.status, po.created_at, s.supplier_name
      FROM purchase_orders po
      JOIN suppliers s ON po.supplier_id = s.supplier_id
      WHERE po.company_id = ?
      ORDER BY CASE WHEN LOWER(TRIM(COALESCE(po.status, ''))) = 'pending' THEN 0 ELSE 1 END, po.created_at DESC
    `).all(companyId)
    const items = db.prepare(`
      SELECT poi.purchase_order_id, p.product_name, poi.quantity, poi.unit_cost
      FROM purchase_order_items poi
      JOIN products p ON poi.product_id = p.product_id
    `).all()
    const byPo = {}
    items.forEach(i => {
      if (!byPo[i.purchase_order_id]) byPo[i.purchase_order_id] = []
      byPo[i.purchase_order_id].push({ product: i.product_name, qty: i.quantity, cost: i.unit_cost })
    })
    db.close()
    const list = pos.map(po => ({
      purchase_order_id: 'PO-' + po.purchase_order_id,
      supplier_name: po.supplier_name,
      total_amount: po.total_amount,
      status: po.status.charAt(0).toUpperCase() + po.status.slice(1),
      created_at: po.created_at,
      items: byPo[po.purchase_order_id] || [],
    }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})
router.post('/purchaseorders', (req, res) => {
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const { supplier_id, supplier_name, supplierId, items } = req.body || {}
    let supId = supplier_id ?? supplierId
    if (!supId && supplier_name) {
      const s = db.prepare('SELECT supplier_id FROM suppliers WHERE supplier_name = ? AND company_id = ?').get(supplier_name, companyId)
      supId = s?.supplier_id
    }
    if (!supId) {
      db.close()
      return res.status(400).json({ error: 'Supplier required' })
    }
    let total = 0
    const itemRows = []
    for (const it of items || []) {
      const name = (it.product != null && String(it.product).trim()) ? String(it.product).trim() : ''
      if (!name) continue
      const product = db.prepare('SELECT product_id, cost_price FROM products WHERE company_id = ? AND (LOWER(TRIM(product_name)) = LOWER(?) OR product_name = ?)').get(companyId, name, name)
      if (!product) continue
      const qty = Number(it.quantity) || 0
      if (qty <= 0) continue
      const cost = Number(it.cost_price) || product.cost_price
      const line = qty * cost
      total += line
      itemRows.push({ product_id: product.product_id, quantity: qty, unit_cost: cost, line_total: line })
    }
    if (itemRows.length === 0) {
      db.close()
      return res.status(400).json({ error: 'No valid product/quantity in items. Check product name and quantity.' })
    }
    const poResult = db.prepare(`
      INSERT INTO purchase_orders (supplier_id, company_id, created_by, total_amount, status)
      VALUES (?, ?, ?, ?, 'pending')
    `).run(supId, companyId, MANAGER_ID, total)
    const poId = poResult.lastInsertRowid
    const insItem = db.prepare('INSERT INTO purchase_order_items (purchase_order_id, product_id, quantity, unit_cost, line_total) VALUES (?, ?, ?, ?, ?)')
    itemRows.forEach(i => insItem.run(poId, i.product_id, i.quantity, i.unit_cost, i.line_total))
    db.close()
    res.status(201).json({ purchaseOrderId: poId, purchase_order_id: 'PO-' + poId })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})
router.patch('/purchaseorders/:id/receive', (req, res) => {
  const id = Number(String(req.params.id).replace(/^PO-/, ''))
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    const po = db.prepare('SELECT purchase_order_id FROM purchase_orders WHERE purchase_order_id = ? AND company_id = ?').get(id, companyId)
    if (!po) {
      db.close()
      return res.status(404).json({ error: 'PO not found' })
    }
    db.prepare('UPDATE purchase_orders SET status = ? WHERE purchase_order_id = ?').run('received', id)
    const items = db.prepare('SELECT product_id, quantity FROM purchase_order_items WHERE purchase_order_id = ?').all(id)
    for (const it of items) {
      db.prepare('UPDATE products SET current_stock = current_stock + ? WHERE product_id = ?').run(it.quantity, it.product_id)
      db.prepare(`
        INSERT INTO inventory_movements (product_id, quantity_change, movement_type, reference_type, reference_id, created_by)
        VALUES (?, ?, 'STOCK_IN', 'PURCHASE_ORDER', ?, ?)
      `).run(it.product_id, it.quantity, 'PO-' + id, MANAGER_ID)
    }
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})
router.patch('/purchaseorders/:id/cancel', (req, res) => {
  const id = Number(String(req.params.id).replace(/^PO-/, ''))
  try {
    const db = getDb()
    const companyId = getCompanyId(req)
    db.prepare('UPDATE purchase_orders SET status = ? WHERE purchase_order_id = ? AND company_id = ?').run('cancelled', id, companyId)
    db.close()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

export default router
