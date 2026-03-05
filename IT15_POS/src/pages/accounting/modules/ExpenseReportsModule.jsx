/* ----------------------------------------------------------
   FILE: ExpenseReportsModule.jsx
   PURPOSE: Summarize expenses by category from database.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { Loader2, RefreshCcw } from 'lucide-react'
import '../../admin/admin-ui.css'

function toDateStr(d) {
  if (!d) return ''
  if (typeof d === 'string') return d.slice(0, 10)
  return d.toISOString ? d.toISOString().slice(0, 10) : String(d).slice(0, 10)
}

export function ExpenseReportsModule() {
  const toolbar = useTableToolbar(['All', 'Paid', 'Unpaid'], ['weekly', 'monthly', 'quarterly', 'annual'], 'monthly')
  const [report, setReport] = useState({ categories: [], totalExpenses: 0, unpaidExpenses: 0, entryCount: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchReport = useCallback(async () => {
    const from = toolbar.appliedDateRange?.start ?? toDateStr(toolbar.dateRange?.start) ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = toolbar.appliedDateRange?.end ?? toDateStr(toolbar.dateRange?.end) ?? new Date().toISOString().slice(0, 10)
    setLoading(true)
    setError(null)
    try {
      const data = await managerApi.getExpenseReport(from, to)
      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load expense report.')
      setReport({ categories: [], totalExpenses: 0, unpaidExpenses: 0, entryCount: 0 })
    } finally {
      setLoading(false)
    }
  }, [toolbar.appliedDateRange?.start, toolbar.appliedDateRange?.end, toolbar.dateRange?.start, toolbar.dateRange?.end])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const categories = report.categories || []
  const totalExpenses = Number(report.totalExpenses) || 0
  const unpaidExpenses = Number(report.unpaidExpenses) || 0
  const totalFormatted = `₱${totalExpenses.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const unpaidFormatted = `₱${unpaidExpenses.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const largestCategory = categories.length ? categories[0]?.category : '—'

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Expense Reports"
        subtitle="Summarized categorized operational costs from database."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search expenses..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} />
      </Card>
      {loading && !report.categories?.length ? (
        <Card className="admin-card"><div style={{ textAlign: 'center', padding: 48 }}><Loader2 size={32} className="animate-spin" /> Loading report…</div></Card>
      ) : (
      <>
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Expense Breakdown by Category</h3></div>
          {categories.length === 0 ? (
            <div style={{ padding: 24, color: 'rgba(255,255,255,0.5)' }}>No expenses for the selected period.</div>
          ) : categories.map((cat, i) => (
            <div key={cat.category} style={{ padding: '12px 0', borderBottom: i < categories.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>{cat.category}</span>
                  <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', marginLeft: 8 }}>{cat.pct}%</span>
                </div>
                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>₱{Number(cat.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="accounting-progress-bar">
                <div className="accounting-progress-fill accounting-progress-fill--amber" style={{ width: `${cat.pct}%` }} />
              </div>
            </div>
          ))}
        </Card>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Expense Overview</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { label: 'Total Expenses', value: totalFormatted },
              { label: 'Number of Entries', value: String(report.entryCount ?? 0) },
              { label: 'Largest Category', value: largestCategory },
              { label: 'Unpaid Expenses', value: unpaidFormatted, negative: unpaidExpenses > 0 },
            ].map((item, i) => (
              <div key={i} className="accounting-summary-item">
                <span className="accounting-summary-label">{item.label}</span>
                <span className={`accounting-summary-value ${item.negative ? 'accounting-summary-value--negative' : ''}`}>{item.value}</span>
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
                <th>Category</th>
                <th>Amount</th>
                <th>% of Total</th>
              </tr>
            </thead>
            <tbody>
              {categories.length === 0 ? (
                <tr><td colSpan={3} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No expense data for the selected period.</td></tr>
              ) : categories.map((c) => (
                <tr key={c.category}>
                  <td style={{ fontWeight: 600 }}>{c.category}</td>
                  <td style={{ fontWeight: 600 }}>₱{Number(c.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</td>
                  <td>{c.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      </>
      )}
    </div>
  )
}
