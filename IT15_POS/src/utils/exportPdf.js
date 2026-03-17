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

// RGB values matching admin-ui.css badge colors exactly (#22c55e, #f97316, #ef4444, etc.)
const PDF_STATUS_GREEN = [34, 197, 94]      // #22c55e — completed, approved, active, paid, verified, matched, cash-in, stock-in, open, cash, finalized
const PDF_STATUS_ORANGE = [249, 115, 22]    // #f97316 — pending, unpaid, warning, voided, void, expense
const PDF_STATUS_RED = [239, 68, 68]        // #ef4444 — cancelled, denied, rejected, inactive, failed, cash-out, stock-out, error
const PDF_STATUS_RED_BRIGHT = [220, 38, 38] // #dc2626 — overdue, low, critical
const PDF_STATUS_BLUE = [59, 130, 246]      // #3b82f6 — partial, received, normal, paypal, replenished, info
const PDF_STATUS_PURPLE = [167, 139, 250]   // #a78bfa — premium, enterprise, refund, refunded, adjustment
const PDF_STATUS_AMBER = [251, 191, 36]     // #fbbf24 — trial, expiring, escalated, expired
const PDF_STATUS_GRAY = [148, 163, 184]     // #94a3b8 — archived, basic, closed
const PDF_STATUS_PINK = [236, 72, 153]      // #ec4899 — discrepancy

// Status text → PDF text color [R,G,B]. Keys are lowercase; any cell whose trimmed lowercase value matches gets that color. Matches UI badges across all PDFs.
const STATUS_TEXT_COLORS = {}
function addStatusColors(keys, rgb) {
  keys.forEach((k) => { STATUS_TEXT_COLORS[k] = rgb })
}
addStatusColors(['completed', 'approved', 'active', 'paid', 'verified', 'matched', 'cash in', 'cash-in', 'stock in', 'stock-in', 'open', 'cash', 'finalized'], PDF_STATUS_GREEN)
addStatusColors(['pending', 'pending (manager)', 'pending disbursement', 'unpaid', 'warning', 'voided', 'void', 'expense'], PDF_STATUS_ORANGE)
addStatusColors(['cancelled', 'denied', 'rejected', 'inactive', 'failed', 'cash out', 'cash-out', 'stock out', 'stock-out', 'error'], PDF_STATUS_RED)
addStatusColors(['overdue', 'low', 'critical'], PDF_STATUS_RED_BRIGHT)
addStatusColors(['partial', 'received', 'normal', 'paypal', 'replenished', 'info', 'in'], PDF_STATUS_BLUE)
addStatusColors(['premium', 'enterprise', 'refund', 'refunded', 'adjustment'], PDF_STATUS_PURPLE)
addStatusColors(['trial', 'expiring', 'escalated', 'expired'], PDF_STATUS_AMBER)
addStatusColors(['archived', 'basic', 'closed'], PDF_STATUS_GRAY)
addStatusColors(['discrepancy'], PDF_STATUS_PINK)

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
 * Strips newlines from base64 so addImage works reliably.
 */
function parseDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg);base64,([\s\S]+)$/i)
  if (!match) return null
  const format = match[1].toLowerCase() === 'png' ? 'PNG' : 'JPEG'
  const base64 = (match[2] || '').replace(/\s/g, '')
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
 * Internal renderer that draws header, title/subtitle, optional charts,
 * and one or more tables. Used by both exportTableToPdf and exportReportToPdf
 * so layout stays consistent.
 *
 * @param {jsPDF} doc
 * @param {Object} params
 * @param {string} params.title
 * @param {string} [params.subtitle]
 * @param {Object} [params.header]
 * @param {Array<{ title?: string, dataUrl: string }>} [params.charts]
 * @param {Array<{ columns: string[], rows: any[][] }>} params.tables
 */
