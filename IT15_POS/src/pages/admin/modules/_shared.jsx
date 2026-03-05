/* ============================================================
   FILE: _shared.jsx
   PURPOSE: Shared constants and helpers for Admin module components.
   ============================================================ */

// Page size for table pagination across admin tables
export const TABLE_PAGE_SIZE = 10

// Chart axis labels: daily view uses weekdays
export const DASHBOARD_DAILY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
// Chart axis labels: monthly view uses month abbreviations
export const DASHBOARD_MONTHLY_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Formats timestamp "YYYY-MM-DD HH:mm" to "DD/MM/YYYY HH:mm" or "DD/MM/YYYY"
export function formatTsDDMMYYYY(ts) {
  if (!ts || typeof ts !== 'string') return ts
  const [datePart, timePart] = ts.split(' ')
  if (!datePart) return ts
  const [y, m, d] = datePart.split('-')
  if (!d || !m || !y) return ts
  return timePart ? `${d}/${m}/${y} ${timePart}` : `${d}/${m}/${y}`
}
