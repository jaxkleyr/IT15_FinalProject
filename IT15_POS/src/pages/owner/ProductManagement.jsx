/* ============================================================
   FILE: ProductManagement.jsx
   PURPOSE: Owner-facing management of product categories and brands,
            including creation, editing, archiving, filtering, and
            date/search based reporting for these groupings.
   ============================================================ */

// Core React hooks for local state, side effects, and DOM refs
import { useState, useEffect, useRef } from 'react'
// Router hook to determine which product sub‑section is active
import { useLocation } from 'react-router-dom'
// Icon set used in toolbars, actions, and modals
import {
  Search, Filter, RefreshCcw, FileDown, Plus, Edit3, Archive, X, Loader2,
  Save, ArrowLeft, FileSearch, CheckCircle2, XCircle,
} from 'lucide-react'
// Shared admin UI elements
import { Card, Badge, IconButton, SectionHeader } from '../admin/AdminComponents'
// Shared date range picker for table filtering
import { DateRangePicker } from '../admin/DateRangePicker'
// Pagination logic and UI controls
import { usePagination, PaginationBar } from '../admin/Pagination'
// Owner API for categories and brands
import { ownerApiService } from '../../services/ownerApiService'
import { activityLogger } from '../../services/activityLogger'
import { exportTableToPdf } from '../../utils/exportPdf'
// Base admin/owner layout and component styles
import '../admin/admin-ui.css'
import { toLocalDateString } from '../../utils/dateUtils'

// Constant: max records per page in the category/brand table
const TABLE_PAGE_SIZE = 10

function mapCategoryToRow(c) {
  const status = (c.status || 'active').toLowerCase()
  const statusDisplay = status === 'active' ? 'Active' : status === 'archived' ? 'Archived' : 'Inactive'
  return {
    id: String(c.categoryId),
    name: c.categoryName,
    description: c.description || '',
    productCount: c.productCount ?? 0,
    status: statusDisplay,
    created: c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
  }
}

