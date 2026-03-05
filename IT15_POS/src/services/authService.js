/* ============================================================
 * FILE: authService.js
 * PURPOSE: Centralized authentication facade for login/logout,
 *          JWT handling, role/permission helpers, and tenant
 *          initialization on the client side.
 * ============================================================ */

// ── Service imports: token handling, logging, tenant context, and backend API ──
import { jwtService } from './jwtService'
import { activityLogger } from './activityLogger'
import { tenantService } from './tenantService'
import { poseraApiService } from './poseraApiService'

const AUTH_KEY = 'it15pos_auth_v1'
const TOKEN_KEY = 'it15pos_tokens_v1'
const DEFAULT_ADMIN_PASSWORD = 'Posera@2026!'
const DEFAULT_PW_FLAG_KEY = 'it15pos_default_pw_superadmin'

// --- Hardcoded test accounts (simulates backend user database) ---
// NOTE: Role names are canonicalized so that:
// - Previous "admin" role is now "superadmin"
// - Previous "owner" role is now "admin"
// Admin interface: admin@posera.com (Store Admin/Owner). Manager interface: justin@posera.com. Same tenant so categories/brands/suppliers are shared.
const TEST_ACCOUNTS = [
  { email: 'superadmin@posera.com', password: 'SuperAdmin@POSERA2024!', name: 'Super Admin', role: 'superadmin', userId: 'usr_super_001', tenantId: null },
  { email: 'admin@posera.com', password: 'Posera@2026!', name: 'Admin Posera', role: 'admin', userId: 'usr_admin_001', tenantId: 'tenant_1' },
  { email: 'justin@posera.com', password: 'Manager@POSERA2024!', name: 'Justin Manager', role: 'manager', userId: 'usr_mgr_001', tenantId: 'tenant_1' },
  { email: 'owner@posera.com', password: 'Owner@POSERA2024!', name: 'Store Owner', role: 'admin', userId: 'usr_owner_001', tenantId: 'tenant_1' },
  { email: 'manager@posera.com', password: 'Manager@POSERA2024!', name: 'Store Manager', role: 'manager', userId: 'usr_mgr_002', tenantId: 'tenant_1' },
  { email: 'cashier@posera.com', password: 'Cashier@POSERA2024!', name: 'Jane Cooper', role: 'cashier', userId: 'usr_cash_001', tenantId: 'tenant_1' },
  { email: 'accounting@posera.com', password: 'Accounting@POSERA2024!', name: 'Accountant', role: 'accounting', userId: 'usr_acct_001', tenantId: 'tenant_1' },
]

// --- Utility functions ---
function isValidEmail(value) {
  const v = (value || '').trim()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}

function safeJsonParse(value) {
  try { return JSON.parse(value) } catch { return null }
}

function readAuth() {
  const local = safeJsonParse(window.localStorage.getItem(AUTH_KEY) || 'null')
  if (local) return local
  return safeJsonParse(window.sessionStorage.getItem(AUTH_KEY) || 'null')
}

function writeAuth(data, rememberMe) {
  const payload = JSON.stringify(data)
  if (rememberMe) {
    window.localStorage.setItem(AUTH_KEY, payload)
    window.sessionStorage.removeItem(AUTH_KEY)
  } else {
    window.sessionStorage.setItem(AUTH_KEY, payload)
    window.localStorage.removeItem(AUTH_KEY)
  }
}

function readTokens() {
  const local = safeJsonParse(window.localStorage.getItem(TOKEN_KEY) || 'null')
  if (local) return local
  return safeJsonParse(window.sessionStorage.getItem(TOKEN_KEY) || 'null')
}

function writeTokens(tokens, rememberMe) {
  const payload = JSON.stringify(tokens)
  if (rememberMe) {
    window.localStorage.setItem(TOKEN_KEY, payload)
    window.sessionStorage.removeItem(TOKEN_KEY)
  } else {
    window.sessionStorage.setItem(TOKEN_KEY, payload)
    window.localStorage.removeItem(TOKEN_KEY)
  }
}

// --- Track login attempts for rate limiting ---
let loginAttempts = {}
const MAX_LOGIN_ATTEMPTS = 5
const LOCKOUT_DURATION_MS = 5 * 60 * 1000 // 5 minutes

