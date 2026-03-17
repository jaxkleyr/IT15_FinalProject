/* ----------------------------------------------------------
   FILE: IncomeBreakdownModule.jsx
   PURPOSE: Visualize revenue distribution by category from real sales data.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { EChartsBar } from '../../../components/charts'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { Loader2, RefreshCcw } from 'lucide-react'
import '../../admin/admin-ui.css'

export function IncomeBreakdownModule() {
  const toolbar = useTableToolbar(['All'], ['daily', 'weekly', 'monthly', 'annual'], 'monthly')
  const [categories, setCategories] = useState([])
  const [totalRevenueFormatted, setTotalRevenueFormatted] = useState('₱0.00')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchIncomeBreakdown = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const defaultFrom = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const defaultTo = new Date().toISOString().slice(0, 10)
      const from = toolbar.appliedDateRange?.start ?? (toolbar.dateRange?.start ? new Date(toolbar.dateRange.start).toISOString().slice(0, 10) : defaultFrom)
      const to = toolbar.appliedDateRange?.end ?? (toolbar.dateRange?.end ? new Date(toolbar.dateRange.end).toISOString().slice(0, 10) : defaultTo)
      const data = await managerApi.getIncomeBreakdown(from, to)
      const cats = Array.isArray(data.categories) ? data.categories : []
      const total = Number(data.totalRevenue) || cats.reduce((s, c) => s + (Number(c.amount) || 0), 0)
      setCategories(cats.map((c) => {
        const amt = Number(c.amount) || 0
        const pct = total > 0 ? Math.round(amt / total * 1000) / 10 : 0
        return {
          name: c.category || c.name || 'Uncategorized',
          revenue: `₱${amt.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
          pct,
          trend: c.trend ?? '+0%',
          trendDir: c.trendDir ?? 'up',
        }
      }))
      setTotalRevenueFormatted(data.totalRevenueFormatted || `₱${(data.totalRevenue || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load income breakdown.')
      setCategories([])
      setTotalRevenueFormatted('₱0.00')
    } finally {
      setLoading(false)
    }
  }, [toolbar.appliedDateRange?.start, toolbar.appliedDateRange?.end, toolbar.dateRange?.start, toolbar.dateRange?.end])

  useEffect(() => {
    fetchIncomeBreakdown()
  }, [fetchIncomeBreakdown])

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Income Breakdown"
        subtitle="Revenue by category from sales data. Use date range to filter."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search categories..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const cols = ['Category', 'Revenue', '% of Total', 'Trend']; const rows = categories.map((c) => [c.name, c.revenue, `${c.pct}%`, c.trend]); await exportTableToPdf({ title: 'Income Breakdown', subtitle: `Exported ${new Date().toLocaleString()} • Total: ${totalRevenueFormatted}`, columns: cols, rows, filename: 'accounting-income-breakdown.pdf' }); }} />
      </Card>
      {loading && categories.length === 0 ? (
        <Card className="admin-card"><div style={{ textAlign: 'center', padding: 48, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={32} className="animate-spin" style={{ display: 'inline-block' }} /> Loading income breakdown…</div></Card>
      ) : (
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header">
            <h3>Revenue by Category</h3>
            <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)' }}>Total: {totalRevenueFormatted}</span>
          </div>
          {categories.length === 0 ? (
            <div style={{ padding: 24, color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>No sales data for the selected period.</div>
          ) : (
          categories.map((cat, i) => (
            <div key={`${cat.name}-${i}`} style={{ padding: '12px 0', borderBottom: i < categories.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>{cat.name}</span>
                  <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', marginLeft: 8 }}>{cat.pct}%</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{cat.revenue}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: cat.trendDir === 'up' ? 'rgba(34,197,94,0.9)' : 'rgba(239,68,68,0.9)' }}>{cat.trend}</span>
                </div>
              </div>
              <div className="accounting-progress-bar">
                <div className={`accounting-progress-fill accounting-progress-fill${i % 2 === 0 ? '--green' : '--purple'}`} style={{ width: `${cat.pct}%` }} />
              </div>
            </div>
          )))}
        </Card>
        <Card className="admin-card" hover>
          <div className="card-header">
            <h3>Revenue Composition</h3>
          </div>
          {categories.length > 0 ? (
            <EChartsBar categories={categories.map((c) => c.name)} series={categories.map((c) => c.pct)} height={260} valueFormatter="%s%" />
          ) : (
            <div style={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.5)' }}>No data</div>
          )}
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)' }}>Gross Revenue</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{totalRevenueFormatted}</span>
            </div>
          </div>
        </Card>
      </div>
      )}
    </div>
  )
}
