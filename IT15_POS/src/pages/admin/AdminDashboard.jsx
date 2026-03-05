/* ============================================================
 * FILE: admin/AdminDashboard.jsx
 * PURPOSE: Lightweight bridge component that renders the main
 *          admin dashboard module inside the admin layout shell.
 * ============================================================ */

// ── Admin dashboard module (cards, charts, summaries) ──
import { DashboardModule } from './AdminModules'

/**
 * AdminDashboard component.
 * Kept tiny so that routing stays declarative in `AdminModules`.
 */
export function AdminDashboard() {
  return <DashboardModule />
}
