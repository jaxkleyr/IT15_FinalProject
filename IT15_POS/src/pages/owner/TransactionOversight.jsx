/* ============================================================
   FILE: TransactionOversight.jsx
   PURPOSE: Owner's transaction oversight module providing full
            visibility into all store transactions across cashiers.
            Includes KPI summary cards, search/filter/date-range
            toolbar, transaction table, and detail drill-down modal.
   ============================================================ */

// React core hooks
import { useState } from 'react'

// Lucide icons for KPI cards, toolbar, and table actions
import {
  FileSearch,
  X,
  Search,
  DollarSign,
  ShoppingCart,
  TrendingUp,
  RotateCcw,
  FileDown,
} from 'lucide-react'

// Shared UI components
import { Card, SectionHeader } from '../admin/AdminComponents'
import { DateRangePicker } from '../admin/DateRangePicker'
import { usePagination, PaginationBar } from '../admin/Pagination'
import { exportTableToPdf } from '../../utils/exportPdf'
import '../admin/admin-ui.css'

// Badge class mapping for transaction and payment statuses
const BADGE_MAP = {
  Completed: 'admin-badge admin-badge--completed',
  Refunded: 'admin-badge admin-badge--refunded',
  Voided: 'admin-badge admin-badge--voided',
  Cash: 'admin-badge admin-badge--cash',
  PayPal: 'admin-badge admin-badge--paypal',
  Pending: 'admin-badge admin-badge--pending',
  Cancelled: 'admin-badge admin-badge--cancelled',
  Rejected: 'admin-badge admin-badge--rejected',
  Failed: 'admin-badge admin-badge--failed',
}
// Helper component: renders a styled badge based on transaction/payment status
function TxBadge({ status }) {
  return <span className={BADGE_MAP[status] || 'admin-badge admin-badge--closed'}>{status}</span>
}

// Mock data: recent store transactions with cashier info, items, and totals
const MOCK_TRANSACTIONS = [
  { sale_id: 2010, sale_date: '2026-02-08T14:30:00', cashier: 'Maria Santos', total_amount: 4250, payment_method: 'Cash', items_count: 6, status: 'Completed', items: [{ name: 'Luxury Skincare Set', qty: 1, price: 3200 }, { name: 'Lip Gloss Duo', qty: 2, price: 525 }] },
  { sale_id: 2009, sale_date: '2026-02-08T13:45:00', cashier: 'Juan Dela Cruz', total_amount: 1899, payment_method: 'PayPal', items_count: 3, status: 'Completed', items: [{ name: 'Ocean Breeze Perfume', qty: 1, price: 899 }, { name: 'Hydrating Face Serum', qty: 2, price: 500 }] },
  { sale_id: 2008, sale_date: '2026-02-08T12:20:00', cashier: 'Maria Santos', total_amount: 2150, payment_method: 'Cash', items_count: 5, status: 'Completed', items: [{ name: 'Silk Foundation', qty: 2, price: 499 }, { name: 'Vitamin C Cream', qty: 3, price: 384 }] },
  { sale_id: 2007, sale_date: '2026-02-08T11:10:00', cashier: 'Ana Reyes', total_amount: 950, payment_method: 'Cash', items_count: 2, status: 'Completed', items: [{ name: 'Hand Sanitizer Bundle', qty: 2, price: 475 }] },
  { sale_id: 2006, sale_date: '2026-02-08T10:05:00', cashier: 'Juan Dela Cruz', total_amount: 1780, payment_method: 'PayPal', items_count: 4, status: 'Refunded', items: [{ name: 'Anti-Aging Kit', qty: 1, price: 1780 }] },
  { sale_id: 2005, sale_date: '2026-02-07T16:45:00', cashier: 'Maria Santos', total_amount: 3200, payment_method: 'Cash', items_count: 6, status: 'Completed', items: [{ name: 'Premium Moisturizer Set', qty: 1, price: 3200 }] },
  { sale_id: 2004, sale_date: '2026-02-07T15:30:00', cashier: 'Ana Reyes', total_amount: 675, payment_method: 'Cash', items_count: 2, status: 'Completed', items: [{ name: 'Lip Gloss Duo', qty: 2, price: 337.50 }] },
  { sale_id: 2003, sale_date: '2026-02-07T14:15:00', cashier: 'Juan Dela Cruz', total_amount: 1120, payment_method: 'PayPal', items_count: 3, status: 'Voided', items: [{ name: 'Sunscreen SPF50', qty: 3, price: 373.33 }] },
  { sale_id: 2002, sale_date: '2026-02-07T11:00:00', cashier: 'Maria Santos', total_amount: 2450, payment_method: 'Cash', items_count: 4, status: 'Completed', items: [{ name: 'Premium Moisturizer', qty: 2, price: 799 }, { name: 'Eye Cream', qty: 2, price: 426 }] },
  { sale_id: 2001, sale_date: '2026-02-07T09:30:00', cashier: 'Ana Reyes', total_amount: 560, payment_method: 'Cash', items_count: 2, status: 'Completed', items: [{ name: 'Cleansing Foam', qty: 2, price: 280 }] },
  { sale_id: 2000, sale_date: '2026-02-06T17:20:00', cashier: 'Juan Dela Cruz', total_amount: 1450, payment_method: 'PayPal', items_count: 3, status: 'Completed', items: [{ name: 'Facial Toner', qty: 3, price: 483.33 }] },
  { sale_id: 1999, sale_date: '2026-02-06T15:00:00', cashier: 'Maria Santos', total_amount: 5600, payment_method: 'Cash', items_count: 8, status: 'Completed', items: [{ name: 'Complete Beauty Bundle', qty: 1, price: 5600 }] },
]

