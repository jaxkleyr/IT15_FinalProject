/* ============================================================
   FILE: SupplierManagement.jsx
   PURPOSE: Owner interface for managing supplier records and
            viewing supplier-related purchase history, including
            CRUD, archiving, filters, and purchase order drill‑downs.
   ============================================================ */

// Core React hooks for local state, side‑effects, and DOM refs
import { useState, useEffect, useRef } from 'react'
// Router hook used to switch between supplier list and purchase history
import { useLocation } from 'react-router-dom'
// Icons for toolbar actions, table actions, and modals
import {
  Search, Filter, RefreshCcw, FileDown, Plus, Edit3, Archive, X, Loader2,
  Save, ArrowLeft, FileSearch, CheckCircle2, XCircle,
} from 'lucide-react'
// Shared admin UI components
import { Card, Badge, IconButton, SectionHeader } from '../admin/AdminComponents'
// Date range picker for table filtering
import { DateRangePicker } from '../admin/DateRangePicker'
// Pagination hook and bar
import { usePagination, PaginationBar } from '../admin/Pagination'
// Owner API for suppliers and purchase orders
import { ownerApiService } from '../../services/ownerApiService'
import { activityLogger } from '../../services/activityLogger'
import { exportTableToPdf } from '../../utils/exportPdf'
// Base admin/owner styles
import '../admin/admin-ui.css'
import { toLocalDateString } from '../../utils/dateUtils'

// Constant: number of rows per page in supplier and purchase tables
const TABLE_PAGE_SIZE = 10

function mapSupplierToRow(s) {
  const status = (s.status || 'active').toLowerCase()
  const statusDisplay = status === 'active' ? 'Active' : status === 'archived' ? 'Archived' : 'Inactive'
  return {
    id: String(s.supplierId),
    name: s.supplierName,
    contactPerson: s.contactPerson || '—',
    email: s.email || '—',
    contactNumber: s.contactNumber || '—',
    address: s.address || '—',
    status: statusDisplay,
    created: s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
  }
}

