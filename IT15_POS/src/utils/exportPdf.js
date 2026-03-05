/**
 * Frontend PDF export utility.
 * Builds a multi-page PDF from full table data with a professional header
 * (company info, company logo, system logo) and system theme colors.
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { tenantService } from '../services/tenantService'
import { authService } from '../services/authService'

// System logo path (public asset)
const SYSTEM_LOGO_PATH = '/posera-logo.png'

// Theme colors aligned with app (dark theme / violet accent) — slightly darkened for print
const PDF_THEME = {
  primary: [91, 33, 182],        // violet-800
  primaryLight: [129, 140, 248], // indigo-400
  tableHead: [49, 46, 129],      // indigo-900
  text: [15, 23, 42],            // slate-900 (darker)
  textMuted: [55, 65, 81],       // slate-700
  border: [209, 213, 219],       // slate-300
  altRow: [241, 245, 249],       // slate-100
}

// Status text → PDF text color [R,G,B] to match UI badges (admin-ui.css)
const STATUS_TEXT_COLORS = {
  completed: [34, 197, 94], approved: [34, 197, 94], active: [34, 197, 94], paid: [34, 197, 94],
  verified: [34, 197, 94], matched: [34, 197, 94], 'cash-in': [34, 197, 94], 'stock-in': [34, 197, 94],
  open: [34, 197, 94], cash: [34, 197, 94],
  pending: [249, 115, 22], unpaid: [249, 115, 22], warning: [249, 115, 22], voided: [249, 115, 22],
  void: [249, 115, 22], expense: [249, 115, 22],
  cancelled: [239, 68, 68], denied: [239, 68, 68], rejected: [239, 68, 68], inactive: [239, 68, 68],
  failed: [239, 68, 68], 'cash-out': [239, 68, 68], 'stock-out': [239, 68, 68], error: [239, 68, 68],
  overdue: [220, 38, 38], low: [220, 38, 38], critical: [220, 38, 38],
  partial: [59, 130, 246], received: [59, 130, 246], normal: [59, 130, 246], paypal: [59, 130, 246],
  replenished: [59, 130, 246], info: [59, 130, 246],
  premium: [167, 139, 250], enterprise: [167, 139, 250], refund: [167, 139, 250], refunded: [167, 139, 250],
  adjustment: [167, 139, 250],
  trial: [251, 191, 36], expiring: [251, 191, 36], escalated: [251, 191, 36], expired: [251, 191, 36],
  archived: [148, 163, 184], basic: [148, 163, 184], closed: [148, 163, 184],
  discrepancy: [249, 115, 22],
}

/**
 * Build default header from current tenant (sync, text only).
 * Includes export context (who generated the PDF).
 * @returns {{ companyName: string, address: string, storeCode: string, contact: string, generatedOn: string, exportedByName?: string, exportedByRole?: string }}
 */
function getDefaultPdfHeader() {
  const config = tenantService.getReceiptConfig?.() || {}
  const tenant = tenantService.getCurrentTenant?.() || {}
  const companyName = config.storeName || tenant?.name || 'POSÉRA Store'
  const address = config.location || tenant?.location || ''
  const storeCode = config.storeCode || tenant?.storeCode || ''
  const contact = tenant?.owner ? `Contact: ${tenant.owner}` : ''
  const generatedOn = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  const user = authService.getUser?.() || null
  const exportedByName = user?.name || user?.email || ''
  const exportedByRole = user?.role || ''
  return { companyName, address, storeCode, contact, generatedOn, exportedByName, exportedByRole }
}

/**
 * Load an image from URL and return as base64 data string for jsPDF (e.g. "data:image/png;base64,...").
 * @param {string} url - Full URL or path (e.g. /posera-logo.png)
 * @returns {Promise<string|null>}
 */
function loadImageAsBase64(url) {
  if (!url || typeof url !== 'string') return Promise.resolve(null)
  const fullUrl = url.startsWith('http') ? url : (window.location.origin + url)
  return fetch(fullUrl, { mode: 'cors' })
    .then((res) => (res.ok ? res.blob() : null))
    .then((blob) => {
      if (!blob) return null
      return new Promise((resolve) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result)
        reader.onerror = () => resolve(null)
        reader.readAsDataURL(blob)
      })
    })
    .catch(() => null)
}

/**
 * Convert a data URL image to a circular (clipped) PNG data URL for PDF.
 * @param {string} dataUrl - data:image/...;base64,...
 * @returns {Promise<string|null>}
 */
function makeImageCircular(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(dataUrl); return }
        ctx.beginPath()
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
        ctx.closePath()
        ctx.clip()
        ctx.drawImage(img, 0, 0, size, size)
        resolve(canvas.toDataURL('image/png'))
      } catch {
        resolve(dataUrl)
      }
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}

/**
 * Load company + system logos and return full header config for PDF.
 * Store logo is converted to a circular image for the header.
 * @returns {Promise<{ companyName: string, address: string, storeCode: string, contact: string, generatedOn: string, companyLogoBase64?: string, systemLogoBase64?: string }>}
 */