// Available status filter options for the transaction list
const FILTERS = ['All', 'Completed', 'Refunded', 'Voided']

/* ----------------------------------------------------------
   COMPONENT: TransactionOversight
   PURPOSE: Displays all store transactions with KPI summary cards
            (today's revenue, transaction count, avg transaction,
            refunds/voids), search, date range filter, status pills,
            and a detail modal with itemized breakdown.
   ---------------------------------------------------------- */
export function TransactionOversight() {
  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('')   // Text search query
  const [activeFilter, setActiveFilter] = useState('All')  // Active status pill
  const [dateRange, setDateRange] = useState({ start: null, end: null })  // Date range filter
  const [viewTx, setViewTx] = useState(null)  // Transaction selected for detail modal

  // Helper: checks if a date string falls within the selected date range
  const inRange = (dateStr) => {
    if (!dateRange.start && !dateRange.end) return true
    const d = new Date(dateStr)
    if (dateRange.start && d < dateRange.start) return false
    if (dateRange.end) {
      const end = new Date(dateRange.end)
      end.setHours(23, 59, 59, 999)
      if (d > end) return false
    }
    return true
  }

  // Apply search, status filter, and date range to transaction list
  const filtered = MOCK_TRANSACTIONS.filter(tx => {
    if (searchTerm && !(
      tx.sale_id.toString().includes(searchTerm) ||
      tx.cashier.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.payment_method.toLowerCase().includes(searchTerm.toLowerCase())
    )) return false
    if (activeFilter !== 'All' && tx.status !== activeFilter) return false
    if (!inRange(tx.sale_date)) return false
    return true
  })

  // Pagination hook for the filtered transaction list
  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(filtered.length)
  const paged = slice(filtered)

  // Compute KPI values from transaction data
  const completedTxs = MOCK_TRANSACTIONS.filter(t => t.status === 'Completed')
  const todayTxs = MOCK_TRANSACTIONS.filter(t => t.sale_date.startsWith('2026-02-08'))
  const todayCompleted = todayTxs.filter(t => t.status === 'Completed')

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Transaction Oversight" subtitle="Full visibility into all store transactions across cashiers." />

      {/* KPI cards */}
      <div className="admin-stats-grid" style={{ marginBottom: 24 }}>
        <Card className="admin-stat-card admin-stat-card--box" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Today's Revenue</p>
            <div className="admin-stat-icon admin-stat-icon--emerald"><DollarSign size={20} /></div>
          </div>
          <h3 className="admin-stat-value">₱{todayCompleted.reduce((s, t) => s + t.total_amount, 0).toLocaleString()}</h3>
        </Card>
        <Card className="admin-stat-card admin-stat-card--box" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Today's Transactions</p>
            <div className="admin-stat-icon admin-stat-icon--blue"><ShoppingCart size={20} /></div>
          </div>
          <h3 className="admin-stat-value">{todayTxs.length}</h3>
        </Card>
        <Card className="admin-stat-card admin-stat-card--box" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Avg Transaction</p>
            <div className="admin-stat-icon admin-stat-icon--indigo"><TrendingUp size={20} /></div>
          </div>
          <h3 className="admin-stat-value">₱{completedTxs.length ? Math.round(completedTxs.reduce((s, t) => s + t.total_amount, 0) / completedTxs.length).toLocaleString() : '0'}</h3>
        </Card>
        <Card className="admin-stat-card admin-stat-card--box" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Refunds / Voids</p>
            <div className="admin-stat-icon admin-stat-icon--amber"><RotateCcw size={20} /></div>
          </div>
          <h3 className="admin-stat-value" style={{ color: 'rgba(239,68,68,0.95)' }}>{MOCK_TRANSACTIONS.filter(t => t.status !== 'Completed').length}</h3>
        </Card>
      </div>

      {/* Toolbar */}
      <Card className="admin-table-card">
        <div className="admin-toolbar">
          <div className="admin-toolbar-left">
            <div className="admin-toolbar-search">
              <Search size={16} className="admin-toolbar-search-icon" />
              <input
                type="text"
                className="admin-input"
                placeholder="Search by ID, cashier, method..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
            <DateRangePicker value={dateRange} onChange={setDateRange} placeholder="Filter by date" />
          </div>
          <div className="admin-toolbar-right">
            <div className="admin-filter-pills">
              {FILTERS.map(f => (
                <button key={f} type="button" className={`admin-pill ${activeFilter === f ? 'admin-pill--active' : ''}`} onClick={() => setActiveFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
              onClick={async () => {
                const columns = ['TXN ID', 'Date', 'Time', 'Cashier', 'Items', 'Payment', 'Status', 'Total']
                const rows = filtered.map((tx) => [
                  `#${tx.sale_id}`,
                  new Date(tx.sale_date).toLocaleDateString(),
                  new Date(tx.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  tx.cashier,
                  String(tx.items_count ?? 0),
                  tx.payment_method,
                  tx.status,
                  `₱${Number(tx.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                ])
                await exportTableToPdf({ title: 'Transaction Oversight', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} transaction(s)`, columns, rows, filename: 'owner-transaction-oversight.pdf' })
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
                <th>TXN ID</th>
                <th>Date & Time</th>
                <th>Cashier</th>
                <th>Items</th>
                <th>Payment</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Total</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr><td colSpan={8} className="admin-table-empty">No transactions found.</td></tr>
              ) : paged.map(tx => (
                <tr key={tx.sale_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 600 }}>#{tx.sale_id}</td>
                  <td className="admin-table-cell">
                    {new Date(tx.sale_date).toLocaleDateString()}{' '}
                    {new Date(tx.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="admin-table-cell">{tx.cashier}</td>
                  <td className="admin-table-cell">{tx.items_count} items</td>
                  <td><TxBadge status={tx.payment_method} /></td>
                  <td><TxBadge status={tx.status} /></td>
                  <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700 }}>₱{tx.total_amount.toLocaleString()}</td>
                  <td><div className="admin-table-actions"><button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewTx(tx)}><FileSearch size={18} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
      </Card>

      {/* Detail modal */}
      {viewTx && (
        <div className="admin-modal-backdrop" onClick={() => setViewTx(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Transaction #{viewTx.sale_id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewTx(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><p className="admin-field-label">Date</p><p className="admin-field-value">{new Date(viewTx.sale_date).toLocaleDateString()}</p></div>
                <div><p className="admin-field-label">Time</p><p className="admin-field-value">{new Date(viewTx.sale_date).toLocaleTimeString()}</p></div>
                <div><p className="admin-field-label">Cashier</p><p className="admin-field-value">{viewTx.cashier}</p></div>
                <div><p className="admin-field-label">Payment</p><TxBadge status={viewTx.payment_method} /></div>
                <div><p className="admin-field-label">Status</p><TxBadge status={viewTx.status} /></div>
                <div><p className="admin-field-label">Total</p><p className="admin-field-value" style={{ fontWeight: 700, fontSize: '1.2rem' }}>₱{viewTx.total_amount.toLocaleString()}</p></div>
              </div>

              <div style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                <p className="admin-field-label" style={{ marginBottom: 10 }}>Items Purchased</p>
                {viewTx.items.map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.9rem', color: 'rgba(255,255,255,0.85)' }}>
                    <span>{item.qty}x {item.name}</span>
                    <span style={{ fontWeight: 600 }}>₱{(item.qty * item.price).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
