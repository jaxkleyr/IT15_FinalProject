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
 * Save notification preferences to localStorage and notify layouts to re-fetch.
 */
export function saveNotificationPreferences(prefs) {
  try {
    window.localStorage.setItem(getPrefsKey(), JSON.stringify({ ...getNotificationPreferences(), ...prefs }))
    window.dispatchEvent(new Event('posera_notification_prefs_updated'))
  } catch {
    // ignore
  }
}

/**
 * Fetch notifications from backend and filter by current user's notification preferences.
 * Passes the user's role so the backend returns only role-appropriate notifications.
 * Returns list of { id, title, message, time, type, notificationCategory, read }.
 */
export async function fetchNotifications(options = {}) {
  const userId = authService.getUserId()
  const companyId = authService.getCompanyId()
  const role = authService.getUser()?.role ?? ''
  if (userId == null) return []

  const params = new URLSearchParams()
  params.set('userId', String(userId))
  if (companyId != null) params.set('companyId', String(companyId))
  if (role) params.set('role', role)
  if (options.unreadOnly) params.set('unreadOnly', 'true')

  const res = await poseraApiService.get(`/api/notifications?${params.toString()}`)
  if (!res.ok || !Array.isArray(res.data)) return []

  const prefs = getNotificationPreferences()

  // Map each notification's notificationCategory to its preference key.
  // If a preference is disabled, the notification is hidden.
  const list = res.data
    .map((n) => ({
      id: n.id ?? n.Id,
      title: n.title ?? n.Title ?? 'Notification',
      message: n.message ?? n.Message ?? '',
      time: n.createdAt ?? n.CreatedAt,
      type: (n.type ?? n.Type ?? 'info').toLowerCase(),
      notificationCategory: (n.notificationCategory ?? n.NotificationCategory ?? '').toLowerCase(),
      read: !!n.read,
      referenceType: n.referenceType ?? n.ReferenceType,
      referenceId: n.referenceId ?? n.ReferenceId,
    }))
    .filter((n) => {
      const cat = n.notificationCategory
      // Category-to-preference mapping — each category maps to a preference toggle
      if (cat === 'requestapproved' && !prefs.requestApproved) return false
      if (cat === 'requestrejected' && !prefs.requestRejected) return false
      if (cat === 'newrequest' && !prefs.newRequest) return false
      if (cat === 'inventoryalerts' && !prefs.inventoryAlerts) return false
      if (cat === 'approvalalerts' && !prefs.approvalAlerts) return false
      if (cat === 'supplierduealerts' && !prefs.supplierDueAlerts) return false
      if (cat === 'pettycashalerts' && !prefs.pettyCashAlerts) return false
      if (cat === 'securityalerts' && !prefs.securityAlerts) return false
      if (cat === 'reportdigest' && !prefs.reportDigest) return false
      if (cat === 'discrepancyalerts' && !prefs.discrepancyAlerts) return false
      return true
    })

  return list
}

export const notificationsService = {
  getNotificationPreferences,
  saveNotificationPreferences,
  fetchNotifications,
}
