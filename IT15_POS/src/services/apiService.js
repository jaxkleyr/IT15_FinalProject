/* ============================================================
 * FILE: apiService.js
 * PURPOSE: Centralized HTTP client abstraction (legacy/mock).
 *
 * FOR POSÉRA BACKEND: All roles (Admin, Superadmin, Owner, Manager,
 * Cashier, Accounting) use poseraApiService and the same backend URL
 * (VITE_POSERA_API_URL). Use poseraApiService for real API calls.
 * ============================================================ */

// ── Service imports: auth context + request logging ──
import { authService } from './authService'
import { activityLogger } from './activityLogger'

// --- Configuration ---
const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'
const DEFAULT_TIMEOUT = 30000 // 30 seconds
const MAX_RETRIES = 2
const RETRY_DELAY_MS = 1000

// --- Request ID generator ---
let requestCounter = 0
function generateRequestId() {
  return `req_${Date.now().toString(36)}_${(++requestCounter).toString(36)}`
}

// --- Request interceptors ---
const requestInterceptors = []
const responseInterceptors = []

function addRequestInterceptor(fn) {
  requestInterceptors.push(fn)
  return () => {
    const idx = requestInterceptors.indexOf(fn)
    if (idx >= 0) requestInterceptors.splice(idx, 1)
  }
}

function addResponseInterceptor(fn) {
  responseInterceptors.push(fn)
  return () => {
    const idx = responseInterceptors.indexOf(fn)
    if (idx >= 0) responseInterceptors.splice(idx, 1)
  }
}

// --- Core request function ---
async function request(method, endpoint, { body, params, headers = {}, timeout = DEFAULT_TIMEOUT, retries = 0, skipAuth = false } = {}) {
  const requestId = generateRequestId()
  const url = new URL(endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint}`, window.location.origin)

  // Add query parameters
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value))
      }
    })
  }

  // Build headers
  const requestHeaders = {
    'Content-Type': 'application/json',
    'X-Request-ID': requestId,
    'X-Client-Version': '1.0.0',
    ...headers,
  }

  // Add JWT Authorization header
  if (!skipAuth) {
    const tokens = authService.getTokens()
    if (tokens?.accessToken) {
      requestHeaders['Authorization'] = `Bearer ${tokens.accessToken}`
    }

    // Add tenant context header
    const tenantId = authService.getTenantId()
    if (tenantId) {
      requestHeaders['X-Tenant-ID'] = tenantId
    }
  }

  // Run request interceptors
  let config = { method, url: url.toString(), headers: requestHeaders, body }
  for (const interceptor of requestInterceptors) {
    config = (await interceptor(config)) || config
  }

  // Log the API call
  activityLogger.log({
    action: 'API_REQUEST',
    entity: endpoint,
    details: `${method.toUpperCase()} ${endpoint}`,
    metadata: { requestId, method, params },
  })

  const startTime = performance.now()

  try {
    // Simulate network delay for mock API (remove in production)
    await new Promise((r) => setTimeout(r, 150 + Math.random() * 200))

    // In production, this would be a real fetch call:
    // const controller = new AbortController()
    // const timeoutId = setTimeout(() => controller.abort(), timeout)
    // const response = await fetch(config.url, {
    //   method: config.method,
    //   headers: config.headers,
    //   body: config.body ? JSON.stringify(config.body) : undefined,
    //   signal: controller.signal,
    // })
    // clearTimeout(timeoutId)

    // For now, return a simulated successful response
    const elapsed = performance.now() - startTime
    let result = {
      ok: true,
      status: 200,
      statusText: 'OK',
      data: body || null,
      headers: { 'x-request-id': requestId },
      meta: { requestId, elapsed: Math.round(elapsed), timestamp: new Date().toISOString() },
    }

    // Run response interceptors
    for (const interceptor of responseInterceptors) {
      result = (await interceptor(result)) || result
    }

    return result
  } catch (error) {
    const elapsed = performance.now() - startTime

    // Handle token expiry — attempt refresh
    if (error?.status === 401 && !skipAuth && retries < MAX_RETRIES) {
      const refreshed = await authService.refreshTokens()
      if (refreshed) {
        return request(method, endpoint, { body, params, headers, timeout, retries: retries + 1, skipAuth })
      }
    }

    // Retry on server errors
    if (error?.status >= 500 && retries < MAX_RETRIES) {
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * (retries + 1)))
      return request(method, endpoint, { body, params, headers, timeout, retries: retries + 1, skipAuth })
    }

    activityLogger.log({
      action: 'API_ERROR',
      entity: endpoint,
      details: `${method.toUpperCase()} ${endpoint} failed: ${error?.message || 'Unknown error'}`,
      metadata: { requestId, status: error?.status, elapsed: Math.round(elapsed) },
    })

    throw {
      ok: false,
      status: error?.status || 0,
      statusText: error?.statusText || 'Network Error',
      message: error?.message || 'An unexpected error occurred. Please try again.',
      requestId,
      elapsed: Math.round(elapsed),
    }
  }
}

// --- Public API methods ---
export const apiService = {
  get(endpoint, options) {
    return request('GET', endpoint, options)
  },

  post(endpoint, body, options) {
    return request('POST', endpoint, { ...options, body })
  },

  put(endpoint, body, options) {
    return request('PUT', endpoint, { ...options, body })
  },

  patch(endpoint, body, options) {
    return request('PATCH', endpoint, { ...options, body })
  },

  delete(endpoint, options) {
    return request('DELETE', endpoint, options)
  },

  // Interceptor management
  addRequestInterceptor,
  addResponseInterceptor,

  // Upload file (multipart)
  async upload(endpoint, file, fieldName = 'file', additionalData = {}) {
    const formData = new FormData()
    formData.append(fieldName, file)
    Object.entries(additionalData).forEach(([key, val]) => {
      formData.append(key, val)
    })

    const tokens = authService.getTokens()
    const headers = {}
    if (tokens?.accessToken) {
      headers['Authorization'] = `Bearer ${tokens.accessToken}`
    }
    // Don't set Content-Type — browser will set multipart boundary

    activityLogger.log({
      action: 'FILE_UPLOAD',
      entity: endpoint,
      details: `Uploading ${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
    })

    // Simulated response
    await new Promise((r) => setTimeout(r, 500))
    return { ok: true, status: 200, data: { url: URL.createObjectURL(file), filename: file.name } }
  },

  // Health check
  async healthCheck() {
    return { ok: true, status: 'healthy', timestamp: new Date().toISOString(), version: '1.0.0' }
  },
}
