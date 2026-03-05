/* ============================================================
 * FILE: tenantService.js
 * PURPOSE: Manage multi-tenant context (current store/company)
 *          on the client, including tenant selection, stamping,
 *          and filtering for all tenant-aware data.
 * ============================================================ */

const TENANT_KEY = 'it15pos_tenant_v1'

// --- Simulated tenant registry ---
const TENANT_REGISTRY = {
  'tenant_glow_beauty': {
    id: 'tenant_glow_beauty',
    storeCode: 'STR-0001',
    name: 'Glow Beauty Lounge',
    owner: 'Alice Smith',
    location: 'New York, NY',
    plan: 'Premium',
    status: 'Active',
    timezone: 'America/New_York',
    currency: 'PHP',
    createdAt: '2024-01-12T00:00:00Z',
    settings: {
      receiptHeader: 'Glow Beauty Lounge',
      receiptFooter: 'Thank you for your purchase!',
      taxRate: 0.12,
      lowStockThreshold: 10,
      expiryAlertDays: 30,
    },
  },
  'tenant_urban_cuts': {
    id: 'tenant_urban_cuts',
    storeCode: 'STR-0002',
    name: 'Urban Cuts',
    owner: 'Mark Doe',
    location: 'Austin, TX',
    plan: 'Basic',
    status: 'Active',
    timezone: 'America/Chicago',
    currency: 'PHP',
    createdAt: '2024-02-05T00:00:00Z',
    settings: {
      receiptHeader: 'Urban Cuts',
      receiptFooter: 'See you again soon!',
      taxRate: 0.12,
      lowStockThreshold: 5,
      expiryAlertDays: 14,
    },
  },
  'tenant_serenity_spa': {
    id: 'tenant_serenity_spa',
    storeCode: 'STR-0003',
    name: 'Serenity Spa',
    owner: 'Sarah Lee',
    location: 'San Francisco, CA',
    plan: 'Trial',
    status: 'Pending',
    timezone: 'America/Los_Angeles',
    currency: 'PHP',
    createdAt: '2024-02-10T00:00:00Z',
    settings: {
      receiptHeader: 'Serenity Spa',
      receiptFooter: 'Relax. Refresh. Renew.',
      taxRate: 0.12,
      lowStockThreshold: 10,
      expiryAlertDays: 30,
    },
  },
  'tenant_default': {
    id: 'tenant_default',
    storeCode: 'STR-0001',
    name: 'Glow Beauty Lounge',
    owner: 'Store Admin',
    location: 'New York, NY',
    plan: 'Premium',
    status: 'Active',
    timezone: 'America/New_York',
    currency: 'PHP',
    createdAt: '2024-01-12T00:00:00Z',
    settings: {
      receiptHeader: 'POSÉRA Beauty Store',
      receiptFooter: 'Thank you for shopping with us!',
      taxRate: 0.12,
      lowStockThreshold: 10,
      expiryAlertDays: 30,
    },
  },
}

// --- Role-to-tenant mapping (simulated) ---
// Canonical roles:
// - "superadmin" (global, can access all tenants)
// - "admin" (store admin, default tenant)
// - manager / cashier / accounting (default tenant)
const ROLE_TENANT_MAP = {
  superadmin: null, // Superadmin can access all tenants
  admin: 'tenant_default',
  manager: 'tenant_default',
  cashier: 'tenant_default',
  accounting: 'tenant_default',
}

function safeJsonParse(val) {
  try { return JSON.parse(val) } catch { return null }
}

// --- Current tenant state ---
let _currentTenantId = null
let _tenantOverride = null // For admin switching

