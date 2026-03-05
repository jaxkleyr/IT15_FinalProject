/* ============================================================
 * FILE: admin/SubscriptionManagement.jsx
 * PURPOSE: Route-level switcher that decides whether to show
 *          subscription plan management or system modules config
 *          based on the current `/admin/subscriptions/...` path.
 * ============================================================ */

// ── Routing + admin modules used for subscription UX ──
import { useLocation } from 'react-router-dom'
import { SubscriptionPlansModule, SystemModulesModule } from './AdminModules'

/**
 * SubscriptionManagement component.
 * Looks at the active URL to choose the correct underlying module.
 */
export function SubscriptionManagement() {
  const location = useLocation()
  const isModules = location.pathname === '/admin/subscriptions/modules'

  if (isModules) {
    return <SystemModulesModule />
  }
  return <SubscriptionPlansModule />
}
