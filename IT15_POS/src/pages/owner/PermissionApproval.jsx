/* ============================================================
   FILE: PermissionApproval.jsx
   PURPOSE: Owner's permission approval module. Same rules as
            Super Admin Permission Requests: View opens read-only
            modal (Close only); Approve/Reject act directly then
            refetch. Scope: requests from store team (accounting,
            cashier, manager). Sub-views: Price Change, Discount
            Request, Supplier Requests.
   ============================================================ */

// React core hooks and router
import { useState, useEffect, useRef, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

// Lucide icons for toolbar, table actions, and modals
import {
  Search, Filter, RefreshCcw, FileDown, X,
  FileSearch, CheckCircle2, XCircle,
} from 'lucide-react'

// Shared UI components
import { Card, Badge, IconButton, SectionHeader } from '../admin/AdminComponents'
import { DateRangePicker } from '../admin/DateRangePicker'
import { usePagination, PaginationBar } from '../admin/Pagination'
import { ownerApiService } from '../../services/ownerApiService'
import { exportTableToPdf } from '../../utils/exportPdf'
import '../admin/admin-ui.css'
import { toLocalDateString } from '../../utils/dateUtils'

// Number of rows per table page
const TABLE_PAGE_SIZE = 10

function mapPermissionToRow(p, type) {
  const dateRaw = p.createdAt ?? p.submitted_at ?? p.submittedAt
  const date = dateRaw ? new Date(dateRaw).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
  const status = (p.status || 'pending').charAt(0).toUpperCase() + (p.status || '').slice(1).toLowerCase()
  const id = p.request_id || ('PAR-' + String(p.requestId || p.id || ''))
  const base = { id, requestedBy: p.userName, role: '—', status, date, reason: p.notes || p.reason || '—' }
  if (type === 'price-change') return { ...base, product: p.requestType || '—', currentPrice: p.currentPrice != null ? `₱${Number(p.currentPrice).toLocaleString()}` : '—', requestedPrice: p.requestedPrice != null ? `₱${Number(p.requestedPrice).toLocaleString()}` : '—' }
  if (type === 'stock-adjustment') return { ...base, product: p.requestType || '—', currentQty: 0, adjustedQty: 0 }
  if (type === 'supplier-requests') return { ...base, requestedBy: p.submitted_by || p.userName || '—', product: p.supplier_name || '—', contact_info: p.contact_info || '', address: p.address || '', reason: p.reason || p.notes || '—' }
  return { ...base, product: p.requestType || '—' }
}

/* ----------------------------------------------------------
   COMPONENT: PermissionApproval
   PURPOSE: Same behavior as Super Admin Permission Requests:
            View = detail modal with Close only; Approve/Reject =
            inline buttons (disabled + "Already resolved" when not
            pending), direct API call then refetch. No confirm modals.
   ---------------------------------------------------------- */
export function PermissionApproval() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const path = pathname.replace(/^\/owner\/approvals\/?/, '').replace(/\/$/, '') || 'price-change'
  const isPriceChange = path === 'price-change'
  useEffect(() => {
    if (path === 'refund-voids') navigate('/owner/approvals/price-change', { replace: true })
    if (path === 'stock-adjustment') navigate('/owner/approvals/discount-request', { replace: true })
  }, [path, navigate])
  const isDiscountRequest = path === 'discount-request'
  const isSupplierRequests = path === 'supplier-requests'

  const typeLabel = isPriceChange ? 'Price Change' : isDiscountRequest ? 'Discount Request' : 'Supplier'

  const [priceData, setPriceData] = useState([])
  const [discountData, setDiscountData] = useState([])
  const [supplierData, setSupplierData] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionLoadingId, setActionLoadingId] = useState(null) // id of row being approved/rejected (no confirm modal)

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)

  // Date range filter state
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), 0, 1), end: now } }
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultRange())

  // Modal and toast (same rule as Super Admin: View = detail modal with Close only; Approve/Reject = direct action, then refetch)
  const [viewingItem, setViewingItem] = useState(null)
  const [toastMessage, setToastMessage] = useState('')
  const [toastIsError, setToastIsError] = useState(false)
  const [toastExiting, setToastExiting] = useState(false)

  const fetchData = useCallback(() => {
    setLoading(true)
    if (path === 'supplier-requests') {
      ownerApiService.getSupplierRequests().then((res) => {
        const list = (res.ok && Array.isArray(res.data)) ? res.data.map((p) => mapPermissionToRow(p, path)) : []
        setSupplierData(list)
        setLoading(false)
      }).catch(() => setLoading(false))
      return
    }
    if (path === 'discount-request') {
      ownerApiService.getDiscountRequests().then((res) => {
        const list = (res.ok && Array.isArray(res.data)) ? res.data.map((p) => mapPermissionToRow(p, 'price-change')) : []
        setDiscountData(list)
        setLoading(false)
      }).catch(() => setLoading(false))
      return
    }
    ownerApiService.getPermissionRequests({ requestType: 'price_change' }).then((res) => {
      const list = (res.ok && Array.isArray(res.data)) ? res.data.map((p) => mapPermissionToRow(p, path)) : []
      setPriceData(list)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [path])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Reset all filters when switching between sub-views
  useEffect(() => { setSearchQuery(''); setStatusFilter('All'); setAppliedDateFrom(''); setAppliedDateTo('') }, [path])
  // Close filter dropdown on outside click
  useEffect(() => { if (!filterOpen) return; const h = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false) }; document.addEventListener('click', h); return () => document.removeEventListener('click', h) }, [filterOpen])
  // Auto-dismiss toast after 5 seconds with exit animation
  useEffect(() => { if (!toastMessage) return; const t1 = setTimeout(() => setToastExiting(true), 4500); const t2 = setTimeout(() => { setToastMessage(''); setToastExiting(false) }, 5000); return () => { clearTimeout(t1); clearTimeout(t2) } }, [toastMessage])

  // Reset all filters and date range to defaults
  const resetTableDate = () => { const def = getDefaultRange(); setTableDateRange(def); setAppliedDateFrom(''); setAppliedDateTo(''); setStatusFilter('All'); setSearchQuery('') }

  const rawData = isPriceChange ? priceData : isDiscountRequest ? discountData : supplierData

  const handleApprove = async (item) => {
    const resolved = item.status && String(item.status).toLowerCase() !== 'pending'
    if (resolved) return
    if (!window.confirm(`Approve this ${typeLabel} request?`)) return
    setActionLoadingId(item.id)
    setToastMessage('')
    try {
      const res = await ownerApiService.setPermissionRequestStatus(item.id, 'approved')
      if (res.ok) {
        setToastIsError(false)
        setToastMessage(`${typeLabel} request approved.`)
      } else {
        setToastIsError(true)
        setToastMessage(res.message || 'Failed to approve.')
      }
      fetchData()
    } catch (_) {
      setToastIsError(true)
      setToastMessage('Failed to approve.')
      fetchData()
    } finally {
      setActionLoadingId(null)
    }
  }

  const handleReject = async (item) => {
    const resolved = item.status && String(item.status).toLowerCase() !== 'pending'
    if (resolved) return
    if (!window.confirm(`Reject this ${typeLabel} request?`)) return
    setActionLoadingId(item.id)
    setToastMessage('')
    try {
      const res = await ownerApiService.setPermissionRequestStatus(item.id, 'rejected')
      if (res.ok) {
        setToastIsError(false)
        setToastMessage(`${typeLabel} request rejected.`)
      } else {
        setToastIsError(true)
        setToastMessage(res.message || 'Failed to reject.')
      }
      fetchData()
    } catch (_) {
      setToastIsError(true)
      setToastMessage('Failed to reject.')
      fetchData()
    } finally {
      setActionLoadingId(null)
    }
  }

  // Apply status, search, and date range filters
  const filteredData = (() => {
    let d = [...rawData]
    if (statusFilter !== 'All') d = d.filter((i) => i.status === statusFilter)
    if (searchQuery.trim()) { const q = searchQuery.toLowerCase(); d = d.filter((i) => Object.values(i).some((v) => typeof v === 'string' && v.toLowerCase().includes(q))) }
    if (appliedDateFrom || appliedDateTo) {
      d = d.filter((i) => { const itemDate = new Date(i.date); if (isNaN(itemDate.getTime())) return true; const ds = toLocalDateString(itemDate); if (appliedDateFrom && ds < appliedDateFrom) return false; if (appliedDateTo && ds > appliedDateTo) return false; return true })
    }
    return d
  })()

  // Pending at top, then accepted/rejected below
  const sortedData = [...filteredData].sort((a, b) => {
    const pa = (a.status || '').toLowerCase() === 'pending'
    const pb = (b.status || '').toLowerCase() === 'pending'
    if (pa && !pb) return -1
    if (!pa && pb) return 1
    return 0
  })

  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(sortedData.length)
  useEffect(() => { setPage(1) }, [sortedData.length, setPage])
  const pageData = sortedData.length <= TABLE_PAGE_SIZE ? sortedData : slice(sortedData)

  const columns = isPriceChange || isDiscountRequest
    ? ['Product', 'Requested By', 'Status', 'Date']
    : ['Supplier', 'Requested By', 'Status', 'Date']

  const showBlur = Boolean(viewingItem)

  return (
    <div className="admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay">
      {toastMessage && (
        <div className={`admin-toast ${toastIsError ? 'admin-toast--error' : 'admin-toast--success'} ${toastExiting ? 'admin-toast--exiting' : ''}`} role="status">
          <div className="admin-toast__content">
            {toastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
      <div className={showBlur ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        <SectionHeader
          title={`${typeLabel} Requests`}
          subtitle={`Approve or reject requests from your team (accounting, cashier, manager). Same behavior as Super Admin permission requests; scope is limited to your store.`}
        />
        <Card className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="admin-search-row">
              <div className="admin-toolbar-left">
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input type="text" placeholder="Search..." className="admin-input admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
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
                          <div className="admin-toolbar-filter-dropdown-label">Status</div>
                          {['All', 'Pending', 'Approved', 'Rejected'].map((opt) => (<button key={opt} type="button" className={statusFilter === opt ? 'active' : ''} onClick={() => { setStatusFilter(opt); setFilterOpen(false) }}>{opt}</button>))}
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
                    className="admin-btn admin-btn-export admin-toolbar-export-pdf"
                    onClick={async () => {
                      const cols = (isPriceChange || isDiscountRequest) ? ['Product', 'Requested By', 'Status', 'Date'] : ['Supplier', 'Requested By', 'Status', 'Date']
                      const rows = sortedData.map((item) => [item.product || item.transaction || '—', `${item.requestedBy || '—'} (${item.role || '—'})`, item.status, item.date || '—'])
                      await exportTableToPdf({ title: 'Permission Approval', subtitle: `Exported ${new Date().toLocaleString()} • ${sortedData.length} request(s)`, columns: cols, rows, filename: 'owner-permission-approval.pdf' })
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
              <thead><tr>{columns.map((col, i) => (<th key={i}>{col}</th>))}<th>Actions</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>Loading...</td></tr>
                ) : pageData.length > 0 ? pageData.map((item, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className="admin-table-user">
                        <div className="admin-table-avatar">{(item.product || item.transaction || 'R').charAt(0)}</div>
                        <div>
                          <div className="admin-table-name">{item.product}</div>
                          <div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className="admin-table-cell">{item.requestedBy} ({item.role})</span></td>
                    <td><Badge status={item.status} /></td>
                    <td><span className="admin-table-cell">{item.date}</span></td>
                    <td>
                      <div className="admin-table-actions">
                        <IconButton icon={FileSearch} title="View" onClick={() => setViewingItem(item)} className="admin-btn-view" />
                        {(() => {
                          const resolved = item.status && String(item.status).toLowerCase() !== 'pending'
                          const loadingThis = actionLoadingId === item.id
                          return (
                            <>
                              <IconButton icon={CheckCircle2} title={resolved ? 'Already resolved' : 'Approve'} onClick={() => handleApprove(item)} className={`admin-btn-approve admin-btn-approve--lg ${resolved ? 'admin-btn-action-done' : ''}`} disabled={resolved || loadingThis} />
                              <IconButton icon={XCircle} title={resolved ? 'Already resolved' : 'Reject'} onClick={() => handleReject(item)} className={`admin-btn-reject admin-btn-reject--lg ${resolved ? 'admin-btn-action-done' : ''}`} disabled={resolved || loadingThis} />
                            </>
                          )
                        })()}
                      </div>
                    </td>
                  </tr>
                )) : (<tr><td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No requests found.</td></tr>)}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        </Card>
      </div>

      {/* View Permission Request modal (same as Super Admin: read-only fields, Close only) */}
      {viewingItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewingItem(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">View Permission Request</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewingItem(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Request Type</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.product ?? '—'}</div></div>
              <div className="admin-modal-field"><label>Requested By</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.requestedBy ?? '—'}</div></div>
              <div className="admin-modal-field"><label>Status</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.status ?? '—'}</div></div>
              <div className="admin-modal-field"><label>Date Submitted</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.date ?? '—'}</div></div>
              {/* Before / After comparison table for price-change and discount-request */}
              {(isPriceChange || isDiscountRequest) && (viewingItem.currentPrice != null || viewingItem.requestedPrice != null) && (
                <div className="admin-modal-field" style={{ gridColumn: '1 / -1' }}>
                  <label>Changes (Before → After)</label>
                  <div style={{ overflowX: 'auto', marginTop: 4 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.5)', fontWeight: 500 }}>Field</th>
                          <th style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid rgba(255,255,255,0.12)', color: 'rgba(239,68,68,0.85)', fontWeight: 500 }}>Before</th>
                          <th style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid rgba(255,255,255,0.12)', color: 'rgba(34,197,94,0.9)', fontWeight: 500 }}>Requested</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr style={{ background: 'rgba(99,102,241,0.07)' }}>
                          <td style={{ padding: '5px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', fontWeight: 500 }}>Price</td>
                          <td style={{ padding: '5px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: 'rgba(239,68,68,0.85)' }}>{viewingItem.currentPrice ?? '—'}</td>
                          <td style={{ padding: '5px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: 'rgba(34,197,94,0.9)', fontWeight: 600 }}>{viewingItem.requestedPrice ?? '—'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {/* Supplier request details */}
              {isSupplierRequests && (() => {
                const parts = (viewingItem.contact_info || '').split('||')
                const cp = parts[0] || null
                const em = parts[1] || null
                const cn = parts[2] || null
                return (
                  <>
                    {cp && <div className="admin-modal-field"><label>Contact Person</label><div className="admin-modal-select admin-modal-select--readonly">{cp}</div></div>}
                    {em && <div className="admin-modal-field"><label>Email</label><div className="admin-modal-select admin-modal-select--readonly">{em}</div></div>}
                    {cn && <div className="admin-modal-field"><label>Contact Number</label><div className="admin-modal-select admin-modal-select--readonly">{cn}</div></div>}
                    {viewingItem.address && <div className="admin-modal-field"><label>Address</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.address}</div></div>}
                  </>
                )
              })()}
              {(viewingItem.reason || viewingItem.notes) && (
                <div className="admin-modal-field"><label>Reason / Notes</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.reason ?? viewingItem.notes ?? '—'}</div></div>
              )}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setViewingItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
