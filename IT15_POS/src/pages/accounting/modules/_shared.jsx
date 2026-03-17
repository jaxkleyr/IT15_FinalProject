import React, { useState, useEffect, useRef } from 'react'
import { Search, X, FileDown, Filter, RefreshCcw } from 'lucide-react'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { PaginationBar } from '../../admin/Pagination'
import '../../admin/admin-ui.css'

// ====== Badge Component ======
// Map of semantic status labels to CSS badge class names for consistent status styling
const BADGE_MAP = {
  Verified: 'admin-badge admin-badge--verified',
  Approved: 'admin-badge admin-badge--approved',
  Pending: 'admin-badge admin-badge--pending',
  Rejected: 'admin-badge admin-badge--rejected',
  Overdue: 'admin-badge admin-badge--overdue',
  Paid: 'admin-badge admin-badge--paid',
  'Pending (Manager)': 'admin-badge admin-badge--pending',
  'Pending Disbursement': 'admin-badge admin-badge--pending',
  Unpaid: 'admin-badge admin-badge--unpaid',
  Partial: 'admin-badge admin-badge--partial',
  Discrepancy: 'admin-badge admin-badge--discrepancy',
  Matched: 'admin-badge admin-badge--matched',
  'Cash In': 'admin-badge admin-badge--cash-in',
  'Cash Out': 'admin-badge admin-badge--cash-out',
  Replenished: 'admin-badge admin-badge--replenished',
  Active: 'admin-badge admin-badge--active',
  Inactive: 'admin-badge admin-badge--inactive',
  Refund: 'admin-badge admin-badge--refund',
  Expense: 'admin-badge admin-badge--expense',
  Cancelled: 'admin-badge admin-badge--cancelled',
  Completed: 'admin-badge admin-badge--completed',
  Failed: 'admin-badge admin-badge--failed',
}

// Simple status badge component that renders text with the appropriate visual style
function AccountingBadge({ status }) {
  const cls = BADGE_MAP[status] || 'admin-badge admin-badge--inactive'
  return <span className={cls}>{status}</span>
}

