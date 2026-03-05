/* ============================================================
 * FILE: admin/AuditLogs.jsx
 * PURPOSE: Route-level wrapper that renders the global audit log
 *          module for viewing cross-tenant/system-wide activity.
 * ============================================================ */

// ── Admin module rendering the audit log table and filters ──
import { GlobalAuditLogsModule } from './AdminModules'

/**
 * AuditLogs component.
 * Shows system-wide audit records (not just a single user).
 */
export function AuditLogs() {
  return <GlobalAuditLogsModule />
}
