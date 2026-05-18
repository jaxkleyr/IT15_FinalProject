/* ============================================================
   FILE: CashierDashboardModule.jsx
   PURPOSE: Cashier dashboard with real data: session status,
            today's KPIs, sales trend, best sellers, recent transactions.
   ============================================================ */
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Zap, ArrowRight, DollarSign, ShoppingCart, Package, RotateCcw, Star, TrendingUp, Loader2, RefreshCcw, Filter } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { useNavigate, NavLink } from 'react-router-dom'
import { CashierBadge } from './_shared'
import { EChartsBar } from '../../../components/charts'
import { ExportPdfButton } from '../../../components/ExportPdfButton'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { useDashboardRefresh, POS_SALE_COMPLETED_EVENT } from '../../../hooks/useDashboardRefresh'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

function getTodayRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return { from: toLocalDateString(start), to: toLocalDateString(now) }
}

function getLast7DaysRange() {
  const to = new Date()
  const from = new Date(to)
  from.setDate(from.getDate() - 6)
  return { from: toLocalDateString(from), to: toLocalDateString(to) }
}

/* ----------------------------------------------------------
   COMPONENT: CashierDashboardModule
   PURPOSE: Displays shift-level KPIs from real API data:
            session status, today's sales/transactions/refunds,
            sales trend chart, best sellers, recent transactions.
   ---------------------------------------------------------- */
