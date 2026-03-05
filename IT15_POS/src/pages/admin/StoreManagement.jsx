/* ============================================================
 * FILE: admin/StoreManagement.jsx
 * PURPOSE: Wrapper that mounts the store/tenant management admin
 *          module used for configuring stores, branches, and plans.
 * ============================================================ */

// ── Admin module for store/tenant configuration ──
import { StoreManagementModule } from './AdminModules'

/**
 * StoreManagement component.
 * Keeps admin routing simple by deferring to `StoreManagementModule`.
 */
export function StoreManagement() {
  return <StoreManagementModule />
}
