/* ============================================================
   FILE: _shared.jsx
   PURPOSE: Shared helpers and UI primitives for cashier modules.
   ============================================================ */
import React from 'react'

// --- Cashier Badge (Completed, Pending, CASH, PAYPAL, Open, Closed, Approved, Rejected) ---
// Maps transaction/session statuses to semantic badge CSS classes
const CASHIER_BADGE_MAP = {
  Completed: 'admin-badge admin-badge--completed',
  Pending: 'admin-badge admin-badge--pending',
  Approved: 'admin-badge admin-badge--approved',
  'Refund Issued': 'admin-badge admin-badge--completed',
  Rejected: 'admin-badge admin-badge--rejected',
  Failed: 'admin-badge admin-badge--failed',
  Open: 'admin-badge admin-badge--open',
  Closed: 'admin-badge admin-badge--closed',
  CASH: 'admin-badge admin-badge--cash',
  PAYPAL: 'admin-badge admin-badge--paypal',
  Cancelled: 'admin-badge admin-badge--cancelled',
  Refunded: 'admin-badge admin-badge--refunded',
}

// Small helper component to render a status label with consistent styling
function CashierBadge({ status }) {
  const cls = CASHIER_BADGE_MAP[status] || 'admin-badge admin-badge--closed'
  return <span className={cls}>{status}</span>
}

// Returns a default date range covering the current month to "now"
function getDefaultRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  return { start, end: now }
}

export { CASHIER_BADGE_MAP, CashierBadge, getDefaultRange }
