/* ============================================================
   FILE: dateUtils.js
   PURPOSE: Shared date utility functions that use LOCAL timezone
            instead of UTC to avoid date shift issues in UTC+ zones
            (e.g. Philippines UTC+8 where toISOString() shifts
            midnight back one day).
   ============================================================ */

/**
 * Formats a Date as YYYY-MM-DD in LOCAL timezone.
 * Use this instead of `date.toISOString().slice(0, 10)` to avoid
 * UTC timezone shift that moves dates backward in UTC+ timezones.
 *
 * @param {Date|string|number} date - Date to format
 * @returns {string} YYYY-MM-DD string in local timezone, or '' if invalid
 */
export function toLocalDateString(date) {
  if (!date) return ''
  const d = date instanceof Date ? date : new Date(date)
  if (isNaN(d.getTime())) return ''
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