export function CashierDashboardModule() {
  const navigate = useNavigate()
  const userId = authService.getUserId()

  const [session, setSession] = useState(null)
  const [sessionLoading, setSessionLoading] = useState(true)
  const [todayStats, setTodayStats] = useState({ cash_sales_today: 0, refunds_today: 0 })
  const [todayTransactions, setTodayTransactions] = useState([])
  const [trend, setTrend] = useState(null)
  const [dataLoading, setDataLoading] = useState(true)
  const chartRef = useRef(null)

  const getDefaultDashboardRange = () => {
    const { from, to } = getLast7DaysRange()
    return {
      start: new Date(from),
      end: new Date(to),
    }
  }

  const [dateRange, setDateRange] = useState(() => getDefaultDashboardRange())
  const [appliedRange, setAppliedRange] = useState(() => getLast7DaysRange())

  const [sortFilter, setSortFilter] = useState('monthly')
  const [sortOpen, setSortOpen] = useState(false)

  const isSessionOpen = session != null && (session.session_id != null || session.sessionId != null)

  const fetchSessionAndStats = useCallback(() => {
    if (!userId) {
      setSessionLoading(false)
      return
    }
    setSessionLoading(true)
    Promise.all([
      managerApi.getCurrentCashSession(userId).catch(() => null),
      managerApi.getCashSessionTodayStats(userId).catch(() => ({ cash_sales_today: 0, refunds_today: 0 })),
    ])
      .then(([s, stats]) => {
        setSession(s && (s.session_id != null || s.sessionId != null) ? s : null)
        setTodayStats(stats || { cash_sales_today: 0, refunds_today: 0 })
      })
      .finally(() => setSessionLoading(false))
  }, [userId])

  const fetchDashboardData = useCallback(() => {
    if (authService.getCompanyId() == null) {
      setDataLoading(false)
      return
    }
    setDataLoading(true)
    const fallback = getLast7DaysRange()
    const from = appliedRange.from || fallback.from
    const to = appliedRange.to || fallback.to
    const period = sortFilter === 'daily' ? 'daily' : 'monthly'
    Promise.all([
      managerApi.getTransactions(from, to, userId),
      managerApi.getSalesTrend(period, from, to).catch(() => ({ categories: [], series: [], totalRevenue: 0, transactionCount: 0, bestSelling: [], averageOrderValue: 0 })),
    ])
      .then(([txList, trendData]) => {
        const list = Array.isArray(txList) ? txList : []
        setTodayTransactions(list)
        setTrend(trendData || null)
      })
      .catch(() => {
        setTodayTransactions([])
        setTrend(null)
      })
      .finally(() => setDataLoading(false))
  }, [appliedRange.from, appliedRange.to, sortFilter, userId])

  useEffect(() => { fetchSessionAndStats() }, [fetchSessionAndStats])
  useEffect(() => { fetchDashboardData() }, [fetchDashboardData])

  // Refetch when user returns to tab and when a new sale is completed (from POS)
  const refetchAll = useCallback(() => {
    fetchSessionAndStats()
    fetchDashboardData()
  }, [fetchSessionAndStats, fetchDashboardData])
  useDashboardRefresh(refetchAll, { pollIntervalMs: 30000 })
  useEffect(() => {
    const onSaleCompleted = () => refetchAll()
    window.addEventListener(POS_SALE_COMPLETED_EVENT, onSaleCompleted)
    return () => window.removeEventListener(POS_SALE_COMPLETED_EVENT, onSaleCompleted)
  }, [refetchAll])

  const applyFilters = (range) => {
    const r = range || dateRange
    setAppliedRange({
      from: r.start ? toLocalDateString(r.start) : '',
      to: r.end ? toLocalDateString(r.end) : '',
    })
  }

  const resetFilters = () => {
    const def = getDefaultDashboardRange()
    setDateRange(def)
    const str = getLast7DaysRange()
    setAppliedRange(str)
  }

  // Only count completed (non-refunded) transactions in summary stats
  const completedTransactions = todayTransactions.filter((t) => {
    const s = (t.status || '').toLowerCase()
    return s !== 'refunded' && s !== 'voided'
  })
  const totalSales = completedTransactions.reduce((sum, t) => sum + (Number(t.total_amount) || 0), 0)
  const transactionCount = completedTransactions.length
  const itemsSold = completedTransactions.reduce((sum, t) => sum + (t.items_count ?? (Array.isArray(t.items) ? t.items.length : 0) ?? 0), 0)
  const avgOrder = transactionCount > 0 ? totalSales / transactionCount : 0
  const bestSelling = trend?.bestSelling ?? []
  const chartCategories = trend?.categories ?? []
  const chartSeries = trend?.series ?? []

  const handleExportDashboard = async () => {
    const columns = ['Metric', 'Value']
    const rows = [
      ["Today's Sales", `₱${totalSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
      ['Transactions', String(transactionCount)],
      ['Avg Order Value', `₱${avgOrder.toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
      ['Items Sold', String(itemsSold)],
      ['Refunds (session)', `₱${Number(todayStats.refunds_today || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
    ]
    const getChartData = () => {
      try {
        const inst = chartRef.current?.getEchartsInstance?.()
        return inst ? inst.getDataURL({ type: 'png', pixelRatio: 2 }) : null
      } catch {
        return null
      }
    }
    const chartDataUrl = getChartData()
    const charts = chartDataUrl ? [{ dataUrl: chartDataUrl, title: 'Sales by day (last 30 days)' }] : undefined
    await exportTableToPdf({
      title: 'Cashier Dashboard',
      subtitle: `Exported ${new Date().toLocaleString()}`,
      columns,
      rows,
      filename: 'cashier-dashboard.pdf',
      charts,
    })
  }

  return (
    <div className="admin-module admin-dashboard-module admin-animate-fade-in">
      <SectionHeader
        title="Dashboard"
        subtitle="Sales performance and insights for the selected date range. Factors: session status, transaction volume, and product mix."
        actions={<ExportPdfButton onClick={handleExportDashboard} />}
      />

      <div className="admin-dashboard-toolbar" style={{ marginBottom: 20 }}>
        <div className="admin-dashboard-filter-group">
          <label className="admin-dashboard-filter-label">Date range</label>
          <div className="admin-dashboard-date-row">
            <DateRangePicker
              value={dateRange}
              onChange={(range) => setDateRange(range)}
              onApply={applyFilters}
              placeholder="Select date range"
            />
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon"
              onClick={resetFilters}
              title="Reset date"
              aria-label="Reset date"
            >
              <RefreshCcw size={18} />
            </button>
            <div className="admin-dashboard-sort-dropdown-wrap">
              <button
                type="button"
                className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only admin-dashboard-sort-btn"
                onClick={() => setSortOpen((o) => !o)}
                aria-label="Filter (Daily, Monthly, Annual)"
                aria-expanded={sortOpen}
              >
                <Filter size={18} />
              </button>
              {sortOpen && (
                <div className="admin-dashboard-sort-dropdown">
                  {['daily', 'monthly', 'annual'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={sortFilter === mode ? 'active' : ''}
                      onClick={() => {
                        setSortFilter(mode)
                        setSortOpen(false)
                      }}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Bar: session status + POS / Session shortcuts */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, padding: '14px 20px', background: isSessionOpen ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${isSessionOpen ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`, borderRadius: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {sessionLoading ? (
            <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
          ) : (
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: isSessionOpen ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)', boxShadow: isSessionOpen ? '0 0 8px rgba(34,197,94,0.4)' : '0 0 8px rgba(239,68,68,0.4)' }} />
          )}
          <span style={{ fontWeight: 600, color: 'rgba(255,255,255,0.9)', fontSize: 14 }}>
            Cash Session: <CashierBadge status={isSessionOpen ? 'Open' : 'Closed'} />
          </span>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {isSessionOpen && (
            <button type="button" className="admin-btn admin-btn-secondary" style={{ padding: '8px 16px', fontSize: 14 }} onClick={() => navigate('/cashier/session')}>
              Cash Session
            </button>
          )}
          <button type="button" className="admin-btn admin-btn-primary" style={{ padding: '8px 20px', fontSize: 14 }} onClick={() => navigate('/cashier/transactions/pos')}>
            <Zap size={16} /> Go to POS <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* Stats Cards: today's data from API */}
      <div className="admin-stats-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
        <Card
          className="admin-stat-card admin-stat-card--box"
          hover
          onClick={() => navigate('/cashier/reports/sales')}
        >
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Total Sales</p>
            <div className="admin-stat-icon admin-stat-icon--emerald"><DollarSign size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">₱{totalSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
            <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Selected period</p>
          </div>
        </Card>
        <Card
          className="admin-stat-card admin-stat-card--box"
          hover
          onClick={() => navigate('/cashier/reports/transaction-history')}
        >
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Transactions</p>
            <div className="admin-stat-icon admin-stat-icon--blue"><ShoppingCart size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">{transactionCount}</h3>
            <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Selected period</p>
          </div>
        </Card>
        <Card
          className="admin-stat-card admin-stat-card--box"
          hover
          onClick={() => navigate('/cashier/reports/transaction-history')}
        >
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Avg Order Value</p>
            <div className="admin-stat-icon admin-stat-icon--indigo"><TrendingUp size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">₱{avgOrder.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
            <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Selected period</p>
          </div>
        </Card>
        <Card
          className="admin-stat-card admin-stat-card--box"
          hover
          onClick={() => navigate('/cashier/reports/transaction-history')}
        >
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Items Sold</p>
            <div className="admin-stat-icon admin-stat-icon--amber"><Package size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">{itemsSold}</h3>
            <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Selected period</p>
          </div>
        </Card>
        <Card
          className="admin-stat-card admin-stat-card--box"
          hover
          onClick={() => navigate('/cashier/transactions/refunds')}
        >
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Refunds (session)</p>
            <div className="admin-stat-icon" style={{ background: 'rgba(239,68,68,0.15)', color: 'rgba(239,68,68,0.95)' }}><RotateCcw size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">₱{Number(todayStats.refunds_today || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
            <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>This session</p>
          </div>
        </Card>
      </div>

      {/* Charts Row: sales by day + best sellers */}
      <div className="admin-dashboard-charts-grid" style={{ marginTop: 24 }}>
        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/cashier/reports/sales')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Sales by day (last 30 days)</h3>
          </div>
          {chartCategories.length > 0 && chartSeries.length > 0 ? (
            <>
              <EChartsBar ref={chartRef} categories={chartCategories} series={chartSeries} height={220} valueFormatter="₱%s" />
              <div className="admin-chart-interpretation">
                <strong>Factors:</strong> Data comes from completed sales in the selected period. Peaks show busier days.
                <strong> What to do:</strong> Use this to plan staffing and restocking; focus promotions on lower-volume days.
              </div>
            </>
          ) : (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.4)', fontSize: 14 }}>No trend data yet.</div>
          )}
        </Card>

        <Card
          className="admin-chart-card"
          style={{ overflow: 'hidden' }}
          hover
          onClick={() => navigate('/cashier/reports/sales')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title" style={{ display: 'flex', alignItems: 'center' }}><Star size={18} style={{ marginRight: 8, flexShrink: 0, color: 'rgba(251,191,36,0.9)' }} />Best Sellers</h3>
          </div>
          <div className="admin-table-wrap" style={{ maxHeight: 220, overflowY: 'auto', overflowX: 'hidden', margin: '0 -24px -24px -24px' }}>
            <table className="admin-table" style={{ fontSize: '0.85rem', tableLayout: 'fixed', width: '100%' }}>
              <colgroup><col style={{ width: '50%' }} /><col style={{ width: '25%' }} /><col style={{ width: '25%' }} /></colgroup>
              <thead>
                <tr>
                  <th>Product</th>
                  <th style={{ textAlign: 'right' }}>Sold</th>
                  <th style={{ textAlign: 'right' }}>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {bestSelling.length === 0 ? (
                  <tr><td colSpan={3} className="admin-table-cell" style={{ textAlign: 'center', padding: 24, color: 'rgba(255,255,255,0.5)' }}>No data yet.</td></tr>
                ) : (
                  bestSelling.slice(0, 8).map((p, i) => (
                    <tr key={i}>
                      <td className="admin-table-cell" style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.name}>{p.name}</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{p.sold ?? 0}</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700 }}>₱{Number(p.revenue ?? 0).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="admin-chart-interpretation">
            <strong>Factors:</strong> Units sold and revenue from completed sales. <strong>What to do:</strong> Prioritize restocking these items; use for upsell suggestions at POS.
          </div>
        </Card>
      </div>

      <DashboardRecentTransactions transactions={todayTransactions} loading={dataLoading} />
    </div>
  )
}

function DashboardRecentTransactions({ transactions, loading }) {
  const navigate = useNavigate()
  const pg = usePagination(transactions.length, 1)
  const paged = pg.slice(transactions)
  return (
    <Card
      className="admin-table-card"
      style={{ marginTop: 24 }}
      hover
      onClick={pg.total > 0 ? (e) => { if (e.target.closest('a')) return; navigate('/cashier/reports/transaction-history'); } : undefined}
    >
      <div className="admin-table-toolbar">
        <div className="admin-search-row">
          <div className="admin-toolbar-left">
            <h3 style={{ margin: 0, fontWeight: 700, fontSize: '1rem' }}>Recent Transactions (Today)</h3>
          </div>
          <div className="admin-toolbar-right">
            <NavLink to="/cashier/reports/transaction-history" className="admin-btn admin-btn-secondary" style={{ fontSize: 13, textDecoration: 'none' }}>View full history</NavLink>
          </div>
        </div>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Transaction ID</th>
              <th>Time</th>
              <th>Items</th>
              <th>Payment</th>
              <th style={{ textAlign: 'right' }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {loading && transactions.length === 0 ? (
              <tr><td colSpan={5} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} style={{ animation: 'spin 1s linear infinite' }} /> Loading…</td></tr>
            ) : paged.length === 0 ? (
              <tr><td colSpan={5} className="admin-table-cell" style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No transactions today yet.</td></tr>
            ) : (
              paged.map((trx) => {
                const itemsCount = trx.items_count ?? (Array.isArray(trx.items) ? trx.items.length : 0)
                return (
                  <tr key={trx.sale_id}>
                    <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>#{trx.sale_id}</td>
                    <td className="admin-table-cell">{trx.sale_date ? new Date(trx.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                    <td className="admin-table-cell">{itemsCount} items</td>
                    <td><CashierBadge status={trx.payment_method || 'CASH'} /></td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700 }}>₱{Number(trx.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
      {transactions.length > 5 && <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />}
    </Card>
  )
}
