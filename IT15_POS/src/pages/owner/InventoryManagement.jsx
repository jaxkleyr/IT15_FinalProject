/* ============================================================
   FILE: InventoryManagement.jsx
   PURPOSE: Owner's inventory management module with three sub-views:
            Stock Overview, Expiry Monitoring, and Waste Summary.
            Routes between views based on URL path segments.
   ============================================================ */

// React core hooks and router
import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// Lucide icons for toolbar and table actions
import {
  Search, Filter, RefreshCcw, FileDown, X, FileSearch, AlertTriangle, Package, Trash2,
} from 'lucide-react'

// Shared UI components
import { Card, Badge, IconButton, SectionHeader } from '../admin/AdminComponents'
import { DateRangePicker } from '../admin/DateRangePicker'
import { usePagination, PaginationBar } from '../admin/Pagination'
import { exportTableToPdf } from '../../utils/exportPdf'
import '../admin/admin-ui.css'

// Number of rows per page in the table
const TABLE_PAGE_SIZE = 10

// Mock data: Stock inventory items with SKU, pricing, and stock status
const STOCK_DATA = [
  { id: 'SKU-001', name: 'Paracetamol 500mg', category: 'Medicines', brand: 'Biogesic', quantity: 245, minStock: 50, unit: 'pcs', costPrice: '₱2.50', sellingPrice: '₱5.00', status: 'In Stock' },
  { id: 'SKU-002', name: 'Coca-Cola 330ml', category: 'Beverages', brand: 'Coca-Cola', quantity: 180, minStock: 100, unit: 'pcs', costPrice: '₱18.00', sellingPrice: '₱25.00', status: 'In Stock' },
  { id: 'SKU-003', name: 'Piattos Cheese 85g', category: 'Snacks', brand: 'Jack n Jill', quantity: 32, minStock: 40, unit: 'pcs', costPrice: '₱22.00', sellingPrice: '₱32.00', status: 'Low Stock' },
  { id: 'SKU-004', name: 'Safeguard Lemon 135g', category: 'Personal Care', brand: 'Safeguard', quantity: 95, minStock: 30, unit: 'pcs', costPrice: '₱28.00', sellingPrice: '₱42.00', status: 'In Stock' },
  { id: 'SKU-005', name: 'Alaska Evap 370ml', category: 'Dairy Products', brand: 'Alaska', quantity: 8, minStock: 20, unit: 'pcs', costPrice: '₱26.00', sellingPrice: '₱38.00', status: 'Low Stock' },
  { id: 'SKU-006', name: 'Neozep Forte', category: 'Medicines', brand: 'Neozep', quantity: 0, minStock: 25, unit: 'pcs', costPrice: '₱3.00', sellingPrice: '₱6.50', status: 'Out of Stock' },
  { id: 'SKU-007', name: 'Pampers Medium 28s', category: 'Baby Products', brand: 'Pampers', quantity: 56, minStock: 15, unit: 'packs', costPrice: '₱210.00', sellingPrice: '₱295.00', status: 'In Stock' },
  { id: 'SKU-008', name: 'Century Tuna Flakes 180g', category: 'Canned Goods', brand: 'Century Tuna', quantity: 12, minStock: 30, unit: 'pcs', costPrice: '₱32.00', sellingPrice: '₱45.00', status: 'Low Stock' },
  { id: 'SKU-009', name: 'Joy Lemon 250ml', category: 'Household Items', brand: 'Joy', quantity: 72, minStock: 20, unit: 'pcs', costPrice: '₱18.00', sellingPrice: '₱28.00', status: 'In Stock' },
  { id: 'SKU-010', name: 'Sprite 1.5L', category: 'Beverages', brand: 'Coca-Cola', quantity: 44, minStock: 50, unit: 'pcs', costPrice: '₱38.00', sellingPrice: '₱52.00', status: 'Low Stock' },
]

