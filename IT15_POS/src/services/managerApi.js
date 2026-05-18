/**
 * Manager role API client. Uses ASP.NET POSÉRA backend (poseraApiService).
 * All endpoints use X-Company-Id from auth. Responses are normalized to the
 * shapes the manager UI expects (snake_case where needed).
 */
import { authService } from './authService'
import { poseraApiService } from './poseraApiService'
import { toLocalDateString } from '../utils/dateUtils'

function qs(params) {
  const cid = authService.getCompanyId()
  const p = { ...params }
  if (cid != null && Number.isFinite(cid)) p.companyId = cid
  const entries = Object.entries(p).filter(([, v]) => v != null && v !== '')
  if (entries.length === 0) return ''
  return '?' + new URLSearchParams(entries).toString()
}

async function get(path, opts = {}) {
  const res = await poseraApiService.get(path, opts)
  if (!res.ok) throw new Error(res.message || res.data?.message || 'Request failed')
  return res.data
}

async function post(path, body, opts = {}) {
  const res = await poseraApiService.post(path, body, opts)
  if (!res.ok) throw new Error(res.message || res.data?.message || 'Request failed')
  return res.data
}

async function put(path, body, opts = {}) {
  const res = await poseraApiService.put(path, body, opts)
  if (!res.ok) throw new Error(res.message || res.data?.message || 'Request failed')
  return res.data
}

async function patch(path, body, opts = {}) {
  const res = await poseraApiService.patch(path, body, opts)
  if (!res.ok) throw new Error(res.message || res.data?.message || 'Request failed')
  return res.data
}

// Normalize product from API (camelCase) to manager UI shape (snake_case)
function toProduct(p) {
  return {
    product_id: p.productId ?? p.product_id,
    product_name: p.productName ?? p.product_name,
    category_name: p.categoryName ?? p.category_name ?? '',
    brand_name: p.brandName ?? p.brand_name ?? '',
    cost_price: p.costPrice ?? p.cost_price,
    selling_price: p.sellingPrice ?? p.selling_price,
    expiry_date: p.expiryDate ?? p.expiry_date ?? '',
    current_stock: p.currentStock ?? p.current_stock ?? 0,
    min_level: p.minLevel ?? p.min_level ?? 0,
    status: p.status === 'inactive' || p.status === 'Archived' ? 'Archived' : (p.status === 'active' || p.status === 'Active' ? 'Active' : p.status ?? 'Active'),
    image_url: p.imageUrl ?? p.image_url ?? null,
  }
}

// Normalize brand/category to { id, name } shape (UI accepts both camel and snake)
function toBrand(b) {
  return { brand_id: b.brandId ?? b.brand_id, brand_name: b.brandName ?? b.brand_name }
}
function toCategory(c) {
  return { category_id: c.categoryId ?? c.category_id, category_name: c.categoryName ?? c.category_name }
}

// Stock overview: owner/stock-overview returns { id, name, category, brand, quantity, minStock, status, ... }
function toInventoryItem(row) {
  const quantity = row.quantity ?? row.currentStock ?? 0
  const minLevel = row.minStock ?? row.minLevel ?? row.min_level ?? 0
  let status = row.status ?? 'Normal'
  if (status === 'Out of Stock' || quantity <= 0) status = 'Critical'
  else if (status === 'Low Stock' || quantity < minLevel) status = 'Low'
  else status = 'Normal'
  return {
    product_id: row.id ? parseInt(String(row.id).replace('SKU-', ''), 10) : row.productId ?? row.product_id,
    product_name: row.name ?? row.productName ?? row.product_name,
    current_stock: quantity,
    min_level: minLevel,
    expiry_date: row.expiryDate ?? row.expiry_date ?? '',
    status,
  }
}

// Expiry: owner/expiry returns { id, product, sku, category, quantity, expiryDate, daysLeft, status }
function toExpiryRow(row) {
  const exp = row.expiryDate ?? row.expiry_date ?? ''
  const daysLeft = row.daysLeft ?? row.days_left ?? 0
  const stockRemaining = row.quantity ?? row.stock_remaining ?? 0
  const costPrice = row.costPrice ?? row.cost_price ?? 0
  let category = '30days'
  if (daysLeft <= 0) category = 'expired'
  else if (daysLeft <= 7) category = '7days'
  const suggested_action = daysLeft <= 0 ? 'Dispose' : (daysLeft <= 7 ? 'Dispose' : (daysLeft <= 30 ? 'Discount' : 'Normal'))
  return {
    product_id: row.id ? parseInt(String(row.id).replace('EXP-', ''), 10) : row.productId ?? row.product_id,
    product_name: (row.product ?? row.productName ?? '').replace(/\s*\(Batch\)\s*$/, ''),
    expiry_date: typeof exp === 'string' ? exp : (exp ? String(exp).slice(0, 10) : ''),
    stock_remaining: stockRemaining,
    cost_price: costPrice,
    selling_price: row.sellingPrice ?? row.selling_price ?? 0,
    days_left: daysLeft,
    category,
    suggested_action,
    estimated_loss: stockRemaining * (typeof costPrice === 'number' ? costPrice : parseFloat(costPrice) || 0),
  }
}