export function loadPdfHeaderWithLogos() {
  const base = getDefaultPdfHeader()
  const tenant = tenantService.getCurrentTenant?.() || {}
  const logoUrl = tenant?.settings?.logoUrl || tenant?.logoUrl || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('it15pos_store_logo_url') : null)
  const companyPromise = logoUrl
    ? loadImageAsBase64(logoUrl).then((b64) => (b64 ? makeImageCircular(b64) : null))
    : Promise.resolve(null)
  const systemPromise = loadImageAsBase64(SYSTEM_LOGO_PATH)
  return Promise.all([companyPromise, systemPromise]).then(([companyLogoBase64, systemLogoBase64]) => ({
    ...base,
    ...(companyLogoBase64 ? { companyLogoBase64 } : {}),
    ...(systemLogoBase64 ? { systemLogoBase64 } : {}),
  }))
}

/**
 * Parse data URL to { format: 'PNG'|'JPEG', base64: string } or null if invalid.
 * jsPDF can produce corrupt PDFs if given full data URL or wrong format.
 */
function parseDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i)
  if (!match) return null
  const format = match[1].toLowerCase() === 'png' ? 'PNG' : 'JPEG'
  const base64 = match[2]
  if (!base64 || base64.length < 100) return null
  return { format, base64 }
}

/**
 * Draw the PDF header: company logo + company info (left), system logo (right).
 * Uses parsed base64 + format for images to avoid corrupt PDF output.
 */
function drawPdfHeader(doc, pageWidth, header, margin) {
  const startY = margin
  const headerHeight = 34
  const logoSize = 18
  const systemLogoSize = 12
  const leftX = margin
  let x = leftX
  const y = startY + 4

  try {
    // Optional company logo (left) — use raw base64 + correct format to avoid corrupt PDF
    const companyImg = header.companyLogoBase64 ? parseDataUrl(header.companyLogoBase64) : null
    if (companyImg) {
      try {
        doc.addImage(companyImg.base64, companyImg.format, x, y, logoSize, logoSize)
        x += logoSize + 6
      } catch { /* skip logo on error */ x += 0 }
    }

    // Company name (bold, primary color)
    doc.setFontSize(14)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...PDF_THEME.primary)
    doc.text(String(header.companyName || 'POSÉRA Store').substring(0, 80), x, y + 5)
    doc.setTextColor(...PDF_THEME.text)
    let textY = y + 10
    doc.setFont(undefined, 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...PDF_THEME.textMuted)
    const addr = String(header.address || '').substring(0, 120)
    if (addr) { doc.text(addr, x, textY); textY += 4 }
    if (header.storeCode) { doc.text(`Store Code: ${String(header.storeCode).substring(0, 40)}`, x, textY); textY += 4 }
    if (header.contact) { doc.text(String(header.contact).substring(0, 80), x, textY); textY += 4 }
    doc.text(`Generated on: ${String(header.generatedOn || new Date().toLocaleString())}`, x, textY)
    textY += 4
    const exportedName = String(header.exportedByName || '').trim()
    const exportedRole = String(header.exportedByRole || '').trim()
    if (exportedName || exportedRole) {
      const roleLabel = exportedRole ? exportedRole.charAt(0).toUpperCase() + exportedRole.slice(1) : ''
      const who =
        exportedName && roleLabel
          ? `Exported by: ${exportedName} (${roleLabel})`
          : exportedName
            ? `Exported by: ${exportedName}`
            : `Exported by: ${roleLabel}`
      doc.text(who.substring(0, 120), x, textY)
      textY += 4
    }
    doc.setTextColor(0, 0, 0)

    // System logo (top-right, smaller) — parsed base64 + format
    const systemX = pageWidth - margin - systemLogoSize
    const systemImg = header.systemLogoBase64 ? parseDataUrl(header.systemLogoBase64) : null
    if (systemImg) {
      try {
        doc.addImage(systemImg.base64, systemImg.format, systemX, startY + 2, systemLogoSize, systemLogoSize)
      } catch { /* fallback to text */ }
    }
    if (!systemImg) {
      doc.setFontSize(8)
      doc.setFont(undefined, 'bold')
      doc.setTextColor(...PDF_THEME.primary)
      doc.text('POSÉRA', systemX, startY + 4 + systemLogoSize / 2)
      doc.setTextColor(0, 0, 0)
    }
    // Small "system logo" label under the logo to match print header
    doc.setFontSize(7)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(...PDF_THEME.textMuted)
    doc.text('system logo', systemX, startY + 2 + systemLogoSize + 4)
    doc.setTextColor(0, 0, 0)

    // Accent line under header
    doc.setDrawColor(...PDF_THEME.primary)
    doc.setLineWidth(0.8)
    doc.line(margin, startY + headerHeight, pageWidth - margin, startY + headerHeight)
  } catch (e) {
    // Minimal header on any error so PDF still opens
    doc.setFontSize(12)
    doc.setFont(undefined, 'bold')
    doc.text(String(header.companyName || 'POSÉRA Store').substring(0, 80), margin, startY + 8)
    doc.setDrawColor(...PDF_THEME.primary)
    doc.setLineWidth(0.5)
    doc.line(margin, startY + headerHeight, pageWidth - margin, startY + headerHeight)
  }
}

