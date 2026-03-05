/* ============================================================
   FILE: Pagination.jsx
   PURPOSE: Shared pagination hook and pagination bar component
            used to slice report tables into pages.
   ============================================================ */

// React import for hooks
import React from 'react'

// Icons for previous/next controls
import { ChevronLeft, ChevronRight } from 'lucide-react'

// Default page size used across reports
const PAGE_SIZE = 10

/* ------------------------------------------------------------
   HOOK: usePagination
   PURPOSE: Encapsulates paging math and exposes helpers to
            slice an array and navigate between pages.
   ------------------------------------------------------------ */
export function usePagination(totalItems, initialPage = 1) {
  const [page, setPage] = React.useState(initialPage)
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE))
  const start = (page - 1) * PAGE_SIZE
  const end = Math.min(start + PAGE_SIZE, totalItems)
  // Helper that slices an arbitrary array into the current page
  const slice = (arr) => arr.slice(start, end)

  // Handlers to move to previous/next pages (clamped to bounds)
  const goPrev = () => setPage((p) => Math.max(1, p - 1))
  const goNext = () => setPage((p) => Math.min(totalPages, p + 1))
  return { page, setPage, totalPages, PAGE_SIZE, start, end, slice, goPrev, goNext }
}

// Computes a compact page number array including ellipsis markers
function getPageNumbers(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  const pages = []
  if (page > 2) pages.push(1)
  if (page > 3) pages.push('ellipsis-left')
  for (let i = Math.max(1, page - 1); i <= Math.min(totalPages, page + 1); i++) pages.push(i)
  if (page < totalPages - 2) pages.push('ellipsis-right')
  if (page < totalPages - 1) pages.push(totalPages)
  return pages
}

/* ------------------------------------------------------------
   COMPONENT: PaginationBar
   PURPOSE: Visual pagination controls (prev/next + numbered
            buttons) for tables and list views.
   ------------------------------------------------------------ */
export function PaginationBar({ page, totalPages, setPage, onPrev, onNext }) {
  if (totalPages <= 1) return null
  const pageNumbers = getPageNumbers(page, totalPages)
  return (
    <div className="admin-pagination">
      <button
        type="button"
        className="admin-pagination-btn"
        onClick={onPrev}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft size={18} />
      </button>
      <div className="admin-pagination-numbers">
        {pageNumbers.map((n, i) =>
          n === 'ellipsis-left' || n === 'ellipsis-right' ? (
            <span key={`${n}-${i}`} className="admin-pagination-ellipsis">…</span>
          ) : (
            <button
              key={n}
              type="button"
              className={`admin-pagination-num ${page === n ? 'active' : ''}`}
              onClick={() => setPage(n)}
              aria-label={`Page ${n}`}
              aria-current={page === n ? 'page' : undefined}
            >
              {n}
            </button>
          )
        )}
      </div>
      <button
        type="button"
        className="admin-pagination-btn"
        onClick={onNext}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
