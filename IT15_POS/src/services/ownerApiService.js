/* ============================================================
 * FILE: ownerApiService.js
 * PURPOSE: API client for owner (admin) modules. All calls go through
 *          poseraApiService (same backend URL for Admin, Manager, Cashier,
 *          Accounting). companyId is derived from auth for tenant-scoped data.
 * ============================================================ */

import { poseraApiService } from './poseraApiService'
import { authService } from './authService'
import { toLocalDateString } from '../utils/dateUtils'

function getCompanyId() {
  return authService.getCompanyId()
}

function qs(params) {
  const entries = Object.entries(params || {}).filter(([, v]) => v != null && v !== '')
  return entries.length ? '?' + new URLSearchParams(entries).toString() : ''
}

/** Normalize date to YYYY-MM-DD for API query params (backend expects this, not Date.toString()) */
function toDateOnly(d) {
  if (d == null) return null
  if (d instanceof Date) return toLocalDateString(d)
  if (typeof d === 'string') return d.slice(0, 10)
  return d
}

export const ownerApiService = {
  // ----- Employees (Managers, Cashiers, Accounting) -----
  async getEmployees(role) {
    const companyId = getCompanyId()
    const params = { role }
    if (companyId != null) params.companyId = companyId
    const headers = companyId != null ? { 'X-Company-Id': String(companyId) } : undefined
    const res = await poseraApiService.get(`/api/users${qs(params)}`, { headers })
    return res
  },

  async createEmployee(body) {
    const companyId = getCompanyId()
    if (companyId != null) {
      body.companyId = companyId
      // Header fallback so backend can set CompanyId even if body is missing it (created user then shows after refresh)
      return poseraApiService.post('/api/users', body, { headers: { 'X-Company-Id': String(companyId) } })
    }
    return poseraApiService.post('/api/users', body)
  },

  async updateEmployee(id, body) {
    return poseraApiService.put(`/api/users/${id}`, body)
  },

  async setEmployeeStatus(id, isActive) {
    return poseraApiService.patch(`/api/users/${id}/status`, { isActive })
  },

  // ----- Permission requests (tab in Employee Management) -----
  // Price change requests from Manager: fetch from POSÉRA backend so Owner sees them.
  async getPermissionRequests(filters = {}) {
    const companyId = getCompanyId()
    if (filters.requestType === 'price_change' || filters.requestType === 'PRICE_CHANGE') {
      const q = companyId != null && Number.isFinite(companyId) ? `?companyId=${companyId}` : ''
      const res = await poseraApiService.get(`/api/manager/price-requests${q}`)
      if (!res.ok) return { ok: false, data: [], message: res.message || res.statusText }
      const list = Array.isArray(res.data) ? res.data : []
      const data = list.map((r) => ({
        requestId: r.request_id ? String(r.request_id).replace(/^PAR-/, '') : r.request_id,
        request_id: r.request_id,
        userName: r.submitted_by || 'Manager',
        status: (r.status || 'pending').toLowerCase(),
        createdAt: r.submitted_at,
        requestType: r.product_name || '—',
        notes: r.reason || '',
        currentPrice: r.current_price,
        requestedPrice: r.requested_price,
      }))
      return { ok: true, data }
    }
    const params = { ...filters }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/permissionrequests${qs(params)}`)
  },

  /** Discount requests (from Manager Expiry Monitoring); same shape as price for PermissionApproval. */
  async getDiscountRequests() {
    const companyId = getCompanyId()
    const q = companyId != null && Number.isFinite(companyId) ? `?companyId=${companyId}` : ''
    const res = await poseraApiService.get(`/api/manager/discount-requests${q}`)
    if (!res.ok) return { ok: false, data: [], message: res.message || res.statusText }
    const list = Array.isArray(res.data) ? res.data : []
    const data = list.map((r) => ({
      requestId: r.request_id ? String(r.request_id).replace(/^DAR-/, '') : r.request_id,
      request_id: r.request_id,
      userName: r.submitted_by || 'Manager',
      status: (r.status || 'pending').toLowerCase(),
      createdAt: r.submitted_at,
      requestType: r.product_name || '—',
      notes: r.reason || '',
      currentPrice: r.current_price,
      requestedPrice: r.requested_price,
    }))
    return { ok: true, data }
  },

  async setPermissionRequestStatus(id, status) {
    const idStr = String(id)
    if (idStr.startsWith('PAR-')) {
      const numId = idStr.replace(/^PAR-/, '')
      const action = (status || '').toLowerCase() === 'approved' ? 'approve' : 'reject'
      const res = await poseraApiService.patch(`/api/manager/price-requests/${numId}/${action}`, {})
      if (!res.ok) return { ok: false, message: res.message || 'Request failed.' }
      return { ok: true }
    }
    if (idStr.startsWith('DAR-')) {
      const numId = idStr.replace(/^DAR-/, '')
      const action = (status || '').toLowerCase() === 'approved' ? 'approve' : 'reject'
      const res = await poseraApiService.patch(`/api/manager/discount-requests/${numId}/${action}`, {})
      if (!res.ok) return { ok: false, message: res.message || 'Request failed.' }
      return { ok: true }
    }
    if (idStr.startsWith('SR-')) {
      const numId = idStr.replace(/^SR-/, '')
      const action = (status || '').toLowerCase() === 'approved' ? 'approve' : 'reject'
      const res = await poseraApiService.patch(`/api/manager/supplier-requests/${numId}/${action}`, {})
      if (!res.ok) return { ok: false, message: res.message || 'Request failed.' }
      return { ok: true }
    }
    return poseraApiService.patch(`/api/permissionrequests/${id}/status`, { status })
  },

  /** Get supplier requests (manager suggestions) for owner to approve/reject. */
  async getSupplierRequests() {
    const companyId = getCompanyId()
    const q = companyId != null && Number.isFinite(companyId) ? `?companyId=${companyId}` : ''
    const res = await poseraApiService.get(`/api/manager/supplier-requests${q}`)
    if (!res.ok) return { ok: false, data: [], message: res.message || res.statusText }
    const list = Array.isArray(res.data) ? res.data : []
    const data = list.map((r) => ({
      requestId: r.request_id ? String(r.request_id).replace(/^SR-/, '') : r.request_id,
      request_id: r.request_id,
      userName: r.submitted_by || 'Manager',
      status: (r.status || 'pending').toLowerCase(),
      createdAt: r.submitted_at,
      supplier_name: r.supplier_name || '—',
      contact_info: r.contact_info || '',
      address: r.address || '',
      reason: r.reason || '',
      notes: r.notes || '',
      reviewed_by: r.reviewed_by,
      reviewed_at: r.reviewed_at,
    }))
    return { ok: true, data }
  },

  // ----- Categories -----
  async getCategories(filters = {}) {
    const companyId = getCompanyId()
    const params = { ...filters }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/categories${qs(params)}`)
  },

  async createCategory(body) {
    const companyId = getCompanyId()
    if (companyId == null || companyId <= 0)
      return { ok: false, message: 'Company context is required. Please log in as an owner with a company.' }
    body.companyId = companyId
    return poseraApiService.post('/api/categories', body)
  },

  async updateCategory(id, body) {
    return poseraApiService.put(`/api/categories/${id}`, body)
  },

  async setCategoryStatus(id, status) {
    return poseraApiService.patch(`/api/categories/${id}/status`, { status })
  },

  // ----- Brands -----
  async getBrands(filters = {}) {
    const companyId = getCompanyId()
    const params = { ...filters }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/brands${qs(params)}`)
  },

  async createBrand(body) {
    const companyId = getCompanyId()
    if (companyId == null || companyId <= 0)
      return { ok: false, message: 'Company context is required. Please log in as an owner with a company.' }
    body.companyId = companyId
    return poseraApiService.post('/api/brands', body)
  },

  async updateBrand(id, body) {
    return poseraApiService.put(`/api/brands/${id}`, body)
  },

  async setBrandStatus(id, status) {
    return poseraApiService.patch(`/api/brands/${id}/status`, { status })
  },

  // ----- Suppliers -----
  async getSuppliers(filters = {}) {
    const companyId = getCompanyId()
    const params = { ...filters }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/suppliers${qs(params)}`)
  },

  /** Supplier requests from Manager (POSÉRA API). Accept = add to supplier directory; Reject = decline. */
  async getSupplierRequests() {
    const companyId = getCompanyId()
    const q = companyId != null && Number.isFinite(companyId) ? `?companyId=${companyId}` : ''
    const res = await poseraApiService.get(`/api/manager/supplier-requests${q}`)
    if (!res.ok) return { ok: false, data: [], message: res.message || res.statusText }
    const list = Array.isArray(res.data) ? res.data : []
    return { ok: true, data: list }
  },

  async approveSupplierRequest(id) {
    const raw = id != null ? String(id).trim() : ''
    const idStr = raw.replace(/^SR-/, '') || raw
    const numericId = parseInt(idStr, 10)
    const pathId = Number.isFinite(numericId) ? numericId : idStr
    const res = await poseraApiService.patch(`/api/manager/supplier-requests/${pathId}/approve`, {})
    if (!res.ok) return { ok: false, message: res.message || 'Not found' }
    return { ok: true }
  },

  async rejectSupplierRequest(id) {
    const raw = id != null ? String(id).trim() : ''
    const idStr = raw.replace(/^SR-/, '') || raw
    const numericId = parseInt(idStr, 10)
    const pathId = Number.isFinite(numericId) ? numericId : idStr
    const res = await poseraApiService.patch(`/api/manager/supplier-requests/${pathId}/reject`, {})
    if (!res.ok) return { ok: false, message: res.message || 'Not found' }
    return { ok: true }
  },

  async createSupplier(body) {
    const companyId = getCompanyId()
    if (companyId == null || companyId <= 0)
      return { ok: false, message: 'Company context is required. Please log in as an owner with a company.' }
    body.companyId = companyId
    return poseraApiService.post('/api/suppliers', body)
  },

  async updateSupplier(id, body) {
    return poseraApiService.put(`/api/suppliers/${id}`, body)
  },

  async setSupplierStatus(id, status) {
    return poseraApiService.patch(`/api/suppliers/${id}/status`, { status })
  },

  // ----- Purchase orders (supplier purchase history) -----
  async getPurchaseOrders(filters = {}) {
    const companyId = getCompanyId()
    const params = { ...filters }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/purchaseorders${qs(params)}`)
  },

  // ----- Subscription & Billing -----
  async getCurrentPlan() {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, message: 'Company not found.' }
    return poseraApiService.get(`/api/subscriptions/current${qs({ companyId })}`)
  },

  async getSubscriptionHistory(filters = {}) {
    const companyId = getCompanyId()
    const params = { ...filters }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/subscriptions/history${qs(params)}`)
  },

  async getSubscriptionPlans() {
    const companyId = getCompanyId()
    const params = { activeOnly: true }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/subscriptionplans${qs(params)}`)
  },

  async createSubscription(body) {
    const companyId = getCompanyId()
    if (companyId != null) body.companyId = companyId
    return poseraApiService.post('/api/subscriptions', body)
  },

  // ----- Permission & Approval (Price Change, Stock Adjustment, Refund/Void) -----
  async getApprovalRequests(filters = {}) {
    return this.getPermissionRequests(filters)
  },

  // ----- Audit logs -----
  async getAuditLogs(filters = {}) {
    const companyId = getCompanyId()
    const params = { ...filters }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/auditlogs${qs(params)}`)
  },

  // ----- Store-scoped dashboard (stats and charts for Owner's store only) -----
  async getDashboardStats(from, to) {
    const companyId = getCompanyId()
    const params = {}
    if (companyId != null) params.companyId = companyId
    if (from) params.from = from
    if (to) params.to = to
    return poseraApiService.get(`/api/dashboard/stats${qs(params)}`)
  },
  async getDashboardCharts(from, to, period = 'monthly') {
    const companyId = getCompanyId()
    const params = { from, to, period }
    if (companyId != null) params.companyId = companyId
    return poseraApiService.get(`/api/dashboard/charts${qs(params)}`)
  },

  // ----- Reports (placeholder - use reports API when available) -----
  async getReportsFinancial(from, to) {
    return poseraApiService.get(`/api/reports/financial${qs({ from: toDateOnly(from), to: toDateOnly(to) })}`)
  },

  // ----- Owner Reports (company-scoped, DB-backed) -----
  async getReportStockIn(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/stock-in${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportStockOut(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/stock-out${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportTransactions(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/transactions${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportRefunds(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/refunds${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportDailySales(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/daily-sales${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportTaxReport(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/tax-report${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportProfitLoss(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/profit-loss${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportExpenses(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/expenses${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportStockOverview() {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/stock-overview${qs({ companyId })}`)
  },
  async getReportExpiry() {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/expiry${qs({ companyId })}`)
  },
  async getReportWaste(from, to) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/waste${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to) })}`)
  },
  async getReportTransactionOversight(from, to, status) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/transaction-oversight${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to), status })}`)
  },
  async getReportBestSellers(from, to, limit = 10) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/best-sellers${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to), limit })}`)
  },
  async getReportWorstSellers(from, to, limit = 10) {
    const companyId = getCompanyId()
    if (companyId == null) return { ok: false, data: [] }
    return poseraApiService.get(`/api/reports/owner/worst-sellers${qs({ companyId, from: toDateOnly(from), to: toDateOnly(to), limit })}`)
  },
}