async function renderPdfReport(doc, { title, subtitle, header, charts = [], tables }) {
  const headerConfig = header ?? await loadPdfHeaderWithLogos()
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14
  const chartWidth = pageWidth - margin * 2
  const chartHeight = 65

  drawPdfHeader(doc, pageWidth, headerConfig, margin)

  let y = 14 + 32 + 10 // below header + accent line + gap

  // Title
  doc.setFontSize(16)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...PDF_THEME.text)
  doc.text(String(title || 'Report').substring(0, 200), margin, y)
  y += 10

  // Subtitle
  if (subtitle) {
    doc.setFontSize(9)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(...PDF_THEME.textMuted)
    doc.text(String(subtitle).substring(0, 200), margin, y)
    doc.setTextColor(0, 0, 0)
    y += 8
  }

  // Charts (if any) — above all tables
  const chartsList = Array.isArray(charts) ? charts : []
  for (let i = 0; i < chartsList.length; i++) {
    const item = chartsList[i]
    const dataUrl = item?.dataUrl
    const img = dataUrl ? parseDataUrl(dataUrl) : null
    if (img) {
      try {
        if (y + 8 + chartHeight > pageHeight - 20) {
          doc.addPage([pageWidth, pageHeight], 'landscape')
          y = margin
        }
        if (item.title) {
          doc.setFontSize(10)
          doc.setFont(undefined, 'bold')
          doc.setTextColor(...PDF_THEME.text)
          doc.text(String(item.title).substring(0, 120), margin, y)
          doc.setTextColor(0, 0, 0)
          y += 6
        }
        doc.addImage(img.base64, img.format, margin, y, chartWidth, chartHeight)
        y += chartHeight + 6
      } catch {
        // skip broken chart
      }
    }
  }
  if (chartsList.length > 0) y += 4

  const tableList = Array.isArray(tables) ? tables : []

  for (let ti = 0; ti < tableList.length; ti++) {
    const table = tableList[ti]
    const columns = Array.isArray(table.columns) ? table.columns : []
    const rows = Array.isArray(table.rows) ? table.rows : []

    const colCount = columns.length
    const headRow = colCount
      ? [columns.map((c) => String(c ?? '').substring(0, 100))]
      : [['No columns']]
    const bodyRows = rows.map((row) => {
      const arr = Array.isArray(row) ? row : [row]
      return Array.from({ length: colCount || 1 }, (_, i) =>
        String(arr[i] != null && arr[i] !== undefined ? arr[i] : '').substring(0, 150)
      )
    })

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
        // Apply UI-matching status colors to any body cell whose value is a known status (all columns, all PDFs)
        if (data.section === 'body' && data.cell?.raw !== undefined) {
          const raw = String(data.cell.raw).trim().toLowerCase()
          if (!raw) return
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

    // Start next table a bit below the previous one on the same page (autoTable updates cursor).
    // lastAutoTable is added by jspdf-autotable at runtime.
    // eslint-disable-next-line no-underscore-dangle
    const finalY = doc.lastAutoTable && doc.lastAutoTable.finalY
    y = typeof finalY === 'number' ? finalY + 10 : y + 10
  }
}

/**
 * Export a table to PDF with automatic pagination, company header, optional charts, and status-colored cells.
 * Backwards-compatible helper used by existing call sites.
 */
export async function exportTableToPdf({ title, subtitle, columns, rows, filename = 'export.pdf', header: headerOverride, charts: chartsInput }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  await renderPdfReport(doc, {
    title,
    subtitle,
    header: headerOverride,
    charts: chartsInput,
    tables: [{ columns, rows }],
  })
  doc.save(filename)
}

/**
 * Export a richer report with optional charts and multiple tables/sections.
 * Screens can build a report model (title, subtitle, sections[]) and pass
 * it here so the PDF mirrors the on-screen layout.
 *
 * @param {Object} opts
 * @param {string} opts.title
 * @param {string} [opts.subtitle]
 * @param {Array<{ charts?: Array<{ title?: string, dataUrl: string }>, tables: Array<{ columns: string[], rows: any[][] }> }>} opts.sections
 * @param {string} [opts.filename]
 * @param {Object} [opts.header]
 */
export async function exportReportToPdf({ title, subtitle, sections, filename = 'export.pdf', header: headerOverride }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })

  const allCharts = []
  const allTables = []

  const list = Array.isArray(sections) ? sections : []
  for (let i = 0; i < list.length; i++) {
    const section = list[i]
    if (Array.isArray(section.charts)) {
      for (const c of section.charts) {
        if (c && c.dataUrl) allCharts.push(c)
      }
    }
    if (Array.isArray(section.tables)) {
      for (const t of section.tables) {
        if (t && Array.isArray(t.columns) && Array.isArray(t.rows)) {
          allTables.push({ columns: t.columns, rows: t.rows })
        }
      }
    }
  }

  await renderPdfReport(doc, {
    title,
    subtitle,
    header: headerOverride,
    charts: allCharts,
    tables: allTables,
  })

  doc.save(filename)
}
