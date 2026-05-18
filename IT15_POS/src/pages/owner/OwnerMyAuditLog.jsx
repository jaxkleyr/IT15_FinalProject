/* ============================================================
   FILE: OwnerMyAuditLog.jsx
   PURPOSE: Shows a paginated, filterable view of the current
            Owner's own audit trail (actions they personally
            performed in the system). Data from backend API.
   ============================================================ */

// Core hooks for local state, effects, and DOM refs
import { useState, useEffect, useCallback, useRef } from 'react'
// Icons used for search, filters, and export controls
import {
  Search, Filter, RefreshCcw, FileDown, X, Loader2,
} from 'lucide-react'
// Shared admin UI components
import { Card, SectionHeader } from '../admin/AdminComponents'
// Date range picker for constraining audit entries by time
import { DateRangePicker } from '../admin/DateRangePicker'
// Pagination utilities for the audit log table
import { usePagination, PaginationBar } from '../admin/Pagination'
// API and auth
import { poseraApiService } from '../../services/poseraApiService'
import { authService } from '../../services/authService'
import { exportTableToPdf } from '../../utils/exportPdf'
// Shared admin/owner styles
import '../admin/admin-ui.css'
import { toLocalDateString } from '../../utils/dateUtils'

// Constant: maximum number of audit rows per page
const TABLE_PAGE_SIZE = 10

function formatTsDDMMYYYY(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  if (isNaN(d.getTime())) return String(ts)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`
}

function mapLogFromApi(a) {
  const ts = a.createdAt ?? a.CreatedAt
  const action = a.actionType ?? a.ActionType ?? a.moduleName ?? a.ModuleName ?? '—'
  const entity = a.details ?? a.Details ?? (a.referenceId != null ? `#${a.referenceId}` : a.moduleName) ?? '—'
  return {
    id: a.auditLogId ?? a.AuditLogId,
    ts: ts ? new Date(ts).toISOString().slice(0, 16).replace('T', ' ') : '—',
    action,
    entity: a.moduleName ?? a.ModuleName ?? '—',
    description: a.details ?? a.Details ?? '',
  }
}

