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

// Always use explicit backend URL from env; fallback is deployed backend.
// This keeps local dev and deployed frontend consistently pointed at the same backend unless env is intentionally changed.
const BASE_URL = import.meta.env.VITE_POSERA_API_URL || 'https://posera-backend.runasp.net'
const DEFAULT_TIMEOUT = 30000

/**
 * Performs a request to the POSÉRA backend API.
 * @param {string} path - Path (e.g. '/api/auth/login'), no base URL
 * @param {{ body?: object, headers?: Record<string,string>, timeout?: number, skipAuth?: boolean, redirectOnUnauthorized?: boolean }} options
 * @returns {Promise<{ ok: boolean, status: number, data?: any, message?: string }>}
 */
async function request(method, path, { body, headers = {}, timeout = DEFAULT_TIMEOUT, skipAuth = false, redirectOnUnauthorized = true } = {}) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = path.startsWith('http') ? path : `${BASE_URL.replace(/\/$/, '')}${normalizedPath}`
  const fallbackUrl = normalizedPath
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

  async function executeRequest(targetUrl) {
    const response = await fetch(targetUrl, {
      method,
      headers: requestHeaders,
      body: body != null ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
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
      let retryAfterSeconds
      if (response.status === 429) {
        const ra = response.headers.get('Retry-After') || response.headers.get('retry-after')
        if (ra != null && ra !== '') {
          const n = parseInt(String(ra).trim(), 10)
          if (Number.isFinite(n) && n >= 0) retryAfterSeconds = n
        }
        if (retryAfterSeconds == null && data && typeof data === 'object') {
          const raw =
            data.retry_after_seconds ?? data.RetryAfterSeconds ?? data.retryAfterSeconds
          const parsed = typeof raw === 'number' ? raw : parseInt(String(raw || ''), 10)
          if (Number.isFinite(parsed) && parsed >= 0) retryAfterSeconds = parsed
        }
      }

      let message = data?.message ?? data?.title ?? data?.detail
      if (!message && data?.errors && typeof data.errors === 'object') {
        const firstKey = Object.keys(data.errors)[0]
        const firstMsg = firstKey && Array.isArray(data.errors[firstKey]) ? data.errors[firstKey][0] : null
        message = firstMsg || JSON.stringify(data.errors)
      }
      if (!message) message = `Request failed (${response.status})`

      // 401 usually means token/session invalid; some flows (e.g. Google link popup) should handle it inline.
      if (response.status === 401 && !skipAuth && redirectOnUnauthorized) {
        try { authService.logout() } catch { /* ignore */ }
        if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
          window.location.href = '/login'
        }
      }

      return {
        ok: false,
        status: response.status,
        data,
        message,
        ...(retryAfterSeconds != null ? { retryAfterSeconds } : {}),
      }
    }

    return { ok: true, status: response.status, data }
  }

  try {
    const result = await executeRequest(url)
    clearTimeout(timeoutId)
    return result
  } catch (err) {
    const isAbort = err?.name === 'AbortError'
    const isNetworkFailure = !err?.message || err.message === 'Failed to fetch' || err.message === 'NetworkError when attempting to fetch resource.'

    // Dev resilience: if direct absolute-backend call fails (often CORS/origin mismatch),
    // retry once via same-origin /api so Vite proxy can forward the request.
    if (!isAbort && isNetworkFailure && !path.startsWith('http') && typeof window !== 'undefined' && BASE_URL) {
      try {
        const proxied = await executeRequest(fallbackUrl)
        clearTimeout(timeoutId)
        return proxied
      } catch {
        // fall through to original error mapping
      }
    }

    clearTimeout(timeoutId)
    if (err.name === 'AbortError') {
      return { ok: false, status: 0, message: 'Request timeout.' }
    }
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
