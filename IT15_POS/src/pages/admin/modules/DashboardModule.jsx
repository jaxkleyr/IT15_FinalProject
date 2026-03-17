/* ============================================================
   FILE: DashboardModule.jsx
   PURPOSE: Displays the main admin dashboard with stats cards,
            revenue analytics charts, store signup charts, and
            subscription trend data.
   ============================================================ */

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Store,
  CreditCard,
  AlertCircle,
  TrendingUp,
  Filter,
  RefreshCcw,
  FileDown,
  Loader2,
} from 'lucide-react'

import { Card, SectionHeader } from '../AdminComponents'
import { DateRangePicker } from '../DateRangePicker'
import { EChartsBar, EChartsLine, EChartsPie } from '../../../components/charts'
import { poseraApiService } from '../../../services/poseraApiService'
import { exportReportToPdf } from '../../../utils/exportPdf'
import { useDashboardRefresh } from '../../../hooks/useDashboardRefresh'
import '../admin-ui.css'

import { DASHBOARD_DAILY_LABELS, DASHBOARD_MONTHLY_LABELS } from './_shared'

/* ----------------------------------------------------------
   COMPONENT: DashboardModule
   PURPOSE: Displays the main admin dashboard with stats cards,
            revenue analytics charts, store signup charts, and
            subscription trend data. Supports daily/monthly/annual
            filtering and date range selection.
   ---------------------------------------------------------- */
