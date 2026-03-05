/* ============================================================
 * FILE: accounting/AccountingApp.jsx
 * PURPOSE: Entry component for the accounting workspace that
 *          mounts the accounting layout and its nested routes.
 * ============================================================ */

// ── Accounting layout shell (navigation + content) ──
import { AccountingLayout } from './AccountingLayout'

/**
 * AccountingApp component.
 * Serves as the root for all `/accounting` routes in AppRouter.
 */
export function AccountingApp() {
  return <AccountingLayout />
}
