/* ============================================================
   FILE: GlobalAuditLogsModule.jsx
   PURPOSE: Displays system or personal audit logs with date range
            filter, sort (newest/oldest), search, pagination, and
            view-details modal.
   ============================================================ */

import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  FileDown,
  FileSearch,
  Filter,
  Loader2,
  RefreshCcw,
  Search,
  X,
} from 'lucide-react'
import { Card, IconButton, SectionHeader } from '../AdminComponents'
import { DateRangePicker } from '../DateRangePicker'
import { usePagination, PaginationBar } from '../Pagination'
import { TABLE_PAGE_SIZE, formatTsDDMMYYYY } from './_shared'
import { poseraApiService } from '../../../services/poseraApiService'
import { authService } from '../../../services/authService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

function mapLogFromApi(a) {
  const ts = a.createdAt ? new Date(a.createdAt).toISOString().slice(0, 16).replace('T', ' ') : ''
  const entity = a.details || (a.referenceId != null ? `#${a.referenceId}` : a.moduleName) || '—'
  return {
    id: a.auditLogId,
    ts,
    user: a.userName || '—',
    action: a.actionType || a.moduleName || '—',
    entity,
    moduleName: a.moduleName,
    submoduleName: a.submoduleName,
    details: a.details,
    companyId: a.companyId ?? null,
    companyName: a.companyName || '—',
  }
}