/**
 * Export a table to PDF with automatic pagination, company header, optional charts, and status-colored cells.
 * Async so that company and system logos can be loaded; use await at call sites.
 *
 * @param {Object} opts
 * @param {string} opts.title - Report title (e.g. "Returns / Refunds")
 * @param {string} [opts.subtitle] - Optional subtitle or export date line
 * @param {string[]} opts.columns - Column headers (array of strings)
 * @param {string[][]} opts.rows - Row data (array of arrays; each inner array is one row, same length as columns)
 * @param {string} [opts.filename] - Download filename (default: export.pdf)
 * @param {Object} [opts.header] - Optional header override. If omitted, loads full header with logos via loadPdfHeaderWithLogos().
 * @param {Array<{ dataUrl: string, title?: string }>} [opts.charts] - Optional ECharts/images to include above the table (each dataUrl from chart.getDataURL()).
 */
export async function exportTableToPdf({ title, subtitle, columns, rows, filename = 'export.pdf', header: headerOverride, charts: chartsInput }) {
  const header = headerOverride ?? await loadPdfHeaderWithLogos()
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14
  const chartWidth = pageWidth - margin * 2
  const chartHeight = 50 // mm per chart

  drawPdfHeader(doc, pageWidth, header, margin)

  let y = 14 + 32 + 10 // below header + accent line + gap

  // Title (safe string for PDF)
  doc.setFontSize(16)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...PDF_THEME.text)
  doc.text(String(title || 'Report').substring(0, 200), margin, y)
  y += 10

  // Subtitle (e.g. export date)
  if (subtitle) {
    doc.setFontSize(9)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(...PDF_THEME.textMuted)
    doc.text(String(subtitle).substring(0, 200), margin, y)
    doc.setTextColor(0, 0, 0)
    y += 8
  }

  // Optional charts (ECharts/images) — draw each above the table
  const chartsList = Array.isArray(chartsInput) ? chartsInput : []
  for (let i = 0; i < chartsList.length; i++) {
    const item = chartsList[i]
    const dataUrl = item?.dataUrl
    const img = dataUrl ? parseDataUrl(dataUrl) : null
    if (img) {
      try {
        if (y + chartHeight > pageHeight - 20) {
          doc.addPage([pageWidth, pageHeight], 'landscape')
          y = margin
        }
        doc.addImage(img.base64, img.format, margin, y, chartWidth, chartHeight)
        y += chartHeight + 2
        if (item.title) {
          doc.setFontSize(9)
          doc.setFont(undefined, 'bold')
          doc.setTextColor(...PDF_THEME.text)
          doc.text(String(item.title).substring(0, 120), margin, y)
          doc.setTextColor(0, 0, 0)
          y += 6
        }
      } catch (_) { /* skip broken chart */ }
    }
  }
  if (chartsList.length > 0) y += 4

  // Normalize columns and rows so autoTable never gets invalid data (prevents corrupt PDF)
  const colCount = Array.isArray(columns) ? columns.length : 0
  const headRow = colCount
    ? [columns.map((c) => String(c ?? '').substring(0, 100))]
    : [['No columns']]
  const bodyRows = Array.isArray(rows)
    ? rows.map((row) => {
        const arr = Array.isArray(row) ? row : [row]
        return Array.from({ length: colCount || 1 }, (_, i) =>
          String(arr[i] != null && arr[i] !== undefined ? arr[i] : '').substring(0, 150)
        )
      })
    : []

  // Table: autoTable adds new pages automatically; status cells get UI-matching text color
  autoTable(doc, {
    head: headRow,
    body: bodyRows,
    startY: y,
    margin: { left: margin, right: margin },
    tableWidth: pageWidth - margin * 2,
    styles: { fontSize: 8, textColor: PDF_THEME.text },
    headStyles: {
      fillColor: PDF_THEME.tableHead,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: PDF_THEME.altRow },
    didParseCell: (data) => {
      if (data.section === 'body' && data.cell?.raw !== undefined) {
        const raw = String(data.cell.raw).trim().toLowerCase()
        const color = STATUS_TEXT_COLORS[raw]
        if (color) data.cell.styles.textColor = color
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.internal.getNumberOfPages()
      doc.setFontSize(8)
      doc.setTextColor(...PDF_THEME.textMuted)
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - margin - 25,
        doc.internal.pageSize.getHeight() - 8
      )
      doc.setTextColor(0, 0, 0)
    },
  })

  doc.save(filename)
}
