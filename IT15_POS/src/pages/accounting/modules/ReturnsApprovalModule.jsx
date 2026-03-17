/* ----------------------------------------------------------
   FILE: ReturnsApprovalModule.jsx
   PURPOSE: Workflow for reviewing, approving, or rejecting customer return/refund requests.
   Connected to backend via managerApi (same company-scoped endpoints as manager).
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { FileSearch, X, CheckCircle2, XCircle, Check, RefreshCcw, Loader2 } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { activityLogger } from '../../../services/activityLogger'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

function formatCurrency(num) {
  if (num == null) return '—'
  const n = typeof num === 'number' ? num : parseFloat(num)
  return Number.isFinite(n) ? `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : '—'
}

const ITEMS_PLACEHOLDER = 'Refund'

function mapApiToRow(r) {
  const date = r.requested_at ? (typeof r.requested_at === 'string' ? r.requested_at.slice(0, 10) : r.requested_at) : '—'
  const raw = (r.status ?? 'pending').toString().toLowerCase()
  const statusDisplay = raw === 'paid' ? 'Paid' : raw === 'rejected' ? 'Rejected' : raw === 'approved' ? 'Pending Disbursement' : 'Pending (Manager)'
  const itemsRaw = r.items ?? r.line_items ?? r.item_summary
  const items = (typeof itemsRaw === 'string' && itemsRaw.trim()) ? itemsRaw.trim() : (Array.isArray(itemsRaw) && itemsRaw.length > 0)
    ? itemsRaw.map((i) => (i.name || i.product_name || i.product) + (i.quantity != null ? ` x${i.quantity}` : '')).join(', ')
    : ITEMS_PLACEHOLDER
  return {
    id: r.request_id ?? 'RV-' + (r.refund_id ?? ''),
    refund_id: r.refund_id,
    txnId: 'TXN-' + (r.sale_id ?? ''),
    date,
    cashier: r.cashier ?? '—',
    items,
    amount: formatCurrency(r.amount),
    reason: r.reason ?? '—',
    status: statusDisplay,
    rawStatus: raw,
  }
}

/* ----------------------------------------------------------
   COMPONENT: ReturnsApprovalModule
   PURPOSE: Workflow for reviewing, approving, or rejecting customer return/refund requests.
   ---------------------------------------------------------- */