// Mock data: Products with expiry tracking (days left, status)
const EXPIRY_DATA = [
  { id: 'EXP-001', product: 'Biogesic 500mg (Batch A)', sku: 'SKU-001', category: 'Medicines', quantity: 50, expiryDate: 'Feb 15, 2024', daysLeft: 8, status: 'Near Expiry' },
  { id: 'EXP-002', product: 'Alaska Evap 370ml (Batch C)', sku: 'SKU-005', category: 'Dairy Products', quantity: 8, expiryDate: 'Feb 10, 2024', daysLeft: 3, status: 'Critical' },
  { id: 'EXP-003', product: 'Century Tuna 180g (Batch B)', sku: 'SKU-008', category: 'Canned Goods', quantity: 12, expiryDate: 'Mar 01, 2024', daysLeft: 22, status: 'Near Expiry' },
  { id: 'EXP-004', product: 'Neozep Forte (Batch A)', sku: 'SKU-006', category: 'Medicines', quantity: 25, expiryDate: 'Jan 30, 2024', daysLeft: -8, status: 'Expired' },
  { id: 'EXP-005', product: 'Coca-Cola 330ml (Batch D)', sku: 'SKU-002', category: 'Beverages', quantity: 30, expiryDate: 'Apr 20, 2024', daysLeft: 72, status: 'Good' },
]

// Mock data: Waste/disposal records for expired, damaged, or spilled items
const WASTE_DATA = [
  { id: 'WST-001', product: 'Neozep Forte (Batch A)', sku: 'SKU-006', reason: 'Expired', quantity: 25, unit: 'pcs', valueAt: '₱162.50', date: 'Feb 01, 2024', handledBy: 'Carlos Rivera' },
  { id: 'WST-002', product: 'Alaska Evap 370ml (Batch B)', sku: 'SKU-005', reason: 'Damaged', quantity: 5, unit: 'pcs', valueAt: '₱190.00', date: 'Jan 28, 2024', handledBy: 'Maria Santos' },
  { id: 'WST-003', product: 'Piattos Cheese 85g (Batch C)', sku: 'SKU-003', reason: 'Expired', quantity: 18, unit: 'pcs', valueAt: '₱576.00', date: 'Jan 25, 2024', handledBy: 'Carlos Rivera' },
  { id: 'WST-004', product: 'Safeguard Lemon 135g', sku: 'SKU-004', reason: 'Damaged', quantity: 3, unit: 'pcs', valueAt: '₱126.00', date: 'Jan 20, 2024', handledBy: 'James Lim' },
  { id: 'WST-005', product: 'Coca-Cola 330ml (Batch A)', sku: 'SKU-002', reason: 'Spillage', quantity: 6, unit: 'pcs', valueAt: '₱150.00', date: 'Jan 15, 2024', handledBy: 'Maria Santos' },
]

/* ----------------------------------------------------------
   COMPONENT: InventoryManagement
   PURPOSE: Renders one of three inventory sub-views (Stock, Expiry,
            Waste) depending on URL path. Provides search, date range
            filtering, status filtering, and a detail modal.
   ---------------------------------------------------------- */
