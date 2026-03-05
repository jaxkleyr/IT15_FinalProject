/* ============================================================
   FILE: OwnerDashboard.jsx
   PURPOSE: Executive overview dashboard for the Owner, showing
            revenue, profit, inventory, employee activity, and
            other high‑level KPIs with simple visualizations.
   ============================================================ */

// Core React hooks for local state, side‑effects, and DOM refs
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
// Icon set used across dashboard stat cards and toolbar
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  AlertTriangle,
  Users,
  Package,
  FileDown,
  RefreshCcw,
  Filter,
  Loader2,
} from 'lucide-react'
// Shared admin UI components for cards and section headers
import { Card, SectionHeader } from '../admin/AdminComponents'
import { DateRangePicker } from '../admin/DateRangePicker'
import { EChartsBar, EChartsLine, EChartsPie } from '../../components/charts'
import { ownerApiService } from '../../services/ownerApiService'
import { exportTableToPdf } from '../../utils/exportPdf'
import '../admin/admin-ui.css'
import '../admin/AdminDashboard.css'

// Static axis labels for the revenue/profit charts
const DAILY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHLY_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Main owner dashboard component: surfaces key KPIs and insights
// for business performance, inventory health, and employee activity.
export function OwnerDashboard() {
  const navigate = useNavigate()
  // Helper for computing the default date range (current month)
  const getDefaultRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    return { start, end: now }
  }
  // Date filtering state for the dashboard queries
  const [dateRange, setDateRange] = useState(() => getDefaultRange())
  const [sortFilter, setSortFilter] = useState('monthly')
  const chartRefRevenue = useRef(null)
  const chartRefProfit = useRef(null)
  const chartRefPie = useRef(null)
  const chartRefActivity = useRef(null)
  const chartRefInventory = useRef(null)
  const [appliedRange, setAppliedRange] = useState(() => {
    const def = getDefaultRange()
    return { from: def.start.toISOString().slice(0, 10), to: def.end.toISOString().slice(0, 10) }
  })
  // Dropdown UI state for the "Daily / Monthly / Annual" filter
  const [sortOpen, setSortOpen] = useState(false)
  const sortRef = useRef(null)

  // Store-scoped dashboard data from API (this store only — no mixing with other stores)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [apiStats, setApiStats] = useState(null)
  const [apiCharts, setApiCharts] = useState(null)

  // Close the sort mode dropdown when clicking outside its container
  useEffect(() => {
    if (!sortOpen) return
    const handleClick = (e) => {
      if (sortRef.current && !sortRef.current.contains(e.target)) setSortOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [sortOpen])

  // Fetch store-scoped stats and charts (owner's store only)
  useEffect(() => {
    let cancelled = false
    setDashboardLoading(true)
    const from = appliedRange.from || undefined
    const to = appliedRange.to || undefined
    const period = sortFilter === 'annual' ? 'monthly' : sortFilter
    Promise.all([
      ownerApiService.getDashboardStats(),
      ownerApiService.getDashboardCharts(from, to, period),
    ]).then(([statsRes, chartsRes]) => {
      if (cancelled) return
      setDashboardLoading(false)
      if (statsRes.ok && statsRes.data) setApiStats(statsRes.data)
      else setApiStats(null)
      if (chartsRes.ok && chartsRes.data) setApiCharts(chartsRes.data)
      else setApiCharts(null)
    }).catch(() => {
      if (!cancelled) { setDashboardLoading(false); setApiStats(null); setApiCharts(null) }
    })
    return () => { cancelled = true }
  }, [appliedRange.from, appliedRange.to, sortFilter])

  // Handler: apply the current date range to the human‑readable
  // appliedRange summary (used for display / export context).
  const applyFilters = () => setAppliedRange({
    from: dateRange.start ? dateRange.start.toISOString().slice(0, 10) : '',
    to: dateRange.end ? dateRange.end.toISOString().slice(0, 10) : '',
  })
  // Handler: reset date and sort controls back to the default view
  const resetFilters = () => {
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedRange({ from: def.start.toISOString().slice(0, 10), to: def.end.toISOString().slice(0, 10) })
    setSortFilter('monthly')
  }

  // High‑level KPI cards: use store-scoped API data when available
  const monthlyRevenue = apiStats != null && Number.isFinite(apiStats.monthlyRevenue)
    ? Number(apiStats.monthlyRevenue)
    : 0
  const monthlyRevenueFormatted = `₱${monthlyRevenue.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
  const estimatedNetProfit = Math.round(monthlyRevenue * 0.35)
  const netProfitFormatted = `₱${estimatedNetProfit.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
  const stats = [
    { label: 'Monthly Revenue', value: monthlyRevenueFormatted, change: '', trend: 'up', icon: DollarSign, colorClass: 'admin-stat-icon--emerald' },
    { label: 'Net Profit', value: netProfitFormatted, change: '', trend: 'up', icon: TrendingUp, colorClass: 'admin-stat-icon--indigo' },
    { label: 'Active Plan', value: apiStats?.activeSubscriptions != null ? String(apiStats.activeSubscriptions) : '0', change: '', trend: 'up', icon: ShoppingCart, colorClass: 'admin-stat-icon--blue' },
    { label: 'Low Stock Alerts', value: 'N/A', change: '', trend: 'down', icon: AlertTriangle, colorClass: 'admin-stat-icon--amber' },
  ]

  // Chart data: use store-scoped revenue from API when available
  const revenueSeries = apiCharts?.revenueSeries?.length ? apiCharts.revenueSeries.map((v) => Number(v)) : []
  const revenueLabels = revenueSeries.length && apiCharts?.revenueLabels?.length
    ? apiCharts.revenueLabels
    : (sortFilter === 'daily' ? DAILY_LABELS : MONTHLY_LABELS)
  const revenueBars = revenueSeries.length
    ? revenueSeries
    : (sortFilter === 'daily' ? new Array(DAILY_LABELS.length).fill(0) : new Array(MONTHLY_LABELS.length).fill(0))

  // Chart data for profit trend line chart (derived from revenue when available)
  const profitSeries = revenueSeries.length
    ? revenueSeries.map((v) => Math.round(v * 0.35))
    : []
  const profitLabels = profitSeries.length ? revenueLabels : (sortFilter === 'daily' ? DAILY_LABELS : MONTHLY_LABELS)
  const profitBars = profitSeries.length
    ? profitSeries
    : (sortFilter === 'daily' ? new Array(DAILY_LABELS.length).fill(0) : new Array(MONTHLY_LABELS.length).fill(0))

  // Natural‑language insights that interpret the revenue chart
  const revenueInterpretation = sortFilter === 'daily'
    ? 'Factors: Each bar is completed sales for your store on that day, taken from the live sales data for this range. Taller bars near weekends mean customers buy more then. What to do: Schedule more staff and stock on peak days, and experiment with small promos or bundles on slower days.'
    : 'Factors: Bars show monthly revenue for your store based on actual transaction totals. Growth months are usually driven by a few top‑selling categories. What to do: Invest in those strong categories, trim or re‑price very slow movers, and track how changes move these bars over the next months.'

  // Natural‑language insights that interpret the profit chart
  const profitInterpretation = sortFilter === 'daily'
    ? 'Factors: Higher profit days often combine strong sales with controlled discounts and fewer refunds. Notice where bars dip after promos or issues. What to do: Review discounts, refunds, and waste logs on low‑profit days so you can protect margins on future promos.'
    : 'Factors: The trend line is a simplified view of how profit behaves over the selected period. A gentle upward slope means revenue is outpacing expenses. What to do: Keep controlling waste and operating costs, and avoid deep discounts during already strong periods so the line keeps trending up.'

  // Main dashboard layout
  return (
    <div className="admin-module admin-dashboard-module admin-animate-fade-in">
      {/* Header describing the scope of the owner dashboard */}
      <SectionHeader title="Executive Overview" subtitle="Real-time business insights across sales, inventory, employees, and finance." />
      <div className="admin-dashboard-toolbar">
        {/* Toolbar: date range selector, sort mode, and export actions */}
        <div className="admin-dashboard-filter-group">
          <label className="admin-dashboard-filter-label">Date range</label>
          <div className="admin-dashboard-date-row">
            {/* Primary date range filter used across widgets */}
            <DateRangePicker
              value={dateRange}
              onChange={(range) => {
                setDateRange(range)
                setAppliedRange({
                  from: range.start ? range.start.toISOString().slice(0, 10) : '',
                  to: range.end ? range.end.toISOString().slice(0, 10) : '',
                })
              }}
              onApply={applyFilters}
              placeholder="Select date range"
            />
            <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters} title="Reset date to present" aria-label="Reset date">
              <RefreshCcw size={18} />
            </button>
            {/* Sort (granularity) dropdown: Daily / Monthly / Annual */}
            <div className="admin-dashboard-sort-dropdown-wrap" ref={sortRef}>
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
                      onClick={() => { setSortFilter(mode); setSortOpen(false); }}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        {/* Global export for printing or saving summary as PDF */}
        <button
          type="button"
          className="admin-btn admin-btn-primary admin-dashboard-export-pdf"
          onClick={async () => {
            const getChartData = (ref, title) => {
              try {
                const inst = ref?.current?.getEchartsInstance?.()
                return inst ? { dataUrl: inst.getDataURL({ type: 'png', pixelRatio: 2 }), title } : null
              } catch { return null }
            }
            const chartItems = [
              getChartData(chartRefRevenue, 'Sales Revenue'),
              getChartData(chartRefProfit, 'Profit Trend'),
              getChartData(chartRefPie, 'Sales by Category'),
              getChartData(chartRefActivity, 'Employee Activity'),
              getChartData(chartRefInventory, 'Inventory Health'),
            ].filter((c) => c?.dataUrl)
            const columns = ['Metric', 'Value']
            const rows = stats.map((s) => [s.label, s.value])
            if (appliedRange.from || appliedRange.to) rows.push(['Date range', `${appliedRange.from || '—'} to ${appliedRange.to || '—'}`])
            rows.push(['Period', sortFilter.charAt(0).toUpperCase() + sortFilter.slice(1)])
            await exportTableToPdf({
              title: 'Executive Overview (Owner Dashboard)',
              subtitle: `Exported ${new Date().toLocaleString()}`,
              columns,
              rows,
              filename: 'owner-dashboard.pdf',
              charts: chartItems,
            })
          }}
        >
          <FileDown size={18} /> Export to PDF
        </button>
      </div>

      {dashboardLoading && (
        <div style={{ textAlign: 'center', padding: 24, color: 'rgba(255,255,255,0.6)' }}>
          <Loader2 size={28} className="admin-btn-loading-spinner" style={{ margin: '0 auto 8px', display: 'block' }} />
          <span>Loading your store data…</span>
        </div>
      )}
      {/* Top‑level stats grid (revenue, profit, sales, alerts) — store-scoped */}
      <div className="admin-stats-grid">
        {stats.map((stat, idx) => {
          const statRoutes = {
            'Monthly Revenue': '/owner/reports/analytics',
            'Net Profit': '/owner/reports/analytics',
            'Active Plan': '/owner/billing',
            'Low Stock Alerts': '/owner/reports/inventory',
          }
          const target = statRoutes[stat.label]
          return (
            <Card
              key={idx}
              className="admin-stat-card admin-stat-card--box"
              hover
              onClick={target ? () => navigate(target) : undefined}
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
                  <span className="admin-stat-muted">from last month</span>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Middle section: charts for revenue, profit, category mix, and employee activity */}
      <div className="admin-dashboard-charts-grid">
        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/owner/reports/transactions')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Sales Revenue</h3>
          </div>
          <EChartsBar ref={chartRefRevenue} categories={revenueLabels} series={revenueBars} height={220} valueFormatter="₱%sk" />
          <div className="admin-chart-interpretation">
            <strong>Owner insight:</strong> {revenueInterpretation}
          </div>
        </Card>

        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/owner/reports/accounting')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Profit Trend</h3>
          </div>
          <EChartsLine ref={chartRefProfit} categories={profitLabels} series={profitBars} height={220} lineColor="rgba(16, 185, 129, 0.9)" />
          <div className="admin-chart-interpretation">
            <strong>Owner insight:</strong> {profitInterpretation}
          </div>
        </Card>

        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/owner/reports/inventory')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Sales by Category</h3>
          </div>
          <EChartsPie ref={chartRefPie} data={[{ name: 'Medicines', value: 35 }, { name: 'Beverages', value: 25 }, { name: 'Snacks', value: 20 }, { name: 'Personal Care', value: 20 }]} height={240} />
          <div className="admin-chart-interpretation">
            <strong>Admin insight:</strong> Medicines lead sales. Consider expanding inventory in this category and cross-selling with personal care.
          </div>
        </Card>

        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/owner/employees/managers')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Employee Activity</h3>
          </div>
          <EChartsBar ref={chartRefActivity} categories={['Manager', 'Cashier', 'Accounting']} series={[42, 38, 15]} height={220} valueFormatter="%s actions" />
          <div className="admin-chart-interpretation">
            <strong>Admin insight:</strong> Manager activity is highest. Monitor cashier transactions for efficiency and accounting entries for accuracy.
          </div>
        </Card>
      </div>

      {/* Bottom section: inventory health and alert stream */}
      <div className="admin-dashboard-grid">
        <Card
          className="admin-chart-card admin-chart-card--wide"
          hover
          onClick={() => navigate('/owner/reports/inventory')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Inventory Health</h3>
          </div>
          <EChartsBar ref={chartRefInventory} categories={['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7']} series={[92, 88, 95, 78, 85, 90, 82]} height={220} valueFormatter="%s%" />
          <div className="admin-chart-interpretation">
            <strong>Admin insight:</strong> Stock health is generally strong. Week 4 dip suggests a supply delay — review supplier lead times for that period.
          </div>
        </Card>
        {/* Key alerts and recommended actions feed */}
        <Card
          className="admin-alerts-card"
          hover
          onClick={() => navigate('/owner/approvals/price-change')}
        >
          <div className="admin-alerts-header">
            <h3 className="admin-alerts-title">Alerts & Actions</h3>
            <span className="admin-alerts-badge">5 New</span>
          </div>
          <div className="admin-alerts-list">
            {[
              { title: '7 Products Low Stock', time: '5m ago', type: 'warning' },
              { title: '3 Items Near Expiry', time: '30m ago', type: 'error' },
              { title: 'Refund Request Pending', time: '1h ago', type: 'warning' },
              { title: 'Daily Sales: ₱24.5k', time: '6h ago', type: 'success' },
              { title: 'Price Change Approved', time: '1d ago', type: 'info' },
            ].map((alert, i) => (
              <div key={i} className="admin-alert-item">
                <span className={`admin-alert-dot admin-alert-dot--${alert.type}`} />
                <div>
                  <p className="admin-alert-title">{alert.title}</p>
                  <p className="admin-alert-time">{alert.time}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="admin-chart-interpretation admin-chart-interpretation--compact">
            <strong>Admin insight:</strong> Address low stock and near-expiry items first. Approve pending refund to maintain cashier workflow.
          </div>
        </Card>
      </div>
    </div>
  )
}
