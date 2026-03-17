import { useEffect } from 'react'

/**
 * useDashboardRefresh – keeps dashboard data in sync with backend.
 * - Refetches when the user returns to the tab (visibility change).
 * - Optionally polls every intervalMs so data updates automatically (e.g. new sales, new subscriptions).
 * Use refetch as the same function you use in your data-loading useEffect.
 *
 * @param {() => void | Promise<void>} refetch - Function that loads dashboard data (e.g. API calls then setState).
 * @param {object} options
 * @param {number} [options.pollIntervalMs] - If set, refetch every N ms (e.g. 60000 for 1 min). Omit to disable polling.
 * @param {boolean} [options.refetchOnVisible=true] - If true, refetch when document becomes visible.
 */
export function useDashboardRefresh(refetch, options = {}) {
  const {
    pollIntervalMs,
    refetchOnVisible = true,
  } = options

  // Refetch when tab becomes visible so returning users see latest data
  useEffect(() => {
    if (!refetchOnVisible || typeof refetch !== 'function') return
    const handleVisible = () => {
      if (document.visibilityState === 'visible') refetch()
    }
    document.addEventListener('visibilitychange', handleVisible)
    return () => document.removeEventListener('visibilitychange', handleVisible)
  }, [refetch, refetchOnVisible])

  // Optional polling so dashboards update automatically (new transactions, new subscriptions, etc.)
  useEffect(() => {
    if (pollIntervalMs == null || pollIntervalMs <= 0 || typeof refetch !== 'function') return
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') refetch()
    }, pollIntervalMs)
    return () => clearInterval(id)
  }, [refetch, pollIntervalMs])
}

/**
 * Event name dispatched when a cashier completes a sale. Dashboards can listen and refetch.
 */
export const POS_SALE_COMPLETED_EVENT = 'pos-sale-completed'

/**
 * Call after a successful sale so cashier (and other) dashboards can refresh.
 */
export function notifySaleCompleted() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(POS_SALE_COMPLETED_EVENT))
  }
}