function checkRateLimit(email) {
  const key = email.toLowerCase()
  const entry = loginAttempts[key]
  if (!entry) return { allowed: true, remainingAttempts: MAX_LOGIN_ATTEMPTS }

  if (entry.lockedUntil && Date.now() < entry.lockedUntil) {
    const remainingSeconds = Math.ceil((entry.lockedUntil - Date.now()) / 1000)
    return { allowed: false, remainingAttempts: 0, lockedFor: remainingSeconds }
  }

  if (entry.lockedUntil && Date.now() >= entry.lockedUntil) {
    delete loginAttempts[key]
    return { allowed: true, remainingAttempts: MAX_LOGIN_ATTEMPTS }
  }

  return { allowed: true, remainingAttempts: MAX_LOGIN_ATTEMPTS - (entry.count || 0) }
}

function recordFailedLogin(email) {
  const key = email.toLowerCase()
  if (!loginAttempts[key]) loginAttempts[key] = { count: 0 }
  loginAttempts[key].count++

  if (loginAttempts[key].count >= MAX_LOGIN_ATTEMPTS) {
    loginAttempts[key].lockedUntil = Date.now() + LOCKOUT_DURATION_MS
    activityLogger.logAuth('ACCOUNT_LOCKED', `Account ${email} locked after ${MAX_LOGIN_ATTEMPTS} failed attempts.`)
  }
}

function clearFailedLogins(email) {
  delete loginAttempts[email.toLowerCase()]
}

// --- Role normalization ---
// Canonicalize role names so that:
// - Backend "superadmin" / "Super Admin" / "super_admin" stay as "superadmin"
// - Backend "owner" becomes "admin" (store admin). Stored "admin" must stay "admin" (do not map to superadmin).
// - manager, cashier, accounting stay the same
function normalizeRole(rawRole) {
  const role = (rawRole || '').trim()
  if (!role) return role

  const lower = role.toLowerCase()
  if (lower === 'super admin' || lower === 'super_admin' || lower === 'superadmin') return 'superadmin'
  if (lower === 'owner') return 'admin'
  return lower
}

// ============================================================
// AUTH SERVICE
// ============================================================

