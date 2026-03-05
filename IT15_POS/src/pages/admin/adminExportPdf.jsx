/* ============================================================
   FILE: adminExportPdf.jsx
   PURPOSE: Utility helpers and modal for exporting sections of
            the admin UI to a printable/PDF-friendly view.
   ============================================================ */

// React hooks for local modal state
import React, { useState, useEffect } from 'react'

// Icons used within the export modal
import { X, FileDown } from 'lucide-react'

// Shared admin styling
import './admin-ui.css'

/**
 * Opens a new window with the printable content and triggers print.
 * Used by the Print button inside ExportPdfModal.
 */
export function openPrintPreview(selector) {
  const el = document.querySelector(selector)
  if (!el) {
    window.print()
    return
  }
  const win = window.open('', '_blank')
  const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((l) => '<link rel="stylesheet" href="' + l.href + '">')
    .join('')
  win.document.write(
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Print</title>' +
      links +
      '</head><body class="admin-print-preview">' +
      el.innerHTML +
      '</body></html>'
  )
  win.document.close()
  setTimeout(() => {
    win.print()
  }, 500)
}

/**
 * Modal that shows the printable content (PDF preview) and a Print button.
 * @param {boolean} isOpen
 * @param {() => void} onClose
 * @param {string} selector - CSS selector for the element to show/print (e.g. '.admin-dashboard-module')
 */
export function ExportPdfModal({ isOpen, onClose, selector }) {
  // Snapshot of the target element's HTML content
  const [html, setHtml] = useState('')

  // Keep a live copy of the DOM HTML when the modal opens,
  // and clear it when the modal is closed or selector changes.
  useEffect(() => {
    if (isOpen && selector) {
      const el = document.querySelector(selector)
      setHtml(el ? el.innerHTML : '')
    } else {
      setHtml('')
    }
  }, [isOpen, selector])

  if (!isOpen) return null

  // Triggers a separate print preview window for the selected content
  const handlePrint = () => {
    openPrintPreview(selector)
  }

  // ===== Export to PDF overlay =====
  return (
    <div className="admin-export-pdf-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Export to PDF">
      <div className="admin-export-pdf-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-export-pdf-modal-header">
          <h3 className="admin-export-pdf-modal-title">Export to PDF</h3>
          <button type="button" className="admin-export-pdf-modal-close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="admin-export-pdf-modal-body">
          <div className="admin-export-pdf-modal-content admin-print-preview" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
        <div className="admin-export-pdf-modal-actions">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose}>
            Close
          </button>
          <button type="button" className="admin-btn admin-btn-primary" onClick={handlePrint}>
            <FileDown size={18} /> Print
          </button>
        </div>
      </div>
    </div>
  )
}
