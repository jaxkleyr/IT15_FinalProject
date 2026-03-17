/* ----------------------------------------------------------
   FILE: ApAgingModule.jsx
   PURPOSE: Accounts Payable Aging — shows which supplier invoices are
            current vs. overdue, grouped into standard aging buckets.
            Uses live supplier payments data from the backend.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { FileSearch, X, Loader2 } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination, formatCurrency } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

/**
 * Return the aging bucket label for a supplier payment.
 * - 'Paid'      → already settled
 * - 'Current'   → due date is today or in the future
 * - '1–30 days' → 1 to 30 days past due
 * - '31–60 days'→ 31 to 60 days past due
 * - '61–90 days'→ 61 to 90 days past due
 * - '90+ days'  → more than 90 days past due
 */
function getAgingBucket(sp) {
  if (sp.status === 'Paid') return 'Paid'
  if (!sp.dueDate) return 'Current'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(sp.dueDate)
  due.setHours(0, 0, 0, 0)
  const days = Math.round((today - due) / (1000 * 60 * 60 * 24))
  if (days <= 0) return 'Current'
  if (days <= 30) return '1–30 days'
  if (days <= 60) return '31–60 days'
  if (days <= 90) return '61–90 days'
  return '90+ days'
}

const BUCKET_ORDER = ['Current', '1–30 days', '31–60 days', '61–90 days', '90+ days', 'Paid']
const BUCKET_COLOR = {
  'Current':     'rgba(34,197,94,0.95)',
  '1–30 days':  'rgba(251,191,36,0.95)',
  '31–60 days': 'rgba(249,115,22,0.95)',
  '61–90 days': 'rgba(239,68,68,0.85)',
  '90+ days':   'rgba(220,38,38,0.95)',
  'Paid':       'rgba(255,255,255,0.35)',
}

