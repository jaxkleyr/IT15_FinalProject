/* ============================================================
 * FILE: Reports.jsx
 * PURPOSE: Route-level wrapper for admin reports. Delegates to
 *          `ReportsModule`, which loads real data from the API
 *          for Financial, Growth, and Health reports.
 * ============================================================ */

import { useLocation } from 'react-router-dom'
import { ReportsModule } from './modules/ReportsModule'

/**
 * Reports component.
 * Chooses which database-backed report variant to render based
 * on the current `/admin/reports/...` route.
 */
export function Reports() {
  const { pathname } = useLocation()

  const type =
    pathname === '/admin/reports/growth'
      ? 'rep-growth'
      : pathname === '/admin/reports/health'
        ? 'rep-health'
        : 'rep-financial'

  return <ReportsModule type={type} />
}

