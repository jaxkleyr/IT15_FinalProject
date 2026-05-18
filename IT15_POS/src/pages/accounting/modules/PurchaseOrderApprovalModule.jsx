/* FILE: PurchaseOrderApprovalModule.jsx — Connected to backend via managerApi (company-scoped). */
import React, { useState, useEffect, useCallback } from 'react'
import { FileSearch, X, CheckCircle2, XCircle, Check, RefreshCcw, Loader2 } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

function formatCurrency(num) {
  if (num == null) return '—'
  const n = typeof num === 'number' ? num : parseFloat(num)
  return Number.isFinite(n) ? `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : '—'
}

function formatDate(value) {
  if (value == null) return null
  if (typeof value === 'string') return value.slice(0, 10)
  const d = new Date(value)
  return Number.isFinite(d.getTime()) ? toLocalDateString(d) : null
}

function mapApiToRow(po) {
  const id = po.purchase_order_id ?? 'PO-' + (po.purchaseOrderId ?? '')
  const date = po.created_at ? (typeof po.created_at === 'string' ? po.created_at.slice(0, 10) : String(po.created_at).slice(0, 10)) : '—'
  const itemsCount = Math.max(0, po.items_count ?? (Array.isArray(po.items) ? po.items.length : 0))
  const rawStatus = (po.status ?? 'pending').toString().toLowerCase()
  const statusLabel = rawStatus === 'received' ? 'Approved' : rawStatus === 'cancelled' ? 'Rejected' : 'Pending'
  const receivedQty = rawStatus === 'received'
    ? `${itemsCount} of ${itemsCount}`
    : itemsCount > 0
      ? `0 of ${itemsCount}`
      : '0 of 0'
  const paymentDueRaw = po.payment_due_date ?? po.paymentDueDate
  const paymentDue = paymentDueRaw != null
    ? (formatDate(paymentDueRaw) || '—')
    : (date && date !== '—' ? (() => {
        const d = new Date(date)
        d.setDate(d.getDate() + 7)
        return toLocalDateString(d)
      })() : '—')
  return {
    id,
    poIdNum: parseInt(String(id).replace(/\D/g, ''), 10) || null,
    supplier: po.supplier_name ?? '—',
    date,
    items: itemsCount,
    total: formatCurrency(po.total_amount),
    receivedQty,
    paymentDue,
    status: statusLabel,
  }
}

export function PurchaseOrderApprovalModule() {
  const toolbar = useTableToolbar(['All', 'Pending', 'Approved', 'Rejected'])
  const [viewItem, setViewItem] = useState(null)
  const [actionModal, setActionModal] = useState(null)
  const [actionNote, setActionNote] = useState('')
  const [poData, setPoData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [actionSubmitting, setActionSubmitting] = useState(false)
  const [poToast, setPoToast] = useState(null)
  const [poToastIsError, setPoToastIsError] = useState(false)
  const perPage = 10

  const fetchPOs = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getPurchaseOrders()
      const rows = Array.isArray(list) ? list.map(mapApiToRow) : []
      setPoData(rows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load purchase orders.')
      setPoData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPOs()
  }, [fetchPOs])

  const statusOrder = { Pending: 0, Approved: 1, Rejected: 2 }
  const filtered = poData
    .filter((po) => {
      if (!toolbar.matchesDateRange(po.date)) return false
      if (toolbar.statusFilter !== 'All' && po.status !== toolbar.statusFilter) return false
      if (toolbar.searchTerm) {
        const s = toolbar.searchTerm.toLowerCase()
        if (!(po.id || '').toLowerCase().includes(s) && !(po.supplier || '').toLowerCase().includes(s)) return false
      }
      return true
    })
    .sort((a, b) => (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3))
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  async function handlePoAction() {
    if (!actionModal) return
    const id = actionModal.item.poIdNum ?? actionModal.item.purchaseOrderId ?? parseInt(String(actionModal.item.id).replace(/\D/g, ''), 10)
    if (!id) {
      setPoToastIsError(true)
      setPoToast('Invalid PO ID.')
      setTimeout(() => setPoToast(null), 3000)
      return
    }
    setActionSubmitting(true)
    try {
      if (actionModal.action === 'approve') {
        await managerApi.receivePurchaseOrder(id)
        setPoToastIsError(false)
        setPoToast(`PO ${actionModal.item.id} approved (marked received).`)
      } else {
        await managerApi.cancelPurchaseOrder(id)
        setPoToastIsError(false)
        setPoToast(`PO ${actionModal.item.id} rejected (cancelled).`)
      }
      setActionModal(null)
      setActionNote('')
      await fetchPOs()
    } catch (err) {
      setPoToastIsError(true)
      setPoToast(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setActionSubmitting(false)
      setTimeout(() => setPoToast(null), 4000)
    }
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Purchase Order Approvals"
        subtitle="Purchase orders from Manager are sent here automatically. Approve or reject the disbursement of funds (Financial Approval) for each order."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card">
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search purchase orders..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['PO ID', 'Supplier', 'Date', 'Items', 'Received', 'Total', 'Payment Due', 'Status']; const rows = filtered.map((po) => [po.id, po.supplier, po.date, String(po.items), po.receivedQty, po.total, po.paymentDue, po.status]); await exportTableToPdf({ title: 'Purchase Order Approvals', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} PO(s)`, columns, rows, filename: 'accounting-po-approvals.pdf' }); }} />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>PO ID</th>
                <th>Supplier</th>
                <th>Date</th>
                <th>Items</th>
                <th>Received</th>
                <th>Total</th>
                <th>Payment Due</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={24} className="animate-spin" style={{ display: 'inline-block', marginRight: 8 }} />Loading purchase orders…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No purchase orders found.</td></tr>
              ) : pageData.map((po) => (
                <tr key={po.id}>
                  <td style={{ fontWeight: 600 }}>{po.id}</td>
                  <td>{po.supplier}</td>
                  <td>{po.date}</td>
                  <td>{po.items}</td>
                  <td>{po.receivedQty}</td>
                  <td style={{ fontWeight: 600 }}>{po.total}</td>
                  <td>{po.paymentDue}</td>
                  <td><AccountingBadge status={po.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewItem(po)}><FileSearch size={18} /></button>
                      {(() => {
                        const canAct = po.status === 'Pending'
                        return (
                          <>
                            <button type="button" className={`admin-icon-btn admin-btn-approve ${!canAct ? 'admin-btn-action-done' : ''}`} title={canAct ? 'Approve disbursement (Financial Approval)' : 'Already resolved'} onClick={() => canAct && setActionModal({ item: po, action: 'approve' })} disabled={!canAct}><CheckCircle2 size={18} /></button>
                            <button type="button" className={`admin-icon-btn admin-btn-reject ${!canAct ? 'admin-btn-action-done' : ''}`} title={canAct ? 'Reject disbursement' : 'Already resolved'} onClick={() => canAct && setActionModal({ item: po, action: 'reject' })} disabled={!canAct}><XCircle size={18} /></button>
                          </>
                        )
                      })()}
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
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="admin-modal-header">
              <h3>Purchase Order - {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>PO ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Supplier</label><div className="admin-modal-field-value">{viewItem.supplier}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div><div className="admin-modal-field"><label>Payment Due</label><div className="admin-modal-field-value">{viewItem.paymentDue}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Total Items</label><div className="admin-modal-field-value">{viewItem.items}</div></div><div className="admin-modal-field"><label>Received</label><div className="admin-modal-field-value">{viewItem.receivedQty}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Total Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700, fontSize: '1.1rem' }}>{viewItem.total}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
      {actionModal && (
        <div className="admin-modal-backdrop" onClick={() => { setActionModal(null); setActionNote(''); }}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>{actionModal.action === 'approve' ? 'Approve' : 'Reject'} PO - {actionModal.item.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => { setActionModal(null); setActionNote(''); }}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', marginBottom: 16 }}>
                {actionModal.action === 'approve'
                  ? 'Approve disbursement of funds for PO ' + actionModal.item.id + ' (' + actionModal.item.total + ') from ' + actionModal.item.supplier + '?'
                  : 'Reject disbursement for PO ' + actionModal.item.id + '? Provide a reason below.'}
              </p>
              <div className="admin-modal-field">
                <label>Note {actionModal.action === 'reject' ? '(required)' : '(optional)'}</label>
                <textarea className="admin-input" rows={3} value={actionNote} onChange={(e) => setActionNote(e.target.value)} placeholder={actionModal.action === 'reject' ? 'Reason for rejection...' : 'Optional note...'} style={{ resize: 'vertical', minHeight: 80 }} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { setActionModal(null); setActionNote(''); }} disabled={actionSubmitting}>Cancel</button>
              <button type="button" className={'admin-btn ' + (actionModal.action === 'approve' ? 'admin-btn-activate' : 'admin-btn-danger')} onClick={handlePoAction} disabled={actionSubmitting || (actionModal.action === 'reject' && !actionNote.trim())}>
                {actionSubmitting ? <><Loader2 size={16} className="animate-spin" /> Processing…</> : actionModal.action === 'approve' ? <><Check size={16} /> Approve</> : <><X size={16} /> Reject</>}
              </button>
            </div>
          </div>
        </div>
      )}
      {poToast && (
        <div className={`admin-toast ${poToastIsError ? 'admin-toast--error' : 'admin-toast--success'}`}>
          <div className="admin-toast__content">
            {poToastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{poToast}</span>
          </div>
        </div>
      )}
    </div>
  )
}
