/* ============================================================
 * FILE: admin/AdminApp.jsx
 * PURPOSE: Thin wrapper that mounts the shared admin layout so
 *          the main router can treat `/admin` as a single entry.
 * ============================================================ */

// ── Admin shell layout used for all /admin routes ──
import { AdminLayout } from './AdminLayout'

/**
 * AdminApp component.
 * Delegates all nested routing to `AdminLayout`/`AdminContent`.
 */
export function AdminApp() {
  return <AdminLayout />
}
