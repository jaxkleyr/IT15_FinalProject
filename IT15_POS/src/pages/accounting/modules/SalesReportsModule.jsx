/* ----------------------------------------------------------
   FILE: SalesReportsModule.jsx
   PURPOSE: Present aggregate sales trends and summary from database.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { TableToolbar, useTableToolbar, DAILY_LABELS, MONTHLY_LABELS } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { EChartsBar } from '../../../components/charts'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { Loader2 } from 'lucide-react'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { toLocalDateString } from '../../../utils/dateUtils'

function toDateStr(d) {
  if (!d) return ''
  if (typeof d === 'string') return d.slice(0, 10)
  return d.toISOString ? toLocalDateString(d) : String(d).slice(0, 10)
}

export function SalesReportsModule() {
  const toolbar = useTableToolbar(['All'], ['weekly', 'monthly', 'quarterly', 'annual'], 'monthly')
  const [report, setReport] = useState({ weeklySales: [], totalRevenue: 0, totalTransactions: 0, avgTicketSize: 0, categorySales: [], topProducts: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchReport = useCallback(async () => {
    const from = toolbar.appliedDateRange?.start ?? toDateStr(toolbar.dateRange?.start) ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = toolbar.appliedDateRange?.end ?? toDateStr(toolbar.dateRange?.end) ?? new Date().toISOString().slice(0, 10)
    setLoading(true)
    setError(null)
    try {
      const data = await managerApi.getSalesReport(from, to)
      if (!data.avgTicketSize && data.totalRevenue && data.totalTransactions) {
        data.avgTicketSize = Math.round(data.totalRevenue / data.totalTransactions)
      }
      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales report.')
      setReport({ weeklySales: [], totalRevenue: 0, totalTransactions: 0, avgTicketSize: 0, categorySales: [], topProducts: [] })
    } finally {
      setLoading(false)
    }
  }, [toolbar.appliedDateRange?.start, toolbar.appliedDateRange?.end, toolbar.dateRange?.start, toolbar.dateRange?.end])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const weeklyBars = (report.weeklySales || []).slice(0, 7).map((w) => Math.round((w.revenue || 0) / 1000))
  const categories = (report.weeklySales || []).length ? (report.weeklySales || []).map((_, i) => `Week ${(report.weeklySales || []).length - i}`) : MONTHLY_LABELS.slice(0, 6)
  const monthlyData = (report.weeklySales || []).map((w, i) => ({
    month: `Week ${(report.weeklySales || []).length - i}`,
    sales: `₱${Number(w.revenue || 0).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`,
    transactions: w.transactions || 0,
    avgTicket: `₱${Math.round(w.avg_transaction || 0)}`,
    growth: w.growth || '-',
  }))
  const bestCategory = report.categorySales?.length ? report.categorySales[0]?.category : '—'
  const totalRevenueFormatted = `₱${Number(report.totalRevenue || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const pg = usePagination(monthlyData.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Sales Reports"
        subtitle="Revenue trends from database. Use date range to filter."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search sales data..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const columns = ['Period', 'Total Sales', 'Transactions', 'Avg. Ticket', 'Growth']; const rows = monthlyData.map((m) => [m.month, m.sales, String(m.transactions), m.avgTicket, m.growth]); await exportTableToPdf({ title: 'Sales Reports', subtitle: `Exported ${new Date().toLocaleString()} • ${toolbar.period}`, columns, rows, filename: 'accounting-sales-reports.pdf' }); }} />
      </Card>
      {loading && !report.weeklySales?.length ? (
        <Card className="admin-card"><div style={{ textAlign: 'center', padding: 48 }}><Loader2 size={32} className="animate-spin" /> Loading report…</div></Card>
      ) : (
      <>
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header">
            <h3>Sales Trend</h3>
            <span className="card-change positive">{report.totalRevenue > 0 ? 'Data' : '—'}</span>
          </div>
          <EChartsBar
            categories={weeklyBars.length ? categories : ['No data']}
            series={weeklyBars.length ? weeklyBars : [0]}
            height={220}
            valueFormatter="₱%sk"
          />
        </Card>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Summary</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { label: 'Total Revenue', value: totalRevenueFormatted, positive: true },
              { label: 'Total Transactions', value: String(report.totalTransactions ?? 0) },
              { label: 'Average Ticket Size', value: `₱${Math.round(report.avgTicketSize || 0)}` },
              { label: 'Best Category', value: bestCategory },
            ].map((item, i) => (
              <div key={i} className="accounting-summary-item">
                <span className="accounting-summary-label">{item.label}</span>
                <span className={`accounting-summary-value ${item.positive ? 'accounting-summary-value--positive' : ''}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card className="admin-table-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Total Sales</th>
                <th>Transactions</th>
                <th>Avg. Ticket</th>
                <th>Growth</th>
              </tr>
            </thead>
            <tbody>
              {monthlyData.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No sales data for the selected period.</td></tr>
              ) : pg.slice(monthlyData).map((m) => (
                <tr key={m.month}>
                  <td style={{ fontWeight: 600 }}>{m.month}</td>
                  <td style={{ fontWeight: 600 }}>{m.sales}</td>
                  <td>{m.transactions}</td>
                  <td>{m.avgTicket}</td>
                  <td style={{ color: 'rgba(34,197,94,0.95)', fontWeight: 600 }}>{m.growth}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>

      {/* Category Sales Breakdown */}
      {(report.categorySales || []).length > 0 && (
        <Card className="admin-table-card" style={{ marginTop: 24 }}>
          <div style={{ padding: '16px 20px 8px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>Sales by Category</h3>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Revenue</th>
                  <th>% of Total</th>
                </tr>
              </thead>
              <tbody>
                {(report.categorySales || []).map((c, i) => (
                  <tr key={`${c.category}-${i}`}>
                    <td style={{ fontWeight: 600 }}>{c.category}</td>
                    <td style={{ fontWeight: 600 }}>₱{Number(c.amount || c.revenue || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</td>
                    <td>{c.pct ?? 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Top Products */}
      {(report.topProducts || []).length > 0 && (
        <Card className="admin-table-card" style={{ marginTop: 24 }}>
          <div style={{ padding: '16px 20px 8px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>Top Products</h3>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Revenue</th>
                  <th>Units Sold</th>
                </tr>
              </thead>
              <tbody>
                {(report.topProducts || []).map((p, i) => (
                  <tr key={p.name ?? i}>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td style={{ fontWeight: 600 }}>₱{Number(p.revenue || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</td>
                    <td>{p.quantity ?? p.sold ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      </>
      )}
    </div>
  )
}
