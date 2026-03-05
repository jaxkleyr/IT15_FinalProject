/**
 * Shared "Export to PDF" button for consistent placement across all modules and dashboards.
 * Place in section header actions or toolbar right (admin-toolbar-right) so it always appears top-right.
 */
import { FileDown } from 'lucide-react'

const EXPORT_PDF_CLASS = 'admin-btn admin-btn-primary admin-toolbar-export-pdf'

export function ExportPdfButton({ onClick, title = 'Export to PDF', ariaLabel = 'Export to PDF', disabled }) {
  return (
    <button
      type="button"
      className={EXPORT_PDF_CLASS}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      disabled={disabled}
    >
      <FileDown size={18} /> Export to PDF
    </button>
  )
}
