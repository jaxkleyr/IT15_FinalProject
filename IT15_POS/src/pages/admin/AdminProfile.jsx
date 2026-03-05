/* ============================================================
 * FILE: admin/AdminProfile.jsx
 * PURPOSE: Temporary redirect shim that forwards any profile
 *          access to the consolidated `/admin/settings` screen.
 * ============================================================ */

// ── Router helper for in-app redirects ──
import { Navigate } from 'react-router-dom'

/**
 * AdminProfile component.
 * Uses a redirect rather than duplicating settings UIs.
 */
export function AdminProfile() {
  return <Navigate to="/admin/settings" replace />
}