export function DashboardModule() {
  const navigate = useNavigate()
  // Returns date range for current month (1st of month to today)
  const getDefaultRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    return { start, end: now }
  }
  // Date range state for filtering dashboard data
  const [dateRange, setDateRange] = useState(() => getDefaultRange())
  // Chart granularity: 'daily' | 'monthly' | 'annual'
  const [sortFilter, setSortFilter] = useState('monthly')
  // Applied date range as ISO strings (from/to) for display/export
  const [appliedRange, setAppliedRange] = useState(() => {
    const def = getDefaultRange()
    return {
      from: def.start.toISOString().slice(0, 10),
      to: def.end.toISOString().slice(0, 10),
    }
  })
  // Dropdown visibility for filter (daily/monthly/annual)
  const [dashboardSortOpen, setDashboardSortOpen] = useState(false)
  // When true, charts render in light theme so PDF export has visible labels/numbers (dark text on white)
  const [pdfExportMode, setPdfExportMode] = useState(false)
  // Ref for click-outside detection to close filter dropdown
  const dashboardSortRef = useRef(null)

  // Close filter dropdown when clicking outside
  useEffect(() => {
    if (!dashboardSortOpen) return
    const handleClick = (e) => {
      if (dashboardSortRef.current && !dashboardSortRef.current.contains(e.target)) setDashboardSortOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [dashboardSortOpen])

  // Apply current date range to filter state
  const applyFilters = (range) => {
    const r = range || dateRange
    setAppliedRange({
      from: r.start ? r.start.toISOString().slice(0, 10) : '',
      to: r.end ? r.end.toISOString().slice(0, 10) : '',
    })
  }
  // Reset date range and filter to default (current month)
  const resetFilters = () => {
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedRange({
      from: def.start.toISOString().slice(0, 10),
      to: def.end.toISOString().slice(0, 10),
    })
    setSortFilter('monthly')
  }

  const [stats, setStats] = useState([
    { label: 'Total Stores', value: '—', change: '', trend: 'up', icon: Store, colorClass: 'admin-stat-icon--blue' },
    { label: 'Active Subscriptions', value: '—', change: '', trend: 'up', icon: CreditCard, colorClass: 'admin-stat-icon--emerald' },
    { label: 'Monthly Revenue', value: '—', change: '', trend: 'up', icon: TrendingUp, colorClass: 'admin-stat-icon--indigo' },
    { label: 'System Alerts', value: '—', change: '', trend: 'down', icon: AlertCircle, colorClass: 'admin-stat-icon--amber' },
  ])
  const [charts, setCharts] = useState(null)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const chartRefRevenue = useRef(null)
  const chartRefLine = useRef(null)
  const chartRefSignups = useRef(null)
  const chartRefPie = useRef(null)
  const chartRefTrend = useRef(null)

    const fetchDashboard = useCallback(() => {
    setDashboardLoading(true)
    const from = appliedRange.from || undefined
    const to = appliedRange.to || undefined
    Promise.all([
      poseraApiService.get(`/api/dashboard/stats?from=${from || ''}&to=${to || ''}`),
      poseraApiService.get(`/api/dashboard/charts?period=${sortFilter}&from=${from || ''}&to=${to || ''}`),
    ]).then(([statsRes, chartsRes]) => {
      setDashboardLoading(false)
      if (statsRes.ok && statsRes.data) {
        const d = statsRes.data
        const fmtDelta = (val) => {
          if (!val) return ''
          const sign = val > 0 ? '+' : ''
          return `${sign}${val.toLocaleString()}`
        }
        const fmtCurrencyDelta = (val) => {
          if (!val) return ''
          const sign = val > 0 ? '+' : ''
          return `${sign}₱${Math.abs(val).toLocaleString()}`
        }
        setStats([
          { label: 'Total Stores', value: (d.totalStores ?? 0).toLocaleString(), change: fmtDelta(d.totalStoresDelta), trend: (d.totalStoresDelta ?? 0) >= 0 ? 'up' : 'down', icon: Store, colorClass: 'admin-stat-icon--blue' },
          { label: 'Active Subscriptions', value: (d.activeSubscriptions ?? 0).toLocaleString(), change: fmtDelta(d.activeSubscriptionsDelta), trend: (d.activeSubscriptionsDelta ?? 0) >= 0 ? 'up' : 'down', icon: CreditCard, colorClass: 'admin-stat-icon--emerald' },
          { label: 'Monthly Revenue', value: `₱${Number(d.monthlyRevenue ?? 0).toLocaleString()}`, change: fmtCurrencyDelta(d.monthlyRevenueDelta), trend: (d.monthlyRevenueDelta ?? 0) >= 0 ? 'up' : 'down', icon: TrendingUp, colorClass: 'admin-stat-icon--indigo' },
          { label: 'System Alerts', value: String(d.systemAlertsCount ?? 0), change: '', trend: 'down', icon: AlertCircle, colorClass: 'admin-stat-icon--amber' },
        ])
      }
      if (chartsRes.ok && chartsRes.data) {
        setCharts(chartsRes.data)
      } else {
        setCharts(null)
      }
    }).catch(() => { setDashboardLoading(false); setCharts(null) })
  }, [appliedRange.from, appliedRange.to, sortFilter])

  useEffect(() => { fetchDashboard() }, [fetchDashboard])

  // Auto-refresh when user returns to tab and every 60s so new subscriptions and revenue stay in sync
  useDashboardRefresh(fetchDashboard, { pollIntervalMs: 60000 })

  const revenueLabels = charts?.revenueLabels?.length ? charts.revenueLabels : (sortFilter === 'daily' ? DASHBOARD_DAILY_LABELS : DASHBOARD_MONTHLY_LABELS)
  const revenueBars = charts?.revenueSeries?.length ? charts.revenueSeries.map((v) => Number(v)) : (sortFilter === 'daily' ? [0, 0, 0, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  const storeSignupLabels = charts?.signupLabels?.length ? charts.signupLabels : revenueLabels
  const storeSignupBars = charts?.signupSeries?.length ? charts.signupSeries : revenueBars
  const pieData = charts?.subscriptionsByPlan?.length ? charts.subscriptionsByPlan.map((p) => ({ name: p.planName, value: p.count })) : [{ name: 'No data', value: 1 }]
  const trendLabels = charts?.trendLabels?.length ? charts.trendLabels : []
  const trendSeries = charts?.trendSeries?.length ? charts.trendSeries.map((v) => Number(v)) : []

  const revenueInterpretation = sortFilter === 'daily'
    ? 'Factors: Each bar is total completed sales per day from all stores in this date range (from the Sales table). Peaks on certain weekdays mean those are your busiest processing days. What to do: Protect uptime and monitoring on peak days and consider targeted promos on weaker days to smooth the curve.'
    : 'Factors: Each bar is total completed revenue per month across the platform based on real transaction data. Strong months are driven by active, high‑revenue stores. What to do: Double down on regions and plans that contribute most to high bars and run win‑back campaigns where growth is flat.'
  const storeSignupInterpretation = sortFilter === 'daily'
    ? 'Factors: Bars use company signup dates from the database to show how many new stores registered each day. Spikes often come from campaigns or referrals. What to do: Repeat campaigns around strong days, and investigate dips for issues in onboarding or marketing reach.'
    : 'Factors: Monthly bars combine all new store registrations for the POSÉRA platform. Rising bars mean marketing and referrals are working. What to do: Ensure onboarding capacity matches growth, and focus support and training on cohorts launched in months with the highest bars.'

  return (
    <div className="admin-module admin-dashboard-module admin-animate-fade-in">
      <SectionHeader title="Platform Overview" subtitle="Real-time insights across the POSÉRA ecosystem." />
      {/* Toolbar: date picker, filter dropdown, export PDF */}
      <div className="admin-dashboard-toolbar">
        <div className="admin-dashboard-filter-group">
          <label className="admin-dashboard-filter-label">Date range</label>
          <div className="admin-dashboard-date-row">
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
            <div className="admin-dashboard-sort-dropdown-wrap" ref={dashboardSortRef}>
              <button
                type="button"
                className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only admin-dashboard-sort-btn"
                onClick={() => setDashboardSortOpen((o) => !o)}
                aria-label="Filter (Daily, Monthly, Annual)"
                aria-expanded={dashboardSortOpen}
              >
                <Filter size={18} />
              </button>
              {dashboardSortOpen && (
                <div className="admin-dashboard-sort-dropdown">
                  {['daily', 'monthly', 'annual'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={sortFilter === mode ? 'active' : ''}
                      onClick={() => { setSortFilter(mode); setDashboardSortOpen(false); }}
                    >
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
            // Render charts in light theme so labels/numbers are dark and visible in PDF
            setPdfExportMode(true)
            // Wait for React to re-render charts with light theme, then for ECharts to paint
            await new Promise((r) => setTimeout(r, 100))
            await new Promise((r) => requestAnimationFrame(r))
            await new Promise((r) => setTimeout(r, 700))
            const getChartData = (ref) => {
              try {
                const echartsRef = ref?.current
                const inst = typeof echartsRef?.getEchartsInstance === 'function' ? echartsRef.getEchartsInstance() : null
                return inst
                  ? inst.getDataURL({
                      type: 'png',
                      pixelRatio: 2,
                      backgroundColor: '#ffffff',
                    })
                  : null
              } catch { return null }
            }
            const chartItems = [
              { ref: chartRefRevenue, title: 'Revenue Analytics' },
              { ref: chartRefLine, title: 'Revenue Trend (Line)' },
              { ref: chartRefSignups, title: 'New Store Signups' },
              { ref: chartRefPie, title: 'Subscriptions by Plan' },
              { ref: chartRefTrend, title: 'Subscription Trend' },
            ]
            const chartsForPdf = chartItems
              .map(({ ref, title }) => ({ dataUrl: getChartData(ref), title }))
              .filter((c) => c.dataUrl)
            const columns = ['Metric', 'Value']
            const rows = stats.map((s) => [s.label, s.value])
            if (appliedRange.from || appliedRange.to) {
              rows.push(['Date range', `${appliedRange.from || '—'} to ${appliedRange.to || '—'}`])
            }
            rows.push(['Period', sortFilter.charAt(0).toUpperCase() + sortFilter.slice(1)])

            await exportReportToPdf({
              title: 'Platform Overview (Admin Dashboard)',
              subtitle: `Exported ${new Date().toLocaleString()}`,
              filename: 'admin-dashboard.pdf',
              sections: [
                {
                  charts: chartsForPdf,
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
      {dashboardLoading && (
        <div style={{ textAlign: 'center', padding: 24, color: 'rgba(255,255,255,0.6)' }}>
          <Loader2 size={28} className="admin-btn-loading-spinner" style={{ margin: '0 auto 8px', display: 'block' }} />
          <span>Loading dashboard…</span>
        </div>
      )}
      {/* Stats grid: Total Stores, Active Subscriptions, Revenue, Alerts */}
      {!dashboardLoading && <div className="admin-stats-grid">
        {stats.map((stat, idx) => {
          const statRoutes = {
            'Total Stores': '/admin/stores',
            'Active Subscriptions': '/admin/subscriptions',
            'Monthly Revenue': '/admin/reports/financial',
            'System Alerts': '/admin/audit-logs',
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
      </div>}
      {/* Charts grid: Revenue Analytics, Revenue Trend (line), Store Signups, Subscriptions by Plan */}
      <div className="admin-dashboard-charts-grid">
        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/admin/reports/financial')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Revenue Analytics</h3>
          </div>
          <EChartsBar ref={chartRefRevenue} categories={revenueLabels} series={revenueBars} height={220} valueFormatter="₱%sk" theme={pdfExportMode ? 'light' : null} />
          <div className="admin-chart-interpretation">
            <strong>Super Admin insight:</strong> {revenueInterpretation}
          </div>
        </Card>
        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/admin/reports/growth')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Revenue Trend (Line)</h3>
          </div>
          <EChartsLine ref={chartRefLine} categories={storeSignupLabels} series={storeSignupBars} height={220} theme={pdfExportMode ? 'light' : null} />
          <div className="admin-chart-interpretation">
            <strong>Super Admin insight:</strong> {storeSignupInterpretation}
          </div>
        </Card>
        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/admin/reports/growth')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">New Store Signups</h3>
          </div>
          <EChartsBar ref={chartRefSignups} categories={storeSignupLabels} series={storeSignupBars} height={220} theme={pdfExportMode ? 'light' : null} />
          <div className="admin-chart-interpretation">
            <strong>Super Admin insight:</strong> {storeSignupInterpretation}
          </div>
        </Card>
        <Card
          className="admin-chart-card"
          hover
          onClick={() => navigate('/admin/subscriptions')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Subscriptions by Plan (Pie)</h3>
          </div>
          <EChartsPie ref={chartRefPie} data={pieData} height={240} theme={pdfExportMode ? 'light' : null} />
          <div className="admin-chart-interpretation">
            <strong>Super Admin insight:</strong> Basic leads; consider promotions to Premium and Enterprise to increase ARPU.
          </div>
        </Card>
      </div>
      {/* Bottom row: Subscription Trend chart + System Alerts card */}
      <div className="admin-dashboard-grid">
        <Card
          className="admin-chart-card admin-chart-card--wide"
          hover
          onClick={() => navigate('/admin/reports/growth')}
        >
          <div className="admin-chart-header">
            <h3 className="admin-chart-title">Subscription Trend (Active %)</h3>
          </div>
          <EChartsBar ref={chartRefTrend} categories={trendLabels.length ? trendLabels : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul']} series={trendSeries.length ? trendSeries : [0, 0, 0, 0, 0, 0, 0]} height={220} valueFormatter="%s%" theme={pdfExportMode ? 'light' : null} />
          <div className="admin-chart-interpretation">
            <strong>Super Admin insight:</strong> Churn remains under 8%. Keep current onboarding and support; consider a win-back campaign for stores that paused.
          </div>
        </Card>
        <Card
          className="admin-alerts-card"
          hover
          onClick={() => navigate('/admin/audit-logs')}
        >
          <div className="admin-alerts-header">
            <h3 className="admin-alerts-title">System Alerts</h3>
            <span className="admin-alerts-badge">3 New</span>
          </div>
          <div className="admin-alerts-list">
            {[
              { title: 'Payment Gateway Latency', time: '2m ago', type: 'warning' },
              { title: 'New Store Registration', time: '15m ago', type: 'success' },
              { title: 'Failed Backup: Asia', time: '3h ago', type: 'error' },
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
            <strong>Super Admin insight:</strong> Resolve Payment Gateway Latency first; then run the Asia backup. New Store Registration is informational.
          </div>
        </Card>
      </div>
    </div>
  )
}