export function ApAgingModule() {
  const toolbar = useTableToolbar(['All', 'Current', '1–30 days', '31–60 days', '61–90 days', '90+ days', 'Paid'])
  const [rawData, setRawData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [viewItem, setViewItem] = useState(null)
  const perPage = 12

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getSupplierPayments()
      // Attach aging bucket to each payment
      const enriched = (Array.isArray(list) ? list : []).map((sp) => ({
        ...sp,
        agingBucket: getAgingBucket(sp),
      }))
      setRawData(enriched)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load supplier payments.')
      setRawData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  // Bucket summary (exclude Paid from outstanding totals)
  const bucketSummary = BUCKET_ORDER.map((bucket) => {
    const items = rawData.filter((sp) => sp.agingBucket === bucket)
    return { bucket, count: items.length, total: items.reduce((s, sp) => s + (sp.amountRaw || 0), 0) }
  })
  const outstandingItems = rawData.filter((sp) => sp.agingBucket !== 'Paid')
  const totalOutstanding = outstandingItems.reduce((s, sp) => s + (sp.amountRaw || 0), 0)
  const overdueItems = rawData.filter((sp) => sp.agingBucket !== 'Paid' && sp.agingBucket !== 'Current')
  const totalOverdue = overdueItems.reduce((s, sp) => s + (sp.amountRaw || 0), 0)

  const filtered = rawData
    .filter((sp) => {
      if (toolbar.statusFilter !== 'All' && sp.agingBucket !== toolbar.statusFilter) return false
      if (toolbar.searchTerm) {
        const t = toolbar.searchTerm.toLowerCase()
        if (!(sp.supplier || '').toLowerCase().includes(t) && !(sp.id || '').toLowerCase().includes(t) && !(sp.poRef || '').toLowerCase().includes(t)) return false
      }
      return true
    })
    .sort((a, b) => BUCKET_ORDER.indexOf(a.agingBucket) - BUCKET_ORDER.indexOf(b.agingBucket))

  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="AP Aging Report"
        subtitle="Accounts Payable aging analysis — see which supplier invoices are current, approaching due, or overdue. Manage your payables before they become delinquent."
      />

      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Aging bucket summary cards */}
      {!loading && (
        <>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            {bucketSummary.filter((b) => b.bucket !== 'Paid').map(({ bucket, count, total }) => (
              <div key={bucket} style={{ background: 'rgba(255,255,255,0.06)', border: `1px solid ${BUCKET_COLOR[bucket]}33`, borderRadius: 10, padding: '10px 16px', minWidth: 130 }}>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: BUCKET_COLOR[bucket] }}>{formatCurrency(total)}</div>
                <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', marginTop: 1 }}>{bucket}</div>
                <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginTop: 1 }}>{count} invoice{count !== 1 ? 's' : ''}</div>
              </div>
            ))}
          </div>

          {/* Summary row */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '10px 20px', flex: 1 }}>
              <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.55)', marginBottom: 4 }}>Total Outstanding (Unpaid)</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: totalOutstanding > 0 ? 'rgba(239,68,68,0.95)' : 'rgba(34,197,94,0.95)' }}>{formatCurrency(totalOutstanding)}</div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>{outstandingItems.length} unpaid invoice{outstandingItems.length !== 1 ? 's' : ''}</div>
            </div>
            <div style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 10, padding: '10px 20px', flex: 1 }}>
              <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.55)', marginBottom: 4 }}>Total Overdue</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: totalOverdue > 0 ? 'rgba(249,115,22,0.95)' : 'rgba(34,197,94,0.95)' }}>{formatCurrency(totalOverdue)}</div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>{overdueItems.length} overdue invoice{overdueItems.length !== 1 ? 's' : ''}</div>
            </div>
          </div>
        </>
      )}

      <Card className="admin-table-card">
        <TableToolbar
          searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm}
          searchPlaceholder="Search by supplier or PO ref..."
          dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange}
          filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)}
          filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions}
          filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter}
          onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll}
          onExportPdf={async () => exportTableToPdf({
            title: 'AP Aging Report',
            subtitle: `Outstanding: ${formatCurrency(totalOutstanding)} | Overdue: ${formatCurrency(totalOverdue)}`,
            columns: ['Payment ID', 'Supplier', 'PO Ref', 'Amount', 'Due Date', 'Aging Bucket', 'Status'],
            rows: filtered.map((sp) => [sp.id, sp.supplier, sp.poRef, sp.amount, sp.dueDate || '—', sp.agingBucket, sp.status]),
            filename: 'ap-aging-report.pdf',
          })}
        />

        {/* Aging breakdown table */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Payment ID</th><th>Supplier</th><th>PO Ref</th>
                <th>Amount</th><th>Due Date</th>
                <th>Days Past Due</th><th>Aging Bucket</th><th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && rawData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} className="animate-spin" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No supplier payments found.</td></tr>
              ) : pageData.map((sp) => {
                const today = new Date(); today.setHours(0, 0, 0, 0)
                const due = sp.dueDate ? new Date(sp.dueDate) : null; if (due) due.setHours(0, 0, 0, 0)
                const daysPast = due && sp.status !== 'Paid' ? Math.max(0, Math.round((today - due) / (1000 * 60 * 60 * 24))) : null
                return (
                  <tr key={sp.id}>
                    <td style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '0.88rem' }}>{sp.id}</td>
                    <td>{sp.supplier}</td>
                    <td style={{ color: 'rgba(255,255,255,0.65)' }}>{sp.poRef}</td>
                    <td style={{ fontWeight: 600 }}>{sp.amount}</td>
                    <td style={{ color: sp.agingBucket !== 'Current' && sp.agingBucket !== 'Paid' ? 'rgba(239,68,68,0.85)' : undefined }}>{sp.dueDate || '—'}</td>
                    <td style={{ color: daysPast && daysPast > 0 ? BUCKET_COLOR[sp.agingBucket] : 'rgba(255,255,255,0.4)', fontWeight: daysPast ? 600 : 400 }}>
                      {sp.status === 'Paid' ? '—' : daysPast === 0 ? 'Due today' : daysPast > 0 ? `${daysPast}d overdue` : 'Not due'}
                    </td>
                    <td>
                      <span style={{ color: BUCKET_COLOR[sp.agingBucket], fontWeight: 600, fontSize: '0.85rem' }}>{sp.agingBucket}</span>
                    </td>
                    <td><AccountingBadge status={sp.status} /></td>
                    <td>
                      <div className="admin-table-actions">
                        <button type="button" className="admin-icon-btn admin-btn-view" title="View details" onClick={() => setViewItem(sp)}><FileSearch size={17} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            {/* Bucket subtotals */}
            {filtered.length > 0 && (
              <tfoot>
                {BUCKET_ORDER.filter((b) => bucketSummary.find((s) => s.bucket === b && s.count > 0)).map((bucket) => {
                  const bucketFiltered = filtered.filter((sp) => sp.agingBucket === bucket)
                  if (!bucketFiltered.length) return null
                  const bucketTotal = bucketFiltered.reduce((s, sp) => s + (sp.amountRaw || 0), 0)
                  return (
                    <tr key={bucket} style={{ background: 'rgba(255,255,255,0.03)', fontWeight: 700 }}>
                      <td colSpan={3} style={{ textAlign: 'right', padding: '8px 16px', color: 'rgba(255,255,255,0.5)', fontSize: '0.83rem' }}>Subtotal — {bucket}</td>
                      <td style={{ color: BUCKET_COLOR[bucket], padding: '8px 16px' }}>{formatCurrency(bucketTotal)}</td>
                      <td colSpan={5} />
                    </tr>
                  )
                })}
              </tfoot>
            )}
          </table>
        </div>
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* View Detail Modal */}
      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="admin-modal-header">
              <h3>Payment Detail — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Supplier</label><div className="admin-modal-field-value">{viewItem.supplier}</div></div>
                <div className="admin-modal-field"><label>PO Reference</label><div className="admin-modal-field-value">{viewItem.poRef}</div></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700 }}>{viewItem.amount}</div></div>
                <div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Due Date</label><div className="admin-modal-field-value" style={{ color: viewItem.agingBucket !== 'Current' && viewItem.agingBucket !== 'Paid' ? 'rgba(239,68,68,0.9)' : undefined }}>{viewItem.dueDate || '—'}</div></div>
                <div className="admin-modal-field"><label>Aging Bucket</label><div className="admin-modal-field-value" style={{ color: BUCKET_COLOR[viewItem.agingBucket], fontWeight: 700 }}>{viewItem.agingBucket}</div></div>
              </div>
              {viewItem.status === 'Paid' && (
                <div className="admin-modal-field"><label>Payment Date</label><div className="admin-modal-field-value" style={{ color: 'rgba(34,197,94,0.9)' }}>{viewItem.date || '—'}</div></div>
              )}
              <div className="admin-modal-field"><label>Payment Method</label><div className="admin-modal-field-value">{viewItem.method || '—'}</div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
