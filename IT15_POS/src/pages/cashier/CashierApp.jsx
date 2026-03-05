/* ============================================================
 * FILE: cashier/CashierApp.jsx
 * PURPOSE: Entry component for the cashier workspace that mounts
 *          the dedicated cashier layout and nested route content.
 * ============================================================ */

// ── Cashier layout shell (nav + content area for cashiers) ──
import { CashierLayout } from './CashierLayout'

/**
 * CashierApp component.
 * Keeps the main router clean by treating `/cashier` as a single root.
 */
export function CashierApp() {
  return <CashierLayout />
}