// Purchase order list: backend returns PurchaseOrderId, PoNumber, SupplierName, ItemsCount, TotalAmount, Status, CreatedAt, ReceivedAt, PaymentDueDate
function toPurchaseOrder(po) {
  const id = po.purchaseOrderId ?? po.purchase_order_id
  const status = (po.status ?? 'pending').toString().toLowerCase()
  const itemsCount = po.itemsCount ?? po.items_count ?? (Array.isArray(po.items) ? po.items.length : 0)
  return {
    purchase_order_id: 'PO-' + id,
    supplier_name: po.supplierName ?? po.supplier_name,
    total_amount: po.totalAmount ?? po.total_amount,
    status: status.charAt(0).toUpperCase() + status.slice(1),
    created_at: po.createdAt ?? po.created_at,
    received_at: po.receivedAt ?? po.received_at ?? null,
    payment_due_date: po.paymentDueDate ?? po.payment_due_date ?? null,
    items_count: itemsCount,
    items: po.items ?? [],
  }
}

// Supplier: backend returns SupplierId, SupplierName, ContactPerson, Email, ContactNumber, Address, Status
function toSupplier(s) {
  return {
    supplier_id: s.supplierId ?? s.supplier_id,
    supplier_name: s.supplierName ?? s.supplier_name,
    contact_person: s.contactPerson ?? s.contact_person ?? '',
    email: s.email ?? '',
    contact_number: s.contactNumber ?? s.contact_number ?? s.phone ?? '',
    contact_info: s.contactInfo ?? s.contact_info ?? '',
    address: s.address ?? '',
    status: (s.status ?? 'active').toLowerCase() === 'active',
    total_orders: s.totalOrders ?? s.total_orders ?? 0,
  }
}

