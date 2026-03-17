/* ----------------------------------------------------------
   FILE: AccountingDashboardModule.jsx
   PURPOSE: High-level financial overview with KPIs, charts, and quick approval/expense summaries.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { DollarSign, ClipboardList, Receipt, Truck, Wallet, TrendingUp, FileDown, Filter, RefreshCcw } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { EChartsBar } from '../../../components/charts'
import { DAILY_LABELS, MONTHLY_LABELS } from './_shared'
import { managerApi } from '../../../services/managerApi'
import { exportReportToPdf } from '../../../utils/exportPdf'
import { useDashboardRefresh, POS_SALE_COMPLETED_EVENT } from '../../../hooks/useDashboardRefresh'
import '../../admin/admin-ui.css'

/* ----------------------------------------------------------
   COMPONENT: AccountingDashboardModule
   PURPOSE: High-level financial overview with KPIs, charts, and quick approval/expense summaries.
   ---------------------------------------------------------- */
export function AccountingDashboardModule() {
  const navigate = useNavigate()
  // Date range used to scope dashboard metrics (defaults to current month)
  const getDefaultRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    return { start, end: now }
  }
  const [dateRange, setDateRange] = useState(() => getDefaultRange())
  // Applied (committed) date range as ISO strings — data fetches depend on this, not dateRange
  const [appliedRange, setAppliedRange] = useState(() => {
    const def = getDefaultRange()
    return {
      from: def.start.toISOString().slice(0, 10),
      to: def.end.toISOString().slice(0, 10),
    }
  })

  // Controls which time aggregation is shown in the revenue chart (daily/monthly/annual)
  const [sortFilter, setSortFilter] = useState('monthly')

  // Controls visibility of the sort/filter dropdown for the chart
  const [sortOpen, setSortOpen] = useState(false)

  // When true, charts render in light theme so PDF export has visible labels/numbers (dark text on white)
  const [pdfExportMode, setPdfExportMode] = useState(false)

  // Anchor element for clicking outside of the sort dropdown
  const sortRef = useRef(null)
  const chartRefRevenue = useRef(null)

  // Store-scoped sales report for revenue chart and summary (database-backed)
  const [salesReport, setSalesReport] = useState({ weeklySales: [], totalRevenue: 0 })
  const [reportLoading, setReportLoading] = useState(true)
  const [reportError, setReportError] = useState(null)
  // Accounting KPI data — all fetched from database
  const [pendingList, setPendingList] = useState([])
  const [pendingCount, setPendingCount] = useState(0)
  const [expenseReport, setExpenseReport] = useState({ categories: [], totalExpenses: 0 })
  const [supplierPayments, setSupplierPayments] = useState([])
  const [profitLoss, setProfitLoss] = useState({ totalRevenue: 0, totalExpenses: 0, netProfit: 0 })
  const [pettyCash, setPettyCash] = useState({ balance: 0, ceiling: 5000 })

  // Hide the sort dropdown when clicking outside of its container
  useEffect(() => {
    if (!sortOpen) return
    const handleClick = (e) => {
      if (sortRef.current && !sortRef.current.contains(e.target)) setSortOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [sortOpen])

  // Returns month-to-date date strings for scoping API calls to the current month
  const getMtdRange = () => {
    const now = new Date()
    return {
      from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10),
      to: now.toISOString().slice(0, 10),
    }
  }

  // Converts an ISO datetime string to a human-readable relative time label
  const formatRelTime = (isoString) => {
    if (!isoString) return '—'
    const mins = Math.floor((Date.now() - new Date(isoString).getTime()) / 60000)
    if (mins < 1) return 'just now'
    if (mins < 60) return `${mins}m ago`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}h ago`
    return `${Math.floor(hours / 24)}d ago`
  }

  // Apply current date range to filter state
  const applyFilters = (range) => {
    const r = range || dateRange
    setAppliedRange({
      from: r.start ? r.start.toISOString().slice(0, 10) : '',
      to: r.end ? r.end.toISOString().slice(0, 10) : '',
    })
  }

  // Fetch all dashboard KPI data in parallel — runs on mount and on every auto-refresh tick
  const fetchAll = useCallback(() => {
    setReportLoading(true)
    setReportError(null)
    const from = appliedRange.from || getMtdRange().from
    const to = appliedRange.to || getMtdRange().to
    Promise.allSettled([
      managerApi.getSalesReport(from, to),
      managerApi.getRefundVoidRequests(null, from, to),
      managerApi.getPurchaseOrders(from, to),
      managerApi.getExpenseReport(from, to),
      managerApi.getSupplierPayments(from, to),
      managerApi.getProfitLossReport(from, to),
      managerApi.getPettyCashBalance(),
    ]).then(([sales, refunds, pos, expenses, suppliers, pl, petty]) => {
      if (sales.status === 'fulfilled') setSalesReport(sales.value || { weeklySales: [], totalRevenue: 0 })
      else setReportError('Failed to load sales data.')

      const pendingRefunds = refunds.status === 'fulfilled'
        ? (refunds.value || []).filter((r) => r.status === 'pending').map((r) => ({
            id: r.request_id,
            type: 'Return',
            amount: `₱${Number(r.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
            from: r.cashier,
            time: formatRelTime(r.requested_at),
          }))
        : []
      const pendingPOs = pos.status === 'fulfilled'
        ? (pos.value || []).filter((po) => po.status === 'Pending').map((po) => ({
            id: po.purchase_order_id,
            type: 'Purchase Order',
            amount: `₱${Number(po.total_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
            from: po.supplier_name,
            time: po.created_at ? formatRelTime(po.created_at) : '—',
          }))
        : []
      const allPending = [...pendingRefunds, ...pendingPOs]
      setPendingCount(allPending.length)
      setPendingList(allPending.slice(0, 5))

      if (expenses.status === 'fulfilled') setExpenseReport(expenses.value || { categories: [], totalExpenses: 0 })
      if (suppliers.status === 'fulfilled') setSupplierPayments(suppliers.value || [])
      if (pl.status === 'fulfilled') setProfitLoss(pl.value || { totalRevenue: 0, totalExpenses: 0, netProfit: 0 })
      if (petty.status === 'fulfilled') setPettyCash(petty.value || { balance: 0, ceiling: 5000 })
    }).finally(() => setReportLoading(false))
  }, [appliedRange.from, appliedRange.to])

  useEffect(() => { fetchAll() }, [fetchAll])
  useDashboardRefresh(fetchAll, { pollIntervalMs: 30000 })
  useEffect(() => {
    const onSaleCompleted = () => fetchAll()
    window.addEventListener(POS_SALE_COMPLETED_EVENT, onSaleCompleted)
    return () => window.removeEventListener(POS_SALE_COMPLETED_EVENT, onSaleCompleted)
  }, [fetchAll])

  // Reset date and sort selection back to default dashboard view
  const resetFilters = () => {
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedRange({
      from: def.start.toISOString().slice(0, 10),
      to: def.end.toISOString().slice(0, 10),
    })
    setSortFilter('monthly')
  }

  // KPI cards — all values are database-backed
  const fmt = (n) => `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const verifiedDailySales = Number(salesReport.totalRevenue || 0)
  const totalExpensesMtd = Number(expenseReport.totalExpenses || 0)
  const unpaidSuppliers = supplierPayments.filter((sp) => sp.status !== 'Paid')
  const supplierPaymentsDue = unpaidSuppliers.reduce((sum, sp) => sum + (sp.amountRaw || 0), 0)
  const grossRevenueMtd = Number(salesReport.totalRevenue || 0)
  const netProfitMtd = Number(profitLoss.netProfit || 0)
  const stats = [
    { label: 'Verified Daily Sales', value: fmt(verifiedDailySales), change: '', trend: 'up', icon: DollarSign, colorClass: 'accounting-stat-icon--emerald' },
    { label: 'Pending Approvals', value: String(pendingCount), change: pendingCount > 0 ? 'Action needed' : 'All cleared', trend: pendingCount > 0 ? 'down' : 'up', icon: ClipboardList, colorClass: 'accounting-stat-icon--amber' },
    { label: 'Total Expenses (MTD)', value: fmt(totalExpensesMtd), change: '', trend: 'up', icon: Receipt, colorClass: 'accounting-stat-icon--red' },
    { label: 'Supplier Payments Due', value: fmt(supplierPaymentsDue), change: unpaidSuppliers.length > 0 ? `${unpaidSuppliers.length} unpaid` : 'All settled', trend: unpaidSuppliers.length > 0 ? 'down' : 'up', icon: Truck, colorClass: 'accounting-stat-icon--purple' },
    { label: 'Gross Revenue (MTD)', value: fmt(grossRevenueMtd), change: '', trend: grossRevenueMtd >= 0 ? 'up' : 'down', icon: Wallet, colorClass: 'accounting-stat-icon--blue' },
    { label: 'Net Profit (MTD)', value: fmt(netProfitMtd), change: '', trend: netProfitMtd >= 0 ? 'up' : 'down', icon: TrendingUp, colorClass: 'accounting-stat-icon--emerald' },
  ]

  // Bar chart values for revenue over time based on database-backed sales report when available
  const weeklyBars = (salesReport.weeklySales || []).slice(0, 7).map((w) => Math.round((w.revenue || 0) / 1000))
  const weeklyCategories = (salesReport.weeklySales || []).length
    ? (salesReport.weeklySales || []).map((_, i) => `Week ${(salesReport.weeklySales || []).length - i}`)
    : []
  const fallbackBars = sortFilter === 'daily' ? new Array(DAILY_LABELS.length).fill(0) : new Array(MONTHLY_LABELS.length).fill(0)
  const fallbackLabels = sortFilter === 'daily' ? DAILY_LABELS : MONTHLY_LABELS
  const revenueBars = weeklyBars.length ? weeklyBars : fallbackBars
  const revenueLabels = weeklyCategories.length ? weeklyCategories : fallbackLabels

  // Quick financial indicators — derived from live API data
  const overdueSuppliers = supplierPayments.filter((sp) => sp.status === 'Overdue')
  const overdueAmount = overdueSuppliers.reduce((sum, sp) => sum + (sp.amountRaw || 0), 0)
  const pettyCashRatio = Number(pettyCash.ceiling || 5000) > 0 ? Number(pettyCash.balance || 0) / Number(pettyCash.ceiling || 5000) : 0
  const pettyCashStatus = pettyCashRatio >= 0.5 ? 'green' : pettyCashRatio >= 0.2 ? 'amber' : 'red'
  const pendingReturnCount = pendingList.filter((p) => p.type === 'Return').length
  const financialIndicators = [
    {
      label: 'Monthly Net Sales',
      status: grossRevenueMtd > 0 ? 'green' : 'amber',
      text: grossRevenueMtd > 0 ? `${fmt(grossRevenueMtd)} — On Track` : 'No sales recorded this month',
    },
    {
      label: 'Petty Cash Fund',
      status: pettyCashStatus,
      text: `${fmt(pettyCash.balance)} remaining${pettyCashStatus !== 'green' ? ' — Monitor' : ''}`,
    },
    {
      label: 'Overdue Supplier Payments',
      status: overdueSuppliers.length > 0 ? 'red' : 'green',
      text: overdueSuppliers.length > 0
        ? `${overdueSuppliers.length} payment${overdueSuppliers.length > 1 ? 's' : ''} overdue (${fmt(overdueAmount)})`
        : 'No overdue payments',
    },
    {
      label: 'Pending Return Requests',
      status: pendingReturnCount > 0 ? 'amber' : 'green',
      text: pendingReturnCount > 0
        ? `${pendingReturnCount} return request${pendingReturnCount > 1 ? 's' : ''} awaiting approval`
        : 'No pending returns',
    },
  ]

  return (
    <div className="admin-module admin-dashboard-module admin-animate-fade-in">
      <SectionHeader title="Financial Overview" subtitle="Real-time financial monitoring — sales, expenses, cash flow, and approvals. Data is based on verified daily sales, pending approvals, and expense records from the database." />

      {/* Toolbar section: controls for date range and revenue aggregation */}
      <div className="admin-dashboard-toolbar">
        <div className="admin-dashboard-filter-group">
          <label className="admin-dashboard-filter-label">Date range</label>
          <div className="admin-dashboard-date-row">
            <DateRangePicker
              value={dateRange}
              onChange={(range) => setDateRange(range)}
              onApply={applyFilters}
              placeholder="Select date range"
            />
            <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters} title="Reset date" aria-label="Reset date">
              <RefreshCcw size={18} />
            </button>
            <div className="admin-dashboard-sort-dropdown-wrap" ref={sortRef}>
              <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only admin-dashboard-sort-btn" onClick={() => setSortOpen((o) => !o)} aria-label="Filter" aria-expanded={sortOpen}>
                <Filter size={18} />
              </button>
              {sortOpen && (
                <div className="admin-dashboard-sort-dropdown">
                  {['daily', 'monthly', 'annual'].map((mode) => (
                    <button key={mode} type="button" className={sortFilter === mode ? 'active' : ''} onClick={() => { setSortFilter(mode); setSortOpen(false); }}>
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn-primary admin-dashboard-export-pdf"
          onClick={async () => {
            setPdfExportMode(true)
            await new Promise((r) => setTimeout(r, 100))
            await new Promise((r) => requestAnimationFrame(r))
            await new Promise((r) => setTimeout(r, 700))
            const getChartData = (ref, title) => {
              try {
                const echartsRef = ref?.current
                const inst = typeof echartsRef?.getEchartsInstance === 'function' ? echartsRef.getEchartsInstance() : null
                return inst
                  ? { dataUrl: inst.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' }), title }
                  : null
              } catch { return null }
            }
            const chartItems = [getChartData(chartRefRevenue, 'Revenue Trend')].filter((c) => c?.dataUrl)
            const columns = ['Metric', 'Value']
            const rows = stats.map((s) => [s.label, s.value])
            await exportReportToPdf({
              title: 'Financial Overview (Accounting)',
              subtitle: `Exported ${new Date().toLocaleString()}`,
              filename: 'accounting-dashboard.pdf',
              sections: [
                {
                  charts: chartItems,
                  tables: [{ columns, rows }],
                },
              ],
            })
            setPdfExportMode(false)
          }}
        >
          <FileDown size={18} /> Export to PDF
        </button>
      </div>

      {/* Stats grid: top-level KPI cards for the dashboard */}
      <div className="admin-stats-grid">
        {stats.map((stat, idx) => {
          const statRoutes = {
            'Verified Daily Sales': '/accounting/tracking/daily-sales',
            'Pending Approvals': '/accounting/approvals/returns',
            'Total Expenses (MTD)': '/accounting/tracking/expenses',
            'Supplier Payments Due': '/accounting/tracking/supplier-payments',
            'Gross Revenue (MTD)': '/accounting/reports/sales',
            'Net Profit (MTD)': '/accounting/reports/profit-loss',
          }
          const target = statRoutes[stat.label]
          return (
            <Card
              key={idx}
              className="admin-stat-card admin-stat-card--box"
              hover
              onClick={target ? (e) => { e.preventDefault(); navigate(target); } : undefined}
              role={target ? 'button' : undefined}
              tabIndex={target ? 0 : undefined}
            >
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">{stat.label}</p>
                <div className={`admin-stat-icon ${stat.colorClass}`}>
                  <stat.icon size={20} />
                </div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">{stat.value}</h3>
                <div className="admin-stat-change-row">
                  <span className={stat.trend === 'up' ? 'positive' : 'negative'}>{stat.change}</span>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Revenue chart + pending approvals side-by-side layout */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card
          className="admin-card admin-chart-card"
          hover
          onClick={(e) => { e.preventDefault(); navigate('/accounting/reports/sales'); }}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <h3>Revenue Trend ({sortFilter === 'daily' ? 'This Week' : 'This Year'})</h3>
            <span className="card-change positive">+18%</span>
          </div>
          <div style={{ pointerEvents: 'none' }}>
            <EChartsBar ref={chartRefRevenue} categories={revenueLabels} series={revenueBars} height={220} valueFormatter="₱%sk" theme={pdfExportMode ? 'light' : null} />
          </div>
          <div className="admin-chart-interpretation">
            <strong>Factors:</strong> Aggregated revenue by period from sales data. <strong>What to do:</strong> Track growth and seasonality; align expenses and staffing with revenue peaks.
          </div>
        </Card>

        <Card
          className="admin-card"
          hover
          onClick={(e) => { e.preventDefault(); navigate('/accounting/approvals/returns'); }}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <h3>Pending Approvals</h3>
            <span style={{ fontSize: '0.8rem', color: 'rgba(251,191,36,0.9)', fontWeight: 600 }}>{pendingCount} pending</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {pendingList.length === 0
              ? <div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.45)', padding: '12px 0' }}>No pending approvals.</div>
              : pendingList.map((item) => (
                <div key={item.id} className="accounting-summary-item">
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.92)' }}>{item.id} — {item.type}</div>
                    <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.55)', marginTop: 2 }}>{item.from} · {item.time}</div>
                  </div>
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{item.amount}</span>
                </div>
              ))}
          </div>
          <div className="admin-chart-interpretation admin-chart-interpretation--compact">
            <strong>Factors:</strong> Returns and purchase orders awaiting your approval. <strong>What to do:</strong> Review and approve or reject from Approvals to keep workflows moving.
          </div>
        </Card>
      </div>

      {/* Financial indicators + expense breakdown summary */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card
          className="admin-card"
          hover
          onClick={(e) => { e.preventDefault(); navigate('/accounting/tracking/income-breakdown'); }}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <h3>Quick Financial Indicators</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {financialIndicators.map((ind, i) => (
              <div key={i} className="accounting-indicator-row">
                <span className={`accounting-indicator-dot accounting-indicator-dot--${ind.status}`} />
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>{ind.label}:</span>
                <span className="accounting-indicator-text">{ind.text}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card
          className="admin-card"
          hover
          onClick={(e) => { e.preventDefault(); navigate('/accounting/tracking/expenses'); }}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <h3>Expense Summary (MTD)</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {expenseReport.categories.length === 0
              ? <div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.45)', padding: '12px 0' }}>No expenses recorded this month.</div>
              : expenseReport.categories.slice(0, 5).map((exp, i) => {
                  const total = expenseReport.categories.slice(0, 5).length
                  return (
                    <div key={i} style={{ padding: '10px 0', borderBottom: i < total - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.8)' }}>{exp.category}</span>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.95)' }}>{fmt(exp.amount)}</span>
                      </div>
                      <div className="accounting-progress-bar">
                        <div className="accounting-progress-fill accounting-progress-fill--purple" style={{ width: `${Math.round(exp.pct || 0)}%` }} />
                      </div>
                    </div>
                  )
                })}
          </div>
        </Card>
      </div>
    </div>
  )
}
