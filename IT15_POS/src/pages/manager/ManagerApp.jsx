/* ============================================================
 * FILE: manager/ManagerApp.jsx
 * PURPOSE: Entry component for the manager workspace that mounts
 *          the manager layout used by all `/manager` routes.
 * ============================================================ */

// ── Manager layout shell (navigation + content) ──
import { ManagerLayout } from './ManagerLayout'

/**
 * ManagerApp component.
 * Provides a clear single mounting point for manager tooling.
 */
export function ManagerApp() {
  return <ManagerLayout />
}