export const managerApi = {
  get: (path) => get(path.startsWith('/') ? path : '/' + path),
  post: (path, body) => post(path.startsWith('/') ? path : '/' + path, body),
  put: (path, body) => put(path.startsWith('/') ? path : '/' + path, body),
  patch: (path, body) => patch(path.startsWith('/') ? path : '/' + path, body),
  delete: (path) => poseraApiService.delete(path.startsWith('/') ? path : '/' + path).then((res) => { if (!res.ok) throw new Error(res.message); return res.data }),

  getProducts: async () => {
    const data = await get(`/api/products${qs()}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map(toProduct)
  },
  getBrands: async () => {
    const data = await get(`/api/brands${qs({ status: 'active' })}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map((b) => ({ brand_id: b.brandId ?? b.brand_id, brand_name: b.brandName ?? b.brand_name }))
  },
  getCategories: async () => {
    const data = await get(`/api/categories${qs({ status: 'active' })}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map((c) => ({ category_id: c.categoryId ?? c.category_id, category_name: c.categoryName ?? c.category_name }))
  },
  createProduct: async (data) => {
    const cid = authService.getCompanyId()
    const body = {
      companyId: cid,
      productName: data.product_name,
      categoryId: data.category_id || null,
      categoryName: data.category_name || null,
      brandId: data.brand_id || null,
      brandName: data.brand_name || null,
      costPrice: Number(data.cost_price) || 0,
      sellingPrice: Number(data.selling_price) || 0,
      expiryDate: data.expiry_date || null,
      status: data.status || 'Active',
      imageUrl: data.image_url || null,
    }
    const res = await post('/api/products', body)
    return res
  },
  updateProduct: async (id, data) => {
    const body = {
      productName: data.product_name,
      categoryId: data.category_id || null,
      categoryName: data.category_name || null,
      brandId: data.brand_id || null,
      brandName: data.brand_name || null,
      costPrice: Number(data.cost_price) || 0,
      sellingPrice: Number(data.selling_price) || 0,
      expiryDate: data.expiry_date || null,
      status: data.status || 'Active',
      imageUrl: data.image_url || null,
    }
    await put(`/api/products/${id}`, body)
    return { ok: true }
  },
  setProductStatus: async (id, status) => {
    await patch(`/api/products/${id}/status`, { status })
    return { ok: true }
  },

  getInventory: async () => {
    const data = await get(`/api/reports/owner/stock-overview${qs()}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map(toInventoryItem)
  },
  getInventoryMovements: async () => {
    const from = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = new Date().toISOString().slice(0, 10)
    const data = await get(`/api/manager/reports/inventory-movements${qs({ from, to })}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map((m) => ({
      movement_id: m.movement_id ?? m.inventoryMovementId,
      product_name: m.product_name ?? m.productName ?? '—',
      movement_type: m.movement_type ?? m.movementType ?? 'OUT',
      quantity_change: m.quantity_change ?? -(m.quantity ?? 0),
      reference: m.reference ?? m.referenceId ?? String(m.movement_id ?? ''),
      created_at: m.created_at ?? m.date ?? m.createdAt,
    }))
  },
  getAdjustments: async () => {
    try {
      const data = await get(`/api/manager/inventory/adjustments${qs()}`)
      const list = Array.isArray(data) ? data : (data?.items ?? [])
      return list
    } catch {
      return []
    }
  },
  createAdjustment: async (data) => {
    const res = await post(`/api/manager/inventory/adjustments${qs()}`, {
      productId: data.product_id,
      quantityChange: Number(data.quantity_change) || 0,
      type: data.type || 'Correction',
      reason: data.reason || '',
    })
    return res
  },
  getExpiry: async () => {
    const data = await get(`/api/reports/owner/expiry${qs()}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map(toExpiryRow)
  },

  getPriceRequests: async () => {
    try {
      const data = await get(`/api/manager/price-requests${qs()}`)
      return Array.isArray(data) ? data : (data?.items ?? [])
    } catch {
      return []
    }
  },
  getPriceSuggestions: async () => {
    try {
      const data = await get(`/api/manager/price-suggestions${qs()}`)
      return Array.isArray(data) ? data : (data?.items ?? [])
    } catch {
      return []
    }
  },
  createPriceRequest: async (data) => {
    const body = {
      product_name: data.product_name,
      current_price: data.current_price,
      requested_price: data.requested_price,
      reason: data.reason || '',
      source: data.source || 'Manual Request',
    }
    const userId = authService.getUserId()
    if (userId != null && userId > 0) body.requested_by = userId
    return post('/api/manager/price-requests', body)
  },

  getDiscountRequests: async () => {
    try {
      const data = await get(`/api/manager/discount-requests${qs()}`)
      return Array.isArray(data) ? data : (data?.items ?? [])
    } catch {
      return []
    }
  },
  createDiscountRequest: async (data) => {
    const body = {
      product_name: data.product_name,
      current_price: data.current_price,
      requested_price: data.requested_price,
      reason: data.reason || '',
      source: data.source || 'Expiry Monitoring',
    }
    const userId = authService.getUserId()
    if (userId != null && userId > 0) body.requested_by = userId
    return post('/api/manager/discount-requests', body)
  },

  getSuppliers: async () => {
    const data = await get(`/api/suppliers${qs()}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map(toSupplier)
  },
  getSupplierRequests: async () => {
    try {
      const data = await get(`/api/manager/supplier-requests${qs()}`)
      return Array.isArray(data) ? data : (data?.items ?? [])
    } catch {
      return []
    }
  },
  createSupplierRequest: async (data) => {
    const contactInfo = [data.contact_person || '', data.email || '', data.contact_number || ''].join('||')
    return post(`/api/manager/supplier-requests${qs()}`, {
      supplier_name: data.supplier_name,
      contact_info: contactInfo,
      address: data.address || '',
      reason: data.reason || '',
    })
  },

  getPurchaseOrders: async (from, to) => {
    const data = await get(`/api/purchaseorders${qs({ from, to })}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map(toPurchaseOrder)
  },
  getPurchaseOrderById: async (id) => {
    // id may be "PO-123" or a raw number
    const numId = typeof id === 'string' ? id.replace(/^PO-/, '') : id
    const data = await get(`/api/purchaseorders/${numId}${qs()}`)
    return toPurchaseOrder(data)
  },
  createPurchaseOrder: async (data) => {
    const cid = authService.getCompanyId()
    const uid = authService.getUserId()
    const body = {
      companyId: cid ?? 0,
      supplierId: data.supplier_id || null,
      supplierName: data.supplier_name || null,
      createdBy: uid ?? 0,
      items: Array.isArray(data.items) ? data.items.map((i) => ({ product: i.product ?? i.product_name, quantity: Number(i.quantity) || 0, unitCost: Number(i.cost_price) || 0 })) : [],
    }
    const res = await post('/api/purchaseorders', body)
    return { purchase_order_id: res.purchaseOrderId != null ? 'PO-' + res.purchaseOrderId : res.purchase_order_id }
  },
  receivePurchaseOrder: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^PO-/, '') : id
    await patch(`/api/purchaseorders/${numId}/receive`, {})
    return { ok: true }
  },
  cancelPurchaseOrder: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^PO-/, '') : id
    await patch(`/api/purchaseorders/${numId}/cancel`, {})
    return { ok: true }
  },

  getRefundVoidRequests: async (cashierId = null, from = null, to = null) => {
    const data = await get(`/api/manager/refund-void-requests${qs({ cashierId, from, to })}`)
    return Array.isArray(data) ? data : (data?.items ?? [])
  },
  createRefundRequest: async (data) => {
    return post('/api/manager/refund-void-requests', {
      sale_id: data.sale_id,
      amount: data.amount,
      reason: data.reason || '',
      request_type: data.request_type || 'Refund',
    })
  },
  approveRefundVoid: async (id) => {
    await patch(`/api/manager/refund-void-requests/${id}/approve`, {})
    return { ok: true }
  },
  rejectRefundVoid: async (id) => {
    await patch(`/api/manager/refund-void-requests/${id}/reject`, {})
    return { ok: true }
  },
  /** Accounting only: final approval of disbursement. Sets status to "paid" so requester sees "Refund Issued" and manager sees "Paid". */
  approveRefundDisbursement: async (id) => {
    await patch(`/api/manager/refund-void-requests/${id}/approve-disbursement`, {})
    return { ok: true }
  },

  getDailySalesVerification: async () => {
    const data = await get(`/api/manager/daily-sales-verification${qs()}`)
    return Array.isArray(data) ? data : []
  },
  verifyDailySales: async (date) => {
    await patch(`/api/manager/daily-sales-verification/${encodeURIComponent(String(date).slice(0, 10))}/verify`, {})
    return { ok: true }
  },
  rejectDailySales: async (date) => {
    await patch(`/api/manager/daily-sales-verification/${encodeURIComponent(String(date).slice(0, 10))}/reject`, {})
    return { ok: true }
  },
  getExpenses: async () => {
    const data = await get(`/api/manager/expenses${qs()}`)
    return Array.isArray(data) ? data : []
  },
  createExpense: async (body) => {
    return post('/api/manager/expenses', {
      category: body.category,
      description: body.description,
      amount: body.amount,
      payment_method: body.paymentMethod ?? body.payment_method,
      receipt: body.receipt,
      receipt_attached: body.receipt === 'Yes' || !!body.receipt_url,
      status: body.status,
      receipt_url: body.receipt_url ?? null,
    })
  },
  updateExpense: async (id, body) => {
    const numId = typeof id === 'string' ? id.replace(/^EXP-/, '') : id
    await put(`/api/manager/expenses/${numId}`, {
      category: body.category,
      description: body.description,
      amount: body.amount,
      payment_method: body.paymentMethod ?? body.payment_method,
      receipt: body.receipt,
      receipt_attached: body.receipt === 'Yes' || !!body.receipt_url,
      status: body.status,
      receipt_url: body.receipt_url ?? null,
    })
    return { ok: true }
  },
  deleteExpense: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^EXP-/, '') : id
    await poseraApiService.delete(`/api/manager/expenses/${numId}`)
    return { ok: true }
  },
  getSupplierPayments: async (from = null, to = null) => {
    const data = await get(`/api/manager/supplier-payments${qs({ from, to })}`)
    const list = Array.isArray(data) ? data : []
    return list.map((sp) => {
      const amountNumber = Number(sp.amount) || 0
      const amount = `₱${amountNumber.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
      const due = sp.dueDate ? new Date(sp.dueDate) : null
      const isOverdue = due && !sp.paymentDate && due < new Date()
      const baseStatus = sp.status || 'Unpaid'
      const status = isOverdue ? 'Overdue' : (baseStatus.charAt(0).toUpperCase() + baseStatus.slice(1).toLowerCase())
      return {
        id: sp.id,
        supplier: sp.supplier,
        poRef: sp.purchaseOrderId ? `PO-${sp.purchaseOrderId}` : '—',
        date: sp.paymentDate || sp.dueDate,
        amount,
        amountRaw: amountNumber,
        method: sp.paymentMethod || '—',
        dueDate: sp.dueDate,
        status,
      }
    })
  },
  markSupplierPaymentPaid: async (id, reference) => {
    const numId = typeof id === 'string' ? id.replace(/^SP-/, '') : id
    await patch(`/api/manager/supplier-payments/${numId}/paid`, reference ? { reference } : {})
    return { ok: true }
  },
  getIncomeBreakdown: async (from, to) => {
    const fromStr = from ? String(from).slice(0, 10) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const toStr = to ? String(to).slice(0, 10) : new Date().toISOString().slice(0, 10)
    const data = await get(`/api/manager/reports/income-breakdown${qs({ from: fromStr, to: toStr })}`)
    return data || { categories: [], totalRevenue: 0, totalRevenueFormatted: '₱0.00' }
  },

  getDailySalesReport: async () => {
    const data = await get(`/api/manager/reports/daily-sales${qs()}`)
    return Array.isArray(data) ? data : []
  },
  getSalesReport: async (from, to) => {
    const fromStr = from ? String(from).slice(0, 10) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const toStr = to ? String(to).slice(0, 10) : new Date().toISOString().slice(0, 10)
    const data = await get(`/api/manager/reports/store-sales${qs({ from: fromStr, to: toStr })}`)
    return data || { weeklySales: [], totalRevenue: 0, totalTransactions: 0, avgTicketSize: 0, categorySales: [], topProducts: [] }
  },
  getExpenseReport: async (from, to) => {
    const fromStr = from ? String(from).slice(0, 10) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const toStr = to ? String(to).slice(0, 10) : new Date().toISOString().slice(0, 10)
    const data = await get(`/api/manager/reports/expenses${qs({ from: fromStr, to: toStr })}`)
    return data || { categories: [], totalExpenses: 0, unpaidExpenses: 0, entryCount: 0 }
  },
  getProfitLossReport: async (from, to) => {
    const fromStr = from ? String(from).slice(0, 10) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const toStr = to ? String(to).slice(0, 10) : new Date().toISOString().slice(0, 10)
    const data = await get(`/api/manager/reports/profit-loss${qs({ from: fromStr, to: toStr })}`)
    return data || { revenue: [], expenses: [], totalRevenue: 0, totalExpenses: 0, netProfit: 0 }
  },
  getTaxReport: async (from, to) => {
    const fromStr = from ? String(from).slice(0, 10) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const toStr = to ? String(to).slice(0, 10) : new Date().toISOString().slice(0, 10)
    const data = await get(`/api/manager/reports/tax${qs({ from: fromStr, to: toStr })}`)
    return data || { taxableSales: 0, outputVat: 0, inputVat: 0, netVatPayable: 0, taxRate: 12 }
  },
  getPettyCashReport: async (from, to) => {
    const fromStr = from ? String(from).slice(0, 10) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const toStr = to ? String(to).slice(0, 10) : new Date().toISOString().slice(0, 10)
    const data = await get(`/api/manager/reports/petty-cash${qs({ from: fromStr, to: toStr })}`)
    return data || { totalReplenished: 0, totalExpenses: 0, netBalance: 0, pendingCount: 0, entries: [] }
  },

  getCashFlowAudit: async () => {
    const data = await get(`/api/manager/cash-flow-audit${qs()}`)
    const list = Array.isArray(data) ? data : []
    return list.map((t) => {
      const created = t.created_at ? new Date(t.created_at) : null
      const amountNumber = Number(t.amount) || 0
      const amount = `₱${amountNumber.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
      return {
        id: t.id,
        type: t.type,
        amount,
        description: t.description,
        justification: t.justification || '',
        date: created ? toLocalDateString(created) : '',
        time: created ? created.toLocaleTimeString() : '',
        authorizedBy: t.authorizedBy || t.authorized_by || '—',
        status: t.status ? (t.status.charAt(0).toUpperCase() + t.status.slice(1).toLowerCase()) : 'Approved',
      }
    })
  },
  createCashFlowAuditEntry: async (body) => {
    return post('/api/manager/cash-flow-audit', {
      type: body.type,
      amount: body.amount,
      description: body.description,
      justification: body.justification,
      authorized_by: body.authorizedBy ?? body.authorized_by ?? null,
    })
  },
  approveCashFlowAuditEntry: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^CA-/, '') : id
    await patch(`/api/manager/cash-flow-audit/${numId}/approve`, {})
    return { ok: true }
  },
  rejectCashFlowAuditEntry: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^CA-/, '') : id
    await patch(`/api/manager/cash-flow-audit/${numId}/reject`, {})
    return { ok: true }
  },
  approveExpense: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^EXP-/, '') : id
    await patch(`/api/manager/expenses/${numId}/approve`, {})
    return { ok: true }
  },
  declineExpense: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^EXP-/, '') : id
    await patch(`/api/manager/expenses/${numId}/decline`, {})
    return { ok: true }
  },
  getPettyCash: async () => {
    const data = await get(`/api/manager/petty-cash${qs()}`)
    const list = Array.isArray(data) ? data : []
    return list.map((p) => {
      const created = p.created_at ? new Date(p.created_at) : null
      const date = p.date || (created ? toLocalDateString(created) : '')
      const amountNumber = Number(p.amount) || 0
      const amount = `₱${amountNumber.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
      const rawStatus = p.status || 'pending'
      const status = rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1).toLowerCase()
      return {
        id: p.id,
        pettyCashId: p.petty_cash_id,
        type: p.type === 'Replenished' || p.type === 'replenished' ? 'Replenished' : 'Expense',
        amount,
        amountNum: amountNumber,
        description: p.description,
        date,
        requestedBy: p.requested_by || '—',
        approvedBy: p.approved_by || '—',
        status,
        receiptUrl: p.receipt_url ?? null,
      }
    })
  },
  getPettyCashBalance: async () => {
    const data = await get(`/api/manager/petty-cash/balance${qs()}`)
    return data || { balance: 0, ceiling: 5000 }
  },
  createPettyCashEntry: async (body) => {
    return post('/api/manager/petty-cash', {
      type: body.type,
      amount: body.amount,
      description: body.description,
      receipt_available: body.receipt === 'Yes' || !!body.receipt_url,
      receipt: body.receipt,
      receipt_url: body.receipt_url ?? null,
      source: body.source,
      note: body.note,
    })
  },
  updatePettyCashEntry: async (id, body) => {
    const numId = typeof id === 'string' ? id.replace(/^PC-/, '') : id
    await put(`/api/manager/petty-cash/${numId}`, {
      description: body.description,
      amount: body.amount,
      receipt_url: body.receipt_url ?? null,
    })
    return { ok: true }
  },
  approvePettyCashEntry: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^PC-/, '') : id
    await patch(`/api/manager/petty-cash/${numId}/approve`, {})
    return { ok: true }
  },
  rejectPettyCashEntry: async (id) => {
    const numId = typeof id === 'string' ? id.replace(/^PC-/, '') : id
    await patch(`/api/manager/petty-cash/${numId}/reject`, {})
    return { ok: true }
  },

  getDashboard: async (from, to, period) => {
    const todayDate = to ? (typeof to === 'string' ? new Date(to) : new Date(to)) : new Date()
    const today = toLocalDateString(todayDate)
    const fromTx = typeof from === 'string' && from ? from : today
    const toTx = typeof to === 'string' && to ? to : today
    const defaultMovementsFrom = new Date(todayDate.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const fromMovements = typeof from === 'string' && from ? from : defaultMovementsFrom
    const [
      stats,
      charts,
      stockRaw,
      priceRequestsList,
      purchaseOrdersList,
      wasteRiskList,
      movementsList,
      todayTransactions,
    ] = await Promise.all([
      get(`/api/dashboard/stats${qs({ from: fromTx, to: toTx })}`).catch(() => ({ monthlyRevenue: 0, systemAlertsCount: 0 })),
      get(`/api/dashboard/charts${qs({ period: period && period !== 'annual' ? period : 'monthly', from: fromTx, to: toTx })}`).catch(() => ({ revenueLabels: [], revenueSeries: [] })),
      get(`/api/reports/owner/stock-overview${qs()}`).catch(() => []),
      get(`/api/manager/price-requests${qs()}`).catch(() => []),
      get(`/api/purchaseorders${qs()}`).then((d) => (Array.isArray(d) ? d : (d?.items ?? [])).map(toPurchaseOrder)).catch(() => []),
      get(`/api/manager/analytics/waste-prediction${qs()}`).then((d) => (Array.isArray(d) ? d : (d?.items ?? [])).map((i) => ({ product_name: i.product_name ?? i.product, days_left: i.days_left ?? 0, stock_remaining: i.stock_remaining ?? i.quantity ?? 0, cost_price: i.cost_price ?? 0 }))).catch(() => []),
      get(`/api/manager/reports/inventory-movements${qs({ from: fromMovements, to: toTx })}`).then((d) => (Array.isArray(d) ? d : []).map((m) => ({ product_name: m.product_name ?? '—', movement_type: m.movement_type ?? 'OUT', quantity_change: m.quantity_change ?? 0, reference: m.reference ?? '', created_at: m.created_at ?? m.createdAt }))).catch(() => []),
      get(`/api/reports/owner/transaction-oversight${qs({ from: fromTx, to: toTx })}`).catch(() => []),
    ])
    const inventory = (Array.isArray(stockRaw) ? stockRaw : (stockRaw?.items ?? [])).map(toInventoryItem)
    const salesChart = (charts.revenueLabels ?? charts.revenueSeries ?? []).map((label, i) => ({
      date: label,
      amount: (charts.revenueSeries && charts.revenueSeries[i]) ?? 0,
    }))
    const lowStockItems = Array.isArray(inventory) ? inventory.filter((i) => (i.status || '').toLowerCase() === 'low' || (i.status || '').toLowerCase() === 'critical') : []
    const pendingPriceRequests = Array.isArray(priceRequestsList) ? priceRequestsList.filter((r) => (r.status || '').toLowerCase() === 'pending').length : 0
    const pendingPOs = Array.isArray(purchaseOrdersList) ? purchaseOrdersList.filter((po) => (po.status || '').toLowerCase() === 'pending').length : 0
    const expiringSoon = Array.isArray(wasteRiskList) ? wasteRiskList.filter((w) => (w.days_left ?? 999) <= 30 && (w.days_left ?? 0) > 0).length : 0
    const expiryAlerts = Array.isArray(wasteRiskList) ? wasteRiskList.filter((w) => (w.days_left ?? 999) <= 7).map((w) => ({
      product_name: w.product_name,
      days_left: w.days_left ?? 0,
      stock_remaining: w.stock_remaining ?? w.quantity ?? 0,
      suggested_action: (w.days_left ?? 0) <= 0 ? 'Dispose' : 'Discount',
      cost_price: w.cost_price,
    })) : []
    const totalSalesToday = Array.isArray(todayTransactions) ? todayTransactions.filter((t) => (t.status || '').toLowerCase() === 'completed').reduce((s, t) => s + (Number(t.total_amount) || 0), 0) : 0
    return {
      totalSalesToday,
      lowStockCount: lowStockItems.length,
      expiringSoon,
      pendingPriceRequests,
      pendingPOs,
      salesChart: salesChart.length ? salesChart : [{ date: 'Sun', amount: 0 }, { date: 'Mon', amount: 0 }, { date: 'Tue', amount: 0 }, { date: 'Wed', amount: 0 }, { date: 'Thu', amount: 0 }, { date: 'Fri', amount: 0 }, { date: 'Sat', amount: 0 }],
      lowStockItems,
      expiryAlerts,
      inventoryMovements: Array.isArray(movementsList) ? movementsList.slice(0, 8) : [],
      priceRequests: Array.isArray(priceRequestsList) ? priceRequestsList.slice(0, 5) : [],
      recentPOs: Array.isArray(purchaseOrdersList) ? purchaseOrdersList.slice(0, 5) : [],
    }
  },

  getSalesTrend: async (period, from, to) => {
    try {
      const data = await get(`/api/manager/analytics/sales-trend${qs({ period: period || 'weekly', from, to })}`)
      return data
    } catch {
      return { categories: [], series: [], totalRevenue: 0, transactionCount: 0, bestSelling: [] }
    }
  },
  getPricingImpact: async () => {
    try {
      const data = await get(`/api/manager/analytics/pricing-impact${qs()}`)
      return data
    } catch {
      return {}
    }
  },
  getWasteRisk: async (from, to) => {
    try {
      const data = await get(`/api/manager/analytics/waste-prediction${qs({ from, to })}`)
      const list = Array.isArray(data) ? data : (data?.items ?? [])
      return list.map((i) => ({
        product_id: i.product_id,
        product_name: i.product_name ?? i.product,
        expiry_date: i.expiry_date,
        days_left: i.days_left ?? 0,
        stock_remaining: i.stock_remaining ?? i.quantity ?? 0,
        cost_price: i.cost_price ?? 0,
        selling_price: i.selling_price ?? 0,
        estimated_loss: i.estimated_loss ?? i.valueAt ?? (i.stock_remaining ?? 0) * (i.cost_price ?? 0),
      }))
    } catch {
      return []
    }
  },
  getTransactionsReport: async (from, to) => {
    const fromStr = from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const toStr = to || new Date().toISOString().slice(0, 10)
    const data = await get(`/api/reports/owner/transaction-oversight${qs({ from: fromStr, to: toStr })}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map((tx) => ({
      sale_id: tx.sale_id ?? tx.saleId,
      sale_date: tx.sale_date ?? tx.saleDate,
      cashier: tx.cashier ?? '—',
      total_amount: tx.total_amount ?? tx.totalAmount,
      payment_method: tx.payment_method ?? tx.paymentMethod ?? 'Cash',
      status: tx.status ?? 'Completed',
      items_count: tx.items_count ?? tx.itemsCount ?? (tx.items?.length ?? 0),
      items: tx.items ?? [],
    }))
  },
  /** Cashier/manager: fetch transactions (sales) with optional date range. Uses backend transaction-oversight. */
  getTransactions: async (from, to, cashierId = null) => {
    const fromStr = from ? (typeof from === 'string' ? from : new Date(from).toISOString().slice(0, 10)) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const toStr = to ? (typeof to === 'string' ? to : new Date(to).toISOString().slice(0, 10)) : new Date().toISOString().slice(0, 10)
    const params = { from: fromStr, to: toStr }
    if (cashierId) params.cashierId = cashierId
    const data = await get(`/api/reports/owner/transaction-oversight${qs(params)}`)
    return Array.isArray(data) ? data : (data?.items ?? [])
  },
  /** Cashier POS: create a sale (checkout). Deducts inventory on backend. */
  createSale: async (payload) => {
    const body = {
      cashierId: payload.cashierId,
      paymentMethod: payload.paymentMethod || 'CASH',
      paypalTransactionId: payload.paypalTransactionId || null,
      items: (payload.items || []).map((i) => {
        const price = Number(i.price)
        const originalPrice = i.originalPrice != null ? Number(i.originalPrice) : null
        return {
          productId: i.productId ?? i.product_id,
          quantity: i.quantity ?? i.qty,
          price,
          ...(originalPrice != null && originalPrice !== price ? { originalPrice } : {}),
        }
      }),
    }
    return post('/api/sales', body)
  },
  getCashierSessionsReport: async (from, to) => {
    try {
      const data = await get(`/api/manager/reports/cashier-sessions${qs({ from, to })}`)
      const list = Array.isArray(data) ? data : []
      return list.map((s) => ({
        session_id: s.session_id ?? s.sessionId,
        cashier: s.cashier ?? '—',
        opened_at: s.opened_at ?? s.openedAt,
        closed_at: s.closed_at ?? s.closedAt,
        opening_cash: s.opening_cash ?? s.openingCash ?? 0,
        status: s.status ?? 'Closed',
        variance: s.variance ?? 0,
        transactions: s.transactions ?? 0,
        total_sales: s.total_sales ?? s.totalSales ?? 0,
        returns: s.returns ?? 0,
        return_amount: s.return_amount ?? s.returnAmount ?? 0,
      }))
    } catch {
      return []
    }
  },
  /** Cashier: get current open cash session for this user */
  getCurrentCashSession: async (userId) => {
    if (!userId) return null
    const data = await get(`/api/cashsessions/current${qs({ userId })}`)
    return data && (data.session_id != null || data.sessionId != null) ? data : null
  },
  /** Cashier: open a new cash session */
  openCashSession: async (userId, openingCash) => {
    return post('/api/cashsessions/open', { userId, openingCash: Number(openingCash) || 0 })
  },
  /** Cashier: close a cash session */
  closeCashSession: async (sessionId, closingCash) => {
    return post(`/api/cashsessions/${sessionId}/close`, { closingCash: Number(closingCash) || 0 })
  },
  /** Cashier: list own session history */
  getCashSessionsHistory: async (userId, status = 'All') => {
    if (!userId) return []
    const data = await get(`/api/cashsessions${qs({ userId, status })}`)
    return Array.isArray(data) ? data : (data?.items ?? [])
  },
  /** Cashier: today's cash sales and refunds for stats */
  getCashSessionTodayStats: async (userId) => {
    if (!userId) return { cash_sales_today: 0, refunds_today: 0 }
    const data = await get(`/api/cashsessions/today-stats${qs({ userId })}`)
    return { cash_sales_today: data?.cash_sales_today ?? 0, refunds_today: data?.refunds_today ?? 0 }
  },
  getSupplierReport: async () => {
    try {
      const data = await get(`/api/manager/reports/supplier${qs()}`)
      const list = Array.isArray(data) ? data : []
      return list.map((s) => ({
        supplier_id: s.supplier_id ?? s.supplierId,
        supplier_name: s.supplier_name ?? s.supplierName ?? '—',
        status: s.status ?? 'active',
        total_orders: s.total_orders ?? s.totalOrders ?? 0,
        received_orders: s.received_orders ?? s.receivedOrders ?? 0,
        fulfillment_rate: s.fulfillment_rate ?? s.fulfillmentRate ?? 0,
        total_spending: s.total_spending ?? s.totalSpending ?? 0,
        avg_order_value: s.avg_order_value ?? s.avgOrderValue ?? 0,
        last_order_date: s.last_order_date != null ? (typeof s.last_order_date === 'string' ? s.last_order_date : String(s.last_order_date)) : (s.last_order_date ?? null),
      }))
    } catch {
      return []
    }
  },
  getStoreSalesReport: async () => {
    try {
      const data = await get(`/api/manager/reports/store-sales${qs()}`)
      if (data && typeof data === 'object' && !Array.isArray(data)) return data
      return { totalRevenue: 0, totalTransactions: 0, weeklySales: [], categorySales: [], topProducts: [] }
    } catch {
      return { totalRevenue: 0, totalTransactions: 0, weeklySales: [], categorySales: [], topProducts: [] }
    }
  },
  getAuditLogs: async (opts = {}) => {
    const q = { ...opts }
    if (opts.userId != null) q.userId = opts.userId
    const data = await get(`/api/auditlogs${qs(q)}`)
    const list = Array.isArray(data) ? data : (data?.items ?? [])
    return list.map((a) => ({
      audit_log_id: a.auditLogId ?? a.audit_log_id,
      module_name: a.moduleName ?? a.module_name ?? '—',
      action_type: a.actionType ?? a.action_type ?? '—',
      details: a.details ?? '—',
      created_at: a.createdAt ?? a.created_at,
    }))
  },

  /** Notifications: request approved/rejected, new requests. Filter by user preferences in UI. */
  getNotifications: async (opts = {}) => {
    const userId = authService.getUserId()
    const companyId = authService.getCompanyId()
    if (userId == null) return []
    const params = new URLSearchParams()
    params.set('userId', String(userId))
    if (companyId != null) params.set('companyId', String(companyId))
    if (opts.unread) params.set('unreadOnly', '1')
    try {
      const res = await poseraApiService.get(`/api/notifications?${params.toString()}`)
      if (!res.ok || !Array.isArray(res.data)) return []
      return res.data.map((n) => ({
        id: n.id ?? n.Id,
        title: n.title ?? n.Title ?? 'Notification',
        message: n.message ?? n.Message ?? '',
        time: n.createdAt ?? n.CreatedAt,
        type: (n.type ?? n.Type ?? 'info').toLowerCase(),
        read: !!n.read,
      }))
    } catch {
      return []
    }
  },
  markNotificationRead: async (notificationId) => {
    // Backend has no mark-read; could be added later. No-op for now.
    return { ok: true }
  },

  async getHealth() {
    try {
      const res = await poseraApiService.get('/api/health', { timeout: 5000 })
      return res.ok === true && res.data?.connected === true
    } catch {
      return false
    }
  },
}
