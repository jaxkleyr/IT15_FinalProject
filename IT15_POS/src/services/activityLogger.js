/* ============================================================
 * FILE: activityLogger.js
 * PURPOSE: Client-side activity and audit logging service that
 *          captures key user actions and session context for
 *          debugging, compliance, and admin dashboards.
 *          Sends audit events to the backend so store-scoped
 *          audit logs record Auth, Product, Transaction, Inventory,
 *          Account, Finance, Supplier, Approval.
 * ============================================================ */

import { poseraApiService } from './poseraApiService'

const LOG_KEY = 'it15pos_activity_log'
const MAX_LOG_ENTRIES = 500
const BATCH_SIZE = 50

/** Store audit module names for filtering by store (companyId). */
export const AuditModule = {
  Auth: 'Auth',
  Product: 'Product',
  Transaction: 'Transaction',
  Inventory: 'Inventory',
  Account: 'Account',
  Finance: 'Finance',
  Supplier: 'Supplier',
  Approval: 'Approval',
  Settings: 'Settings',
  /** Admin-only: store management, system views */
  Admin: 'Admin',
}

// --- Log levels ---
export const LogLevel = {
  INFO: 'info',
  WARNING: 'warning',
  ERROR: 'error',
  AUDIT: 'audit',
  SECURITY: 'security',
}

// --- Action categories ---
export const ActionCategory = {
  AUTH: 'Authentication',
  NAVIGATION: 'Navigation',
  CRUD: 'Data Operation',
  FINANCIAL: 'Financial Transaction',
  APPROVAL: 'Approval/Permission',
  SYSTEM: 'System',
  EXPORT: 'Export/Report',
  SETTINGS: 'Settings',
}