// Main component: personal audit log for the logged‑in Owner
export function OwnerMyAuditLog() {
  // Helper: default audit range is the current month
  const getDefaultAuditRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 1)
    return { start, end: now }
  }
  // Date range state and applied range strings used for filtering logs
  const [dateRange, setDateRange] = useState(() => getDefaultAuditRange())
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')

  // Sort direction for the audit list (newest/oldest first)
  const [sort, setSort] = useState('desc')

  // Free‑text search term for filtering by action, entity, or description
  const [searchQuery, setSearchQuery] = useState('')

  // Fetched logs from API
  const [logs, setLogs] = useState([])
  const [logsLoading, setLogsLoading] = useState(true)

  // Small dropdown state to toggle between newest/oldest sort options
  const [auditFilterOpen, setAuditFilterOpen] = useState(false)
  const auditFilterRef = useRef(null)

  const fetchLogs = useCallback(() => {
    const uid = authService.getUserId()
    if (uid == null) {
      setLogs([])
      setLogsLoading(false)
      return
    }
    setLogsLoading(true)
    const params = new URLSearchParams()
    params.set('userId', String(uid))
    if (appliedDateFrom) params.set('from', appliedDateFrom)
    if (appliedDateTo) params.set('to', appliedDateTo)
    params.set('sort', sort)
    poseraApiService.get(`/api/auditlogs?${params.toString()}`).then((res) => {
      setLogsLoading(false)
      if (res.ok && Array.isArray(res.data)) setLogs(res.data.map(mapLogFromApi))
      else setLogs([])
    }).catch(() => { setLogsLoading(false); setLogs([]) })
  }, [appliedDateFrom, appliedDateTo, sort])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  // Close the sort dropdown when clicking outside its container
  useEffect(() => {
    if (!auditFilterOpen) return
    const handleClick = (e) => {
      if (auditFilterRef.current && !auditFilterRef.current.contains(e.target)) setAuditFilterOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [auditFilterOpen])

  // First sort the logs by timestamp in ascending/descending order
  const sortedLogs = [...logs].sort((a, b) =>
    sort === 'desc' ? (b.ts || '').localeCompare(a.ts || '') : (a.ts || '').localeCompare(b.ts || '')
  )
  // Then filter by search string when the user types into the search box
  const bySearch = searchQuery.trim()
    ? sortedLogs.filter(
        (log) =>
          log.ts.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (log.entity && log.entity.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (log.description && log.description.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : sortedLogs
  // Finally, apply the date range filter (if any) against the timestamp substring
  const filteredLogs = (() => {
    if (!appliedDateFrom && !appliedDateTo) return bySearch
    return bySearch.filter((log) => {
      const logDate = log.ts.slice(0, 10)
      if (appliedDateFrom && logDate < appliedDateFrom) return false
      if (appliedDateTo && logDate > appliedDateTo) return false
      return true
    })
  })()

  const totalItems = filteredLogs.length
  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(totalItems)
  const pageLogs = totalItems <= TABLE_PAGE_SIZE ? filteredLogs : slice(filteredLogs)

  // Render personal audit log with filters and pagination
  return (
    <div className="admin-module admin-module--full admin-animate-fade-in">
      <SectionHeader
        title="My Audit Log"
        subtitle="History of your actions and activities on the system."
      />
      <Card className="admin-audit-card">
        <div className="admin-audit-actions admin-audit-actions--inside-table">
          <div className="admin-audit-search-wrap admin-audit-search-wrap--toolbar">
            <Search size={18} className="admin-audit-search-icon" />
            <input
              type="text"
              className="admin-audit-search"
              placeholder="Search logs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search audit logs"
            />
            {searchQuery.trim() !== '' && (
              <button
                type="button"
                className="admin-audit-search-clear"
                onClick={() => setSearchQuery('')}
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <div className="admin-audit-date-range admin-audit-date-range--inline">
            <label className="admin-audit-date-label admin-audit-date-label--inline">Date range</label>
            <div className="admin-audit-date-inputs">
              <DateRangePicker
                value={dateRange}
                onChange={(range) => {
                  setDateRange(range)
                  if (range.start) setAppliedDateFrom(toLocalDateString(range.start))
                  if (range.end) setAppliedDateTo(toLocalDateString(range.end))
                }}
                onApply={() => {
                  if (dateRange.start) setAppliedDateFrom(toLocalDateString(dateRange.start))
                  if (dateRange.end) setAppliedDateTo(toLocalDateString(dateRange.end))
                }}
                placeholder="Select date range"
              />
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon"
                onClick={() => {
                  const def = getDefaultAuditRange()
                  setDateRange(def)
                  setAppliedDateFrom('')
                  setAppliedDateTo('')
                  setSort('desc')
                  setSearchQuery('')
                  setAuditFilterOpen(false)
                }}
                title="Reset date and filter to default"
                aria-label="Reset date and filter"
              >
                <RefreshCcw size={18} />
              </button>
              <div className="admin-audit-filter-dropdown-wrap admin-audit-filter-dropdown-wrap--inline" ref={auditFilterRef}>
                <button
                  type="button"
                  className="admin-btn admin-btn-apply-filter admin-audit-filter-btn admin-btn-apply-filter--icon-only"
                  onClick={() => setAuditFilterOpen((o) => !o)}
                  aria-label="Filter and sort"
                  aria-expanded={auditFilterOpen}
                >
                  <Filter size={18} />
                </button>
                {auditFilterOpen && (
                  <div className="admin-audit-filter-dropdown">
                    <button type="button" className={sort === 'desc' ? 'active' : ''} onClick={() => { setSort('desc'); setAuditFilterOpen(false) }}>Newest</button>
                    <button type="button" className={sort === 'asc' ? 'active' : ''} onClick={() => { setSort('asc'); setAuditFilterOpen(false) }}>Oldest</button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="admin-audit-toolbar-right">
            <button
              type="button"
              className="admin-btn admin-btn-primary admin-audit-export-pdf"
              onClick={async () => {
                const columns = ['Timestamp', 'User', 'Action', 'Entity']
                const rows = filteredLogs.map((log) => [formatTsDDMMYYYY(log.ts), 'You', log.action || '—', (log.entity || '—').slice(0, 60)])
                await exportTableToPdf({ title: 'My Audit Log', subtitle: `Exported ${new Date().toLocaleString()} • ${filteredLogs.length} entry(ies)`, columns, rows, filename: 'owner-my-audit-log.pdf' })
              }}
            >
              <FileDown size={18} /> Export to PDF
            </button>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Action</th>
                <th>Entity</th>
              </tr>
            </thead>
            <tbody>
              {logsLoading ? (
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.6)' }}>
                  <Loader2 size={24} className="admin-spin" style={{ margin: '0 auto 8px', display: 'block' }} />
                  Loading…
                </td></tr>
              ) : pageLogs.length > 0 ? pageLogs.map((log) => (
                <tr key={log.id}>
                  <td className="admin-audit-ts">{formatTsDDMMYYYY(log.ts)}</td>
                  <td>You</td>
                  <td>{log.action}</td>
                  <td className="admin-audit-entity">{log.entity}</td>
                </tr>
              )) : (
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No logs found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {totalItems > TABLE_PAGE_SIZE && (
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        )}
      </Card>
    </div>
  )
}