export const authService = {
  /**
   * Login with email and password.
   * Generates JWT access + refresh tokens on success.
   */
  async login({ email, password, rememberMe }) {
    const e = (email || '').trim()
    const p = password || ''

    if (!e || !p) {
      throw new Error('Please enter your email and password.')
    }

    if (!isValidEmail(e)) {
      throw new Error('Please enter a valid email address.')
    }

    // Rate limiting check
    const rateCheck = checkRateLimit(e)
    if (!rateCheck.allowed) {
      activityLogger.logAuth('LOGIN_RATE_LIMITED', `Login attempt blocked for ${e}. Locked for ${rateCheck.lockedFor}s.`)
      throw new Error(`Too many login attempts. Please try again in ${rateCheck.lockedFor} seconds.`)
    }

    // Call deployed POSÉRA backend API
    const res = await poseraApiService.post(
      '/api/auth/login',
      { email: e, password: p },
      { skipAuth: true }
    )

    if (res.ok && res.data) {
      clearFailedLogins(e)
      // Backend may return camelCase (ASP.NET default) or PascalCase; accept both
      const d = res.data
      const userId = d.userId ?? d.UserId
      const apiEmail = d.email ?? d.Email
      const fullName = d.fullName ?? d.FullName ?? apiEmail
      const role = d.role ?? d.Role
      const companyId = d.companyId ?? d.CompanyId
      if (!apiEmail || !role) {
        recordFailedLogin(e)
        throw new Error('Invalid login response from server. Please try again.')
      }
      const normalizedRole = normalizeRole(role)
      const userPayload = {
        userId: String(userId ?? ''),
        email: apiEmail,
        name: fullName || apiEmail,
        role: normalizedRole,
        tenantId: companyId != null ? `tenant_${companyId}` : null,
      }

      // If the user logged in with a default/temporary password (any role), remember it
      // so we can show the change-password notification after login.
      const mustChangePassword = d.mustChangePassword ?? d.MustChangePassword
      try {
        if (mustChangePassword) {
          window.localStorage.setItem(
            DEFAULT_PW_FLAG_KEY,
            JSON.stringify({ email: apiEmail, mustChange: true, ts: Date.now() }),
          )
        } else {
          window.localStorage.removeItem(DEFAULT_PW_FLAG_KEY)
        }
      } catch {
        // ignore storage errors
      }

      const accessToken = jwtService.generateAccessToken(userPayload)
      const refreshToken = jwtService.generateRefreshToken(userPayload)

      writeAuth({
        user: {
          userId: userId != null && userId !== '' ? (Number(userId) || undefined) : undefined,
          email: userPayload.email,
          name: userPayload.name,
          role: userPayload.role,
          companyId: companyId != null ? companyId : undefined,
        },
        ts: Date.now(),
      }, rememberMe)

      writeTokens({ accessToken, refreshToken }, rememberMe)

      tenantService.initialize(userPayload.role)
      activityLogger.logAuth('LOGIN_SUCCESS', `User ${apiEmail} logged in as ${normalizedRole}.`)

      return { ok: true, role: userPayload.role, accessToken, refreshToken }
    }

    // API returned error (401, 404, or network/CORS)
    recordFailedLogin(e)
    let msg = res.message || 'Invalid email or password.'
    if (res.status === 404) {
      msg = 'Login endpoint not found (404). The backend may not be deployed at this URL, or it may be under a different path. Set VITE_POSERA_API_URL to your backend (e.g. http://localhost:5019 for local, or the full URL including path if hosted in a subfolder).'
    } else if (res.status === 0) {
      msg = 'Cannot reach the server. Check your connection. If using the online backend, ensure the backend is deployed and CORS allows your origin.'
    }
    activityLogger.logAuth('LOGIN_FAILED', `Failed login for ${e}: ${msg}`)
    throw new Error(msg)
  },

  /**
   * "Continue with Google" helper.
   * For now this signs in with a demo account that exists on the backend,
   * reusing the standard login flow so tokens and permissions are identical.
   */
  async loginWithGoogle({ rememberMe = true } = {}) {
    // Demo Google account mapped to a real backend user
    const demoEmail = 'cashier@posera.com'
    const demoPassword = 'Cashier@POSERA2024!'
    return this.login({ email: demoEmail, password: demoPassword, rememberMe })
  },

  /**
   * Logout — clear all auth state.
   */
  logout() {
    const user = this.getUser()
    activityLogger.logAuth('LOGOUT', `User ${user?.email || 'unknown'} logged out.`)

    window.localStorage.removeItem(AUTH_KEY)
    window.sessionStorage.removeItem(AUTH_KEY)
    window.localStorage.removeItem(TOKEN_KEY)
    window.sessionStorage.removeItem(TOKEN_KEY)

    // Clear "Remember Me" saved credentials so the login page starts empty
    window.localStorage.removeItem('it15pos_remember_me')
    window.localStorage.removeItem('it15pos_remembered_email')

    tenantService.clear()
  },

  /**
   * Refresh tokens using the refresh token.
   * Returns true if successful, false if refresh token is expired.
   */
  async refreshTokens() {
    const tokens = readTokens()
    if (!tokens?.refreshToken) return false

    const validation = jwtService.validateToken(tokens.refreshToken)
    if (!validation.valid) {
      activityLogger.logAuth('TOKEN_REFRESH_FAILED', `Refresh token invalid: ${validation.error}`)
      this.logout()
      return false
    }

    // Generate new tokens
    const payload = validation.payload
    const newAccessToken = jwtService.generateAccessToken({
      userId: payload.sub,
      email: payload.email,
      name: this.getUser()?.name || 'User',
      role: payload.role,
      tenantId: payload.tenant_id,
    })
    const newRefreshToken = jwtService.generateRefreshToken({
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
      tenantId: payload.tenant_id,
    })

    // Determine storage type (check which storage has the tokens)
    const rememberMe = Boolean(window.localStorage.getItem(TOKEN_KEY))
    writeTokens({ accessToken: newAccessToken, refreshToken: newRefreshToken }, rememberMe)

    activityLogger.logAuth('TOKEN_REFRESHED', `Tokens refreshed for ${payload.email}.`)
    return true
  },

  /**
   * Get the current user info.
   */
  getUser() {
    const auth = readAuth()
    return auth?.user ?? null
  },

  /**
   * Update stored user info (e.g. after profile update). Merges into existing user and persists.
   */
  updateUser(updates) {
    const auth = readAuth()
    if (!auth?.user) return
    const nextUser = { ...auth.user, ...updates }
    const rememberMe = !!window.localStorage.getItem(TOKEN_KEY)
    writeAuth({ ...auth, user: nextUser, ts: Date.now() }, rememberMe)
  },

  /**
   * Check if the user is authenticated (has valid tokens).
   */
  isAuthenticated() {
    const auth = readAuth()
    if (!auth?.user) return false

    // Validate access token
    const tokens = readTokens()
    if (tokens?.accessToken) {
      const validation = jwtService.validateToken(tokens.accessToken)
      if (!validation.valid && validation.error === 'TOKEN_EXPIRED') {
        // Try refresh
        // Note: This is sync check — actual refresh happens in apiService
        if (tokens.refreshToken) {
          const refreshValidation = jwtService.validateToken(tokens.refreshToken)
          return refreshValidation.valid
        }
        return false
      }
    }

    return true
  },

  /**
   * Get JWT tokens for API requests.
   */
  getTokens() {
    return readTokens()
  },

  /**
   * Get the current access token.
   */
  getAccessToken() {
    const tokens = readTokens()
    return tokens?.accessToken || null
  },

  /**
   * Get the current tenant ID from the JWT token.
   */
  getTenantId() {
    const tokens = readTokens()
    if (tokens?.accessToken) {
      return jwtService.getTenantFromToken(tokens.accessToken)
    }
    return tenantService.getCurrentTenantId()
  },

  /**
   * Get the current user ID (numeric) from login response. Used so backend can show correct "Requested By" (e.g. Justin Manager) in admin approval module.
   */
  getUserId() {
    const auth = readAuth()
    const id = auth?.user?.userId
    if (id != null && Number.isFinite(id)) return id
    return null
  },

  /**
   * Get the current company ID (numeric) for owner-scoped API calls.
   * Uses stored companyId from login first, then parses from token tenant_id (e.g. "tenant_1" -> 1).
   */
  getCompanyId() {
    const auth = readAuth()
    const fromAuth = auth?.user?.companyId
    if (fromAuth != null && typeof fromAuth === 'number' && !Number.isNaN(fromAuth)) return fromAuth
    const tenantId = this.getTenantId()
    if (!tenantId || typeof tenantId !== 'string' || !tenantId.startsWith('tenant_')) return null
    const num = parseInt(tenantId.replace(/^tenant_/, ''), 10)
    return Number.isNaN(num) ? null : num
  },

  /**
   * Get token expiry info.
   */
  getTokenInfo() {
    const tokens = readTokens()
    if (!tokens?.accessToken) return null

    const payload = jwtService.decodeToken(tokens.accessToken)
    if (!payload) return null

    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
      tenantId: payload.tenant_id,
      issuedAt: new Date(payload.iat * 1000).toISOString(),
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      timeRemaining: jwtService.getTokenTimeRemaining(tokens.accessToken),
      isExpiringSoon: jwtService.isTokenExpiringSoon(tokens.accessToken),
    }
  },

  // --- Role checkers ---
  isAdmin() {
    const auth = readAuth()
    const role = normalizeRole(auth?.user?.role)
    // Admin role was renamed to superadmin
    return role === 'superadmin'
  },

  isCashier() {
    const auth = readAuth()
    return normalizeRole(auth?.user?.role) === 'cashier'
  },

  isManager() {
    const auth = readAuth()
    return normalizeRole(auth?.user?.role) === 'manager'
  },

  isOwner() {
    const auth = readAuth()
    // Owner role was renamed to admin (store admin)
    return normalizeRole(auth?.user?.role) === 'admin'
  },

  isAccounting() {
    const auth = readAuth()
    return normalizeRole(auth?.user?.role) === 'accounting'
  },

  getUserRole() {
    const auth = readAuth()
    return normalizeRole(auth?.user?.role) || 'admin'
  },

  /**
   * Check if user has a specific permission (RBAC).
   */
  hasPermission(permission) {
    const role = this.getUserRole()
    const permissions = ROLE_PERMISSIONS[role] || []
    return permissions.includes(permission) || permissions.includes('*')
  },
}

