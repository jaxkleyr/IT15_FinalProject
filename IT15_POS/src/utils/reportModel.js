// Shared helpers for building report models that power both on-screen
// dashboards/reports and PDF exports.

import { toLocalDateString } from './dateUtils'

/**
 * Format a number as Philippine Peso currency, matching UI usage.
 * Falls back safely if value is null/undefined/non-numeric.
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
export function fmtCurrency(value) {
  if (value == null || value === '') return '₱0.00'
  const num = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.-]/g, ''))
  if (!Number.isFinite(num)) return '₱0.00'
  return `₱${num.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
}

/**
 * Format a date-like value (ISO string or Date) as YYYY-MM-DD.
 * @param {string|Date|null|undefined} value
 * @returns {string}
 */
export function fmtDate(value) {
  if (!value) return '—'
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '—'
    return toLocalDateString(value)
  }
  const s = String(value)
  // Common case: backend already sends ISO-like string; keep first 10 chars.
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  return toLocalDateString(d)
}

/**
 * Ensure a safe string for table/chart labels.
 * @param {any} value
 * @param {string} [fallback]
 * @returns {string}
 */
export function safeText(value, fallback = '') {
  if (value == null) return fallback
  const s = String(value)
  return s.trim() === '' ? fallback : s
}

/**
 * Build a standard subtitle string that includes exported-at timestamp
 * and optional filter / period description.
 * @param {{ prefix?: string, periodLabel?: string, extra?: string }} ctx
 * @returns {string}
 */
export function buildSubtitle(ctx = {}) {
  const { prefix, periodLabel, extra } = ctx
  const parts = []
  const ts = new Date().toLocaleString()
  parts.push(prefix || 'Exported')
  parts.push(ts)
  if (periodLabel) parts.push(`• ${periodLabel}`)
  if (extra) parts.push(`• ${extra}`)
  return parts.join(' ')
}

/**
 * Extract a PNG/JPEG data URL from an ECharts-like ref for PDF export.
 * The chartRef is expected to expose getDataURL; if not, returns null.
 * @param {{ getDataURL?: (opts?: any) => string }} chartRef
 * @param {{ title?: string, width?: number, height?: number }} [opts]
 * @returns {{ title?: string, dataUrl: string }|null}
 */
export function chartToDataUrl(chartRef, opts = {}) {
  if (!chartRef || typeof chartRef.getDataURL !== 'function') return null
  try {
    const dataUrl = chartRef.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: '#0f172a', // match dark dashboard background for contrast
    })
    if (!dataUrl || typeof dataUrl !== 'string') return null
    return {
      title: opts.title,
      dataUrl,
    }
  } catch {
    return null
  }
}

/**
 * Simple helper to build a single-table section for exportReportToPdf.
 * @param {string[]} columns
 * @param {any[][]} rows
 * @param {{ title?: string }} [options]
 * @returns {{ title?: string, tables: { columns: string[], rows: any[][] }[] }}
 */
export function makeTableSection(columns, rows, options = {}) {
  return {
    title: options.title,
    charts: [],
    tables: [{ columns, rows }],
  }
}

