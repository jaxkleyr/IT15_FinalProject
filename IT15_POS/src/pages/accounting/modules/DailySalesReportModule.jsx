/* ----------------------------------------------------------
   FILE: DailySalesReportModule.jsx
   PURPOSE: Read-only report of daily sales verification from database.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { TableToolbar, useTableToolbar, Pagination, AccountingBadge } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { Loader2, RefreshCcw } from 'lucide-react'
import '../../admin/admin-ui.css'

export function DailySalesReportModule() {
  const toolbar = useTableToolbar(['All', 'Matched', 'Discrepancy'])
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const perPage = 10

  const fetchReport = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getDailySalesReport()
      setData(Array.isArray(list) ? list : [])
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
    if (toolbar.searchTerm && !s.date.includes(toolbar.searchTerm)) return false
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
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search by date..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} />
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
                  <td style={{ fontWeight: 600 }}>{s.date}</td>
                  <td>{s.posTotal}</td>
                  <td>{s.cashCount}</td>
                  <td style={{ fontWeight: 600, color: s.variance === '₱0.00' ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>{s.variance}</td>
                  <td><AccountingBadge status={s.status} /></td>
                  <td>{s.verifiedBy}</td>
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
