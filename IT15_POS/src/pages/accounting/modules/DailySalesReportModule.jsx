/* ----------------------------------------------------------
   FILE: DailySalesReportModule.jsx
   PURPOSE: Read-only report of daily sales verification from database.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { TableToolbar, useTableToolbar, Pagination, AccountingBadge } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { Loader2 } from 'lucide-react'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

function formatCurrency(num) {
  if (num == null || num === '') return '₱0.00'
  const n = typeof num === 'number' ? num : parseFloat(num)
  return Number.isFinite(n) ? `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₱0.00'
}

function formatDate(val) {
  if (val == null) return '—'
  if (typeof val === 'string') return val.slice(0, 10)
  const d = new Date(val)
  return Number.isFinite(d.getTime()) ? toLocalDateString(d) : '—'
}

/** Map API row (date, totalSales, returns, netSales) or existing UI row to full table row so no column is empty. */
function mapRowToTable(r) {
  const date = formatDate(r.date)
  const totalSales = r.totalSales ?? r.posTotal ?? 0
  const netSales = r.netSales != null ? r.netSales : (typeof r.cashCount === 'string' && r.cashCount.includes('₱') ? parseFloat(String(r.cashCount).replace(/[^0-9.-]/g, '')) : r.cashCount)
  const posTotalStr = typeof r.posTotal === 'string' && r.posTotal.includes('₱') ? r.posTotal : formatCurrency(totalSales)
  const cashCountStr = typeof r.cashCount === 'string' && r.cashCount.includes('₱') ? r.cashCount : formatCurrency(netSales ?? totalSales)
  const varianceStr = r.variance != null && String(r.variance).trim() ? r.variance : '₱0.00'
  const status = (r.status && String(r.status).trim()) ? r.status : 'Matched'
  const verifiedBy = (r.verifiedBy && String(r.verifiedBy).trim()) ? r.verifiedBy : 'Pending'
  return {
    date,
    posTotal: posTotalStr,
    cashCount: cashCountStr,
    variance: varianceStr,
    status,
    verifiedBy,
  }
}

export function DailySalesReportModule() {
  const toolbar = useTableToolbar(['All', 'Matched', 'Discrepancy', 'Verified', 'Rejected'])
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const perPage = 10

  const fetchReport = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getDailySalesReport()
      const rows = Array.isArray(list) ? list.map(mapRowToTable) : []
      setData(rows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report.')
      setData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const filtered = data.filter((s) => {
    if (!toolbar.matchesDateRange(s.date)) return false
    if (toolbar.statusFilter !== 'All' && s.status !== toolbar.statusFilter) return false
    if (toolbar.searchTerm && !String(s.date || '').includes(toolbar.searchTerm)) return false
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Daily Sales Verification Report"
        subtitle="Finalized daily revenue confirmation from database — the official accounting sales record."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card">
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search by date..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['Date', 'POS Total', 'Cash Count', 'Variance', 'Status', 'Verified By']; const rows = filtered.map((s) => [s.date || '—', s.posTotal || '₱0.00', s.cashCount || '₱0.00', s.variance || '₱0.00', s.status || 'Matched', s.verifiedBy || 'Pending']); await exportTableToPdf({ title: 'Daily Sales Verification Report', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} record(s)`, columns, rows, filename: 'accounting-daily-sales-report.pdf' }); }} />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>POS Total</th>
                <th>Cash Count</th>
                <th>Variance</th>
                <th>Status</th>
                <th>Verified By</th>
              </tr>
            </thead>
            <tbody>
              {loading && data.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={24} className="animate-spin" /> Loading…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>
              ) : pageData.map((s) => (
                <tr key={s.date}>
                  <td style={{ fontWeight: 600 }}>{s.date || '—'}</td>
                  <td>{s.posTotal || '₱0.00'}</td>
                  <td>{s.cashCount || '₱0.00'}</td>
                  <td style={{ fontWeight: 600, color: (s.variance === '₱0.00' || !s.variance) ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>{s.variance || '₱0.00'}</td>
                  <td><AccountingBadge status={s.status || 'Matched'} /></td>
                  <td>{s.verifiedBy && String(s.verifiedBy).trim() ? s.verifiedBy : 'Pending'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>
    </div>
  )
}
