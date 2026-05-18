/* ============================================================
   FILE: ReportsModule.jsx
   PURPOSE: Renders report views from API (database-backed):
            financial (sales), growth (companies/users), health.
            Layout and toolbar match Owner/other report modules.
   ============================================================ */

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { CheckCircle2, DollarSign, FileDown, Loader2, RefreshCcw, TrendingUp, Users } from 'lucide-react'
import { Card, SectionHeader } from '../AdminComponents'
import { DateRangePicker } from '../DateRangePicker'
import { EChartsBar, EChartsLine } from '../../../components/charts'
import { poseraApiService } from '../../../services/poseraApiService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { useDashboardRefresh } from '../../../hooks/useDashboardRefresh'
import '../admin-ui.css'
import '../Reports.css'
import { toLocalDateString } from '../../../utils/dateUtils'

// Report type to display title mapping
const REPORT_TITLES = {
  'rep-financial': 'Financial Reports',
  'rep-growth': 'User Growth Analytics',
  'rep-health': 'System Health Status',
}

const getDefaultRange = () => {
  const now = new Date()
  return { start: new Date(now.getFullYear(), 0, 1), end: now }
}

/* ----------------------------------------------------------
   COMPONENT: ReportsModule
   PURPOSE: Renders different report views based on type prop:
            rep-financial (revenue, taxes, payouts), rep-growth
            (signups, churn, user count), rep-health (system status).
            Same format as other users' reports: SectionHeader,
            Card with toolbar (date range left, Export to PDF right).
   ---------------------------------------------------------- */
