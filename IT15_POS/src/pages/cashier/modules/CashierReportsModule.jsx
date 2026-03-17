/* ============================================================
   FILE: CashierReportsModule.jsx
   PURPOSE: Reports module – Sales Report, Returns Report, and
            Transaction History. All data from backend/database.
   ============================================================ */
import React, { useState, useEffect, useCallback } from 'react'
import {
  Search,
  X,
  RefreshCcw,
  FileDown,
  DollarSign,
  FileText,
  Banknote,
  Globe,
  CheckCircle2,
  Clock,
  Loader2,
} from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { CashierBadge, getDefaultRange } from './_shared'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { TransactionsModule } from './TransactionsModule'
import { POS_SALE_COMPLETED_EVENT } from '../../../hooks/useDashboardRefresh'
import '../../admin/admin-ui.css'

/* ----------------------------------------------------------
   COMPONENT: CashierReportsModule
   PURPOSE: Three report views (Sales, Returns, Transaction History).
            Sales and Returns use backend APIs; Transaction History
            is the full TransactionsModule (backend-connected).
   ---------------------------------------------------------- */
export function CashierReportsModule({ initialTab }) {
  const [activeTab, setActiveTab] = useState(initialTab || 'sales')
  const [searchTerm, setSearchTerm] = useState('')
  const [salesPage, setSalesPage] = useState(1)
  const [returnsPage, setReturnsPage] = useState(1)

  useEffect(() => {
    if (initialTab && initialTab !== activeTab) setActiveTab(initialTab)
  }, [initialTab])

  const [dateRange, setDateRange] = useState(getDefaultRange)
  const defaultRange = getDefaultRange()
  const [appliedRange, setAppliedRange] = useState(() => ({
    from: defaultRange.start ? defaultRange.start.toISOString().slice(0, 10) : '',
    to: defaultRange.end ? defaultRange.end.toISOString().slice(0, 10) : '',
  }))
  const [paymentFilter, setPaymentFilter] = useState('All')
  const [returnsStatusFilter, setReturnsStatusFilter] = useState('All')

  // Backend data
  const [salesData, setSalesData] = useState([])
  const [returnsData, setReturnsData] = useState([])
  const [salesLoading, setSalesLoading] = useState(false)
  const [returnsLoading, setReturnsLoading] = useState(false)

  const applyFilters = (range) => {
    const r = range || dateRange
    setAppliedRange({
      from: r.start ? r.start.toISOString().slice(0, 10) : '',
      to: r.end ? r.end.toISOString().slice(0, 10) : '',
    })
  }

  const resetFilters = () => {
    setSearchTerm('')
    setPaymentFilter('All')
    setReturnsStatusFilter('All')
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedRange({
      from: def.start ? def.start.toISOString().slice(0, 10) : '',
      to: def.end ? def.end.toISOString().slice(0, 10) : '',
    })
  }

  const inRange = (dateStr) => {
    const { from, to } = appliedRange
    if (!from && !to) return true
    const d = (dateStr || '').slice(0, 10)
    if (from && d < from) return false
    if (to && d > to) return false
    return true
  }

  const fetchSales = useCallback(() => {
    if (authService.getCompanyId() == null) return
    setSalesLoading(true)
    const def = getDefaultRange()
    const from = appliedRange.from || (def.start ? def.start.toISOString().slice(0, 10) : '')
    const to = appliedRange.to || (def.end ? def.end.toISOString().slice(0, 10) : '')
    const userId = authService.getUserId()
    managerApi.getTransactions(from, to, userId)
      .then((list) => {
        const mapped = (Array.isArray(list) ? list : []).map((r) => ({
          sale_id: r.sale_id,
          sale_date: r.sale_date,
          items: r.items_count ?? (Array.isArray(r.items) ? r.items.length : 0),
          total_amount: Number(r.total_amount) || 0,
          payment_method: r.payment_method || 'CASH',
          cashier: r.cashier || '—',
        }))
        setSalesData(mapped)
      })
      .catch(() => setSalesData([]))
      .finally(() => setSalesLoading(false))
  }, [appliedRange.from, appliedRange.to])

  const fetchReturns = useCallback(() => {
    if (authService.getCompanyId() == null) return
    setReturnsLoading(true)
    const userId = authService.getUserId()
    managerApi.getRefundVoidRequests(userId)
      .then((list) => {
        const mapped = (Array.isArray(list) ? list : []).map((r) => {
          const rawSt = (r.status || 'pending').toString().toLowerCase()
          return {
            refund_id: r.refund_id ?? (parseInt(String(r.request_id || '').replace(/^RV-/, ''), 10) || 0),
            sale_id: r.sale_id,
            amount: Number(r.amount) || 0,
            reason: r.reason || '',
            status: rawSt === 'paid' ? 'Refund Issued' : rawSt === 'approved' ? 'Approved' : rawSt === 'rejected' ? 'Rejected' : 'Pending',
            approved_by_name: r.approved_by_name || null,
            created_at: r.requested_at ?? r.created_at,
          }
        })
        setReturnsData(mapped)
      })
      .catch(() => setReturnsData([]))
      .finally(() => setReturnsLoading(false))
  }, [])

  useEffect(() => { if (activeTab === 'sales') fetchSales() }, [activeTab, appliedRange.from, appliedRange.to, fetchSales])
  useEffect(() => { if (activeTab === 'returns') fetchReturns() }, [activeTab, fetchReturns])

  // 30-second polling so data stays current without manual refresh
  useEffect(() => {
    const id = setInterval(fetchSales, 30000)
    return () => clearInterval(id)
  }, [fetchSales])
  useEffect(() => {
    const id = setInterval(fetchReturns, 30000)
    return () => clearInterval(id)
  }, [fetchReturns])
  // Immediately refresh sales when a POS sale is completed
  useEffect(() => {
    const handler = () => fetchSales()
    window.addEventListener(POS_SALE_COMPLETED_EVENT, handler)
    return () => window.removeEventListener(POS_SALE_COMPLETED_EVENT, handler)
  }, [fetchSales])

  const filteredSales = salesData.filter((s) => {
    if (!inRange(s.sale_date)) return false
    if (paymentFilter !== 'All' && s.payment_method !== paymentFilter) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      if (!String(s.sale_id).includes(term) && !String(s.total_amount).includes(term) && !(s.cashier || '').toLowerCase().includes(term)) return false
    }
    return true
  })

  const filteredReturns = returnsData.filter((r) => {
    if (!inRange(r.created_at)) return false
    if (returnsStatusFilter !== 'All' && r.status !== returnsStatusFilter) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      if (!String(r.refund_id).includes(term) && !String(r.sale_id).includes(term) && !(r.reason || '').toLowerCase().includes(term)) return false
    }
    return true
  })

  const salesTotalAmount = filteredSales.reduce((sum, s) => sum + s.total_amount, 0)
  const salesTotalTransactions = filteredSales.length
  const salesCashTotal = filteredSales.filter((s) => s.payment_method === 'CASH').reduce((sum, s) => sum + s.total_amount, 0)
  const salesPaypalTotal = filteredSales.filter((s) => s.payment_method === 'PAYPAL').reduce((sum, s) => sum + s.total_amount, 0)

  const returnsApproved = filteredReturns.filter((r) => r.status === 'Approved' || r.status === 'Refund Issued')
  const returnsPending = filteredReturns.filter((r) => r.status === 'Pending')
  const returnsTotalRefunded = filteredReturns.filter((r) => r.status === 'Approved' || r.status === 'Refund Issued').reduce((sum, r) => sum + r.amount, 0)

  const salesPg = usePagination(filteredSales.length, salesPage)
  const pagedSales = salesPg.slice(filteredSales)
  const retPg = usePagination(filteredReturns.length, returnsPage)
  const pagedReturns = retPg.slice(filteredReturns)

  useEffect(() => { setSalesPage(1); setReturnsPage(1) }, [searchTerm, paymentFilter, returnsStatusFilter, appliedRange.from, appliedRange.to])
  useEffect(() => { salesPg.setPage(salesPage) }, [salesPage])
  useEffect(() => { retPg.setPage(returnsPage) }, [returnsPage])

  // Transaction History: render TransactionsModule only (it has its own header; sidebar provides navigation)
  if (activeTab === 'transaction-history') {
    return (
      <div className="admin-module admin-animate-fade-in">
        <TransactionsModule />
      </div>
    )
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      {activeTab === 'sales' && (
        <>
          <div className="admin-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Total Sales</p>
                <div className="admin-stat-icon admin-stat-icon--emerald"><DollarSign size={20} /></div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">₱{salesTotalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
            </Card>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Transactions</p>
                <div className="admin-stat-icon admin-stat-icon--blue"><FileText size={20} /></div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">{salesTotalTransactions}</h3>
              </div>
            </Card>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Cash Payments</p>
                <div className="admin-stat-icon admin-stat-icon--emerald"><Banknote size={20} /></div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">₱{salesCashTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
            </Card>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">PayPal Payments</p>
                <div className="admin-stat-icon admin-stat-icon--blue"><Globe size={20} /></div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">₱{salesPaypalTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
            </Card>
          </div>
          <Card className="admin-table-card">
            <div className="admin-table-toolbar">
              <div className="admin-search-row">
                <div className="admin-toolbar-left">
                  <div className="admin-search-wrap">
                    <Search size={16} className="admin-search-icon" />
                    <input type="text" className="admin-input admin-search-input" placeholder="Search sales..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} aria-label="Search" />
                    {searchTerm && <button type="button" className="admin-search-clear" onClick={() => setSearchTerm('')} title="Clear search" aria-label="Clear search"><X size={16} /></button>}
                  </div>
                  <div className="admin-date-filters admin-date-filters--drp">
                    <div className="admin-drp-and-reset">
                      <DateRangePicker value={dateRange} onChange={(range) => { setDateRange(range); setAppliedRange({ from: range.start ? range.start.toISOString().slice(0, 10) : '', to: range.end ? range.end.toISOString().slice(0, 10) : '' }) }} onApply={applyFilters} placeholder="Select date range" />
                      <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters} title="Reset" aria-label="Reset"><RefreshCcw size={18} /></button>
                      <select className="admin-select" value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} style={{ height: 40, minWidth: 150 }} aria-label="Filter by payment">
                        <option value="All">All Payments</option>
                        <option value="CASH">Cash</option>
                        <option value="PAYPAL">PayPal</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="admin-toolbar-right">
                  <button
                    type="button"
                    className="admin-btn admin-btn-export admin-toolbar-export-pdf"
                    onClick={async () => {
                      const columns = ['Sale ID', 'Date', 'Time', 'Items', 'Payment', 'Total']
                      const rows = filteredSales.map((s) => [
                        `#${s.sale_id}`,
                        new Date(s.sale_date).toLocaleDateString(),
                        new Date(s.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        `${s.items} items`,
                        s.payment_method || 'CASH',
                        `₱${s.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                      ])
                      await exportTableToPdf({
                        title: 'Sales Report',
                        subtitle: `Exported ${new Date().toLocaleString()} • ${filteredSales.length} sale(s) • Total ₱${salesTotalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                        columns,
                        rows,
                        filename: 'sales-report.pdf',
                      })
                    }}
                    title="Export to PDF"
                  >
                    <FileDown size={18} /> Export to PDF
                  </button>
                </div>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Sale ID</th>
                    <th>Date & Time</th>
                    <th>Items</th>
                    <th>Payment</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {salesLoading && salesData.length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} style={{ animation: 'spin 1s linear infinite' }} /> Loading sales...</td></tr>
                  ) : pagedSales.length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.4)' }}>No sales found for the selected filters.</td></tr>
                  ) : (
                    pagedSales.map((s) => (
                      <tr key={s.sale_id}>
                        <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>#{s.sale_id}</td>
                        <td>
                          <div className="admin-table-name">{new Date(s.sale_date).toLocaleDateString()}</div>
                          <div className="admin-table-muted">{new Date(s.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                        </td>
                        <td className="admin-table-cell">{s.items} items</td>
                        <td><CashierBadge status={s.payment_method} /></td>
                        <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700 }}>₱{s.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredSales.length > 0 && (
                  <tfoot>
                    <tr style={{ borderTop: '2px solid rgba(255,255,255,0.12)' }}>
                      <td colSpan={4} className="admin-table-cell" style={{ fontWeight: 700, color: 'rgba(255,255,255,0.8)' }}>Total</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 800, fontSize: '1rem', color: 'rgba(167,139,250,0.95)' }}>₱{salesTotalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <PaginationBar page={salesPg.page} totalPages={salesPg.totalPages} setPage={(p) => setSalesPage(p)} onPrev={salesPg.goPrev} onNext={salesPg.goNext} />
          </Card>
        </>
      )}

      {activeTab === 'returns' && (
        <>
          <SectionHeader title="Returns Report" subtitle="Refund and return requests from the database. Filter by date range and status." />
          <div className="admin-stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 24 }}>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Total Refunded</p>
                <div className="admin-stat-icon" style={{ background: 'rgba(239,68,68,0.15)', color: 'rgba(239,68,68,0.95)' }}><DollarSign size={20} /></div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value" style={{ color: 'rgba(239,68,68,0.95)' }}>₱{returnsTotalRefunded.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
            </Card>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Approved Returns</p>
                <div className="admin-stat-icon admin-stat-icon--emerald"><CheckCircle2 size={20} /></div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">{returnsApproved.length}</h3>
              </div>
            </Card>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Pending Approval</p>
                <div className="admin-stat-icon admin-stat-icon--amber"><Clock size={20} /></div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">{returnsPending.length}</h3>
              </div>
            </Card>
          </div>
          <Card className="admin-table-card">
            <div className="admin-table-toolbar">
              <div className="admin-search-row">
                <div className="admin-toolbar-left">
                  <div className="admin-search-wrap">
                    <Search size={16} className="admin-search-icon" />
                    <input type="text" className="admin-input admin-search-input" placeholder="Search returns..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} aria-label="Search" />
                    {searchTerm && <button type="button" className="admin-search-clear" onClick={() => setSearchTerm('')} title="Clear search" aria-label="Clear search"><X size={16} /></button>}
                  </div>
                  <div className="admin-date-filters admin-date-filters--drp">
                    <div className="admin-drp-and-reset">
                      <DateRangePicker value={dateRange} onChange={(range) => { setDateRange(range); setAppliedRange({ from: range.start ? range.start.toISOString().slice(0, 10) : '', to: range.end ? range.end.toISOString().slice(0, 10) : '' }) }} onApply={applyFilters} placeholder="Select date range" />
                      <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters} title="Reset" aria-label="Reset"><RefreshCcw size={18} /></button>
                      <select className="admin-select" value={returnsStatusFilter} onChange={(e) => setReturnsStatusFilter(e.target.value)} style={{ height: 40, minWidth: 150 }} aria-label="Filter by status">
                        <option value="All">All Statuses</option>
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Refund Issued">Refund Issued</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="admin-toolbar-right">
                  <button
                    type="button"
                    className="admin-btn admin-btn-export admin-toolbar-export-pdf"
                    onClick={async () => {
                      const columns = ['Refund ID', 'Sale ID', 'Date', 'Reason', 'Status', 'Approved by', 'Amount']
                      const rows = filteredReturns.map((r) => [
                        `#${r.refund_id}`,
                        `#${r.sale_id}`,
                        r.created_at ? new Date(r.created_at).toLocaleDateString() : '—',
                        (r.reason || '').slice(0, 60),
                        r.status,
                        r.approved_by_name || 'Awaiting',
                        `₱${Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                      ])
                      await exportTableToPdf({
                        title: 'Returns Report',
                        subtitle: `Exported ${new Date().toLocaleString()} • ${filteredReturns.length} return(s) • Total refunded ₱${returnsTotalRefunded.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                        columns,
                        rows,
                        filename: 'returns-report.pdf',
                      })
                    }}
                    title="Export to PDF"
                  >
                    <FileDown size={18} /> Export to PDF
                  </button>
                </div>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Refund ID</th>
                    <th>Sale ID</th>
                    <th>Date</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Approved by</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {returnsLoading && returnsData.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} style={{ animation: 'spin 1s linear infinite' }} /> Loading returns...</td></tr>
                  ) : pagedReturns.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.4)' }}>No returns found for the selected filters.</td></tr>
                  ) : (
                    pagedReturns.map((r) => (
                      <tr key={r.refund_id + '-' + r.sale_id + '-' + (r.created_at || '')}>
                        <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>#{r.refund_id}</td>
                        <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>#{r.sale_id}</td>
                        <td className="admin-table-cell">{r.created_at ? new Date(r.created_at).toLocaleDateString() : '—'}</td>
                        <td className="admin-table-cell" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.reason}>{r.reason}</td>
                        <td><CashierBadge status={r.status} /></td>
                        <td className="admin-table-cell">{r.approved_by_name || <span style={{ color: 'rgba(255,255,255,0.4)', fontStyle: 'italic' }}>Awaiting</span>}</td>
                        <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700, color: 'rgba(239,68,68,0.95)' }}>₱{Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredReturns.length > 0 && (
                  <tfoot>
                    <tr style={{ borderTop: '2px solid rgba(255,255,255,0.12)' }}>
                      <td colSpan={6} className="admin-table-cell" style={{ fontWeight: 700, color: 'rgba(255,255,255,0.8)' }}>Total Refunded (Approved)</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 800, fontSize: '1rem', color: 'rgba(239,68,68,0.95)' }}>₱{returnsTotalRefunded.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <PaginationBar page={retPg.page} totalPages={retPg.totalPages} setPage={(p) => setReturnsPage(p)} onPrev={retPg.goPrev} onNext={retPg.goNext} />
          </Card>
        </>
      )}
    </div>
  )
}