function mapPurchaseOrderToRow(po) {
  return {
    id: String(po.purchaseOrderId),
    name: po.poNumber || po.id,
    supplier: po.supplierName,
    items: po.itemsCount ?? 0,
    totalAmount: typeof po.totalAmount === 'number' ? `₱${po.totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : String(po.totalAmount ?? '—'),
    status: (po.status || 'pending').charAt(0).toUpperCase() + (po.status || '').slice(1).toLowerCase(),
    date: po.createdAt ? new Date(po.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
    receivedDate: po.receivedAt ? new Date(po.receivedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
  }
}

// Main component: manages supplier master records and related
// purchase history views with filters, CRUD, archiving, and drill‑downs.
export function SupplierManagement() {
  const { pathname } = useLocation()
  const path = pathname.replace(/^\/owner\/suppliers\/?/, '').replace(/\/$/, '') || 'list'
  const isList = path === 'list'
  const isPurchaseHistory = path === 'purchase-history'

  const [suppliersData, setSuppliersData] = useState([])
  const [purchaseHistoryData, setPurchaseHistoryData] = useState([])
  const [loading, setLoading] = useState(true)

  // Table filters, search, and date range state
  const [showArchived, setShowArchived] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), 0, 1), end: now } }
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultRange())

  // Modal and form states for supplier CRUD and purchase detail view
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)
  const [form, setForm] = useState({ name: '', contactPerson: '', email: '', contactNumber: '', address: '', status: 'Active' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [viewType, setViewType] = useState(null) // 'supplier' | 'po'
  const [toastMessage, setToastMessage] = useState('')
  const [toastIsError, setToastIsError] = useState(false)
  const [toastExiting, setToastExiting] = useState(false)

  // Fetch suppliers and purchase orders from API
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const doFetch = async () => {
      try {
        const [supRes, poRes] = await Promise.all([
          ownerApiService.getSuppliers(),
          ownerApiService.getPurchaseOrders(),
        ])
        if (!cancelled) {
          setSuppliersData((supRes.ok && Array.isArray(supRes.data)) ? supRes.data.map(mapSupplierToRow) : [])
          setPurchaseHistoryData((poRes.ok && Array.isArray(poRes.data)) ? poRes.data.map(mapPurchaseOrderToRow) : [])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    doFetch()
    return () => { cancelled = true }
  }, [])

  // Reset filters whenever switching back to the Supplier list tab
  useEffect(() => { setShowArchived(false); setSearchQuery(''); setStatusFilter('All'); setAppliedDateFrom(''); setAppliedDateTo('') }, [isList])

  // Close the status filter dropdown when clicking outside its wrapper
  useEffect(() => { if (!filterOpen) return; const h = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false) }; document.addEventListener('click', h); return () => document.removeEventListener('click', h) }, [filterOpen])
  // Auto-hide the toast with a short exit animation
  useEffect(() => { if (!toastMessage) return; const t1 = setTimeout(() => setToastExiting(true), 4500); const t2 = setTimeout(() => { setToastMessage(''); setToastExiting(false) }, 5000); return () => { clearTimeout(t1); clearTimeout(t2) } }, [toastMessage])

  const rawData = isList ? suppliersData : purchaseHistoryData
  // Derived dataset after applying archive, status, search, and date filters
  const filteredData = (() => {
    let d = [...rawData]
    if (statusFilter !== 'All') d = d.filter((i) => i.status === statusFilter)
    else if (isList && showArchived) d = d.filter((i) => i.status === 'Archived')
    else if (isList) d = d.filter((i) => i.status !== 'Archived')
    if (searchQuery.trim()) { const q = searchQuery.toLowerCase(); d = d.filter((i) => Object.values(i).some((v) => typeof v === 'string' && v.toLowerCase().includes(q))) }
    if (appliedDateFrom || appliedDateTo) {
      d = d.filter((i) => {
        const dateStr = i.created || i.date
        if (!dateStr) return true
        const itemDate = new Date(dateStr)
        if (isNaN(itemDate.getTime())) return true
        const ds = toLocalDateString(itemDate)
        if (appliedDateFrom && ds < appliedDateFrom) return false
        if (appliedDateTo && ds > appliedDateTo) return false
        return true
      })
    }
    return d
  })()

  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(filteredData.length)
  // Reset pagination to first page whenever filtered dataset size changes
  useEffect(() => { setPage(1) }, [filteredData.length, setPage])
  const pageData = filteredData.length <= TABLE_PAGE_SIZE ? filteredData : slice(filteredData)

  // Column headers differ between supplier list and purchase history
  const columns = isList
    ? ['Supplier', 'Address', 'Contact Person', 'Email', 'Contact Number', 'Status']
    : ['PO Number', 'Supplier', 'Status', 'Total Amount']

  const statusOptions = isList ? ['All', 'Active', 'Inactive'] : ['All', 'Completed', 'Pending', 'Cancelled']

  // Blur the background table when any modal is active
  const showBlur = createOpen || editOpen || Boolean(archiveTarget) || Boolean(viewingItem)

  // Reset the date range and associated filters to defaults
  const resetTableDate = () => { const def = getDefaultRange(); setTableDateRange(def); setAppliedDateFrom(''); setAppliedDateTo(''); setStatusFilter('All'); setSearchQuery('') }

  // Open create supplier dialog with a fresh form model
  const openCreate = () => { setForm({ name: '', contactPerson: '', email: '', contactNumber: '', address: '', status: 'Active' }); setCreateOpen(true) }
  const closeCreate = () => { if (!isSubmitting) setCreateOpen(false) }
  // Open edit supplier dialog prefilled from the selected supplier
  const openEdit = (item) => { setForm({ name: item.name, contactPerson: item.contactPerson, email: item.email, contactNumber: item.contactNumber, address: item.address, status: item.status }); setEditingItem(item); setEditOpen(true) }
  const closeEdit = () => { if (!isSubmitting) { setEditOpen(false); setEditingItem(null) } }

  const handleSubmitCreate = async () => {
    setIsSubmitting(true)
    try {
      const res = await ownerApiService.createSupplier({
        supplierName: form.name,
        contactPerson: form.contactPerson,
        email: form.email,
        contactNumber: form.contactNumber,
        address: form.address,
        status: form.status,
      })
      if (res.ok && res.data) {
        const data = res.data
        activityLogger.logCrud('create', 'Supplier', data.supplierId ?? data.supplier_id ?? data.id, form.name)
        setSuppliersData((p) => [...p, mapSupplierToRow(res.data)])
        setCreateOpen(false)
        setToastIsError(false)
        setToastMessage('Supplier created successfully.')
      } else { setToastIsError(true); setToastMessage(res.message || 'Failed to create supplier.') }
    } finally { setIsSubmitting(false) }
  }

  const handleSubmitEdit = async () => {
    if (!editingItem) return
    setIsSubmitting(true)
    try {
      const res = await ownerApiService.updateSupplier(editingItem.id, {
        supplierName: form.name,
        contactPerson: form.contactPerson,
        email: form.email,
        contactNumber: form.contactNumber,
        address: form.address,
        status: form.status,
      })
      if (res.ok && res.data) {
        activityLogger.logCrud('update', 'Supplier', editingItem.id, form.name)
        setSuppliersData((prev) => prev.map((a) => a.id === editingItem.id ? mapSupplierToRow(res.data) : a))
        setEditOpen(false); setEditingItem(null)
        setToastIsError(false)
        setToastMessage('Supplier updated successfully.')
      } else { setToastIsError(true); setToastMessage(res.message || 'Failed to update supplier.') }
    } finally { setIsSubmitting(false) }
  }

  const confirmArchive = async () => {
    if (!archiveTarget) return
    setArchiveLoading(true)
    try {
      const newStatus = showArchived ? 'active' : 'archived'
      const res = await ownerApiService.setSupplierStatus(archiveTarget.id, newStatus)
      if (res.ok) {
        const displayStatus = showArchived ? 'Active' : 'Archived'
        setSuppliersData((prev) => prev.map((a) => a.id === archiveTarget.id ? { ...a, status: displayStatus } : a))
        setArchiveTarget(null)
        setToastIsError(false)
        setToastMessage(showArchived ? 'Supplier restored.' : 'Supplier archived.')
      } else { setToastIsError(true); setToastMessage(res.message || 'Failed to update status.') }
    } finally { setArchiveLoading(false) }
  }

  // Main supplier management and purchase history layout
  return (
    <div className="admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay">
      {/* Global toast for supplier CRUD/archive feedback */}
      {toastMessage && (
        <div className={`admin-toast ${toastIsError ? 'admin-toast--error' : 'admin-toast--success'} ${toastExiting ? 'admin-toast--exiting' : ''}`} role="status">
          <div className="admin-toast__content">
            {toastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
      <div className={showBlur ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        {/* Header with context‑aware title and actions for Supplier vs Purchase History */}
        <SectionHeader
          title={isList ? 'Suppliers' : 'Purchase History'}
          subtitle={isList ? 'Manage supplier profiles, contacts, and status.' : 'View all completed and pending purchase transactions.'}
          actions={
            <>
              {isList && (
                <>
                  <button type="button" onClick={() => setShowArchived(!showArchived)} className={`admin-btn ${showArchived ? 'admin-btn-back' : 'admin-btn-archived-view'}`}>
                    {showArchived ? <ArrowLeft size={16} /> : <Archive size={16} />}
                    {showArchived ? 'Back' : 'View Archived'}
                  </button>
                  <button type="button" className="admin-btn admin-btn-primary" onClick={openCreate}>
                    <Plus size={16} /> Add Supplier
                  </button>
                </>
              )}
            </>
          }
        />
        {/* Main supplier or purchase history table */}
        <Card className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="admin-search-row">
              <div className="admin-toolbar-left">
                {/* Free‑text search across suppliers or purchase orders */}
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input type="text" placeholder="Search..." className="admin-input admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                  {searchQuery.trim() !== '' && (<button type="button" className="admin-search-clear" onClick={() => setSearchQuery('')}><X size={16} /></button>)}
                </div>
                {/* Date range, reset button, and status filter dropdown */}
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
                          {statusOptions.map((opt) => (<button key={opt} type="button" className={statusFilter === opt ? 'active' : ''} onClick={() => { setStatusFilter(opt); setFilterOpen(false) }}>{opt}</button>))}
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
                      const cols = isList ? ['Supplier', 'Address', 'Contact Person', 'Email', 'Contact Number', 'Status'] : ['PO Number', 'Supplier', 'Status', 'Total Amount']
                      const rows = filteredData.map((item) => isList
                        ? [item.name || item.id, item.address || '—', item.contactPerson || '—', item.email || '—', item.contactNumber || '—', item.status]
                        : [item.id, item.supplier || '—', item.status, item.totalAmount || '—'])
                      await exportTableToPdf({ title: isList ? 'Supplier Directory' : 'Purchase History', subtitle: `Exported ${new Date().toLocaleString()} • ${filteredData.length} record(s)`, columns: cols, rows, filename: isList ? 'owner-suppliers.pdf' : 'owner-purchase-history.pdf' })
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
                        <div className="admin-table-avatar">{(item.name || item.id || 'S').charAt(0)}</div>
                        <div><div className="admin-table-name">{isList ? item.name : item.id}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div>
                      </div>
                    </td>
                    {isList ? (
                      <>
                        <td><span className="admin-table-cell" style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.65)' }}>{item.address}</span></td>
                        <td><span className="admin-table-cell">{item.contactPerson}</span></td>
                        <td><span className="admin-table-cell" style={{ fontSize: '0.82rem' }}>{item.email}</span></td>
                        <td><span className="admin-table-cell">{item.contactNumber}</span></td>
                        <td><Badge status={item.status} /></td>
                      </>
                    ) : (
                      <>
                        <td><span className="admin-table-cell">{item.supplier || '—'}</span></td>
                        <td><Badge status={item.status} /></td>
                        <td><span className="admin-table-cell">{item.totalAmount || '—'}</span></td>
                      </>
                    )}
                    <td>
                      {isList ? (
                        showArchived ? (
                          <div className="admin-table-actions"><IconButton icon={RefreshCcw} title="Retrieve" onClick={() => setArchiveTarget(item)} className="admin-btn-archive" /></div>
                        ) : (
                          <div className="admin-table-actions">
                            <IconButton icon={FileSearch} title="View" onClick={() => { setViewingItem(item); setViewType('supplier') }} className="admin-btn-view" />
                            <IconButton icon={Edit3} title="Edit" onClick={() => openEdit(item)} className="admin-btn-edit" />
                            <IconButton icon={Archive} title="Archive" onClick={() => setArchiveTarget(item)} className="admin-btn-archive" />
                          </div>
                        )
                      ) : (
                        <div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => { setViewingItem(item); setViewType('po') }} className="admin-btn-view" /></div>
                      )}
                    </td>
                  </tr>
                )) : (<tr><td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>)}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        </Card>
      </div>

      {/* ======================= Create Supplier Modal ======================= */}
      {createOpen && (
        <div className="admin-modal-backdrop" onClick={closeCreate}>
          <div className="admin-modal-dialog admin-modal-dialog--create-admin" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">Add Supplier</h3><button type="button" className="admin-modal-close" onClick={closeCreate}><X size={20} /></button></div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Supplier Name</label><input type="text" className="admin-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Contact Person</label><input type="text" className="admin-input" value={form.contactPerson} onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))} /></div>
                <div className="admin-modal-field"><label>Email</label><input type="email" className="admin-input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Contact Number</label><input type="text" className="admin-input" value={form.contactNumber} onChange={(e) => setForm((f) => ({ ...f, contactNumber: e.target.value }))} /></div>
                <div className="admin-modal-field">
                  <label>Status</label>
                  <select className="admin-input admin-modal-select" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                    <option value="Active">Active</option><option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="admin-modal-field"><label>Address</label><input type="text" className="admin-input" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={closeCreate} disabled={isSubmitting}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSubmitCreate} disabled={isSubmitting}>
                {isSubmitting ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Creating...</>) : (<><Save size={16} /> Add Supplier</>)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================== Edit Supplier Modal ======================== */}
      {editOpen && editingItem && (
        <div className="admin-modal-backdrop" onClick={closeEdit}>
          <div className="admin-modal-dialog admin-modal-dialog--create-admin" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">Edit Supplier</h3><button type="button" className="admin-modal-close" onClick={closeEdit}><X size={20} /></button></div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Supplier Name</label><input type="text" className="admin-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Contact Person</label><input type="text" className="admin-input" value={form.contactPerson} onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))} /></div>
                <div className="admin-modal-field"><label>Email</label><input type="email" className="admin-input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Contact Number</label><input type="text" className="admin-input" value={form.contactNumber} onChange={(e) => setForm((f) => ({ ...f, contactNumber: e.target.value }))} /></div>
                <div className="admin-modal-field"><label>Status</label><select className="admin-input admin-modal-select" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}><option value="Active">Active</option><option value="Inactive">Inactive</option></select></div>
              </div>
              <div className="admin-modal-field"><label>Address</label><input type="text" className="admin-input" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={closeEdit} disabled={isSubmitting}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSubmitEdit} disabled={isSubmitting}>
                {isSubmitting ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Saving...</>) : (<><Save size={16} /> Save Changes</>)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================== Archive / Restore Confirm Modal ================= */}
      {archiveTarget && (
        <div className="admin-modal-backdrop" onClick={() => !archiveLoading && setArchiveTarget(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">{showArchived ? 'Restore' : 'Archive'} Supplier?</h3><button type="button" className="admin-modal-close" onClick={() => setArchiveTarget(null)}><X size={20} /></button></div>
            <div className="admin-modal-body"><p style={{ color: 'rgba(255,255,255,0.7)', margin: 0 }}>{showArchived ? `Restore "${archiveTarget.name}"?` : `Archive "${archiveTarget.name}"?`}</p></div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setArchiveTarget(null)} disabled={archiveLoading}>Cancel</button>
              <button type="button" className={`admin-btn ${showArchived ? 'admin-btn-primary' : 'admin-btn-danger'}`} onClick={confirmArchive} disabled={archiveLoading}>
                {archiveLoading ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Processing...</>) : (showArchived ? 'Restore' : 'Archive')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== View Supplier Modal ===================== */}
      {viewingItem && viewType === 'supplier' && (
        <div className="admin-modal-backdrop" onClick={() => { setViewingItem(null); setViewType(null) }}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">View Supplier</h3>
              <button type="button" className="admin-modal-close" onClick={() => { setViewingItem(null); setViewType(null) }}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Supplier Name</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.name}</div></div>
              <div className="admin-modal-field"><label>ID</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.id}</div></div>
              <div className="admin-modal-field"><label>Address</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.address || '—'}</div></div>
              <div className="admin-modal-field"><label>Contact Person</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.contactPerson || '—'}</div></div>
              <div className="admin-modal-field"><label>Email</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.email || '—'}</div></div>
              <div className="admin-modal-field"><label>Contact Number</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.contactNumber || '—'}</div></div>
              <div className="admin-modal-field"><label>Status</label><div className="admin-modal-select admin-modal-select--readonly"><Badge status={viewingItem.status} /></div></div>
              <div className="admin-modal-field"><label>Date created</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.created || '—'}</div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { setViewingItem(null); setViewType(null) }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== View Purchase Order Modal ===================== */}
      {viewingItem && viewType === 'po' && (
        <div className="admin-modal-backdrop" onClick={() => { setViewingItem(null); setViewType(null) }}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">Purchase Order Details</h3><button type="button" className="admin-modal-close" onClick={() => { setViewingItem(null); setViewType(null) }}><X size={20} /></button></div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>PO Number</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.id}</div></div>
              <div className="admin-modal-field"><label>Supplier</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.supplier || '—'}</div></div>
              <div className="admin-modal-field"><label>Items</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.items ?? '—'}</div></div>
              <div className="admin-modal-field"><label>Total Amount</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.totalAmount || '—'}</div></div>
              <div className="admin-modal-field"><label>Status</label><div className="admin-modal-select admin-modal-select--readonly"><Badge status={viewingItem.status} /></div></div>
              <div className="admin-modal-field"><label>Order Date</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.date || '—'}</div></div>
              <div className="admin-modal-field"><label>Received Date</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.receivedDate || '—'}</div></div>
            </div>
            <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-primary" onClick={() => { setViewingItem(null); setViewType(null) }}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
