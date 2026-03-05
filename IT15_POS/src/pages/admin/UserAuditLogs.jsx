/* ============================================================
 * FILE: admin/UserAuditLogs.jsx
 * PURPOSE: Personal-view wrapper for the audit logs module that
 *          filters records down to the current admin/user context.
 * ============================================================ */

// ── Reuse global audit logs module with a different mode ──
import { GlobalAuditLogsModule } from './AdminModules'

/**
 * UserAuditLogs component.
 * Passes `type="personal"` so the module knows to filter by user.
 */
export function UserAuditLogs() {
  return <GlobalAuditLogsModule type="personal" />
}
