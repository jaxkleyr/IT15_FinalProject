/* ----------------------------------------------------------
   FILE: PettyCashReportModule.jsx
   PURPOSE: Petty cash usage report — replenishments vs expenses, entries, and balance summary.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { TableToolbar, useTableToolbar, AccountingBadge } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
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

function fmt(n) {
  const num = Number(n) || 0
  return `₱${num.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
}

export function PettyCashReportModule() {
  const toolbar = useTableToolbar(['All', 'Expense', 'Replenished', 'Pending', 'Approved'], ['weekly', 'monthly', 'quarterly', 'annual'], 'monthly')
  const [report, setReport] = useState({ totalReplenished: 0, totalExpenses: 0, netBalance: 0, pendingCount: 0, entries: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchReport = useCallback(async () => {
    const from = toolbar.appliedDateRange?.start ?? toDateStr(toolbar.dateRange?.start) ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = toolbar.appliedDateRange?.end ?? toDateStr(toolbar.dateRange?.end) ?? new Date().toISOString().slice(0, 10)
    setLoading(true)
    setError(null)
    try {
      const data = await managerApi.getPettyCashReport(from, to)
      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load petty cash report.')
    } finally {
      setLoading(false)
    }
  }, [toolbar.appliedDateRange?.start, toolbar.appliedDateRange?.end, toolbar.dateRange?.start, toolbar.dateRange?.end])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const entries = Array.isArray(report.entries) ? report.entries : []

  const filtered = entries.filter((e) => {
    const status = (e.status || '').charAt(0).toUpperCase() + (e.status || '').slice(1).toLowerCase()
    const type = e.type === 'Replenished' ? 'Replenished' : 'Expense'
    if (toolbar.statusFilter === 'Expense' && type !== 'Expense') return false
    if (toolbar.statusFilter === 'Replenished' && type !== 'Replenished') return false
    if (toolbar.statusFilter === 'Pending' && status !== 'Pending') return false
    if (toolbar.statusFilter === 'Approved' && status !== 'Approved') return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!(e.description || '').toLowerCase().includes(s) && !(e.requested_by || '').toLowerCase().includes(s)) return false
    }
    return true
  })

  const totalReplenished = Number(report.totalReplenished) || 0
  const totalExpenses = Number(report.totalExpenses) || 0
  const netBalance = Number(report.netBalance) ?? totalReplenished - totalExpenses
  const pendingCount = Number(report.pendingCount) || 0

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Petty Cash Report"
        subtitle="Track petty cash replenishments and expense usage. Only approved entries affect the running balance."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        <TableToolbar
          searchTerm={toolbar.searchTerm}
          onSearchChange={toolbar.setSearchTerm}
          searchPlaceholder="Search petty cash..."
          dateRange={toolbar.dateRange}
          onDateRangeChange={toolbar.setDateRange}
          filterOpen={toolbar.filterOpen}
          onFilterToggle={() => toolbar.setFilterOpen((o) => !o)}
          filterRef={toolbar.filterRef}
          filterOptions={toolbar.statusOptions}
          filterValue={toolbar.statusFilter}
          onFilterSelect={toolbar.setStatusFilter}
          onApplyFilter={toolbar.applyFilter}
          onResetAll={toolbar.resetAll}
          periodOptions={toolbar.periodOptions}
          periodValue={toolbar.period}
          onPeriodSelect={toolbar.setPeriod}
          onExportPdf={async () => {
            const columns = ['ID', 'Date', 'Type', 'Description', 'Amount', 'Status', 'Requested By']
            const rows = filtered.map((e) => [
              e.id,
              toDateStr(e.date),
              e.type === 'Replenished' ? 'Replenished' : 'Expense',
              (e.description || '').slice(0, 40),
              fmt(e.amount),
              e.status,
              e.requested_by || '—',
            ])
            await exportTableToPdf({
              title: 'Petty Cash Report',
              subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} record(s)`,
              columns,
              rows,
              filename: 'accounting-petty-cash-report.pdf',
            })
          }}
        />
      </Card>

      {loading ? (
        <Card className="admin-card"><div style={{ textAlign: 'center', padding: 48 }}><Loader2 size={32} className="animate-spin" /> Loading report…</div></Card>
      ) : (
        <>
          <div className="accounting-two-col" style={{ marginBottom: 24 }}>
            <Card className="admin-card" hover>
              <div className="card-header"><h3>Fund Summary</h3></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {[
                  { label: 'Total Replenished', value: fmt(totalReplenished), positive: true },
                  { label: 'Total Expenses Used', value: fmt(totalExpenses), negative: totalExpenses > 0 },
                  { label: 'Net Balance (Approved)', value: fmt(netBalance), negative: netBalance < 0 },
                  { label: 'Pending Entries', value: String(pendingCount), negative: pendingCount > 0 },
                  { label: 'Total Entries', value: String(entries.length) },
                ].map((item, i) => (
                  <div key={i} className="accounting-summary-item">
                    <span className="accounting-summary-label">{item.label}</span>
                    <span className={`accounting-summary-value ${item.negative ? 'accounting-summary-value--negative' : item.positive ? 'accounting-summary-value--positive' : ''}`}>{item.value}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card className="admin-card" hover>
              <div className="card-header"><h3>Usage Breakdown</h3></div>
              {entries.length === 0 ? (
                <div style={{ padding: 24, color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>No petty cash entries for the selected period.</div>
              ) : (() => {
                const approvedExpenses = entries.filter((e) => e.status?.toLowerCase() === 'approved' && e.type?.toLowerCase() !== 'replenished')
                const approvedReplenish = entries.filter((e) => e.status?.toLowerCase() === 'approved' && e.type?.toLowerCase() === 'replenished')
                const total = totalReplenished || 1
                const expPct = Math.round((totalExpenses / total) * 100)
                const repPct = 100
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>Replenishments ({approvedReplenish.length})</span>
                        <span style={{ fontWeight: 700 }}>{fmt(totalReplenished)}</span>
                      </div>
                      <div className="accounting-progress-bar">
                        <div className="accounting-progress-fill accounting-progress-fill--green" style={{ width: `${repPct}%` }} />
                      </div>
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>Expenses Used ({approvedExpenses.length})</span>
                        <span style={{ fontWeight: 700 }}>{fmt(totalExpenses)}</span>
                      </div>
                      <div className="accounting-progress-bar">
                        <div className="accounting-progress-fill accounting-progress-fill--amber" style={{ width: `${Math.min(expPct, 100)}%` }} />
                      </div>
                    </div>
                  </div>
                )
              })()}
            </Card>
          </div>

          <Card className="admin-table-card">
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Requested By</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No entries for the selected period/filter.</td></tr>
                  ) : filtered.map((e) => {
                    const status = (e.status || '').charAt(0).toUpperCase() + (e.status || '').slice(1).toLowerCase()
                    return (
                      <tr key={e.id}>
                        <td style={{ fontWeight: 600 }}>{e.id}</td>
                        <td>{toDateStr(e.date)}</td>
                        <td><AccountingBadge status={e.type === 'Replenished' ? 'Replenished' : 'Expense'} /></td>
                        <td>{e.description}</td>
                        <td style={{ fontWeight: 600 }}>{fmt(e.amount)}</td>
                        <td><AccountingBadge status={status} /></td>
                        <td>{e.requested_by || '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
