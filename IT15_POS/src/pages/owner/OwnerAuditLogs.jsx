/* ============================================================
   FILE: OwnerAuditLogs.jsx
   PURPOSE: Owner's audit log viewer showing all important system
            activities performed by Manager, Cashier, and Accounting
            staff. Provides search, date range, category filtering,
            and a detail modal for each log entry.
   ============================================================ */

// React core hooks
import { useState, useEffect, useRef } from 'react'

// Lucide icons for toolbar and table actions
import {
  Search, Filter, RefreshCcw, FileDown, X, FileSearch,
} from 'lucide-react'

// Shared UI components
import { Card, Badge, SectionHeader, IconButton } from '../admin/AdminComponents'
import { DateRangePicker } from '../admin/DateRangePicker'
import { usePagination, PaginationBar } from '../admin/Pagination'
import { ownerApiService } from '../../services/ownerApiService'
import { exportTableToPdf } from '../../utils/exportPdf'
import '../admin/admin-ui.css'
import { toLocalDateString } from '../../utils/dateUtils'

// Number of rows per table page
const TABLE_PAGE_SIZE = 10

function mapAuditLogToRow(a) {
  const timestamp = a.createdAt ? new Date(a.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'
  const role = (a.role || '').trim() ? (a.role.charAt(0).toUpperCase() + a.role.slice(1).toLowerCase()) : '—'
  return {
    id: `LOG-${a.auditLogId}`,
    action: a.actionType || '—',
    user: a.userName || '—',
    role,
    description: a.details || '—',
    timestamp,
    category: a.moduleName || '—',
  }
}

/* ----------------------------------------------------------
   COMPONENT: OwnerAuditLogs
   PURPOSE: Displays a searchable and filterable table of system
            audit logs. Supports category filtering (Auth, Product,
            Transaction, Inventory, etc.), date range filtering,
            and a detail modal for viewing individual log entries.
   ---------------------------------------------------------- */
export function OwnerAuditLogs() {
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), 0, 1), end: now } }
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultRange())
  const [viewingLog, setViewingLog] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const from = appliedDateFrom ? new Date(appliedDateFrom).toISOString() : null
    const to = appliedDateTo ? new Date(appliedDateTo).toISOString() : null
    ownerApiService.getAuditLogs({ from, to, category: statusFilter !== 'All' ? statusFilter : null }).then((res) => {
      if (!cancelled && res.ok && Array.isArray(res.data)) setAuditLogs(res.data.map(mapAuditLogToRow))
      else if (!cancelled) setAuditLogs([])
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [appliedDateFrom, appliedDateTo, statusFilter])

  useEffect(() => { if (!filterOpen) return; const h = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false) }; document.addEventListener('click', h); return () => document.removeEventListener('click', h) }, [filterOpen])

  // Reset all filters and date range to defaults
  const resetTableDate = () => { const def = getDefaultRange(); setTableDateRange(def); setAppliedDateFrom(''); setAppliedDateTo(''); setStatusFilter('All'); setSearchQuery('') }

  const filteredData = (() => {
    let d = [...auditLogs]
    if (statusFilter !== 'All') d = d.filter((i) => i.category === statusFilter)
    if (searchQuery.trim()) { const q = searchQuery.toLowerCase(); d = d.filter((i) => Object.values(i).some((v) => typeof v === 'string' && v.toLowerCase().includes(q))) }
    if (appliedDateFrom || appliedDateTo) {
      d = d.filter((i) => {
        const itemDate = new Date(i.timestamp)
        if (isNaN(itemDate.getTime())) return true
        const ds = toLocalDateString(itemDate)
        if (appliedDateFrom && ds < appliedDateFrom) return false
        if (appliedDateTo && ds > appliedDateTo) return false
        return true
      })
    }
    return d
  })()

  // Pagination hook for table data
  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(filteredData.length)
  // Reset to page 1 when filtered data count changes
  useEffect(() => { setPage(1) }, [filteredData.length, setPage])
  const pageData = filteredData.length <= TABLE_PAGE_SIZE ? filteredData : slice(filteredData)

  return (
    <div className="admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay">
      <div className={viewingLog ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        <SectionHeader title="Audit Logs" subtitle="Actions performed by Manager, Cashier, and Accounting in your store. Your own actions appear in My Audit Log (Settings)." />
        <Card className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="admin-search-row">
              <div className="admin-toolbar-left">
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input type="text" placeholder="Search logs..." className="admin-input admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                  {searchQuery.trim() !== '' && (<button type="button" className="admin-search-clear" onClick={() => setSearchQuery('')}><X size={16} /></button>)}
                </div>
                <div className="admin-date-filters admin-date-filters--drp">
                  <label className="admin-toolbar-status-label">Date range</label>
                  <div className="admin-drp-and-reset">
                    <DateRangePicker value={tableDateRange} onChange={(range) => { setTableDateRange(range); setAppliedDateFrom(range.start ? toLocalDateString(range.start) : ''); setAppliedDateTo(range.end ? toLocalDateString(range.end) : '') }} onApply={() => {}} placeholder="Select date range" />
                    <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetTableDate}><RefreshCcw size={18} /></button>
                    <div className="admin-toolbar-filter-dropdown-wrap" ref={filterRef}>
                      <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only" onClick={() => setFilterOpen((o) => !o)}><Filter size={18} /></button>
                      {filterOpen && (
                        <div className="admin-toolbar-filter-dropdown">
                          <div className="admin-toolbar-filter-dropdown-label">Category</div>
                          {['All', 'Auth', 'Product', 'Transaction', 'Inventory', 'Account', 'Finance', 'Supplier', 'Approval'].map((opt) => (
                            <button key={opt} type="button" className={statusFilter === opt ? 'active' : ''} onClick={() => { setStatusFilter(opt); setFilterOpen(false) }}>{opt}</button>
                          ))}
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
                      const columns = ['Action', 'User', 'Role', 'Category', 'Timestamp', 'Description']
                      const rows = filteredData.map((item) => [item.action, item.user, item.role, item.category, item.timestamp, (item.description || '').slice(0, 50)])
                      await exportTableToPdf({ title: 'Audit Logs (Owner)', subtitle: `Exported ${new Date().toLocaleString()} • ${filteredData.length} log(s)`, columns, rows, filename: 'owner-audit-logs.pdf' })
                    }}
                  >
                    <FileDown size={18} /> Export to PDF
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Action</th><th>User</th><th>Category</th><th>Timestamp</th><th>Action</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>Loading...</td></tr>
                ) : pageData.length > 0 ? pageData.map((item, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className="admin-table-user">
                        <div className="admin-table-avatar">{item.action.charAt(0)}</div>
                        <div><div className="admin-table-name">{item.action}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div>
                      </div>
                    </td>
                    <td><span className="admin-table-cell">{item.user} ({item.role})</span></td>
                    <td><Badge status={item.category === 'Auth' ? 'Active' : item.category === 'Transaction' ? 'Pending' : 'Active'} /></td>
                    <td><span className="admin-audit-ts">{item.timestamp}</span></td>
                    <td>
                      <div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => setViewingLog(item)} className="admin-btn-view" /></div>
                    </td>
                  </tr>
                )) : (<tr><td colSpan={5} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No logs found.</td></tr>)}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        </Card>
      </div>

      {viewingLog && (
        <div className="admin-modal-backdrop" onClick={() => setViewingLog(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">Audit Log Details</h3><button type="button" className="admin-modal-close" onClick={() => setViewingLog(null)}><X size={20} /></button></div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Log ID</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingLog.id}</p></div>
                <div className="admin-modal-field"><label>Category</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingLog.category}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Action</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0', fontWeight: 600 }}>{viewingLog.action}</p></div>
                <div className="admin-modal-field"><label>User</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingLog.user} ({viewingLog.role})</p></div>
              </div>
              <div className="admin-modal-field"><label>Timestamp</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingLog.timestamp}</p></div>
              <div className="admin-modal-field"><label>Description</label><p style={{ color: 'rgba(255,255,255,0.7)', margin: '4px 0 0', lineHeight: 1.5 }}>{viewingLog.description}</p></div>
            </div>
            <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewingLog(null)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