// --- Read existing logs ---
function readLogs() {
  try {
    const stored = window.sessionStorage.getItem(LOG_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

// --- Write logs ---
function writeLogs(logs) {
  try {
    // Enforce max entries
    const trimmed = logs.slice(-MAX_LOG_ENTRIES)
    window.sessionStorage.setItem(LOG_KEY, JSON.stringify(trimmed))
  } catch {
    // Storage full — clear old entries
    try {
      const trimmed = logs.slice(-Math.floor(MAX_LOG_ENTRIES / 2))
      window.sessionStorage.setItem(LOG_KEY, JSON.stringify(trimmed))
    } catch {
      // Last resort — clear all
      window.sessionStorage.removeItem(LOG_KEY)
    }
  }
}

// --- Get current user info ---
function getCurrentUserInfo() {
  try {
    const auth = JSON.parse(window.localStorage.getItem('it15pos_auth_v1') || window.sessionStorage.getItem('it15pos_auth_v1') || 'null')
    return auth?.user || { email: 'anonymous', name: 'Anonymous', role: 'unknown' }
  } catch {
    return { email: 'anonymous', name: 'Anonymous', role: 'unknown' }
  }
}

// --- Generate entry ID ---
let _counter = 0
function generateEntryId() {
  return `log_${Date.now().toString(36)}_${(++_counter).toString(36)}`
}

// --- Get userId from storage (avoid importing authService to prevent circular dependency) ---
function getStoredUserId() {
  try {
    const raw = window.localStorage.getItem('it15pos_auth_v1') || window.sessionStorage.getItem('it15pos_auth_v1')
    if (!raw) return null
    const auth = JSON.parse(raw)
    const id = auth?.user?.userId
    return id != null && Number.isFinite(id) ? id : null
  } catch {
    return null
  }
}

/**
 * Map log entry to backend audit module name so store audit logs can filter by Auth, Product, Transaction, Inventory, Account, Finance, Supplier, Approval.
 */
function getModuleName(logEntry) {
  const action = (logEntry.action || '').toUpperCase()
  const entity = (logEntry.entity || '').toLowerCase()
  const category = (logEntry.category || '').toLowerCase()
  if (category.includes('auth') || entity === 'session') return AuditModule.Auth
  if (entity.includes('refund') || category.includes('approval') || action.includes('APPROVE') || action.includes('REJECT')) return AuditModule.Approval
  if (entity.includes('supplier') || entity.includes('purchase order') || action.includes('SUPPLIER') || action.includes('_PO')) return AuditModule.Supplier
  if (entity.includes('user') || entity.includes('employee') || entity.includes('account')) return AuditModule.Account
  if (entity.includes('product') || entity.includes('category') || entity.includes('brand')) return AuditModule.Product
  if (entity.includes('inventory') || entity.includes('stock') || action.includes('ADJUSTMENT') || action.includes('STOCK')) return AuditModule.Inventory
  if (entity.includes('transaction') || entity.includes('sale') || (category.includes('financial') && (entity.includes('payment') || entity.includes('sale') || action.includes('PAYMENT') || action.includes('RECEIPT')))) return AuditModule.Transaction
  if (category.includes('financial') || entity.includes('subscription') || entity.includes('expense') || entity.includes('petty') || entity.includes('payment')) return AuditModule.Finance
  if (category.includes('settings') || entity === 'settings') return AuditModule.Settings
  if (entity.includes('store') || action.includes('STORE') || category.includes('admin')) return AuditModule.Admin
  return AuditModule.Auth
}

/**
 * Send audit event to backend so it is stored per store (companyId from user). Fire-and-forget; only when user is logged in.
 */
function sendAuditToBackend(logEntry) {
  const userId = getStoredUserId()
  if (userId == null) return
  const moduleName = getModuleName(logEntry)
  const actionType = (logEntry.action || 'UNKNOWN').length > 80 ? (logEntry.action || 'UNKNOWN').slice(0, 80) : (logEntry.action || 'UNKNOWN')
  const details = (logEntry.details || '').length > 500 ? (logEntry.details || '').slice(0, 500) : (logEntry.details || '')
  const referenceId = logEntry.metadata?.entityId ?? logEntry.metadata?.requestId
  const body = {
    ModuleName: moduleName,
    ActionType: actionType,
    Details: details || null,
    ReferenceId: referenceId != null && Number.isFinite(Number(referenceId)) ? Number(referenceId) : null,
  }
  poseraApiService.post('/api/auditlogs/event', body).catch(() => { /* fire-and-forget; avoid breaking app */ })
}

// ============================================================
// PUBLIC API
// ============================================================

export const activityLogger = {
  /**
   * Log an activity entry.
   *
   * @param {Object} entry
   * @param {string} entry.action - What happened (e.g., 'LOGIN', 'CREATE_EMPLOYEE', 'APPROVE_REFUND')
   * @param {string} [entry.entity] - What was affected (e.g., 'User', 'Product', 'Transaction')
   * @param {string} [entry.details] - Human-readable description
   * @param {string} [entry.category] - ActionCategory
   * @param {string} [entry.level] - LogLevel
   * @param {Object} [entry.metadata] - Additional structured data
   */
  log(entry) {
    const user = getCurrentUserInfo()
    const logEntry = {
      id: generateEntryId(),
      timestamp: new Date().toISOString(),
      user: user.email,
      userName: user.name,
      role: user.role,
      action: entry.action || 'UNKNOWN',
      entity: entry.entity || '',
      details: entry.details || '',
      category: entry.category || ActionCategory.SYSTEM,
      level: entry.level || LogLevel.INFO,
      metadata: entry.metadata || {},
      sessionId: window.sessionStorage.getItem('it15pos_session_id') || 'unknown',
      userAgent: navigator.userAgent,
      path: window.location.pathname,
    }

    const logs = readLogs()
    logs.push(logEntry)
    writeLogs(logs)

    // Send to backend so store-scoped audit logs record all actions (Auth, Product, Transaction, Inventory, Account, Finance, Supplier, Approval)
    sendAuditToBackend(logEntry)

    return logEntry
  },

  /**
   * Log authentication events.
   */
  logAuth(action, details = '') {
    return this.log({
      action,
      entity: 'Session',
      details,
      category: ActionCategory.AUTH,
      level: action === 'LOGIN_FAILED' ? LogLevel.SECURITY : LogLevel.AUDIT,
    })
  },

  /**
   * Log navigation events.
   */
  logNavigation(path, pageTitle = '') {
    return this.log({
      action: 'NAVIGATE',
      entity: 'Page',
      details: pageTitle || path,
      category: ActionCategory.NAVIGATION,
      level: LogLevel.INFO,
      metadata: { path },
    })
  },

  /**
   * Log financial transactions.
   */
  logFinancial(action, entity, amount, details = '') {
    return this.log({
      action,
      entity,
      details: `${details} | Amount: ₱${Number(amount).toLocaleString()}`,
      category: ActionCategory.FINANCIAL,
      level: LogLevel.AUDIT,
      metadata: { amount },
    })
  },

  /**
   * Log approval/permission actions.
   */
  logApproval(action, entity, requestId, details = '') {
    return this.log({
      action,
      entity,
      details: `${details} | Request: ${requestId}`,
      category: ActionCategory.APPROVAL,
      level: LogLevel.AUDIT,
      metadata: { requestId },
    })
  },

  /**
   * Log CRUD operations.
   */
  logCrud(operation, entity, entityId, details = '') {
    return this.log({
      action: `${operation.toUpperCase()}_${entity.toUpperCase()}`,
      entity,
      details: `${operation} ${entity} ${entityId ? `#${entityId}` : ''} ${details}`.trim(),
      category: ActionCategory.CRUD,
      level: LogLevel.INFO,
      metadata: { entityId },
    })
  },

  /**
   * Get all log entries.
   */
  getAll() {
    return readLogs()
  },

  /**
   * Query logs with filters.
   */
  query({ action, entity, category, level, role, user, from, to, limit = 100 } = {}) {
    let logs = readLogs()

    if (action) logs = logs.filter((l) => l.action === action)
    if (entity) logs = logs.filter((l) => l.entity === entity)
    if (category) logs = logs.filter((l) => l.category === category)
    if (level) logs = logs.filter((l) => l.level === level)
    if (role) logs = logs.filter((l) => l.role === role)
    if (user) logs = logs.filter((l) => l.user === user)
    if (from) logs = logs.filter((l) => l.timestamp >= from)
    if (to) logs = logs.filter((l) => l.timestamp <= to)

    return logs.slice(-limit).reverse() // Most recent first
  },

  /**
   * Get recent activity (last N entries).
   */
  getRecent(count = 20) {
    return readLogs().slice(-count).reverse()
  },

  /**
   * Get activity summary for dashboard.
   */
  getSummary() {
    const logs = readLogs()
    const today = new Date().toISOString().slice(0, 10)
    const todayLogs = logs.filter((l) => l.timestamp.startsWith(today))

    return {
      totalEntries: logs.length,
      todayEntries: todayLogs.length,
      byCategory: Object.entries(
        logs.reduce((acc, l) => { acc[l.category] = (acc[l.category] || 0) + 1; return acc }, {})
      ).map(([category, count]) => ({ category, count })),
      byLevel: Object.entries(
        logs.reduce((acc, l) => { acc[l.level] = (acc[l.level] || 0) + 1; return acc }, {})
      ).map(([level, count]) => ({ level, count })),
      securityEvents: logs.filter((l) => l.level === LogLevel.SECURITY).length,
      financialEvents: logs.filter((l) => l.category === ActionCategory.FINANCIAL).length,
    }
  },

  /**
   * Export logs as JSON (for download or API submission).
   */
  exportLogs(filters = {}) {
    const logs = this.query(filters)
    return {
      exported_at: new Date().toISOString(),
      total_entries: logs.length,
      entries: logs,
    }
  },

  /**
   * Clear all logs (for logout or storage management).
   */
  clear() {
    window.sessionStorage.removeItem(LOG_KEY)
  },

  /**
   * Initialize session tracking.
   */
  initSession() {
    if (!window.sessionStorage.getItem('it15pos_session_id')) {
      window.sessionStorage.setItem('it15pos_session_id', `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`)
    }
  },
}

// Auto-initialize session on load
activityLogger.initSession()