export function GlobalAuditLogsModule({ type = 'system' }) {
  const getDefaultAuditRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 1)
    return { start, end: now }
  }
  const [dateRange, setDateRange] = useState(() => getDefaultAuditRange())
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const [sort, setSort] = useState('desc')
  const [searchQuery, setSearchQuery] = useState('')
  const [auditFilterOpen, setAuditFilterOpen] = useState(false)
  const auditFilterRef = useRef(null)
  const [logs, setLogs] = useState([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [viewingLog, setViewingLog] = useState(null)
  // System audit logs: optional filter by store (companyId); empty = all stores
  const [stores, setStores] = useState([])
  const [storeFilterId, setStoreFilterId] = useState('')
  useEffect(() => {
    if (type !== 'system') return
    poseraApiService.get('/api/companies').then((res) => {
      if (res.ok && Array.isArray(res.data)) {
        setStores(res.data.map((c) => ({ id: c.companyId ?? c.CompanyId, name: c.companyName ?? c.CompanyName ?? '—' })))
      } else setStores([])
    }).catch(() => setStores([]))
  }, [type])

  const fetchLogs = useCallback(() => {
    setLogsLoading(true)
    const params = new URLSearchParams()
    if (appliedDateFrom) params.set('from', appliedDateFrom)
    if (appliedDateTo) params.set('to', appliedDateTo)
    params.set('sort', sort)
    if (type === 'personal') {
      const uid = authService.getUserId()
      if (uid != null) params.set('userId', String(uid))
    }
    // System audit logs: pass companyId only when a specific store is selected; otherwise all stores
    if (type === 'system' && storeFilterId) params.set('companyId', storeFilterId)
    poseraApiService.get(`/api/auditlogs?${params.toString()}`).then((res) => {
      setLogsLoading(false)
      if (res.ok && Array.isArray(res.data)) setLogs(res.data.map(mapLogFromApi))
      else setLogs([])
    }).catch(() => { setLogsLoading(false); setLogs([]) })
  }, [appliedDateFrom, appliedDateTo, sort, type, storeFilterId])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  useEffect(() => {
    if (!auditFilterOpen) return
    const handleClick = (e) => {
      if (auditFilterRef.current && !auditFilterRef.current.contains(e.target)) setAuditFilterOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [auditFilterOpen])

  const bySearch = searchQuery.trim()
    ? logs.filter(
        (log) =>
          (log.ts && log.ts.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (log.user && log.user.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (log.action && log.action.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (log.entity && log.entity.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (log.companyName && log.companyName.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : logs
  const totalItems = bySearch.length
  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(totalItems)
  const pageLogs = totalItems <= TABLE_PAGE_SIZE ? bySearch : slice(bySearch)

  return (
    <div className="admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay">
      <div className={viewingLog ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        <SectionHeader
          title={type === 'personal' ? 'My Audit Log' : 'System Audit Logs'}
          subtitle={type === 'personal' ? 'History of your actions.' : 'Activity from admins and users across all stores. Filter by store to see a single store\'s actions.'}
        />
        {/* Toolbar: search, date range, sort filter, export PDF */}
        <Card className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="admin-search-row">
              <div className="admin-toolbar-left">
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input type="text" placeholder="Search logs..." className="admin-input admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} aria-label="Search audit logs" />
                  {searchQuery.trim() !== '' && (
                    <button type="button" className="admin-search-clear" onClick={() => setSearchQuery('')} title="Clear search" aria-label="Clear search"><X size={16} /></button>
                  )}
                </div>
                {type === 'system' && stores.length > 0 && (
                  <div className="admin-date-filters admin-date-filters--drp">
                    <label className="admin-toolbar-status-label">Store</label>
                    <select
                      className="admin-input admin-toolbar-store-select"
                      value={storeFilterId}
                      onChange={(e) => { setStoreFilterId(e.target.value); setPage(1) }}
                      style={{ minWidth: 160, height: 40 }}
                      aria-label="Filter by store"
                    >
                      <option value="">All stores</option>
                      {stores.map((s) => (
                        <option key={s.id} value={String(s.id)}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="admin-date-filters admin-date-filters--drp">
                  <label className="admin-toolbar-status-label">Date range</label>
                  <div className="admin-drp-and-reset">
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
                        setTimeout(fetchLogs, 0)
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
                        setStoreFilterId('')
                        setAuditFilterOpen(false)
                        setTimeout(fetchLogs, 0)
                      }}
                      title="Reset"
                      aria-label="Reset"
                    >
                      <RefreshCcw size={18} />
                    </button>
                    <div className="admin-toolbar-filter-dropdown-wrap" ref={auditFilterRef}>
                      <button
                        type="button"
                        className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only"
                        onClick={() => setAuditFilterOpen((o) => !o)}
                        aria-label="Filter and sort"
                        aria-expanded={auditFilterOpen}
                      >
                        <Filter size={18} />
                      </button>
                      {auditFilterOpen && (
                        <div className="admin-toolbar-filter-dropdown">
                          <div className="admin-toolbar-filter-dropdown-label">Sort</div>
                          <button type="button" className={sort === 'desc' ? 'active' : ''} onClick={() => { setSort('desc'); setAuditFilterOpen(false) }}>Newest</button>
                          <button type="button" className={sort === 'asc' ? 'active' : ''} onClick={() => { setSort('asc'); setAuditFilterOpen(false) }}>Oldest</button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="admin-toolbar-right">
                <div className="admin-toolbar-actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
                    onClick={async () => {
                      const columns = type === 'system' ? ['Action', 'User', 'Store', 'Entity', 'Timestamp'] : ['Action', 'User', 'Entity', 'Timestamp']
                      const rows = bySearch.map((log) =>
                        type === 'system'
                          ? [log.action || '—', log.user || '—', log.companyName || '—', (log.entity || '').slice(0, 60), log.ts || '—']
                          : [log.action || '—', 'You', (log.entity || '').slice(0, 60), log.ts || '—']
                      )
                      await exportTableToPdf({
                        title: type === 'personal' ? 'My Audit Log' : 'System Audit Logs',
                        subtitle: `Exported ${new Date().toLocaleString()} • ${bySearch.length} log(s)`,
                        columns,
                        rows,
                        filename: type === 'personal' ? 'my-audit-log.pdf' : 'system-audit-logs.pdf',
                      })
                    }}
                  >
                    <FileDown size={18} /> Export to PDF
                  </button>
                </div>
              </div>
            </div>
          </div>
          {/* Audit log table */}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>User</th>
                  {type === 'system' && <th>Store</th>}
                  <th>Entity</th>
                  <th>Timestamp</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {logsLoading ? (
                  <tr><td colSpan={type === 'system' ? 6 : 5} style={{ textAlign: 'center', padding: '32px 0', color: 'rgba(255,255,255,0.6)' }}>
                    <Loader2 size={24} className="admin-btn-loading-spinner" style={{ margin: '0 auto 8px', display: 'block' }} />
                    <span>Loading logs…</span>
                  </td></tr>
                ) : pageLogs.length > 0 ? pageLogs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <div className="admin-table-user">
                        <div className="admin-table-avatar">{log.action.charAt(0)}</div>
                        <div>
                          <div className="admin-table-name">{log.action}</div>
                          <div className="admin-table-muted">LOG-{String(log.id).padStart(3, '0')}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className="admin-table-cell">{type === 'personal' ? 'You' : log.user}</span></td>
                    {type === 'system' && <td><span className="admin-table-cell">{log.companyName}</span></td>}
                    <td><span className="admin-table-cell">{log.entity}</span></td>
                    <td><span className="admin-audit-ts">{formatTsDDMMYYYY(log.ts)}</span></td>
                    <td>
                      <div className="admin-table-actions">
                        <IconButton icon={FileSearch} title="View" onClick={() => setViewingLog(log)} className="admin-btn-view" />
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={type === 'system' ? 6 : 5} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No logs found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        </Card>
      </div>

      {/* View log details modal */}
      {viewingLog && (
        <div className="admin-modal-backdrop" onClick={() => setViewingLog(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Audit Log Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewingLog(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Log ID</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>LOG-{String(viewingLog.id).padStart(3, '0')}</p></div>
                <div className="admin-modal-field"><label>Entity</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingLog.entity}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Action</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0', fontWeight: 600 }}>{viewingLog.action}</p></div>
                <div className="admin-modal-field"><label>User</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{type === 'personal' ? 'You' : viewingLog.user}</p></div>
              </div>
              {type === 'system' && viewingLog.companyName && (
                <div className="admin-modal-field"><label>Store</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingLog.companyName}</p></div>
              )}
              <div className="admin-modal-field"><label>Timestamp</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{formatTsDDMMYYYY(viewingLog.ts)}</p></div>
              {viewingLog.details && <div className="admin-modal-field"><label>Details</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingLog.details}</p></div>}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewingLog(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
