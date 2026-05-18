/* ----------------------------------------------------------
   FILE: ProfitLossModule.jsx
   PURPOSE: Profit & Loss from database (revenue vs expenses).
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { TableToolbar, useTableToolbar, MONTHLY_LABELS } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { EChartsBar } from '../../../components/charts'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { Loader2 } from 'lucide-react'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

function toDateStr(d) {
  if (!d) return ''
  if (typeof d === 'string') return d.slice(0, 10)
  return d.toISOString ? toLocalDateString(d) : String(d).slice(0, 10)
}

export function ProfitLossModule() {
  const toolbar = useTableToolbar(['All'], ['monthly', 'quarterly', 'annual'], 'monthly')
  const [report, setReport] = useState({ revenue: [], expenses: [], totalRevenue: 0, totalExpenses: 0, netProfit: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchReport = useCallback(async () => {
    const from = toolbar.appliedDateRange?.start ?? toDateStr(toolbar.dateRange?.start) ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = toolbar.appliedDateRange?.end ?? toDateStr(toolbar.dateRange?.end) ?? new Date().toISOString().slice(0, 10)
    setLoading(true)
    setError(null)
    try {
      const data = await managerApi.getProfitLossReport(from, to)
      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load P&L report.')
      setReport({ revenue: [], expenses: [], totalRevenue: 0, totalExpenses: 0, netProfit: 0 })
    } finally {
      setLoading(false)
    }
  }, [toolbar.appliedDateRange?.start, toolbar.appliedDateRange?.end, toolbar.dateRange?.start, toolbar.dateRange?.end])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const revenue = report.revenue || []
  const expenses = report.expenses || []
  const totalRevenue = Number(report.totalRevenue) || 0
  const totalExpenses = Number(report.totalExpenses) || 0
  const netProfit = Number(report.netProfit) ?? totalRevenue - totalExpenses
  const totalRevenueFormatted = `₱${totalRevenue.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const totalExpensesFormatted = `₱${totalExpenses.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const netProfitFormatted = `₱${netProfit.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const grossMarginPct = totalRevenue ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0
  const netMarginPct = totalRevenue ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Profit & Loss Statement"
        subtitle="Income vs expenses from database. Use date range to filter."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search P&L items..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const columns = ['Line Item', 'Amount']; const rows = [...revenue.map((r) => [r.label, `₱${Number(r.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`]), ['Total Revenue', totalRevenueFormatted], ...expenses.map((e) => [e.label, `₱${Number(e.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`]), ['Total Expenses', totalExpensesFormatted], ['Net Profit', netProfitFormatted]]; await exportTableToPdf({ title: 'Profit & Loss Statement', subtitle: `Exported ${new Date().toLocaleString()} • ${toolbar.period}`, columns, rows, filename: 'accounting-profit-loss.pdf' }); }} />
      </Card>
      {loading && !report.revenue?.length && !report.expenses?.length ? (
        <Card className="admin-card"><div style={{ textAlign: 'center', padding: 48 }}><Loader2 size={32} className="animate-spin" /> Loading report…</div></Card>
      ) : (
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Income Statement</h3></div>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(167,139,250,0.95)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Revenue</div>
            {revenue.length === 0 ? <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>No revenue data</div> : revenue.map((r) => (
              <div key={r.label} className="accounting-pl-row">
                <span className="accounting-pl-label">{r.label}</span>
                <span className="accounting-pl-amount">₱{Number(r.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
              </div>
            ))}
            <div className="accounting-pl-row accounting-pl-row--total">
              <span className="accounting-pl-label accounting-pl-label--bold">Total Revenue</span>
              <span className="accounting-pl-amount" style={{ color: 'rgba(34,197,94,0.95)', fontWeight: 700, fontSize: '1.05rem' }}>{totalRevenueFormatted}</span>
            </div>
          </div>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(239,68,68,0.85)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Expenses</div>
            {expenses.length === 0 ? <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>No expense data</div> : expenses.map((e) => (
              <div key={e.label} className="accounting-pl-row">
                <span className="accounting-pl-label">{e.label}</span>
                <span className="accounting-pl-amount">₱{Number(e.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
              </div>
            ))}
            <div className="accounting-pl-row accounting-pl-row--total">
              <span className="accounting-pl-label accounting-pl-label--bold">Total Expenses</span>
              <span className="accounting-pl-amount" style={{ color: 'rgba(239,68,68,0.95)', fontWeight: 700, fontSize: '1.05rem' }}>{totalExpensesFormatted}</span>
            </div>
          </div>
          <div style={{ padding: '20px 0', borderTop: '2px solid rgba(167,139,250,0.3)' }}>
            <div className="accounting-pl-row" style={{ borderBottom: 'none', paddingTop: 16, borderTop: '2px solid rgba(255,255,255,0.15)', marginTop: 8 }}>
              <span className="accounting-pl-label accounting-pl-label--bold" style={{ fontSize: '1.2rem' }}>Net Profit</span>
              <span className="accounting-pl-amount accounting-pl-amount--profit" style={{ fontSize: '1.3rem', color: netProfit >= 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>{netProfitFormatted}</span>
            </div>
          </div>
        </Card>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Key Metrics</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { label: 'Net Profit Margin', value: totalRevenue ? `${netMarginPct}%` : '\u2014', positive: netProfit >= 0 },
              { label: 'Total Revenue', value: totalRevenueFormatted, positive: true },
              { label: 'Total Expenses', value: totalExpensesFormatted },
              { label: 'Net Profit', value: netProfitFormatted, positive: netProfit >= 0 },
            ].map((item, i) => (
              <div key={i} className="accounting-summary-item">
                <span className="accounting-summary-label">{item.label}</span>
                <span className={`accounting-summary-value ${item.positive ? 'accounting-summary-value--positive' : ''}`}>{item.value}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="card-header" style={{ marginBottom: 12 }}><h3>Revenue vs Expenses</h3></div>
            <EChartsBar
              categories={['Revenue', 'Expenses']}
              series={[totalRevenue ? Math.round(totalRevenue / 1000) : 0, totalExpenses ? Math.round(totalExpenses / 1000) : 0]}
              height={180}
              valueFormatter="₱%sk"
            />
          </div>
        </Card>
      </div>
      )}
    </div>
  )
}