function mapBrandToRow(b) {
  const status = (b.status || 'active').toLowerCase()
  const statusDisplay = status === 'active' ? 'Active' : status === 'archived' ? 'Archived' : 'Inactive'
  return {
    id: String(b.brandId),
    name: b.brandName,
    category: b.categoryName || '—',
    supplier: b.supplierName || '—',
    productCount: b.productCount ?? 0,
    status: statusDisplay,
    created: b.createdAt ? new Date(b.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
  }
}

// Main component: manages Category vs Brand views, CRUD operations,
// archiving, search/filtering, and date-based reporting.
export function ProductManagement() {
  const { pathname } = useLocation()
  const path = pathname.replace(/^\/owner\/products\/?/, '').replace(/\/$/, '') || 'categories'
  const isCategories = path === 'categories'
  const typeLabel = isCategories ? 'Category' : 'Brand'

  // Data from API
  const [categoriesData, setCategoriesData] = useState([])
  const [brandsData, setBrandsData] = useState([])
  const [loading, setLoading] = useState(true)

  // Table-level filter and query state
  const [showArchived, setShowArchived] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), 0, 1), end: now } }
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultRange())

  // Modal and form states for create/edit/archive operations
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [form, setForm] = useState({ name: '', description: '', category: '', supplier: '', status: 'Active' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [viewingItem, setViewingItem] = useState(null)
  const [toastMessage, setToastMessage] = useState('')
  const [toastIsError, setToastIsError] = useState(false)
  const [toastExiting, setToastExiting] = useState(false)

  // Fetch categories and brands from API
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const doFetch = async () => {
      try {
        const [catRes, brandRes] = await Promise.all([
          ownerApiService.getCategories(),
          ownerApiService.getBrands(),
        ])
        if (!cancelled) {
          setCategoriesData((catRes.ok && Array.isArray(catRes.data)) ? catRes.data.map(mapCategoryToRow) : [])
          setBrandsData((brandRes.ok && Array.isArray(brandRes.data)) ? brandRes.data.map(mapBrandToRow) : [])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    doFetch()
    return () => { cancelled = true }
  }, [])

  // When switching between Category and Brand views, reset filters
  useEffect(() => { setShowArchived(false); setSearchQuery(''); setStatusFilter('All'); setAppliedDateFrom(''); setAppliedDateTo('') }, [isCategories])

  // Close the status filter dropdown when the user clicks outside
  useEffect(() => {
    if (!filterOpen) return
    const handleClick = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false) }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [filterOpen])

  // Auto-hide toast banners with an exit animation after a short delay
  useEffect(() => {
    if (!toastMessage) return
    const t1 = setTimeout(() => setToastExiting(true), 4500)
    const t2 = setTimeout(() => { setToastMessage(''); setToastExiting(false) }, 5000)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [toastMessage])

  const rawData = isCategories ? categoriesData : brandsData

  // Derived dataset after applying archive, status, search, and date filters
  const filteredData = (() => {
    let d = [...rawData]
    if (statusFilter !== 'All') d = d.filter((i) => i.status === statusFilter)
    else if (showArchived) d = d.filter((i) => i.status === 'Archived')
    else d = d.filter((i) => i.status !== 'Archived')
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      d = d.filter((i) => Object.values(i).some((v) => typeof v === 'string' && v.toLowerCase().includes(q)))
    }
    if (appliedDateFrom || appliedDateTo) {
      d = d.filter((i) => {
        if (!i.created) return true
        const parsed = new Date(i.created)
        if (isNaN(parsed.getTime())) return true
        const ds = toLocalDateString(parsed)
        if (appliedDateFrom && ds < appliedDateFrom) return false
        if (appliedDateTo && ds > appliedDateTo) return false
        return true
      })
    }
    return d
  })()

  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(filteredData.length)
  // Reset pagination to the first page whenever the filtered size changes
  useEffect(() => { setPage(1) }, [filteredData.length, setPage])
  const pageData = filteredData.length <= TABLE_PAGE_SIZE ? filteredData : slice(filteredData)

  // Column headers differ slightly between Category vs Brand views
  const columns = isCategories
    ? ['Category', 'Description', 'Status', 'Products', 'Date created']
    : ['Brand', 'Status', 'Products', 'Date created']

  // When any modal is open, blur the underlying module content
  const showBlur = createOpen || editOpen || Boolean(archiveTarget) || viewOpen

  // Reset the date range and related filters back to defaults
  const resetTableDate = () => { const def = getDefaultRange(); setTableDateRange(def); setAppliedDateFrom(''); setAppliedDateTo(''); setStatusFilter('All'); setSearchQuery('') }

  // Open the create modal, pre‑seeding brand category when relevant
  const openCreate = () => { setForm({ name: '', description: '', category: isCategories ? '' : (categoriesData[0]?.name || ''), supplier: '', status: 'Active' }); setCreateOpen(true) }
  const closeCreate = () => { if (!isSubmitting) setCreateOpen(false) }

  // Open the edit modal for a specific item, cloning its fields into the form
  const openEdit = (item) => { setForm({ name: item.name, description: item.description || '', category: item.category || '', supplier: item.supplier || '', status: item.status }); setEditingItem(item); setEditOpen(true) }
  const closeEdit = () => { if (!isSubmitting) { setEditOpen(false); setEditingItem(null) } }

  // Create category or brand via API
  const handleSubmitCreate = async () => {
    setIsSubmitting(true)
    try {
      if (isCategories) {
        const res = await ownerApiService.createCategory({ categoryName: form.name, description: form.description, status: form.status })
        if (res.ok && res.data) {
          const data = res.data
          activityLogger.logCrud('create', 'Category', data.categoryId ?? data.category_id ?? data.id, form.name)
          setCategoriesData((p) => [...p, mapCategoryToRow(res.data)])
          setCreateOpen(false)
          setToastMessage('Category created successfully.')
        } else setToastMessage(res.message || 'Failed to create category.')
      } else {
        const res = await ownerApiService.createBrand({ brandName: form.name, status: form.status })
        if (res.ok && res.data) {
          const data = res.data
          activityLogger.logCrud('create', 'Brand', data.brandId ?? data.brand_id ?? data.id, form.name)
          setBrandsData((p) => [...p, mapBrandToRow(res.data)])
          setCreateOpen(false)
          setToastIsError(false)
          setToastMessage('Brand created successfully.')
        } else { setToastIsError(true); setToastMessage(res.message || 'Failed to create brand.') }
      }
    } finally { setIsSubmitting(false) }
  }

  // Update category or brand via API
  const handleSubmitEdit = async () => {
    if (!editingItem) return
    setIsSubmitting(true)
    try {
      if (isCategories) {
        const res = await ownerApiService.updateCategory(editingItem.id, { categoryName: form.name, description: form.description, status: form.status })
        if (res.ok && res.data) {
          activityLogger.logCrud('update', 'Category', editingItem.id, form.name)
          setCategoriesData((p) => p.map((a) => a.id === editingItem.id ? mapCategoryToRow(res.data) : a))
          setEditOpen(false); setEditingItem(null)
          setToastIsError(false)
          setToastMessage('Category updated successfully.')
        } else { setToastIsError(true); setToastMessage(res.message || 'Failed to update category.') }
      } else {
        const res = await ownerApiService.updateBrand(editingItem.id, { brandName: form.name, status: form.status })
        if (res.ok && res.data) {
          activityLogger.logCrud('update', 'Brand', editingItem.id, form.name)
          setBrandsData((p) => p.map((a) => a.id === editingItem.id ? mapBrandToRow(res.data) : a))
          setEditOpen(false); setEditingItem(null)
          setToastIsError(false)
          setToastMessage('Brand updated successfully.')
        } else { setToastIsError(true); setToastMessage(res.message || 'Failed to update brand.') }
      }
    } finally { setIsSubmitting(false) }
  }

  // Archive or restore category/brand via API
  const confirmArchive = async () => {
    if (!archiveTarget) return
    setArchiveLoading(true)
    try {
      const newStatus = showArchived ? 'active' : 'archived'
      const res = isCategories
        ? await ownerApiService.setCategoryStatus(archiveTarget.id, newStatus)
        : await ownerApiService.setBrandStatus(archiveTarget.id, newStatus)
      if (res.ok) {
        const displayStatus = showArchived ? 'Active' : 'Archived'
        const updater = (prev) => prev.map((a) => a.id === archiveTarget.id ? { ...a, status: displayStatus } : a)
        if (isCategories) setCategoriesData(updater)
        else setBrandsData(updater)
        setArchiveTarget(null)
        setToastIsError(false)
        setToastMessage(showArchived ? `${typeLabel} restored.` : `${typeLabel} archived.`)
      } else { setToastIsError(true); setToastMessage(res.message || 'Failed to update status.') }
    } finally { setArchiveLoading(false) }
  }

  // Main product management layout: header, table, and modals
  return (
    <div className="admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay">
      {/* Global toast for create/update/archive feedback */}
      {toastMessage && (
        <div className={`admin-toast ${toastIsError ? 'admin-toast--error' : 'admin-toast--success'} ${toastExiting ? 'admin-toast--exiting' : ''}`} role="status">
          <div className="admin-toast__content">
            {toastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
      <div className={showBlur ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        {/* Header describing whether we are managing Categories or Brands */}
        <SectionHeader
          title={isCategories ? 'Product Categories' : 'Product Brands'}
          subtitle={isCategories ? 'Organize products into categories for reporting and navigation.' : 'Manage brand classifications for products.'}
          actions={
            <>
              <button type="button" onClick={() => setShowArchived(!showArchived)} className={`admin-btn ${showArchived ? 'admin-btn-back' : 'admin-btn-archived-view'}`}>
                {showArchived ? <ArrowLeft size={16} /> : <Archive size={16} />}
                {showArchived ? 'Back' : 'View Archived'}
              </button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={openCreate}>
                <Plus size={16} /> Create {typeLabel}
              </button>
            </>
          }
        />
        {/* Category/Brand listing with filters, search, and export */}
        <Card className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="admin-search-row">
              <div className="admin-toolbar-left">
                {/* Search by any text field in the dataset */}
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input type="text" placeholder="Search..." className="admin-input admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                  {searchQuery.trim() !== '' && (<button type="button" className="admin-search-clear" onClick={() => setSearchQuery('')} title="Clear search"><X size={16} /></button>)}
                </div>
                {/* Date range filter, reset, and status dropdown */}
                <div className="admin-date-filters admin-date-filters--drp">
                  <label className="admin-toolbar-status-label">Date range</label>
                  <div className="admin-drp-and-reset">
                    <DateRangePicker value={tableDateRange} onChange={(range) => { setTableDateRange(range); setAppliedDateFrom(range.start ? toLocalDateString(range.start) : ''); setAppliedDateTo(range.end ? toLocalDateString(range.end) : '') }} onApply={() => {}} placeholder="Select date range" />
                    <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetTableDate} title="Reset"><RefreshCcw size={18} /></button>
                    <div className="admin-toolbar-filter-dropdown-wrap" ref={filterRef}>
                      <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only" onClick={() => setFilterOpen((o) => !o)} title="Filter"><Filter size={18} /></button>
                      {filterOpen && (
                        <div className="admin-toolbar-filter-dropdown">
                          <div className="admin-toolbar-filter-dropdown-label">Status</div>
                          {['All', 'Active', 'Inactive'].map((opt) => (<button key={opt} type="button" className={statusFilter === opt ? 'active' : ''} onClick={() => { setStatusFilter(opt); setFilterOpen(false) }}>{opt}</button>))}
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
                      const cols = isCategories ? ['Category', 'Description', 'Status', 'Products', 'Date created'] : ['Brand', 'Status', 'Products', 'Date created']
                      const rows = filteredData.map((item) =>
                        isCategories
                          ? [item.name, (item.description || '—').slice(0, 50), item.status, String(item.productCount ?? 0), item.created || '—']
                          : [item.name, item.status, String(item.productCount ?? 0), item.created || '—']
                      )
                      await exportTableToPdf({
                        title: isCategories ? 'Product Categories' : 'Product Brands',
                        subtitle: `Exported ${new Date().toLocaleString()} • ${filteredData.length} record(s)`,
                        columns: cols,
                        rows,
                        filename: isCategories ? 'owner-categories.pdf' : 'owner-brands.pdf',
                      })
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
                        <div className="admin-table-avatar">{item.name.charAt(0)}</div>
                        <div><div className="admin-table-name">{item.name}</div><div className="admin-table-muted">#{(page - 1) * 10 + idx + 1}</div></div>
                      </div>
                    </td>
                    {isCategories && <td><span className="admin-table-cell">{item.description || '—'}</span></td>}
                    <td><Badge status={item.status} /></td>
                    <td><span className="admin-table-cell">{item.productCount ?? 0}</span></td>
                    <td><span className="admin-table-cell">{item.created || '—'}</span></td>
                    <td>
                      {showArchived ? (
                        <div className="admin-table-actions"><IconButton icon={RefreshCcw} title="Retrieve" onClick={() => setArchiveTarget(item)} className="admin-btn-archive" /></div>
                      ) : (
                        <div className="admin-table-actions">
                          <IconButton icon={FileSearch} title="View" onClick={() => { setViewingItem(item); setViewOpen(true) }} className="admin-btn-view" />
                          <IconButton icon={Edit3} title="Edit" onClick={() => openEdit(item)} className="admin-btn-edit" />
                          <IconButton icon={Archive} title="Archive" onClick={() => setArchiveTarget(item)} className="admin-btn-archive" />
                        </div>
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

      {/* ================= Create Category/Brand Modal ================= */}
      {createOpen && (
        <div className="admin-modal-backdrop" onClick={closeCreate}>
          <div className="admin-modal-dialog admin-modal-dialog--create-admin" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">Create {typeLabel}</h3><button type="button" className="admin-modal-close" onClick={closeCreate}><X size={20} /></button></div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>{typeLabel} Name</label><input type="text" className="admin-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
              {isCategories && (
                <div className="admin-modal-field"><label>Description</label><input type="text" className="admin-input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></div>
              )}
              <div className="admin-modal-field">
                <label>Status</label>
                <select className="admin-input admin-modal-select" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={closeCreate} disabled={isSubmitting}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSubmitCreate} disabled={isSubmitting}>
                {isSubmitting ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Creating...</>) : (<><Save size={16} /> Create {typeLabel}</>)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================== Edit Category/Brand Modal ================== */}
      {editOpen && editingItem && (
        <div className="admin-modal-backdrop" onClick={closeEdit}>
          <div className="admin-modal-dialog admin-modal-dialog--create-admin" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">Edit {typeLabel}</h3><button type="button" className="admin-modal-close" onClick={closeEdit}><X size={20} /></button></div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>{typeLabel} Name</label><input type="text" className="admin-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
              {isCategories && (
                <div className="admin-modal-field"><label>Description</label><input type="text" className="admin-input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></div>
              )}
              <div className="admin-modal-field">
                <label>Status</label>
                <select className="admin-input admin-modal-select" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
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

      {/* ================= Archive / Restore Confirm Modal ============= */}
      {archiveTarget && (
        <div className="admin-modal-backdrop" onClick={() => !archiveLoading && setArchiveTarget(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">{showArchived ? 'Restore' : 'Archive'} {typeLabel}?</h3><button type="button" className="admin-modal-close" onClick={() => setArchiveTarget(null)}><X size={20} /></button></div>
            <div className="admin-modal-body"><p style={{ color: 'rgba(255,255,255,0.7)', margin: 0 }}>{showArchived ? `Restore "${archiveTarget.name}"?` : `Archive "${archiveTarget.name}"? This will hide it from active lists.`}</p></div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setArchiveTarget(null)} disabled={archiveLoading}>Cancel</button>
              <button type="button" className={`admin-btn ${showArchived ? 'admin-btn-primary' : 'admin-btn-danger'}`} onClick={confirmArchive} disabled={archiveLoading}>
                {archiveLoading ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Processing...</>) : (showArchived ? 'Restore' : 'Archive')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= View Category/Brand Details Modal ============= */}
      {viewOpen && viewingItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewOpen(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">View {typeLabel}</h3>
              <button type="button" className="admin-modal-close" onClick={() => { setViewOpen(false); setViewingItem(null) }}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>{typeLabel} Name</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.name}</div></div>
              <div className="admin-modal-field"><label>ID</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.id}</div></div>
              {isCategories && (
                <div className="admin-modal-field"><label>Description</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.description || '—'}</div></div>
              )}

              <div className="admin-modal-field"><label>Status</label><div className="admin-modal-select admin-modal-select--readonly"><Badge status={viewingItem.status} /></div></div>
              <div className="admin-modal-field"><label>Products</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.productCount ?? 0}</div></div>
              <div className="admin-modal-field"><label>Date created</label><div className="admin-modal-select admin-modal-select--readonly">{viewingItem.created || '—'}</div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { setViewOpen(false); setViewingItem(null) }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