export function ReportsModule({ type: reportTypeProp = 'rep-financial' }) {
  const [dateRange, setDateRange] = useState(getDefaultRange)
  const [financial, setFinancial] = useState(null)
  const [growth, setGrowth] = useState(null)
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(false)
  const [pdfExportMode, setPdfExportMode] = useState(false)
  // Incrementing this forces a re-fetch even when date range hasn't changed
  const [refreshKey, setRefreshKey] = useState(0)
  const reportType = reportTypeProp
  const chartRefFinancial = useRef(null)
  const chartRefGrowth = useRef(null)

  const from = dateRange.start ? toLocalDateString(dateRange.start) : ''
  const to = dateRange.end ? toLocalDateString(dateRange.end) : ''

  const resetFilters = () => {
    setDateRange(getDefaultRange())
    setRefreshKey((k) => k + 1)
  }

  const fetchReport = useCallback(() => {
    setLoading(true)
    if (reportType === 'rep-financial') {
      poseraApiService.get(`/api/reports/financial?from=${from}&to=${to}`).then((res) => {
        setLoading(false)
        if (res.ok && res.data) setFinancial(res.data)
        else setFinancial(null)
      }).catch(() => { setLoading(false); setFinancial(null) })
    } else if (reportType === 'rep-growth') {
      poseraApiService.get(`/api/reports/growth?from=${from}&to=${to}`).then((res) => {
        setLoading(false)
        if (res.ok && res.data) setGrowth(res.data)
        else setGrowth(null)
      }).catch(() => { setLoading(false); setGrowth(null) })
    } else if (reportType === 'rep-health') {
      poseraApiService.get('/api/reports/health').then((res) => {
        setLoading(false)
        if (res.ok && res.data) setHealth(res.data)
        else setHealth(null)
      }).catch(() => { setLoading(false); setHealth(null) })
    } else {
      setLoading(false)
    }
  }, [reportType, from, to])

  useEffect(() => { fetchReport() }, [fetchReport, refreshKey])

  // Refetch on tab focus and every 60s so the report stays current as new data arrives
  useDashboardRefresh(fetchReport, { pollIntervalMs: 60000 })

  const renderContent = () => {
    switch (reportType) {
      case 'rep-financial':
        if (loading) {
          return (
            <div className="admin-table-wrap" style={{ padding: 48, textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>
              <Loader2 size={28} className="admin-btn-loading-spinner" style={{ margin: '0 auto 8px', display: 'block' }} />
              Loading…
            </div>
          )
        }
        const br = financial?.breakdown || [0, 0, 0, 0]
        const taxRate = financial?.taxRatePercent ?? 12
        return (
          <div className="admin-animate-fade-in" style={{ paddingTop: 24 }}>
            <p className="admin-report-info" style={{ marginBottom: 16 }}>
              Tax is automatically deducted from gross revenue. Net Revenue = Gross Revenue − Taxes ({taxRate}% VAT).
            </p>
            <div className="admin-stats-grid" style={{ marginBottom: 24 }}>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">Gross Revenue</p>
                  <div className="admin-stat-icon admin-stat-icon--emerald"><DollarSign size={20} /></div>
                </div>
                <h3 className="admin-stat-value">₱{Number(financial?.grossRevenue ?? 0).toLocaleString()}</h3>
              </Card>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">Sales Revenue</p>
                  <div className="admin-stat-icon admin-stat-icon--emerald"><DollarSign size={20} /></div>
                </div>
                <h3 className="admin-stat-value">₱{Number(financial?.salesRevenue ?? 0).toLocaleString()}</h3>
              </Card>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">Subscription Revenue</p>
                  <div className="admin-stat-icon admin-stat-icon--blue"><DollarSign size={20} /></div>
                </div>
                <h3 className="admin-stat-value">₱{Number(financial?.subscriptionRevenue ?? 0).toLocaleString()}</h3>
              </Card>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">Net Revenue (after tax)</p>
                  <div className="admin-stat-icon admin-stat-icon--blue"><DollarSign size={20} /></div>
                </div>
                <h3 className="admin-stat-value">₱{Number(financial?.netRevenue ?? 0).toLocaleString()}</h3>
              </Card>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">Taxes Collected (auto-deducted)</p>
                  <div className="admin-stat-icon admin-stat-icon--indigo"><DollarSign size={20} /></div>
                </div>
                <h3 className="admin-stat-value">₱{Number(financial?.taxesCollected ?? 0).toLocaleString()}</h3>
              </Card>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">Pending Payouts</p>
                  <div className="admin-stat-icon admin-stat-icon--amber"><DollarSign size={20} /></div>
                </div>
                <h3 className="admin-stat-value">₱{Number(financial?.pendingPayouts ?? 0).toLocaleString()}</h3>
              </Card>
            </div>
            <Card className="admin-report-chart-card">
              <div className="admin-report-chart-header"><h3>Financial Breakdown</h3></div>
              <EChartsBar ref={chartRefFinancial} categories={['Gross Revenue', 'Net Revenue', 'Taxes', 'Payouts']} series={br.map((v) => Number(v))} height={280} valueFormatter="₱%sk" theme={pdfExportMode ? 'light' : null} />
            </Card>
            <Card className="admin-report-chart-card" style={{ marginTop: 24 }}>
              <div className="admin-report-chart-header"><h3>Financial Summary (Data Table)</h3></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th style={{ textAlign: 'right' }}>Value (₱)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="admin-table-cell">Gross Revenue</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{Number(financial?.grossRevenue ?? 0).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Sales Revenue</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{Number(financial?.salesRevenue ?? 0).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Subscription Revenue</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{Number(financial?.subscriptionRevenue ?? 0).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Taxes Collected ({taxRate}% VAT, auto-deducted)</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{Number(financial?.taxesCollected ?? 0).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Net Revenue (after tax)</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{Number(financial?.netRevenue ?? 0).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Pending Payouts</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{Number(financial?.pendingPayouts ?? 0).toLocaleString()}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )
      case 'rep-growth':
        if (loading) {
          return (
            <div className="admin-table-wrap" style={{ padding: 48, textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>
              <Loader2 size={28} className="admin-btn-loading-spinner" style={{ margin: '0 auto 8px', display: 'block' }} />
              Loading…
            </div>
          )
        }
        const labels = growth?.monthlyLabels || []
        const series = growth?.monthlySeries || []
        return (
          <div className="admin-animate-fade-in" style={{ paddingTop: 24 }}>
            <div className="admin-stats-grid" style={{ marginBottom: 24 }}>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">New Signups</p>
                  <div className="admin-stat-icon admin-stat-icon--emerald"><TrendingUp size={20} /></div>
                </div>
                <h3 className="admin-stat-value" style={{ color: 'rgba(34, 197, 94, 0.95)' }}>+{(growth?.newSignups ?? 0)}</h3>
              </Card>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">Churn Rate</p>
                  <div className="admin-stat-icon admin-stat-icon--amber"><TrendingUp size={20} /></div>
                </div>
                <h3 className="admin-stat-value" style={{ color: 'rgba(239, 68, 68, 0.95)' }}>{(growth?.churnRate ?? 0)}%</h3>
              </Card>
              <Card className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">Total Users</p>
                  <div className="admin-stat-icon admin-stat-icon--indigo"><Users size={20} /></div>
                </div>
                <h3 className="admin-stat-value">{(growth?.totalUsers ?? 0).toLocaleString()}</h3>
              </Card>
            </div>
            <Card className="admin-report-chart-placeholder-card" style={{ padding: 16 }}>
              <h3 style={{ margin: '0 0 12px 0', fontSize: '1rem' }}>User Growth</h3>
              <EChartsLine ref={chartRefGrowth} categories={labels.length ? labels : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']} series={series.length ? series : [0, 0, 0, 0, 0, 0]} height={260} theme={pdfExportMode ? 'light' : null} />
            </Card>
            <Card className="admin-report-chart-card" style={{ marginTop: 24 }}>
              <div className="admin-report-chart-header"><h3>Growth Summary (Data Table)</h3></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th style={{ textAlign: 'right' }}>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="admin-table-cell">New Signups (period)</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{(growth?.newSignups ?? 0).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Churn Rate</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{(growth?.churnRate ?? 0)}%</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Total Users</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{(growth?.totalUsers ?? 0).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Total Companies</td>
                      <td className="admin-table-cell" style={{ textAlign: 'right' }}>{(growth?.totalCompanies ?? 0).toLocaleString()}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
            {(labels?.length > 0 || series?.length > 0) && (
              <Card className="admin-report-chart-card" style={{ marginTop: 24 }}>
                <div className="admin-report-chart-header"><h3>Monthly New Companies</h3></div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th style={{ textAlign: 'right' }}>New Companies</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(labels.length ? labels : []).map((month, i) => (
                        <tr key={month + i}>
                          <td className="admin-table-cell">{month}</td>
                          <td className="admin-table-cell" style={{ textAlign: 'right' }}>{(series[i] ?? 0).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        )
      case 'rep-health':
        if (loading) {
          return (
            <div className="admin-table-wrap" style={{ padding: 48, textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>
              <Loader2 size={28} className="admin-btn-loading-spinner" style={{ margin: '0 auto 8px', display: 'block' }} />
              Loading…
            </div>
          )
        }
        return (
          <div className="admin-animate-fade-in" style={{ paddingTop: 24 }}>
            <div className="admin-health-ok" style={{ marginBottom: 16 }}>
              <CheckCircle2 size={20} /> {health?.status === 'operational' ? `System Operational (${health?.uptimePercent ?? 99.9}% Uptime)` : 'Checking…'}
            </div>
            <Card className="admin-health-logs" style={{ marginBottom: 24 }}>Error Logs - {health?.message ?? 'No critical errors found.'}</Card>
            <Card className="admin-report-chart-card">
              <div className="admin-report-chart-header"><h3>Health Summary (Data Table)</h3></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="admin-table-cell">Status</td>
                      <td className="admin-table-cell">{health?.status === 'operational' ? 'Operational' : (health?.status === 'degraded' ? 'Degraded' : (health?.status || '—'))}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Uptime (last 30 days)</td>
                      <td className="admin-table-cell">{(health?.uptimePercent ?? 0)}%</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Critical Errors (last 30 days)</td>
                      <td className="admin-table-cell">{(health?.criticalErrors ?? 0).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="admin-table-cell">Message</td>
                      <td className="admin-table-cell" style={{ maxWidth: 400 }}>{health?.message ?? '—'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div className="admin-module admin-module--full admin-animate-fade-in">
      <SectionHeader
        title={REPORT_TITLES[reportType] || 'Reports'}
        subtitle="Database-backed reports: financial, growth, and system health."
      />
      <Card className="admin-table-card">
        <div className="admin-table-toolbar">
          <div className="admin-search-row">
            <div className="admin-toolbar-left">
              <div className="admin-date-filters admin-date-filters--drp">
                <label className="admin-toolbar-status-label">Date range</label>
                <div className="admin-drp-and-reset">
                  <DateRangePicker
                    value={dateRange}
                    onChange={setDateRange}
                    onApply={() => {}}
                    placeholder="Select date range"
                  />
                  <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters} title="Refresh / Reset date">
                    <RefreshCcw size={18} />
                  </button>
                </div>
              </div>
            </div>
            <div className="admin-toolbar-right">
              <div className="admin-toolbar-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
                  onClick={async () => {
                    setPdfExportMode(true)
                    await new Promise((r) => setTimeout(r, 400))
                    const getChartData = (ref, title) => {
                      try {
                        const inst = ref?.current?.getEchartsInstance?.()
                        const url = inst ? inst.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' }) : null
                        return url ? { dataUrl: url, title } : null
                      } catch { return null }
                    }
                    const chartOpts = [
                      reportType === 'rep-financial' ? getChartData(chartRefFinancial, 'Financial Breakdown') : null,
                      reportType === 'rep-growth' ? getChartData(chartRefGrowth, 'User Growth') : null,
                    ].filter(Boolean)
                    const columns = ['Metric', 'Value']
                    let rows = []
                    if (reportType === 'rep-financial' && financial) {
                      const tr = financial.taxRatePercent ?? 12
                      rows = [
                        ['Gross Revenue', `₱${Number(financial.grossRevenue ?? 0).toLocaleString()}`],
                        ['Taxes Collected (' + tr + '% VAT, auto-deducted)', `₱${Number(financial.taxesCollected ?? 0).toLocaleString()}`],
                        ['Net Revenue (after tax)', `₱${Number(financial.netRevenue ?? 0).toLocaleString()}`],
                        ['Pending Payouts', `₱${Number(financial.pendingPayouts ?? 0).toLocaleString()}`],
                        ['Date range', `${from} to ${to}`],
                      ]
                    } else if (reportType === 'rep-growth' && growth) {
                      rows = [
                        ['New Signups', String(growth.newSignups ?? 0)],
                        ['Churn', String(growth.churn ?? 0)],
                        ['Total Users', String(growth.totalUsers ?? 0)],
                        ['Date range', `${from} to ${to}`],
                      ]
                    } else if (reportType === 'rep-health' && health) {
                      rows = [
                        ['Status', health.status === 'operational' ? 'Operational' : (health.status || '—')],
                        ['Uptime (last 30 days)', `${health.uptimePercent ?? 0}%`],
                        ['Critical Errors (last 30 days)', String(health.criticalErrors ?? 0)],
                        ['Message', (health.message || '—').slice(0, 200)],
                      ]
                    } else {
                      rows = [['No data', '—']]
                    }
                    await exportTableToPdf({
                      title: REPORT_TITLES[reportType] || 'Reports',
                      subtitle: `Exported ${new Date().toLocaleString()}`,
                      columns,
                      rows,
                      filename: `admin-report-${reportType}.pdf`,
                      charts: chartOpts,
                    })
                    setPdfExportMode(false)
                  }}
                >
                  <FileDown size={18} /> Export to PDF
                </button>
              </div>
            </div>
          </div>
        </div>
        {renderContent()}
      </Card>
    </div>
  )
}
