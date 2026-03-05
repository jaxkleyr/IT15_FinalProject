/* ============================================================
 * FILE: admin/Settings.jsx
 * PURPOSE: Entry point for all admin-level configuration screens
 *          such as profile, security, billing, and preferences.
 * ============================================================ */

// ── Admin settings module (tabs, sections, forms) ──
import { SettingsModule } from './AdminModules'

/**
 * Settings component.
 * Keeps routing concise while `SettingsModule` owns the UI details.
 */
export function Settings() {
  return <SettingsModule />
}
