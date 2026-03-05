/**
 * Single backend configuration for the POSÉRA app.
 * Admin, Superadmin, Owner, Manager, Cashier, and Accounting all use
 * the same backend base URL via poseraApiService.
 *
 * Set VITE_POSERA_API_URL in .env (e.g. http://localhost:5019 for ASP.NET backend).
 */
import { poseraApiService } from './poseraApiService'

/** Environment variable name for the backend URL (one URL for all roles). */
export const BACKEND_URL_ENV = 'VITE_POSERA_API_URL'

/** Returns the backend base URL used by all roles. */
export function getBackendBaseUrl() {
  return poseraApiService.getBaseUrl()
}

/** Lightweight connectivity check: GET /api/health. Uses same backend as all roles. */
export async function checkBackendHealth() {
  try {
    const res = await poseraApiService.get('/api/health', { timeout: 5000 })
    return res.ok === true && res.data?.connected === true
  } catch {
    return false
  }
}
