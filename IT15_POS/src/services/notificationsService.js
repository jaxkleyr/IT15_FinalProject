/**
 * Notifications service: fetches notifications from backend and filters by user's
 * notification preferences (from Settings). Used by all role layouts for the navbar bell.
 */
import { authService } from './authService'
import { poseraApiService } from './poseraApiService'

const PREFS_KEY = 'it15pos_notification_prefs'

function getPrefsKey() {
  const userId = authService.getUserId()
  return userId != null ? `${PREFS_KEY}_${userId}` : PREFS_KEY
}

/**
 * Load notification preferences from localStorage.
 * Defaults: requestApproved, requestRejected, newRequest = true; marketing = false.
 */
export function getNotificationPreferences() {
  try {
    const raw = window.localStorage.getItem(getPrefsKey())
    if (!raw) return defaultPreferences()
    const p = JSON.parse(raw)
    return { ...defaultPreferences(), ...p }
  } catch {
    return defaultPreferences()
  }
}

function defaultPreferences() {
  return {
    emailAlerts: true,
    securityAlerts: true,
    requestApproved: true,
    requestRejected: true,
    newRequest: true,
    reportDigest: false,
    marketing: false,
    inventoryAlerts: true,
    shiftReminders: true,
    approvalAlerts: true,
    discrepancyAlerts: true,
    supplierDueAlerts: true,
    pettyCashAlerts: true,
    reportReady: false,
  }
}

/**
 * Save notification preferences to localStorage.
 */
export function saveNotificationPreferences(prefs) {
  try {
    window.localStorage.setItem(getPrefsKey(), JSON.stringify({ ...getNotificationPreferences(), ...prefs }))
  } catch {
    // ignore
  }
}

/**
 * Fetch notifications from backend and filter by current user's preferences.
 * Returns list of { id, title, message, time, type, read }.
 */
export async function fetchNotifications(options = {}) {
  const userId = authService.getUserId()
  const companyId = authService.getCompanyId()
  if (userId == null) return []

  const params = new URLSearchParams()
  params.set('userId', String(userId))
  if (companyId != null) params.set('companyId', String(companyId))
  if (options.unreadOnly) params.set('unreadOnly', 'true')

  const res = await poseraApiService.get(`/api/notifications?${params.toString()}`)
  if (!res.ok || !Array.isArray(res.data)) return []

  const prefs = getNotificationPreferences()
  const list = res.data
    .map((n) => ({
      id: n.id ?? n.Id,
      title: n.title ?? n.Title ?? 'Notification',
      message: n.message ?? n.Message ?? '',
      time: n.createdAt ?? n.CreatedAt,
      type: (n.type ?? n.Type ?? 'info').toLowerCase(),
      read: !!n.read,
      referenceType: n.referenceType ?? n.ReferenceType,
      referenceId: n.referenceId ?? n.ReferenceId,
    }))
    .filter((n) => {
      if (n.type === 'success' && !prefs.requestApproved) return false
      if (n.type === 'error' && !prefs.requestRejected) return false
      if (n.type === 'info' && !prefs.newRequest) return false
      if (n.type === 'warning' && !prefs.inventoryAlerts) return false
      return true
    })

  return list
}

export const notificationsService = {
  getNotificationPreferences,
  saveNotificationPreferences,
  fetchNotifications,
}
