/* ----------------------------------------------------------
   FILE: SupplierPaymentsModule.jsx
   PURPOSE: Monitor and confirm payments made to suppliers for fulfilled purchase orders.
   After marking as paid, list refetches so unpaid/overdue stay at top.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { FileSearch, X, CheckCircle2, DollarSign, RefreshCcw, Loader2 } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import '../../admin/admin-ui.css'

export function SupplierPaymentsModule() {
  const toolbar = useTableToolbar(['All', 'Paid', 'Unpaid', 'Overdue'])
  const [viewItem, setViewItem] = useState(null)
  const [payModal, setPayModal] = useState(null)
  const [payConfirm, setPayConfirm] = useState(null)
  const [paymentData, setPaymentData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [payToast, setPayToast] = useState(null)
  const perPage = 10

  const fetchPayments = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getSupplierPayments()
      setPaymentData(Array.isArray(list) ? list : [])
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

  const filtered = paymentData.filter((sp) => {
    if (!toolbar.matchesDateRange(sp.date)) return false
    if (toolbar.statusFilter !== 'All' && sp.status !== toolbar.statusFilter) return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!sp.id.toLowerCase().includes(s) && !sp.supplier.toLowerCase().includes(s) && !sp.poRef.toLowerCase().includes(s)) return false
    }
    return true
  })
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
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search payments..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} />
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
                      {(sp.status === 'Unpaid' || sp.status === 'Overdue') && (
                        <button type="button" className="admin-icon-btn admin-btn-approve" title="Mark as Paid" onClick={() => setPayModal(sp)}><CheckCircle2 size={18} /></button>
                      )}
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
              <div className="admin-modal-field"><label>Payment Reference / Note</label><input className="admin-input" type="text" placeholder="e.g., Bank ref #12345" /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPayModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setPayConfirm(payModal)}><DollarSign size={16} /> Mark as Paid</button>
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
                  await managerApi.markSupplierPaymentPaid(payConfirm.id)
                  setPayToast(`Payment ${payConfirm.id} marked as paid.`)
                  setPayConfirm(null)
                  setPayModal(null)
                  await fetchPayments()
                } catch (e) {
                  setPayToast(e instanceof Error ? e.message : 'Failed to mark as paid.')
                }
                setTimeout(() => setPayToast(null), 4000)
              }}><DollarSign size={16} /> Confirm</button>
            </div>
          </div>
        </div>
      )}

      {payToast && (
        <div className="admin-toast">
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {payToast}</div>
        </div>
      )}
    </div>
  )
}