export function InventoryManagement() {
  // Determine active sub-view from URL path
  const { pathname } = useLocation()
  const path = pathname.replace(/^\/owner\/inventory\/?/, '').replace(/\/$/, '') || 'stock'
  const isStock = path === 'stock'
  const isExpiry = path === 'expiry'
  const isWaste = path === 'waste'

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)

  // Date range filter state
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: now } }
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultRange())

  // Modal state: currently viewed item details
  const [viewingItem, setViewingItem] = useState(null)

  // Reset all filters when switching between sub-views
  useEffect(() => { setSearchQuery(''); setStatusFilter('All'); setAppliedDateFrom(''); setAppliedDateTo('') }, [path])

  // Close filter dropdown on outside click
  useEffect(() => { if (!filterOpen) return; const h = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false) }; document.addEventListener('click', h); return () => document.removeEventListener('click', h) }, [filterOpen])

  // Reset all filters and date range to defaults
  const resetTableDate = () => { const def = getDefaultRange(); setTableDateRange(def); setAppliedDateFrom(''); setAppliedDateTo(''); setStatusFilter('All'); setSearchQuery('') }

  // Select the correct dataset based on active sub-view
  const rawData = isStock ? STOCK_DATA : isExpiry ? EXPIRY_DATA : WASTE_DATA

  // Apply status, search, and date range filters to the raw data
  const filteredData = (() => {
    let d = [...rawData]
    if (statusFilter !== 'All') d = d.filter((i) => i.status === statusFilter || i.reason === statusFilter)
    if (searchQuery.trim()) { const q = searchQuery.toLowerCase(); d = d.filter((i) => Object.values(i).some((v) => typeof v === 'string' && v.toLowerCase().includes(q))) }
    if (appliedDateFrom || appliedDateTo) {
      d = d.filter((i) => {
        const dateField = i.date || i.expiryDate
        if (!dateField) return true
        const parsed = new Date(dateField)
        if (isNaN(parsed.getTime())) return true
        const ds = parsed.toISOString().slice(0, 10)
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

  // Dynamic column headers based on sub-view type
  const columns = isStock
    ? ['Product', 'Category', 'Status', 'Quantity']
    : isExpiry
      ? ['Product', 'Category', 'Status', 'Expiry Date']
      : ['Product', 'Reason', 'Quantity', 'Value Lost']

  // Filter dropdown options per sub-view type
  const statusOptions = isStock
    ? ['All', 'In Stock', 'Low Stock', 'Out of Stock']
    : isExpiry
      ? ['All', 'Good', 'Near Expiry', 'Critical', 'Expired']
      : ['All', 'Expired', 'Damaged', 'Spillage']

  const title = isStock ? 'Stock Overview' : isExpiry ? 'Expiry Overview' : 'Waste Summary'
  const subtitle = isStock
    ? 'Overall inventory quantities and valuation at a glance.'
    : isExpiry
      ? 'Products nearing or past expiration that require attention.'
      : 'Damaged, expired, or adjusted-out inventory and operational losses.'

  // Summary KPI stats computed from mock data per sub-view
  const stockStats = isStock ? [
    { label: 'Total Products', value: STOCK_DATA.length, color: 'admin-stat-icon--blue' },
    { label: 'In Stock', value: STOCK_DATA.filter((s) => s.status === 'In Stock').length, color: 'admin-stat-icon--emerald' },
    { label: 'Low Stock', value: STOCK_DATA.filter((s) => s.status === 'Low Stock').length, color: 'admin-stat-icon--amber' },
    { label: 'Out of Stock', value: STOCK_DATA.filter((s) => s.status === 'Out of Stock').length, color: 'admin-stat-icon--amber' },
  ] : isExpiry ? [
    { label: 'Total Tracked', value: EXPIRY_DATA.length, color: 'admin-stat-icon--blue' },
    { label: 'Good', value: EXPIRY_DATA.filter((s) => s.status === 'Good').length, color: 'admin-stat-icon--emerald' },
    { label: 'Near Expiry', value: EXPIRY_DATA.filter((s) => s.status === 'Near Expiry').length, color: 'admin-stat-icon--amber' },
    { label: 'Expired', value: EXPIRY_DATA.filter((s) => s.status === 'Expired' || s.status === 'Critical').length, color: 'admin-stat-icon--amber' },
  ] : [
    { label: 'Total Waste Items', value: WASTE_DATA.length, color: 'admin-stat-icon--blue' },
    { label: 'Expired', value: WASTE_DATA.filter((s) => s.reason === 'Expired').length, color: 'admin-stat-icon--amber' },
    { label: 'Damaged', value: WASTE_DATA.filter((s) => s.reason === 'Damaged').length, color: 'admin-stat-icon--amber' },
    { label: 'Total Loss', value: '₱1,204.50', color: 'admin-stat-icon--amber' },
  ]

  return (
    <div className="admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay">
      <div className={viewingItem ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        {/* Section header with dynamic title/subtitle */}
        <SectionHeader title={title} subtitle={subtitle} />

        {/* KPI summary stat cards */}
        <div className="admin-stats-grid" style={{ marginBottom: '24px' }}>
          {stockStats.map((stat, idx) => (
            <Card key={idx} className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">{stat.label}</p>
                <div className={`admin-stat-icon ${stat.color}`}>
                  {isStock ? <Package size={20} /> : isExpiry ? <AlertTriangle size={20} /> : <Trash2 size={20} />}
                </div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">{stat.value}</h3>
              </div>
            </Card>
          ))}
        </div>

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
                    <DateRangePicker value={tableDateRange} onChange={(range) => { setTableDateRange(range); setAppliedDateFrom(range.start ? range.start.toISOString().slice(0, 10) : ''); setAppliedDateTo(range.end ? range.end.toISOString().slice(0, 10) : '') }} onApply={() => {}} placeholder="Select date range" />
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
                      const rows = filteredData.map((item) => isStock ? [item.name || item.product, item.category || '—', item.status, String(item.quantity ?? '—')] : isExpiry ? [item.name || item.product, item.category || '—', item.status, item.expiryDate || '—'] : [item.name || item.product, (item.reason || '—').slice(0, 40), `${item.quantity ?? ''} ${item.unit || ''}`, item.valueAt || '—'])
                      await exportTableToPdf({ title: isStock ? 'Stock Overview' : isExpiry ? 'Expiry Monitoring' : 'Waste Report', subtitle: `Exported ${new Date().toLocaleString()} • ${filteredData.length} record(s)`, columns, rows, filename: isStock ? 'owner-inventory-stock.pdf' : isExpiry ? 'owner-inventory-expiry.pdf' : 'owner-inventory-waste.pdf' })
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
                {pageData.length > 0 ? pageData.map((item, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className="admin-table-user">
                        <div className="admin-table-avatar">{(item.name || item.product || 'P').charAt(0)}</div>
                        <div><div className="admin-table-name">{item.name || item.product}</div><div className="admin-table-muted">{item.id}</div></div>
                      </div>
                    </td>
                    <td><span className="admin-table-cell">{isWaste ? (item.reason || '—') : (item.category || '—')}</span></td>
                    <td>
                      {isWaste ? (<span className="admin-table-cell">{item.quantity} {item.unit}</span>) : (<Badge status={item.status === 'In Stock' || item.status === 'Good' ? 'Active' : item.status === 'Low Stock' || item.status === 'Near Expiry' ? 'Pending' : 'Inactive'} />)}
                    </td>
                    <td><span className="admin-table-cell">{isStock ? item.quantity : isExpiry ? item.expiryDate : item.valueAt}</span></td>
                    <td>
                      <div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => setViewingItem(item)} className="admin-btn-view" /></div>
                    </td>
                  </tr>
                )) : (<tr><td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>)}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        </Card>
      </div>

      {viewingItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewingItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">{isStock ? 'Stock Details' : isExpiry ? 'Expiry Details' : 'Waste Details'}</h3><button type="button" className="admin-modal-close" onClick={() => setViewingItem(null)}><X size={20} /></button></div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Product</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.name || viewingItem.product}</p></div>
              {isStock && (
                <>
                  <div className="admin-modal-field-row">
                    <div className="admin-modal-field"><label>Category</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.category}</p></div>
                    <div className="admin-modal-field"><label>Brand</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.brand}</p></div>
                  </div>
                  <div className="admin-modal-field-row">
                    <div className="admin-modal-field"><label>Quantity</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.quantity} {viewingItem.unit}</p></div>
                    <div className="admin-modal-field"><label>Min Stock Level</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.minStock}</p></div>
                  </div>
                  <div className="admin-modal-field-row">
                    <div className="admin-modal-field"><label>Cost Price</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.costPrice}</p></div>
                    <div className="admin-modal-field"><label>Selling Price</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.sellingPrice}</p></div>
                  </div>
                </>
              )}
              {isExpiry && (
                <>
                  <div className="admin-modal-field-row">
                    <div className="admin-modal-field"><label>Category</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.category}</p></div>
                    <div className="admin-modal-field"><label>Quantity</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.quantity}</p></div>
                  </div>
                  <div className="admin-modal-field-row">
                    <div className="admin-modal-field"><label>Expiry Date</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.expiryDate}</p></div>
                    <div className="admin-modal-field"><label>Days Left</label><p style={{ color: viewingItem.daysLeft < 0 ? 'rgba(239,68,68,0.9)' : viewingItem.daysLeft < 10 ? 'rgba(245,158,11,0.9)' : 'rgba(255,255,255,0.9)', margin: '4px 0 0', fontWeight: 700 }}>{viewingItem.daysLeft < 0 ? `${Math.abs(viewingItem.daysLeft)} days overdue` : `${viewingItem.daysLeft} days`}</p></div>
                  </div>
                </>
              )}
              {isWaste && (
                <>
                  <div className="admin-modal-field-row">
                    <div className="admin-modal-field"><label>Reason</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.reason}</p></div>
                    <div className="admin-modal-field"><label>Quantity</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.quantity} {viewingItem.unit}</p></div>
                  </div>
                  <div className="admin-modal-field-row">
                    <div className="admin-modal-field"><label>Value Lost</label><p style={{ color: 'rgba(239,68,68,0.9)', margin: '4px 0 0', fontWeight: 700 }}>{viewingItem.valueAt}</p></div>
                    <div className="admin-modal-field"><label>Handled By</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.handledBy}</p></div>
                  </div>
                  <div className="admin-modal-field"><label>Date</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.date}</p></div>
                </>
              )}
            </div>
            <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewingItem(null)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
