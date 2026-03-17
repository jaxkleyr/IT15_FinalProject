/* ============================================================
 * FILE: poseraApiService.js
 * PURPOSE: HTTP client for the ASP.NET Core backend (IT15_Backend).
 *          Base URL from VITE_POSERA_API_URL (e.g. http://localhost:5019).
 *          Sends X-Company-Id and X-User-Id for store-scoped APIs.
 *
 * SINGLE BACKEND FOR ALL ROLES: Admin, Superadmin, Owner, Manager,
 * Cashier, and Accounting all use this same base URL and backend.
 * Do not introduce role-specific API URLs; keep one VITE_POSERA_API_URL.
 * ============================================================ */

import { authService } from './authService'

// Use same-origin when VITE_POSERA_API_URL is '' (e.g. when SPA is served from backend); else use env or remote default.
// Use HTTPS to avoid HTTP→HTTPS redirect (redirect responses often lack CORS headers and cause CORS errors).
const BASE_URL = import.meta.env.VITE_POSERA_API_URL === '' ? '' : (import.meta.env.VITE_POSERA_API_URL || 'https://posera-backend.runasp.net')
const DEFAULT_TIMEOUT = 30000

/**
 * Performs a request to the POSÉRA backend API.
 * @param {string} method - GET, POST, PUT, PATCH, DELETE
 * @param {string} path - Path (e.g. '/api/auth/login'), no base URL
 * @param {{ body?: object, headers?: Record<string,string>, timeout?: number, skipAuth?: boolean }} options
 * @returns {Promise<{ ok: boolean, status: number, data?: any, message?: string }>}
 */
async function request(method, path, { body, headers = {}, timeout = DEFAULT_TIMEOUT, skipAuth = false } = {}) {
  const url = path.startsWith('http') ? path : `${BASE_URL.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  const requestHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  }

  if (!skipAuth) {
    const token = authService.getAccessToken()
    if (token) requestHeaders['Authorization'] = `Bearer ${token}`
    // Send company context so store-scoped APIs (owner/manager/cashier/accounting) only see their store's data
    const companyId = authService.getCompanyId()
    if (companyId != null && Number.isFinite(companyId))
      requestHeaders['X-Company-Id'] = String(companyId)
    // Send user id so backend can record audit log for the acting user
    const userId = authService.getUserId()
    if (userId != null && Number.isFinite(userId))
      requestHeaders['X-User-Id'] = String(userId)
  }

  try {
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body != null ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    clearTimeout(timeoutId)

    let data = null
    const contentType = response.headers.get('content-type')
    if (contentType && contentType.includes('application/json')) {
      try {
        data = await response.json()
      } catch {
        // ignore
      }
    }

    if (!response.ok) {
      let message = data?.message ?? data?.title ?? data?.detail
      if (!message && data?.errors && typeof data.errors === 'object') {
        const firstKey = Object.keys(data.errors)[0]
        const firstMsg = firstKey && Array.isArray(data.errors[firstKey]) ? data.errors[firstKey][0] : null
        message = firstMsg || JSON.stringify(data.errors)
      }
      if (!message) message = `Request failed (${response.status})`

      // 401 means our token is expired or invalid — clear auth state and force re-login
      if (response.status === 401 && !options?.skipAuth) {
        try { authService.logout() } catch { /* ignore */ }
        if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
          window.location.href = '/login'
        }
      }

      return { ok: false, status: response.status, data, message }
    }

    return { ok: true, status: response.status, data }
  } catch (err) {
    clearTimeout(timeoutId)
    if (err.name === 'AbortError') {
      return { ok: false, status: 0, message: 'Request timeout.' }
    }
    const isNetworkFailure = !err.message || err.message === 'Failed to fetch' || err.message === 'NetworkError when attempting to fetch resource.'
    const hint = isNetworkFailure
      ? ` Cannot reach the server. Make sure the backend is running (e.g. start IT15_Backend at ${BASE_URL || window.location.origin}).`
      : ''
    return { ok: false, status: 0, message: (err.message || 'Network error.') + hint }
  }
}

export const poseraApiService = {
  get(path, options) {
    return request('GET', path, options)
  },

  post(path, body, options) {
    return request('POST', path, { ...options, body })
  },

  put(path, body, options) {
    return request('PUT', path, { ...options, body })
  },

  patch(path, body, options) {
    return request('PATCH', path, { ...options, body })
  },

  delete(path, options) {
    return request('DELETE', path, options)
  },

  /** Base URL for the backend (e.g. for docs or manual calls). */
  getBaseUrl() {
    return BASE_URL
  },
}