// ====== Reusable Table Toolbar ======
// Generic toolbar used above most accounting tables (search, date range, status filters, extra actions)
function TableToolbar({
  searchTerm,
  onSearchChange,
  searchPlaceholder = 'Search...',
  dateRange,
  onDateRangeChange,
  onApplyFilter,
  onResetAll,
  filterOpen,
  onFilterToggle,
  filterRef,
  filterOptions,
  filterValue,
  onFilterSelect,
  extraActions,
  periodOptions,
  periodValue,
  onPeriodSelect,
  onExportPdf,
}) {
  return (
    <div className="admin-table-toolbar">
      <div className="admin-search-row">
        <div className="admin-toolbar-left">
          <div className="admin-search-wrap">
            <Search size={16} className="admin-search-icon" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              className="admin-input admin-search-input"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search"
            />
            {searchTerm.trim() !== '' && (
              <button type="button" className="admin-search-clear" onClick={() => onSearchChange('')} title="Clear search" aria-label="Clear search">
                <X size={16} />
              </button>
            )}
          </div>
          <div className="admin-date-filters admin-date-filters--drp">
            <label className="admin-toolbar-status-label">Date range</label>
            <div className="admin-drp-and-reset">
              <DateRangePicker
                value={dateRange}
                onChange={onDateRangeChange}
                onApply={onApplyFilter}
                placeholder="Select date range"
              />
              <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={onResetAll} title="Reset all filters" aria-label="Reset all filters">
                <RefreshCcw size={18} />
              </button>
              <div className="admin-toolbar-filter-dropdown-wrap" ref={filterRef}>
                <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only" onClick={onFilterToggle} title="Filter" aria-label="Filter" aria-expanded={filterOpen}>
                  <Filter size={18} />
                </button>
                {filterOpen && (
                  <div className="admin-toolbar-filter-dropdown">
                    {filterOptions && filterOptions.length > 1 && (
                      <>
                        <div className="admin-toolbar-filter-dropdown-label">Status</div>
                        {filterOptions.map((opt) => (
                          <button key={opt} type="button" className={filterValue === opt ? 'active' : ''} onClick={() => { onFilterSelect(opt); if (!periodOptions) onFilterToggle(); }}>{opt}</button>
                        ))}
                      </>
                    )}
                    {periodOptions && periodOptions.length > 0 && (
                      <>
                        <div className="admin-toolbar-filter-dropdown-label" style={filterOptions && filterOptions.length > 1 ? { marginTop: 6, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.1)' } : undefined}>Period</div>
                        {periodOptions.map((opt) => (
                          <button key={opt} type="button" className={periodValue === opt ? 'active' : ''} onClick={() => { onPeriodSelect(opt); onFilterToggle(); }}>{opt.charAt(0).toUpperCase() + opt.slice(1)}</button>
                        ))}
                      </>
                    )}
                    <button type="button" onClick={onResetAll}>Reset all</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="admin-toolbar-right">
          <div className="admin-toolbar-actions">
            <button type="button" className="admin-btn admin-btn-primary admin-toolbar-export-pdf" onClick={onExportPdf ?? (() => window.print())} title="Export to PDF" aria-label="Export to PDF">
              <FileDown size={18} /> Export to PDF
            </button>
            {extraActions}
          </div>
        </div>
      </div>
    </div>
  )
}

// Converts a number to Philippine Peso display string
function formatCurrency(num) {
  const n = typeof num === 'number' ? num : parseFloat(num)
  return Number.isFinite(n) ? `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'
}

// ====== Toolbar Hook ======
// Converts a Date object to 'YYYY-MM-DD' string in local time
function dateToStr(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Custom hook that centralizes common toolbar state/behaviour for list/report modules
function useTableToolbar(statusOptions = ['All'], periodOpts = null, defaultPeriod = 'monthly') {
  // Compute initial date range (first day of current month to today)
  const getDefaultRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    return { start, end: now }
  }

  // Freeâ€‘text search term used to filter rows
  const [searchTerm, setSearchTermRaw] = useState('')

  // Currently selected (but not yet applied) date range for the DateRangePicker
  const [dateRange, setDateRange] = useState(() => getDefaultRange())

  // Date range that has been explicitly applied and is used for actual filtering
  const [appliedDateRange, setAppliedDateRange] = useState(null)

  // Status filter selection (e.g., All, Pending, Approved)
  const [statusFilter, setStatusFilterRaw] = useState('All')

  // Controls visibility of the filter dropdown panel
  const [filterOpen, setFilterOpen] = useState(false)

  // Period granularity for some charts/reports (daily, monthly, etc.)
  const [period, setPeriodRaw] = useState(defaultPeriod)

  // Current page number for modules that paginate table results
  const [page, setPage] = useState(1)

  // Ref used to detect clicks outside of the filter dropdown
  const filterRef = useRef(null)

  // Wrapped setters that auto-reset page to 1
  const setSearchTerm = (val) => { setSearchTermRaw(val); setPage(1) }
  const setStatusFilter = (val) => { setStatusFilterRaw(val); setPage(1) }
  const setPeriod = (val) => { setPeriodRaw(val); setPage(1) }

  // Close the filter dropdown when clicking anywhere outside of it
  useEffect(() => {
    if (!filterOpen) return
    const handleClick = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [filterOpen])

  // Called when user clicks "Apply" in DateRangePicker â€” locks in the date range for filtering
  const applyFilter = (range) => {
    const r = range || dateRange
    if (r.start && r.end) {
      setAppliedDateRange({ start: dateToStr(r.start), end: dateToStr(r.end) })
    }
    setPage(1)
  }

  // Helper: check if a 'YYYY-MM-DD' date string falls within the applied date range
  const matchesDateRange = (itemDateStr) => {
    if (!appliedDateRange) return true
    return itemDateStr >= appliedDateRange.start && itemDateStr <= appliedDateRange.end
  }

  const resetAll = () => {
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedDateRange(null)
    setSearchTermRaw('')
    setStatusFilterRaw('All')
    if (periodOpts) setPeriodRaw(defaultPeriod)
    setPage(1)
    setFilterOpen(false)
  }

  return {
    searchTerm, setSearchTerm,
    dateRange, setDateRange,
    appliedDateRange,
    statusFilter, setStatusFilter,
    filterOpen, setFilterOpen,
    filterRef,
    applyFilter, resetAll,
    matchesDateRange,
    statusOptions,
    period, setPeriod,
    periodOptions: periodOpts,
    page, setPage,
  }
}

// ====== Pagination â€” delegate to standard PaginationBar ======
// Thin wrapper around the shared PaginationBar to keep the API consistent in this file
function Pagination({ currentPage, totalPages, onPageChange }) {
  return (
    <PaginationBar
      page={currentPage}
      totalPages={totalPages}
      setPage={onPageChange}
      onPrev={() => onPageChange(Math.max(1, currentPage - 1))}
      onNext={() => onPageChange(Math.min(totalPages, currentPage + 1))}
    />
  )
}

// ====================================================================
// 1. DASHBOARD MODULE
// ====================================================================
const DAILY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHLY_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export {
  BADGE_MAP,
  AccountingBadge,
  TableToolbar,
  formatCurrency,
  dateToStr,
  useTableToolbar,
  Pagination,
  DAILY_LABELS,
  MONTHLY_LABELS,
}
