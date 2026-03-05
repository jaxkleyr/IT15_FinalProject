/* ============================================================
 * FILE: jwtService.js
 * PURPOSE: Client-side JWT utility used to simulate token
 *          issuing, decoding, validation, and expiry checks
 *          for the demo authentication flow.
 * ============================================================ */

const JWT_SECRET_SIM = 'POSERA_JWT_SECRET_2026_SIM' // Simulated secret (would be server-side in production)
const ACCESS_TOKEN_EXPIRY_MS = 60 * 60 * 1000        // 1 hour
const REFRESH_TOKEN_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

// --- Base64URL encode/decode ---
function base64UrlEncode(str) {
  return btoa(unescape(encodeURIComponent(typeof str === 'string' ? str : JSON.stringify(str))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/')
  const pad = padded.length % 4
  const final = pad ? padded + '='.repeat(4 - pad) : padded
  try {
    return JSON.parse(decodeURIComponent(escape(atob(final))))
  } catch {
    return null
  }
}

// --- Simple hash for signature simulation ---
function simpleHash(data) {
  let hash = 0
  const str = data + JWT_SECRET_SIM
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(36) + Math.abs(hash * 31).toString(36)
}

// --- Generate a unique token ID ---
function generateJTI() {
  return 'jti_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10)
}

// --- Generate JWT Access Token ---
export function generateAccessToken({ userId, email, name, role, tenantId }) {
  const now = Date.now()

  const header = { alg: 'HS256', typ: 'JWT' }

  const payload = {
    sub: userId || `usr_${email.replace(/[^a-z0-9]/gi, '_')}`,
    email,
    name,
    role,
    tenant_id: tenantId || 'tenant_default',
    iat: Math.floor(now / 1000),
    exp: Math.floor((now + ACCESS_TOKEN_EXPIRY_MS) / 1000),
    jti: generateJTI(),
    iss: 'posera-auth-server',
    aud: 'posera-client',
  }

  const headerEncoded = base64UrlEncode(JSON.stringify(header))
  const payloadEncoded = base64UrlEncode(JSON.stringify(payload))
  const signature = simpleHash(headerEncoded + '.' + payloadEncoded)

  return headerEncoded + '.' + payloadEncoded + '.' + signature
}

// --- Generate Refresh Token ---
export function generateRefreshToken({ userId, email, role, tenantId }) {
  const now = Date.now()

  const payload = {
    sub: userId || `usr_${email.replace(/[^a-z0-9]/gi, '_')}`,
    email,
    role,
    tenant_id: tenantId || 'tenant_default',
    iat: Math.floor(now / 1000),
    exp: Math.floor((now + REFRESH_TOKEN_EXPIRY_MS) / 1000),
    jti: generateJTI(),
    type: 'refresh',
    iss: 'posera-auth-server',
  }

  const headerEncoded = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payloadEncoded = base64UrlEncode(JSON.stringify(payload))
  const signature = simpleHash(headerEncoded + '.' + payloadEncoded + '_refresh')

  return headerEncoded + '.' + payloadEncoded + '.' + signature
}

// --- Decode a JWT token (without validation) ---
export function decodeToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const payload = base64UrlDecode(parts[1])
  return payload
}

// --- Validate a JWT token ---
export function validateToken(token) {
  const payload = decodeToken(token)
  if (!payload) return { valid: false, error: 'INVALID_TOKEN', payload: null }

  const now = Math.floor(Date.now() / 1000)

  if (payload.exp && payload.exp < now) {
    return { valid: false, error: 'TOKEN_EXPIRED', payload }
  }

  if (payload.iat && payload.iat > now + 60) {
    return { valid: false, error: 'TOKEN_NOT_YET_VALID', payload }
  }

  if (payload.iss !== 'posera-auth-server') {
    return { valid: false, error: 'INVALID_ISSUER', payload }
  }

  // Verify signature
  const parts = token.split('.')
  const expectedSig = simpleHash(parts[0] + '.' + parts[1])
  if (parts[2] !== expectedSig) {
    // Check if it's a refresh token
    const refreshSig = simpleHash(parts[0] + '.' + parts[1] + '_refresh')
    if (parts[2] !== refreshSig) {
      return { valid: false, error: 'INVALID_SIGNATURE', payload }
    }
  }

  return { valid: true, error: null, payload }
}

// --- Check if token is about to expire (within 5 minutes) ---
export function isTokenExpiringSoon(token, thresholdMs = 5 * 60 * 1000) {
  const payload = decodeToken(token)
  if (!payload || !payload.exp) return true
  const expiresAt = payload.exp * 1000
  return (expiresAt - Date.now()) < thresholdMs
}

// --- Get remaining time until token expires ---
export function getTokenTimeRemaining(token) {
  const payload = decodeToken(token)
  if (!payload || !payload.exp) return 0
  return Math.max(0, (payload.exp * 1000) - Date.now())
}

// --- Extract role from token ---
export function getRoleFromToken(token) {
  const payload = decodeToken(token)
  return payload?.role || null
}

// --- Extract tenant ID from token ---
export function getTenantFromToken(token) {
  const payload = decodeToken(token)
  return payload?.tenant_id || null
}

export const jwtService = {
  generateAccessToken,
  generateRefreshToken,
  decodeToken,
  validateToken,
  isTokenExpiringSoon,
  getTokenTimeRemaining,
  getRoleFromToken,
  getTenantFromToken,
}