export function ReturnsApprovalModule() {
  const toolbar = useTableToolbar(['All', 'Pending (Manager)', 'Pending Disbursement', 'Paid', 'Rejected'])

  const [viewItem, setViewItem] = useState(null)
  const [actionModal, setActionModal] = useState(null)
  const [actionNote, setActionNote] = useState('')

  const [returnsData, setReturnsData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [actionSubmitting, setActionSubmitting] = useState(false)

  const [returnToast, setReturnToast] = useState(null)
  const [returnToastIsError, setReturnToastIsError] = useState(false)
  const perPage = 10

  const fetchReturns = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getRefundVoidRequests()
      setReturnsData(Array.isArray(list) ? list.map(mapApiToRow) : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load return requests.')
      setReturnsData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchReturns()
  }, [fetchReturns])

  useEffect(() => {
    const t = setInterval(fetchReturns, 20000)
    return () => clearInterval(t)
  }, [fetchReturns])

  const statusOrder = { 'Pending (Manager)': 0, 'Pending Disbursement': 1, Paid: 2, Rejected: 3 }
  const filtered = returnsData
    .filter((r) => {
      if (!toolbar.matchesDateRange(r.date)) return false
      if (toolbar.statusFilter !== 'All' && r.status !== toolbar.statusFilter) return false
      if (toolbar.searchTerm) {
        const s = toolbar.searchTerm.toLowerCase()
        if (!(r.id || '').toLowerCase().includes(s) && !(r.cashier || '').toLowerCase().includes(s) && !(r.txnId || '').toLowerCase().includes(s)) return false
      }
      return true
    })
    .sort((a, b) => (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3))
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  async function handleAction() {
    if (!actionModal) return
    const id = actionModal.item.refund_id ?? parseInt(String(actionModal.item.id).replace(/\D/g, ''), 10)
    if (!id) {
      setReturnToastIsError(true)
      setReturnToast('Invalid return ID.')
      setTimeout(() => setReturnToast(null), 3000)
      return
    }
    setActionSubmitting(true)
    try {
      if (actionModal.action === 'approve') {
        await managerApi.approveRefundDisbursement(id)
        activityLogger.logApproval('APPROVE_DISBURSEMENT', 'Refund', id, `Disbursement approved for ${actionModal.item.id}`)
        setReturnToastIsError(false)
        setReturnToast(`Disbursement approved for ${actionModal.item.id}. Requester will see "Refund Issued"; manager will see "Paid" in history.`)
      } else {
        await managerApi.rejectRefundVoid(id)
        activityLogger.logApproval('REJECT', 'Refund', id, `Disbursement rejected for ${actionModal.item.id}`)
        setReturnToastIsError(false)
        setReturnToast(`Disbursement rejected for ${actionModal.item.id}.`)
      }
      setActionModal(null)
      setActionNote('')
      await fetchReturns()
    } catch (err) {
      setReturnToastIsError(true)
      setReturnToast(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setActionSubmitting(false)
      setTimeout(() => setReturnToast(null), 4000)
    }
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Return Approvals"
        subtitle="Refund & void requests from cashiers (approved by Manager) appear here. Approve or reject the disbursement of funds (Financial Approval). Pending requests appear at the top."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card">
      <TableToolbar
        searchTerm={toolbar.searchTerm}
        onSearchChange={toolbar.setSearchTerm}
        searchPlaceholder="Search returns..."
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
        onExportPdf={async () => {
          const columns = ['Return ID', 'TXN ID', 'Date', 'Cashier', 'Items', 'Amount', 'Status']
          const rows = filtered.map((r) => [r.id, r.txnId, r.date, r.cashier, r.items || 'Refund', r.amount, r.status])
          await exportTableToPdf({ title: 'Return Approvals', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} return(s)`, columns, rows, filename: 'accounting-returns-approval.pdf' })
        }}
      />
        {/* Table section listing individual return requests */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Return ID</th>
                <th>TXN ID</th>
                <th>Date</th>
                <th>Cashier</th>
                <th>Items</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={24} className="animate-spin" style={{ display: 'inline-block', marginRight: 8 }} />Loading return requests…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No return requests found.</td></tr>
              ) : pageData.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.id}</td>
                  <td>{r.txnId}</td>
                  <td>{r.date}</td>
                  <td>{r.cashier}</td>
                  <td>{r.items || ITEMS_PLACEHOLDER}</td>
                  <td style={{ fontWeight: 600 }}>{r.amount}</td>
                  <td><AccountingBadge status={r.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewItem(r)}><FileSearch size={18} /></button>
                      {(() => {
                        const canAct = r.rawStatus === 'approved'
                        return (
                          <>
                            <button type="button" className={`admin-icon-btn admin-btn-approve ${!canAct ? 'admin-btn-action-done' : ''}`} title={canAct ? 'Approve' : 'Already resolved'} onClick={() => canAct && setActionModal({ item: r, action: 'approve' })} disabled={!canAct}><CheckCircle2 size={18} /></button>
                            <button type="button" className={`admin-icon-btn admin-btn-reject ${!canAct ? 'admin-btn-action-done' : ''}`} title={canAct ? 'Reject' : 'Already resolved'} onClick={() => canAct && setActionModal({ item: r, action: 'reject' })} disabled={!canAct}><XCircle size={18} /></button>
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
        {/* Pagination controls for return approvals table */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* View Modal */}
      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="admin-modal-header">
              <h3>Return Details — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Return ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Transaction ID</label><div className="admin-modal-field-value">{viewItem.txnId}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div><div className="admin-modal-field"><label>Cashier</label><div className="admin-modal-field-value">{viewItem.cashier}</div></div></div>
              <div className="admin-modal-field"><label>Items</label><div className="admin-modal-field-value">{viewItem.items || ITEMS_PLACEHOLDER}</div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700, fontSize: '1.1rem' }}>{viewItem.amount}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
              <div className="admin-modal-field"><label>Reason</label><div className="admin-modal-field-value">{viewItem.reason}</div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Approve/Reject Modal */}
      {actionModal && (
        <div className="admin-modal-backdrop" onClick={() => { setActionModal(null); setActionNote(''); }}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>{actionModal.action === 'approve' ? 'Approve disbursement' : 'Reject disbursement'} — {actionModal.item.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => { setActionModal(null); setActionNote(''); }}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', marginBottom: 16 }}>
                {actionModal.action === 'approve'
                  ? `Approve disbursement of funds for ${actionModal.item.amount} (Return ${actionModal.item.id})?`
                  : `Reject disbursement for ${actionModal.item.amount} (Return ${actionModal.item.id})? Please provide a reason.`}
              </p>
              <div className="admin-modal-field">
                <label>Note {actionModal.action === 'reject' ? '(required)' : '(optional)'}</label>
                <textarea className="admin-input" rows={3} value={actionNote} onChange={(e) => setActionNote(e.target.value)} placeholder={actionModal.action === 'reject' ? 'Reason for rejection...' : 'Optional note...'} style={{ resize: 'vertical', minHeight: 80 }} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { setActionModal(null); setActionNote(''); }} disabled={actionSubmitting}>Cancel</button>
              <button type="button" className={`admin-btn ${actionModal.action === 'approve' ? 'admin-btn-activate' : 'admin-btn-danger'}`} onClick={handleAction} disabled={actionSubmitting || (actionModal.action === 'reject' && !actionNote.trim())}>
                {actionSubmitting ? <><Loader2 size={16} className="animate-spin" /> Processing…</> : actionModal.action === 'approve' ? <><Check size={16} /> Approve</> : <><X size={16} /> Reject</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {returnToast && (
        <div className={`admin-toast ${returnToastIsError ? 'admin-toast--error' : 'admin-toast--success'}`}>
          <div className="admin-toast__content">
            {returnToastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{returnToast}</span>
          </div>
        </div>
      )}
    </div>
  )
}
