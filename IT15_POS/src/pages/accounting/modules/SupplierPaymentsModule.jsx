/* ----------------------------------------------------------
   FILE: SupplierPaymentsModule.jsx
   PURPOSE: Monitor and confirm payments made to suppliers for fulfilled purchase orders.
   After marking as paid, list refetches so unpaid/overdue stay at top.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { FileSearch, X, CheckCircle2, XCircle, DollarSign, RefreshCcw, Loader2 } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

function formatAmt(n) {
  if (n == null) return '₱0.00'
  const num = typeof n === 'number' ? n : parseFloat(String(n).replace(/[^0-9.-]/g, ''))
  return Number.isFinite(num) ? `₱${num.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : '₱0.00'
}

function mapSpRow(sp) {
  return {
    id: sp.id ?? '',
    supplier: sp.supplier ?? '—',
    poRef: sp.poRef ?? sp.po_ref ?? (sp.purchaseOrderId ? `PO-${sp.purchaseOrderId}` : '—'),
    date: (sp.date ?? sp.paymentDate ?? sp.payment_date ?? '').toString().slice(0, 10) || '—',
    amount: typeof sp.amount === 'number' ? formatAmt(sp.amount) : (sp.amount ?? '₱0.00'),
    amountRaw: Number(sp.amount) || 0,
    method: sp.method ?? sp.paymentMethod ?? sp.payment_method ?? '—',
    dueDate: (sp.dueDate ?? sp.due_date ?? '').toString().slice(0, 10) || '—',
    status: sp.status ?? 'Unpaid',
  }
}

export function SupplierPaymentsModule() {
  const toolbar = useTableToolbar(['All', 'Paid', 'Unpaid', 'Overdue'])
  const [viewItem, setViewItem] = useState(null)
  const [payModal, setPayModal] = useState(null)
  const [payConfirm, setPayConfirm] = useState(null)
  const [payRef, setPayRef] = useState('')
  const [paymentData, setPaymentData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [payToast, setPayToast] = useState(null)
  const [payToastIsError, setPayToastIsError] = useState(false)
  const perPage = 10

  const fetchPayments = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getSupplierPayments()
      setPaymentData(Array.isArray(list) ? list.map(mapSpRow) : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load supplier payments.')
      setPaymentData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPayments()
  }, [fetchPayments])

  const statusOrder = { Overdue: 0, Unpaid: 1, Paid: 2 }
  const filtered = paymentData
    .filter((sp) => {
      if (!toolbar.matchesDateRange(sp.date)) return false
      if (toolbar.statusFilter !== 'All' && sp.status !== toolbar.statusFilter) return false
      if (toolbar.searchTerm) {
        const s = toolbar.searchTerm.toLowerCase()
        if (!(sp.id || '').toLowerCase().includes(s) && !(sp.supplier || '').toLowerCase().includes(s) && !(sp.poRef || '').toLowerCase().includes(s)) return false
      }
      return true
    })
    .sort((a, b) => (statusOrder[a.status] ?? 2) - (statusOrder[b.status] ?? 2))
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Supplier Payments"
        subtitle="Track all payments to suppliers for delivered goods. Unpaid and overdue appear at the top."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card">
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search payments..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['Payment ID', 'Supplier', 'PO Ref', 'Date', 'Amount', 'Method', 'Due Date', 'Status']; const rows = filtered.map((sp) => [sp.id, sp.supplier, sp.poRef, sp.date, sp.amount, sp.method, sp.dueDate, sp.status]); await exportTableToPdf({ title: 'Supplier Payments', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} payment(s)`, columns, rows, filename: 'accounting-supplier-payments.pdf' }); }} />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Supplier</th>
                <th>PO Ref</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && paymentData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={24} className="animate-spin" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No supplier payments found.</td></tr>
              ) : pageData.map((sp) => (
                <tr key={sp.id}>
                  <td style={{ fontWeight: 600 }}>{sp.id}</td>
                  <td>{sp.supplier}</td>
                  <td>{sp.poRef}</td>
                  <td>{sp.date}</td>
                  <td style={{ fontWeight: 600 }}>{sp.amount}</td>
                  <td>{sp.method}</td>
                  <td style={{ color: sp.status === 'Overdue' ? 'rgba(239,68,68,0.95)' : undefined }}>{sp.dueDate}</td>
                  <td><AccountingBadge status={sp.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewItem(sp)}><FileSearch size={18} /></button>
                      <button type="button" className={`admin-icon-btn admin-btn-approve ${sp.status === 'Paid' ? 'admin-btn-action-done' : ''}`} title={sp.status === 'Paid' ? 'Already paid' : 'Mark as Paid'} onClick={() => sp.status !== 'Paid' && setPayModal(sp)} disabled={sp.status === 'Paid'}><CheckCircle2 size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Payment Details — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Payment ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Supplier</label><div className="admin-modal-field-value">{viewItem.supplier}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>PO Reference</label><div className="admin-modal-field-value">{viewItem.poRef}</div></div><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700 }}>{viewItem.amount}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Method</label><div className="admin-modal-field-value">{viewItem.method}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div><div className="admin-modal-field"><label>Due Date</label><div className="admin-modal-field-value">{viewItem.dueDate}</div></div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {payModal && (
        <div className="admin-modal-backdrop" onClick={() => setPayModal(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>Confirm Payment — {payModal.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPayModal(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', marginBottom: 16 }}>Mark payment of <strong>{payModal.amount}</strong> to <strong>{payModal.supplier}</strong> as paid?</p>
              <div className="admin-modal-field"><label>Payment Reference / Note</label><input className="admin-input" type="text" placeholder="e.g., Bank ref #12345" value={payRef} onChange={(e) => setPayRef(e.target.value)} /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPayModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { setPayConfirm({ ...payModal, ref: payRef }); }}><DollarSign size={16} /> Mark as Paid</button>
            </div>
          </div>
        </div>
      )}

      {payConfirm && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setPayConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Confirm Payment</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPayConfirm(null)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to mark payment <strong>{payConfirm.id}</strong> ({payConfirm.amount}) to <strong>{payConfirm.supplier}</strong> as paid?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPayConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={async () => {
                try {
                  await managerApi.markSupplierPaymentPaid(payConfirm.id, payConfirm.ref)
                  setPayToastIsError(false)
                  setPayToast(`Payment ${payConfirm.id} marked as paid.`)
                  setPayConfirm(null)
                  setPayModal(null)
                  setPayRef('')
                  await fetchPayments()
                } catch (e) {
                  setPayToastIsError(true)
                  setPayToast(e instanceof Error ? e.message : 'Failed to mark as paid.')
                }
                setTimeout(() => setPayToast(null), 4000)
              }}><DollarSign size={16} /> Confirm</button>
            </div>
          </div>
        </div>
      )}

      {payToast && (
        <div className={`admin-toast ${payToastIsError ? 'admin-toast--error' : 'admin-toast--success'}`}>
          <div className="admin-toast__content">
            {payToastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{payToast}</span>
          </div>
        </div>
      )}
    </div>
  )
}