// --- Role-based permissions matrix ---
const ROLE_PERMISSIONS = {
  // Global system superadmin (old \"admin\" role)
  superadmin: ['*'],
  // Store admin (old \"owner\" role)
  admin: [
    'view_dashboard', 'view_analytics', 'view_reports', 'manage_employees',
    'manage_inventory', 'manage_suppliers', 'approve_refunds', 'approve_price_changes',
    'approve_stock_adjustments', 'approve_new_suppliers', 'manage_settings',
    'view_audit_log', 'manage_billing', 'view_financial_reports',
  ],
  manager: [
    'view_dashboard', 'view_analytics', 'view_reports', 'view_inventory',
    'request_price_change', 'request_stock_adjustment', 'request_new_supplier',
    'manage_purchase_orders', 'view_transactions', 'view_audit_log',
    'view_waste_risk', 'view_dynamic_pricing',
  ],
  cashier: [
    'view_dashboard', 'process_sale', 'view_transactions', 'request_refund',
    'manage_cash_session', 'view_audit_log',
  ],
  accounting: [
    'view_dashboard', 'view_financial_reports', 'verify_daily_sales',
    'manage_expenses', 'manage_supplier_payments', 'view_income_breakdown',
    'audit_cash_flow', 'manage_petty_cash', 'approve_returns',
    'approve_purchase_orders', 'view_audit_log', 'generate_tax_reports',
  ],
}
