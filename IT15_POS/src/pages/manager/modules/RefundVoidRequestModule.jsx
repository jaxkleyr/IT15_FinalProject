/* ============================================================
   FILE: RefundVoidRequestModule.jsx
   PURPOSE: Manager view for refund/void requests from cashiers. Approve or reject.
   ============================================================ */
import React, { useState, useEffect } from 'react'
import { Check, CheckCircle2, X, XCircle, FileSearch } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { managerApi } from '../../../services/managerApi'
import { activityLogger } from '../../../services/activityLogger'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

const REFUND_REFRESH_MS = 20000

export function RefundVoidRequestModule() {
  const { showError, showSuccess } = useManagerToast()
  const [requests, setRequests] = useState([])
  const [viewRequest, setViewRequest] = useState(null)
  const tb = useTableToolbar(['All', 'Pending', 'Approved', 'Rejected'])

  const fetchRefunds = React.useCallback(() => {
    managerApi.getRefundVoidRequests(null, tb.appliedFrom || null, tb.appliedTo || null)
      .then((list) => {
        const arr = Array.isArray(list) ? list : []
        setRequests(arr.map((r) => {
          const raw = (r.status || 'pending').toString().toLowerCase()
          const statusDisplay = raw === 'paid' ? 'Paid' : raw === 'approved' ? 'Approved' : raw === 'rejected' ? 'Rejected' : 'Pending'
          return { ...r, status: statusDisplay, rawStatus: raw }
        }))
      })
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load refund/void requests.')
      })
  }, [showError, tb.appliedFrom, tb.appliedTo])

  useEffect(() => {
    fetchRefunds()
  }, [fetchRefunds])

  useEffect(() => {
    const t = setInterval(fetchRefunds, REFUND_REFRESH_MS)
    return () => clearInterval(t)
  }, [fetchRefunds])

  const statusOrder = { Pending: 0, Approved: 1, Rejected: 2 }
  const filtered = requests
    .filter(r => {
      if (tb.searchTerm && !(
        (r.request_id || '').toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
        (r.cashier || '').toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
        (r.sale_id || '').toString().includes(tb.searchTerm)
      )) return false
      if (tb.statusFilter !== 'All' && r.status !== tb.statusFilter) return false
      if (r.requested_at && !tb.inRange(r.requested_at.slice(0, 10))) return false
      return true
    })
    .sort((a, b) => (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3) || (new Date(b.requested_at || 0) - new Date(a.requested_at || 0)))
  const pg = usePagination(filtered.length)

  const refId = (req) => String(req.request_id).replace(/^RV-/, '')
  const isPending = (req) => (req && (req.rawStatus || (req.status || '').toString().toLowerCase())) === 'pending'
  const isApprovedAwaitingAccounting = (req) => (req && (req.rawStatus || (req.status || '').toString().toLowerCase())) === 'approved'
  const handleApprove = (req) => {
    if (!window.confirm('Approve this refund/void request?')) return
    managerApi.approveRefundVoid(refId(req)).then(() => {
      activityLogger.logApproval('APPROVE', 'Refund', refId(req), `Approved refund/void request ${req.request_id || refId(req)}`)
      setViewRequest(null)
      showSuccess('Request approved.')
      fetchRefunds()
    }).catch((err) => {
      setViewRequest(null)
      showError(err && err.message ? err.message : 'Failed to approve request.')
    })
  }
  const handleReject = (req) => {
    if (!window.confirm('Reject this refund/void request?')) return
    managerApi.rejectRefundVoid(refId(req)).then(() => {
      activityLogger.logApproval('REJECT', 'Refund', refId(req), `Rejected refund/void request ${req.request_id || refId(req)}`)
      setViewRequest(null)
      showSuccess('Request rejected.')
      fetchRefunds()
    }).catch((err) => {
      setViewRequest(null)
      showError(err && err.message ? err.message : 'Failed to reject request.')
    })
  }

  const pendingCount = requests.filter(r => (r.rawStatus || '') === 'pending').length
  const approvedCount = requests.filter(r => (r.rawStatus || '') === 'approved').length
  const paidCount = requests.filter(r => (r.rawStatus || '') === 'paid').length
  const rejectedCount = requests.filter(r => (r.rawStatus || '') === 'rejected').length

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Refund & Void Requests"
        subtitle="Cashier sends requests → you approve/reject → approved go to Accounting for disbursement. Connected to Cashier (requester) and Accounting (final approval). Status becomes Paid when Accounting completes; you see it in history."
      />
      <div className="manager-stats-grid" style={{ marginBottom: 20 }}>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Pending</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(251,191,36,0.95)' }}>{pendingCount}</h3>
            </div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Approved</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(34,197,94,0.95)' }}>{approvedCount}</h3>
            </div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Paid</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(96,165,250,0.95)' }}>{paidCount}</h3>
            </div>
          </div>
          <p style={{ marginTop: 8, fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>Accounting finalized</p>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Rejected</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(239,68,68,0.95)' }}>{rejectedCount}</h3>
            </div>
          </div>
        </Card>
      </div>
      <Card className="admin-table-card">
        <TableToolbar
          {...tb.toolbarProps}
          searchPlaceholder="Search by request ID, cashier, sale ID..."
          onExportPdf={async () => {
            const columns = ['Request ID', 'Sale ID', 'Cashier', 'Type', 'Amount', 'Reason', 'Status', 'Requested']
            const rows = filtered.map((req) => [
              req.request_id || '—',
              `#${req.sale_id}`,
              req.cashier || '—',
              req.type || 'Refund',
              `₱${Number(req.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
              (req.reason || '').slice(0, 60),
              req.status,
              req.requested_at ? new Date(req.requested_at).toLocaleString() : '—',
            ])
            await exportTableToPdf({
              title: 'Refund & Void Requests',
              subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} request(s)`,
              columns,
              rows,
              filename: 'refund-void-requests.pdf',
            })
          }}
        />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Sale ID</th>
                <th>Cashier</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Requested</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.4)' }}>No requests found.</td></tr>
              ) : pg.slice(filtered).map((req) => (
                <tr key={req.request_id}>
                  <td className="admin-table-name" style={{ fontFamily: 'monospace' }}>{req.request_id}</td>
                  <td className="admin-table-cell">#{req.sale_id}</td>
                  <td className="admin-table-cell">{req.cashier}</td>
                  <td><ManagerBadge status={req.type} /></td>
                  <td className="admin-table-cell" style={{ fontWeight: 700 }}>₱{req.amount.toLocaleString()}</td>
                  <td className="admin-table-cell" style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'rgba(255,255,255,0.88)' }} title={req.reason}>{req.reason}</td>
                  <td><ManagerBadge status={req.status} /></td>
                  <td className="admin-table-cell" style={{ color: 'rgba(255,255,255,0.88)' }}>{req.requested_at ? new Date(req.requested_at).toLocaleString() : '—'}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewRequest(req)}><FileSearch size={18} /></button>
                      <button
                        type="button"
                        className={`admin-icon-btn admin-btn-approve ${req.status !== 'Pending' ? 'admin-btn-action-done' : ''}`}
                        title={req.status === 'Pending' ? 'Approve' : 'Already resolved'}
                        disabled={req.status !== 'Pending'}
                        onClick={() => req.status === 'Pending' && handleApprove(req)}
                      >
                        <CheckCircle2 size={18} />
                      </button>
                      <button
                        type="button"
                        className={`admin-icon-btn admin-btn-reject ${req.status !== 'Pending' ? 'admin-btn-action-done' : ''}`}
                        title={req.status === 'Pending' ? 'Reject' : 'Already resolved'}
                        disabled={req.status !== 'Pending'}
                        onClick={() => req.status === 'Pending' && handleReject(req)}
                      >
                        <XCircle size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>

      {viewRequest && (
        <div className="admin-modal-backdrop" onClick={() => setViewRequest(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">{viewRequest.request_id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewRequest(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Sale ID</label><p className="admin-modal-value">#{viewRequest.sale_id}</p></div>
              <div className="admin-modal-field"><label>Cashier</label><p className="admin-modal-value">{viewRequest.cashier}</p></div>
              <div className="admin-modal-field"><label>Type</label><p className="admin-modal-value"><ManagerBadge status={viewRequest.type} /></p></div>
              <div className="admin-modal-field"><label>Amount</label><p className="admin-modal-value" style={{ fontWeight: 700 }}>₱{viewRequest.amount.toLocaleString()}</p></div>
              <div className="admin-modal-field"><label>Reason</label><p className="admin-modal-value">{viewRequest.reason}</p></div>
              <div className="admin-modal-field"><label>Status</label><p className="admin-modal-value"><ManagerBadge status={viewRequest.status} /></p></div>
              <div className="admin-modal-field"><label>Requested</label><p className="admin-modal-value">{viewRequest.requested_at ? new Date(viewRequest.requested_at).toLocaleString() : '—'}</p></div>
            </div>
            <div className="admin-modal-footer">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewRequest(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