export const tenantService = {
  /**
   * Initialize tenant context from stored state or user role.
   */
  initialize(userRole) {
    // Check stored tenant
    const stored = safeJsonParse(window.sessionStorage.getItem(TENANT_KEY))
    if (stored?.tenantId) {
      _currentTenantId = stored.tenantId
      return _currentTenantId
    }

    // Assign based on role
    _currentTenantId = ROLE_TENANT_MAP[userRole] || 'tenant_default'
    window.sessionStorage.setItem(TENANT_KEY, JSON.stringify({ tenantId: _currentTenantId }))
    return _currentTenantId
  },

  /**
   * Get the current tenant ID.
   */
  getCurrentTenantId() {
    return _tenantOverride || _currentTenantId || 'tenant_default'
  },

  /**
   * Get full tenant information.
   */
  getCurrentTenant() {
    const id = this.getCurrentTenantId()
    const base = TENANT_REGISTRY[id] || TENANT_REGISTRY['tenant_default']
    // Allow a dynamically uploaded logo (e.g. from registration) to override the static registry.
    try {
      const dynamicLogo = window.sessionStorage.getItem('it15pos_store_logo_url')
      if (dynamicLogo) {
        return { ...base, logoUrl: dynamicLogo }
      }
    } catch {
      // ignore storage errors and fall back to base tenant
    }
    return base
  },

  /**
   * Get tenant settings (receipt, tax, alerts).
   */
  getTenantSettings() {
    const tenant = this.getCurrentTenant()
    return tenant?.settings || TENANT_REGISTRY['tenant_default'].settings
  },

  /**
   * Admin only: switch to a different tenant context.
   */
  switchTenant(tenantId) {
    if (!TENANT_REGISTRY[tenantId]) {
      throw new Error(`Tenant not found: ${tenantId}`)
    }
    _tenantOverride = tenantId
    window.sessionStorage.setItem(TENANT_KEY, JSON.stringify({ tenantId }))
    return TENANT_REGISTRY[tenantId]
  },

  /**
   * Admin only: clear tenant override (view all).
   */
  clearTenantOverride() {
    _tenantOverride = null
    const role = 'superadmin'
    _currentTenantId = ROLE_TENANT_MAP[role] || null
    window.sessionStorage.removeItem(TENANT_KEY)
  },

  /**
   * Get all registered tenants (admin only).
   */
  getAllTenants() {
    return Object.values(TENANT_REGISTRY).filter((t) => t.id !== 'tenant_default')
  },

  /**
   * Filter data array by current tenant.
   * Each data item must have a `tenant_id` field.
   * If current user is admin with no tenant override, returns all data.
   */
  filterByTenant(data, tenantField = 'tenant_id') {
    const tenantId = this.getCurrentTenantId()
    if (!tenantId) return data // Admin sees all
    return data.filter((item) => item[tenantField] === tenantId)
  },

  /**
   * Add tenant_id to a new data object.
   */
  stampTenant(data) {
    return {
      ...data,
      tenant_id: this.getCurrentTenantId(),
    }
  },

  /**
   * Verify that a data item belongs to the current tenant.
   */
  belongsToCurrentTenant(item, tenantField = 'tenant_id') {
    const tenantId = this.getCurrentTenantId()
    if (!tenantId) return true // Admin can access all
    return item[tenantField] === tenantId
  },

  /**
   * Get store name for display.
   */
  getStoreName() {
    const tenant = this.getCurrentTenant()
    return tenant?.name || 'POSÉRA Store'
  },

  /**
   * Get receipt configuration.
   */
  getReceiptConfig() {
    const tenant = this.getCurrentTenant()
    return {
      storeName: tenant?.name || 'POSÉRA Store',
      storeCode: tenant?.storeCode || 'STR-0000',
      location: tenant?.location || '',
      header: tenant?.settings?.receiptHeader || 'POSÉRA',
      footer: tenant?.settings?.receiptFooter || 'Thank you!',
      taxRate: tenant?.settings?.taxRate || 0.12,
      currency: tenant?.currency || 'PHP',
    }
  },

  /**
   * Clear tenant state on logout.
   */
  clear() {
    _currentTenantId = null
    _tenantOverride = null
    window.sessionStorage.removeItem(TENANT_KEY)
  },
}
