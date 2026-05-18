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
import { googleAuthService } from './googleAuthService'

const AUTH_KEY = 'it15pos_auth_v1'
const TOKEN_KEY = 'it15pos_tokens_v1'
const DEFAULT_PW_FLAG_KEY = 'it15pos_default_pw_superadmin'

// Persist login lockouts in sessionStorage so they survive page refresh.
// REMOVED: Client-side rate limiting - now handled by backend only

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
  async login({ email, password, rememberMe, captchaToken = '' }) {
    const e = (email || '').trim()
    const p = password || ''

    if (!e || !p) {
      throw new Error('Please enter your email and password.')
    }

    if (!isValidEmail(e)) {
      throw new Error('Please enter a valid email address.')
    }

    // Call deployed POSÉRA backend API
    const res = await poseraApiService.post(
      '/api/auth/login',
      { email: e, password: p, captchaToken: captchaToken || '' },
      { skipAuth: true }
    )

    // Handle rate limiting (429 status)
    if (res.status === 429) {
      const data = res.data || {}
      if (data.hardLocked) {
        // Hard lock - requires unlock code
        const error = new Error(data.message || 'Account is locked. Please unlock your account to continue.')
        error.hardLocked = true
        error.email = e
        throw error
      } else {
        // Temporary lockout - show countdown
        const seconds = data.retryAfterSeconds || 60
        const error = new Error(data.message || `Too many failed login attempts. Please try again in ${seconds} seconds.`)
        error.retryAfterSeconds = seconds
        error.isLocked = true
        throw error
      }
    }

    if (res.ok && res.data) {
      // Backend may return camelCase (ASP.NET default) or PascalCase; accept both
      const d = res.data
      const userId = d.userId ?? d.UserId
      const apiEmail = d.email ?? d.Email
      const fullName = d.fullName ?? d.FullName ?? apiEmail
      const role = d.role ?? d.Role
      const companyId = d.companyId ?? d.CompanyId
      if (!apiEmail || !role) {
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

      const accessToken = d.accessToken ?? d.AccessToken ?? jwtService.generateAccessToken(userPayload)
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

    // API returned error (401, 404, or network/CORS) — not 429 (handled above)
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
   * Continue with Google Sign-In using GIS ID token and backend verification.
   */
  async loginWithGoogle({ rememberMe = true, captchaToken = '' } = {}) {
    // Use account selection flow (shows captcha + account picker)
    const googleAccessToken = await googleAuthService.getAccessTokenWithAccountSelection()

    const res = await poseraApiService.post(
      '/api/auth/google-login',
      { accessToken: googleAccessToken, captchaToken: captchaToken || '' },
      { skipAuth: true }
    )

    if (!res.ok || !res.data) {
      throw new Error(res.message || 'Google login failed.')
    }

    const d = res.data
    const userId = d.userId ?? d.UserId
    const apiEmail = d.email ?? d.Email
    const fullName = d.fullName ?? d.FullName ?? apiEmail
    const role = d.role ?? d.Role
    const companyId = d.companyId ?? d.CompanyId

    if (!apiEmail || !role) {
      throw new Error('Invalid Google login response from server. Please try again.')
    }

    const normalizedRole = normalizeRole(role)
    const userPayload = {
      userId: String(userId ?? ''),
      email: apiEmail,
      name: fullName || apiEmail,
      role: normalizedRole,
      tenantId: companyId != null ? `tenant_${companyId}` : null,
    }

    const accessToken = d.accessToken ?? d.AccessToken ?? jwtService.generateAccessToken(userPayload)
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
    activityLogger.logAuth('LOGIN_SUCCESS', `Google login for ${apiEmail} as ${normalizedRole}.`)

    return { ok: true, role: userPayload.role, accessToken, refreshToken }
  },

  async linkGoogleAccount() {
    let payload
    try {
      const accessToken = await googleAuthService.getAccessTokenWithAccountSelection()
      payload = { accessToken }
    } catch {
      // Fallback for browsers/environments where OAuth token client is blocked.
      const idToken = await googleAuthService.getIdToken()
      payload = { idToken }
    }

    const res = await poseraApiService.post('/api/auth/google-link', payload, { redirectOnUnauthorized: false })
    if (!res.ok) {
      throw new Error(res.message || 'Failed to link Google account.')
    }
    return res.data || { message: 'Google account linked successfully.' }
  },

  async unlinkGoogleAccount() {
    const res = await poseraApiService.post('/api/auth/google-unlink', {}, { redirectOnUnauthorized: false })
    if (!res.ok) {
      throw new Error(res.message || 'Failed to unlink Google account.')
    }
    return res.data || { message: 'Google account unlinked successfully.' }
  },

  /**
   * Request a password reset link for an email address.
   */
  async requestPasswordReset({ email, captchaToken }) {
    const e = (email || '').trim()
    if (!isValidEmail(e)) {
      throw new Error('Please enter a valid email address.')
    }

    const res = await poseraApiService.post(
      '/api/auth/forgot-password',
      { email: e, captchaToken: captchaToken || '' },
      { skipAuth: true },
    )

    if (!res.ok) {
      throw new Error(res.message || 'Unable to send reset link right now.')
    }

    return res.data || { message: 'If that email exists in our system, we sent a password reset link.' }
  },

  /**
   * Complete password reset using token from email.
   */
  async resetPassword({ email, token, newPassword, captchaToken }) {
    const e = (email || '').trim()
    if (!isValidEmail(e)) {
      throw new Error('Please enter a valid email address.')
    }
    if (!token || !String(token).trim()) {
      throw new Error('Reset token is required.')
    }
    if (!newPassword || newPassword.length < 12) {
      throw new Error('New password must be at least 12 characters.')
    }

    const res = await poseraApiService.post(
      '/api/auth/reset-password',
      {
        email: e,
        token: String(token).trim(),
        newPassword,
        captchaToken: captchaToken || '',
      },
      { skipAuth: true },
    )

    if (!res.ok) {
      throw new Error(res.message || 'Unable to reset password.')
    }

    return res.data || { message: 'Password reset successful.' }
  },

  /**
   * Validate reset token from email link before allowing password change.
   */
  async validateResetToken({ email, token }) {
    const e = (email || '').trim()
    if (!isValidEmail(e)) {
      throw new Error('Please enter a valid email address.')
    }
    if (!token || !String(token).trim()) {
      throw new Error('Reset token is required.')
    }

    const res = await poseraApiService.post(
      '/api/auth/validate-reset-token',
      {
        email: e,
        token: String(token).trim(),
      },
      { skipAuth: true },
    )

    if (!res.ok) {
      throw new Error(res.message || 'Invalid or expired reset link.')
    }

    return res.data || { valid: true, message: 'Reset link is valid.' }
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

    // REMOVED: Client-side rate limiting cleared

    tenantService.clear()

    // Navigate to login page (full reload ensures clean React state)
    window.location.replace('/login')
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

    // Validate access token expiry (client-side check).
    // The backend JWT uses iss="PoseraBackend" which jwtService will flag as
    // INVALID_ISSUER — that is fine and falls through to return true below.
    // The only case we must catch here is TOKEN_EXPIRED: when the backend JWT
    // has expired the client should not treat the user as still authenticated,
    // because there is no real server-side refresh endpoint.
    const tokens = readTokens()
    if (tokens?.accessToken) {
      const validation = jwtService.validateToken(tokens.accessToken)
      if (!validation.valid && validation.error === 'TOKEN_EXPIRED') {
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
   * NOTE: userId may be stored as a string (e.g. "3") due to String() serialization at login — coerce to number here.
   */
  getUserId() {
    const auth = readAuth()
    const id = auth?.user?.userId
    if (id == null || id === '') return null
    const num = Number(id)
    return Number.isFinite(num) ? num : null
  },

  /**
   * Get the current company ID (numeric) for owner-scoped API calls.
   * Uses stored companyId from login first, then parses from token tenant_id (e.g. "tenant_1" -> 1).
   */
  getCompanyId() {
    const auth = readAuth()
    const fromAuth = auth?.user?.companyId
    // Handle both number and string types (backend may serialize as either)
    if (fromAuth != null) {
      const num = Number(fromAuth)
      if (Number.isFinite(num) && num > 0) return num
    }
    const tenantId = this.getTenantId()
    if (!tenantId || typeof tenantId !== 'string' || !tenantId.startsWith('tenant_')) {
      // Debug: warn if non-superadmin user has no company context
      const role = auth?.user?.role
      if (role && role !== 'superadmin') {
        console.warn('[authService] No companyId found for role:', role, '— dashboard will show platform-wide data. User may need to log out and back in.')
      }
      return null
    }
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

  // ==========================================
  // Rate Limiting Methods
  // ==========================================

  /**
   * Check lock status for an email address
   */
  async checkLockStatus(email) {
    const e = (email || '').trim()
    if (!e) {
      throw new Error('Email is required.')
    }

    const res = await poseraApiService.get(
      `/api/auth/check-lock-status/${encodeURIComponent(e)}`,
      { skipAuth: true }
    )

    if (!res.ok) {
      throw new Error(res.message || 'Failed to check lock status.')
    }

    return res.data || { isLocked: false, secondsRemaining: null, isHardLocked: false }
  },

  /**
   * Request an unlock code to be sent to the email address
   */
  async requestUnlockCode(email) {
    const e = (email || '').trim()
    if (!e) {
      throw new Error('Email is required.')
    }

    if (!isValidEmail(e)) {
      throw new Error('Please enter a valid email address.')
    }

    const res = await poseraApiService.post(
      '/api/auth/request-unlock-code',
      { email: e },
      { skipAuth: true }
    )

    if (!res.ok) {
      throw new Error(res.message || 'Failed to request unlock code.')
    }

    return res.data || { message: 'Unlock code has been sent to your email.' }
  },

  /**
   * Validate unlock code and unlock the account
   */
  async validateUnlockCode(email, code) {
    const e = (email || '').trim()
    const c = (code || '').trim()

    if (!e || !c) {
      throw new Error('Email and code are required.')
    }

    if (!isValidEmail(e)) {
      throw new Error('Please enter a valid email address.')
    }

    const res = await poseraApiService.post(
      '/api/auth/validate-unlock-code',
      { email: e, code: c },
      { skipAuth: true }
    )

    if (!res.ok) {
      throw new Error(res.message || 'Invalid unlock code.')
    }

    return res.data || { success: true, message: 'Account unlocked successfully.' }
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
