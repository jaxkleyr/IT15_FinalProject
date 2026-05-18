/* ----------------------------------------------------------
   FILE: TaxReportModule.jsx
   PURPOSE: Tax summary from database (taxable sales, VAT).
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { TableToolbar, useTableToolbar } from './_shared'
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

export function TaxReportModule() {
  const toolbar = useTableToolbar(['All'], ['monthly', 'quarterly', 'annual'], 'monthly')
  const [report, setReport] = useState({ taxableSales: 0, outputVat: 0, inputVat: 0, netVatPayable: 0, taxRate: 12 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchReport = useCallback(async () => {
    const from = toolbar.appliedDateRange?.start ?? toDateStr(toolbar.dateRange?.start) ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const to = toolbar.appliedDateRange?.end ?? toDateStr(toolbar.dateRange?.end) ?? new Date().toISOString().slice(0, 10)
    setLoading(true)
    setError(null)
    try {
      const data = await managerApi.getTaxReport(from, to)
      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tax report.')
      setReport({ taxableSales: 0, outputVat: 0, inputVat: 0, netVatPayable: 0, taxRate: 12 })
    } finally {
      setLoading(false)
    }
  }, [toolbar.appliedDateRange?.start, toolbar.appliedDateRange?.end, toolbar.dateRange?.start, toolbar.dateRange?.end])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const taxableSales = Number(report.taxableSales) || 0
  const outputVat = Number(report.outputVat) || 0
  const inputVat = Number(report.inputVat) || 0
  const netVatPayable = Number(report.netVatPayable) ?? outputVat - inputVat
  const taxRate = Number(report.taxRate) || 12
  const taxableFormatted = `₱${taxableSales.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const outputVatFormatted = `₱${outputVat.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const inputVatFormatted = `₱${inputVat.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
  const netVatFormatted = `₱${Math.max(0, netVatPayable).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Tax Report"
        subtitle="Taxable sales and VAT from database. Use date range to filter."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search tax data..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const columns = ['Category', 'Amount', 'VAT/Tax']; const rows = [['Taxable Sales', taxableFormatted, outputVatFormatted], ['Input VAT (Credits)', inputVatFormatted, '—'], ['Net VAT Payable', netVatFormatted, `VAT ${taxRate}%`]]; await exportTableToPdf({ title: 'Tax Report', subtitle: `Exported ${new Date().toLocaleString()} • ${toolbar.period}`, columns, rows, filename: 'accounting-tax-report.pdf' }); }} />
      </Card>
      {loading ? (
        <Card className="admin-card"><div style={{ textAlign: 'center', padding: 48 }}><Loader2 size={32} className="animate-spin" /> Loading report…</div></Card>
      ) : (
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card accounting-tax-summary-card" hover>
          <div className="card-header"><h3>Tax Summary</h3></div>
          <div className="accounting-tax-summary-section">
            <div className="accounting-tax-summary-section__title accounting-tax-summary-section__title--output">Output VAT (Sales)</div>
            <div className="accounting-tax-summary-table-wrap">
              <table className="admin-table admin-table--striped">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th style={{ textAlign: 'right' }}>Sales Amount</th>
                    <th style={{ textAlign: 'right' }}>VAT Amount ({taxRate}%)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="admin-table-cell">Taxable Sales</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 600 }}>{taxableFormatted}</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 600 }}>{outputVatFormatted}</td>
                  </tr>
                  <tr className="accounting-tax-summary-total-row">
                    <td className="admin-table-cell" style={{ fontWeight: 700 }}>Total Output VAT</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right' }}></td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700, color: 'rgba(239,68,68,0.95)' }}>{outputVatFormatted}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="accounting-tax-summary-section">
            <div className="accounting-tax-summary-section__title accounting-tax-summary-section__title--deductions">Tax Credits & Deductions</div>
            <div className="accounting-tax-summary-table-wrap">
              <table className="admin-table admin-table--striped">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="admin-table-cell">Input VAT (Purchases / Expenses)</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 600, color: 'rgba(34,197,94,0.95)' }}>{inputVatFormatted}</td>
                  </tr>
                  <tr className="accounting-tax-summary-total-row">
                    <td className="admin-table-cell" style={{ fontWeight: 700 }}>Total Deductions</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>{inputVatFormatted}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="accounting-tax-summary-net">
            <div className="accounting-tax-summary-net__label">Net VAT Payable</div>
            <div className="accounting-tax-summary-net__amount">{netVatFormatted}</div>
          </div>
        </Card>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Tax Compliance Status</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { label: 'Tax Rate (VAT)', value: `${taxRate}%` },
              { label: 'Taxable Sales', value: taxableFormatted },
              { label: 'Output VAT', value: outputVatFormatted },
              { label: 'Input VAT (Credits)', value: inputVatFormatted, positive: true },
              { label: 'Net VAT Payable', value: netVatFormatted, negative: netVatPayable > 0 },
            ].map((item, i) => (
              <div key={i} className="accounting-summary-item">
                <span className="accounting-summary-label">{item.label}</span>
                <span className={`accounting-summary-value ${item.positive ? 'accounting-summary-value--positive' : ''} ${item.negative ? 'accounting-summary-value--negative' : ''}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
      )}
    </div>
  )
}
