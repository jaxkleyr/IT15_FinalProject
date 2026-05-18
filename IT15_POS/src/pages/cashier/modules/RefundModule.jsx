/* ============================================================
   FILE: RefundModule.jsx
   PURPOSE: Manage customer return/refund requests including
            listing, filtering, details, and request creation.
   ============================================================ */
import React, { useState, useEffect, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import {
  X,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Search,
  RefreshCcw,
  FileDown,
  FileSearch,
  Loader2,
} from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { CashierBadge, getDefaultRange } from './_shared'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

const REFRESH_INTERVAL_MS = 15000 // Auto-refresh so cashier sees manager approval/rejection quickly

function mapApiRefundToRow(r) {
  const raw = (r.status || 'pending').toString().toLowerCase()
  const statusDisplay = raw === 'paid' ? 'Refund Issued' : raw === 'approved' ? 'Approved' : raw === 'rejected' ? 'Rejected' : 'Pending'
  return {
    refund_id: r.refund_id || parseInt(String(r.request_id || '').replace(/^RV-/, ''), 10) || 0,
    request_id: r.request_id,
    sale_id: r.sale_id,
    amount: r.amount,
    reason: r.reason || '',
    status: statusDisplay,
    rawStatus: raw,
    approved_by: r.approved_by,
    approved_by_name: r.approved_by_name || (raw === 'approved' ? 'Manager' : raw === 'paid' ? 'Accounting' : null),
    created_at: r.requested_at,
  }
}

// Detailed read-only view of a single refund request
function RefundDetailModal({ isOpen, onClose, refund }) {
  if (!refund) return null
  if (!isOpen) return null
  return (
    <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h3 className="admin-modal-title">Refund #{refund.refund_id}</h3>
          <button type="button" className="admin-modal-close" onClick={onClose} aria-label="Close">
            <X size={22} />
          </button>
        </div>
        <div className="admin-modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <div>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', margin: 0 }}>Original Sale</p>
              <p style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.95)', margin: '4px 0 0' }}>#{refund.sale_id}</p>
            </div>
            <CashierBadge status={refund.status} />
          </div>
          <div className="admin-modal-field" style={{ marginTop: 16 }}>
            <label>Refund Amount</label>
            <p className="admin-modal-value" style={{ fontWeight: 700, fontSize: '1.1rem', color: 'rgba(239,68,68,0.95)' }}>₱{Number(refund.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="admin-modal-field">
            <label>Reason</label>
            <p className="admin-modal-value">{refund.reason}</p>
          </div>
          <div className="admin-modal-field">
            <label>Approved by</label>
            <p className="admin-modal-value">{refund.status === 'Pending' ? 'Awaiting approval' : refund.status === 'Refund Issued' ? 'Accounting (disbursement completed)' : (refund.approved_by_name || `User #${refund.approved_by}`)}</p>
          </div>
          <div className="admin-modal-field">
            <label>Requested at</label>
            <p className="admin-modal-value">{new Date(refund.created_at).toLocaleString()}</p>
          </div>
          {refund.status === 'Refund Issued' && (
            <div style={{ padding: 12, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 8, fontSize: 12, color: 'rgba(34,197,94,0.95)', display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <CheckCircle2 size={14} />
              <span>Disbursement approved. The refund is on the way — you can provide the customer with this reference for their records.</span>
            </div>
          )}
          {refund.status === 'Approved' && (
            <div style={{ padding: 12, background: 'rgba(96,165,250,0.08)', border: '1px solid rgba(96,165,250,0.2)', borderRadius: 8, fontSize: 12, color: 'rgba(96,165,250,0.95)', display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <CheckCircle2 size={14} />
              <span>Manager approved. Awaiting Accounting to release funds; you will see &quot;Refund Issued&quot; when disbursement is complete.</span>
            </div>
          )}
          {refund.status === 'Pending' && (
            <div style={{ padding: 12, background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 8, fontSize: 12, color: 'rgba(251,191,36,0.95)', display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <AlertTriangle size={14} />
              <span>This refund requires manager approval before processing.</span>
            </div>
          )}
          {refund.status === 'Rejected' && (
            <div style={{ padding: 12, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, fontSize: 12, color: 'rgba(239,68,68,0.95)', display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <X size={14} />
              <span>This refund was rejected. Contact a manager for further assistance.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// --- Request Refund Modal ---
/* Collects information for a new refund/return request; parent submits via API and closes on success. */
function RequestRefundModal({ isOpen, onClose, onSubmit, isSubmitting, initialSaleId = null }) {
  const [saleId, setSaleId] = useState('')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (isOpen) {
      setSaleId(initialSaleId != null ? String(initialSaleId) : '')
      setAmount('')
      setReason('')
    }
  }, [isOpen, initialSaleId])

  if (!isOpen) return null

  const valid = saleId.trim() && amount.trim() && reason.trim()
  return (
    <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && !isSubmitting && onClose()}>
      <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h3 className="admin-modal-title">Request Return / Refund</h3>
          <button type="button" className="admin-modal-close" onClick={onClose} disabled={isSubmitting} aria-label="Close">
            <X size={22} />
          </button>
        </div>
        <div className="admin-modal-body">
          <div className="admin-modal-field">
            <label>Original Sale ID</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.5)' }}>#</span>
              <input
                type="text"
                value={saleId}
                onChange={(e) => setSaleId(e.target.value)}
                className="admin-input"
                style={{ paddingLeft: 32 }}
                placeholder="e.g. 1001"
                disabled={isSubmitting}
              />
            </div>
          </div>
          <div className="admin-modal-field">
            <label>Refund Amount</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.5)' }}>₱</span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="admin-input"
                style={{ paddingLeft: 32 }}
                placeholder="0.00"
                disabled={isSubmitting}
              />
            </div>
          </div>
          <div className="admin-modal-field">
            <label>Reason for Return</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="admin-input"
              style={{ resize: 'none', minHeight: 80 }}
              placeholder="Describe the reason for return / refund..."
              disabled={isSubmitting}
            />
          </div>
          <div style={{ padding: 12, background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 8, fontSize: 12, color: 'rgba(251,191,36,0.95)', display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 4 }}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Refund requests require manager approval. Inventory and financial records will be updated upon approval.</span>
          </div>
        </div>
        <div className="admin-modal-actions">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={isSubmitting}>Cancel</button>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            disabled={!valid || isSubmitting}
            onClick={() => onSubmit({ saleId, amount, reason })}
          >
            {isSubmitting ? <><Loader2 size={18} className="admin-spin" /> Submitting...</> : 'Submit Request'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------
   COMPONENT: RefundModule
   PURPOSE: Manages customer return/refund requests for the
            cashier, including listing, filtering, detail
            viewing, and submitting new requests.
   ---------------------------------------------------------- */
export function RefundModule() {
  /* State:
     - refundsData: working list of refund records (including newly created)
     - selectedRefund: record currently open in the detail modal
     - isRequestOpen: toggles the "request refund" modal
     - searchTerm: keyword filter over id/reason/approver
     - dateRange/appliedRange: controls date filtering
     - statusFilter: status dropdown filter (Approved/Pending/Rejected)
     - refundPage: current page in the refund table
     - refundToast/refundToastExiting: transient toast message state */
  const [refundsData, setRefundsData] = useState([])
  const [refundsLoading, setRefundsLoading] = useState(true)
  const [selectedRefund, setSelectedRefund] = useState(null)
  const [isRequestOpen, setIsRequestOpen] = useState(false)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [dateRange, setDateRange] = useState(getDefaultRange)
  const [appliedRange, setAppliedRange] = useState({ from: '', to: '' })
  const [statusFilter, setStatusFilter] = useState('All')
  const [refundPage, setRefundPage] = useState(1)
  const [refundToast, setRefundToast] = useState(null)
  const [refundToastExiting, setRefundToastExiting] = useState(false)
  const [prefillSaleId, setPrefillSaleId] = useState(null)
  const [lastRefreshedAt, setLastRefreshedAt] = useState(null)
  const location = useLocation()

  // When navigated from Transaction History with a sale to refund, open Request Refund modal with sale ID pre-filled
  useEffect(() => {
    if (location.state?.prefillSaleId != null) {
      setPrefillSaleId(location.state.prefillSaleId)
      setIsRequestOpen(true)
      window.history.replaceState({}, document.title, location.pathname)
    }
  }, [location.state?.prefillSaleId, location.pathname])

  const showRefundToast = (msg) => {
    setRefundToast(msg); setRefundToastExiting(false)
    setTimeout(() => setRefundToastExiting(true), 4000)
    setTimeout(() => setRefundToast(null), 4500)
  }

  const fetchRefunds = useCallback(() => {
    if (authService.getCompanyId() == null) {
      setRefundsLoading(false)
      return
    }
    setRefundsLoading(true)
    managerApi.getRefundVoidRequests(authService.getUserId())
      .then((list) => {
        setRefundsData(Array.isArray(list) ? list.map(mapApiRefundToRow) : [])
        setLastRefreshedAt(new Date())
      })
      .catch((err) => {
        setRefundsData([])
        showRefundToast(err?.message || 'Failed to load refund requests.')
      })
      .finally(() => setRefundsLoading(false))
  }, [])

  useEffect(() => { fetchRefunds() }, [fetchRefunds])
  useEffect(() => {
    const t = setInterval(fetchRefunds, REFRESH_INTERVAL_MS)
    return () => clearInterval(t)
  }, [fetchRefunds])

  const handleRefundSubmit = ({ saleId, amount, reason }) => {
    const sale_id = parseInt(saleId, 10)
    const amt = parseFloat(amount)
    if (!Number.isFinite(sale_id) || !Number.isFinite(amt) || !reason || !reason.trim()) return
    setSubmitLoading(true)
    managerApi.createRefundRequest({ sale_id, amount: amt, reason: reason.trim(), request_type: 'Refund' })
      .then(() => {
        setIsRequestOpen(false)
        showRefundToast('Refund request submitted. It appears in the table below and is pending manager approval.')
        fetchRefunds()
      })
      .catch((err) => {
        showRefundToast(err && err.message ? err.message : 'Failed to submit request.')
      })
      .finally(() => setSubmitLoading(false))
  }

  // Commit the selected date range into simple string bounds
  const applyFilters = (range) => {
    const r = range || dateRange
    setAppliedRange({
      from: r.start ? toLocalDateString(r.start) : '',
      to: r.end ? toLocalDateString(r.end) : '',
    })
  }

  // Reset all filters and search back to their defaults
  const resetFilters = () => {
    setSearchTerm('')
    setStatusFilter('All')
    setDateRange(getDefaultRange())
    setAppliedRange({ from: '', to: '' })
  }

  // Checks whether a given date string falls within the applied date window
  const inRange = (dateStr) => {
    const { from, to } = appliedRange
    if (!from && !to) return true
    const d = (dateStr || '').slice(0, 10)
    if (from && d < from) return false
    if (to && d > to) return false
    return true
  }

  // Combined date, status, and keyword filtering of refund data
  const filtered = refundsData.filter((r) => {
    if (!inRange(r.created_at)) return false
    if (statusFilter !== 'All' && r.status !== statusFilter) return false
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const matchId = String(r.refund_id).includes(term)
      const matchSaleId = String(r.sale_id).includes(term)
      const matchReason = (r.reason || '').toLowerCase().includes(term)
      const matchApprover = (r.approved_by_name || '').toLowerCase().includes(term)
      if (!matchId && !matchSaleId && !matchReason && !matchApprover) return false
    }
    return true
  })

  const refPg = usePagination(filtered.length, refundPage)
  const pagedRefunds = refPg.slice(filtered)

  // Reset page when filters change so the user always sees results from the beginning
  useEffect(() => { setRefundPage(1) }, [searchTerm, statusFilter, appliedRange.from, appliedRange.to])
  // Keep the pagination hook aligned with the externally tracked page
  useEffect(() => { refPg.setPage(refundPage) }, [refundPage])

  return (
    <div className="admin-module admin-animate-fade-in">
      {/* Detail and request modals rendered above the main table */}
      <RefundDetailModal isOpen={!!selectedRefund} onClose={() => setSelectedRefund(null)} refund={selectedRefund} />
      <RequestRefundModal isOpen={isRequestOpen} onClose={() => { setIsRequestOpen(false); setPrefillSaleId(null) }} onSubmit={handleRefundSubmit} isSubmitting={submitLoading} initialSaleId={prefillSaleId ?? location.state?.prefillSaleId ?? undefined} />
      <SectionHeader
        title="Returns / Refunds"
        subtitle="Process and track customer returns. Refund requests are sent to the manager; status updates automatically (Pending → Approved or Rejected)."
        actions={
          <button type="button" className="admin-btn admin-btn-add" onClick={() => setIsRequestOpen(true)}>
            <RotateCcw size={18} /> Request Refund
          </button>
        }
      />
      {lastRefreshedAt != null && (
        <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', margin: '-8px 0 12px 0' }}>
          Status auto-updates every 15s. Last updated: {lastRefreshedAt.toLocaleTimeString()}
        </p>
      )}
      <Card className="admin-table-card">
        {/* Toolbar: keyword search, date range, status filter, and export */}
        <div className="admin-table-toolbar">
          <div className="admin-search-row">
            <div className="admin-toolbar-left">
              <div className="admin-search-wrap">
                <Search size={16} className="admin-search-icon" />
                <input
                  type="text"
                  className="admin-input admin-search-input"
                  placeholder="Search refunds..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  aria-label="Search refunds"
                />
                {searchTerm && (
                  <button type="button" className="admin-search-clear" onClick={() => setSearchTerm('')} title="Clear search" aria-label="Clear search">
                    <X size={16} />
                  </button>
                )}
              </div>
              <div className="admin-date-filters admin-date-filters--drp">
                <div className="admin-drp-and-reset">
                  <DateRangePicker
                    value={dateRange}
                    onChange={(range) => {
                      setDateRange(range)
                      setAppliedRange({
                        from: range.start ? toLocalDateString(range.start) : '',
                        to: range.end ? toLocalDateString(range.end) : '',
                      })
                    }}
                    onApply={applyFilters}
                    placeholder="Select date range"
                  />
                  <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters} title="Reset" aria-label="Reset">
                    <RefreshCcw size={18} />
                  </button>
                  <div className="admin-toolbar-filter-dropdown-wrap">
                    <select
                      className="admin-select"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      style={{ height: 40, minWidth: 140 }}
                      aria-label="Filter by status"
                    >
                      <option value="All">All Status</option>
                      <option value="Approved">Approved</option>
                      <option value="Pending">Pending</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
            <div className="admin-toolbar-right">
              <div className="admin-toolbar-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn-export admin-toolbar-export-pdf"
                  onClick={async () => {
                    const columns = ['Refund ID', 'Sale ID', 'Amount', 'Reason', 'Status', 'Approved by', 'Date']
                    const rows = filtered.map((r) => [
                      r.request_id || `#${r.refund_id}`,
                      `#${r.sale_id}`,
                      `₱${Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                      (r.reason || '').slice(0, 80),
                      r.status,
                      r.approved_by_name || (r.status === 'Pending' ? 'Awaiting' : `User #${r.approved_by}`),
                      new Date(r.created_at).toLocaleDateString(),
                    ])
                    await exportTableToPdf({
                      title: 'Returns / Refunds',
                      subtitle: `Exported ${new Date().toLocaleString()}`,
                      columns,
                      rows,
                      filename: 'returns-refunds.pdf',
                    })
                  }}
                  title="Export to PDF"
                  aria-label="Export to PDF"
                >
                  <FileDown size={18} /> Export to PDF
                </button>
              </div>
            </div>
          </div>
        </div>
        {/* Refunds table with status badges and row actions */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Refund ID</th>
                <th>Sale ID</th>
                <th>Amount</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Approved by</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {refundsLoading && refundsData.length === 0 ? (
                <tr><td colSpan={8} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} className="admin-spin" /> Loading refund requests...</td></tr>
              ) : pagedRefunds.length === 0 ? (
                <tr><td colSpan={8} className="admin-table-cell" style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No refund requests found.</td></tr>
              ) : pagedRefunds.map((r) => (
                <tr key={r.request_id || r.refund_id || r.sale_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>{r.request_id || `#${r.refund_id}`}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>#{r.sale_id}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 700, color: 'rgba(239,68,68,0.95)' }}>₱{Number(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="admin-table-cell" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.reason}>{r.reason}</td>
                  <td className="admin-table-cell"><CashierBadge status={r.status} /> {r.status === 'Pending' && <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>→ sent to manager</span>} {r.status === 'Refund Issued' && <span style={{ fontSize: 11, color: 'rgba(34,197,94,0.85)' }}>→ money on the way</span>}</td>
                  <td className="admin-table-cell">{r.approved_by_name || (r.status === 'Pending' ? <span style={{ color: 'rgba(255,255,255,0.4)', fontStyle: 'italic' }}>Awaiting</span> : `User #${r.approved_by}`)}</td>
                  <td className="admin-table-cell">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setSelectedRefund(r)} aria-label="View refund"><FileSearch size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={refPg.page} totalPages={refPg.totalPages} setPage={(p) => setRefundPage(p)} onPrev={refPg.goPrev} onNext={refPg.goNext} />
      </Card>
      {/* Toast notification confirming creation of refund requests */}
      {refundToast && (
        <div className={`admin-toast ${refundToastExiting ? 'admin-toast--exiting' : ''}`}>
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {refundToast}</div>
        </div>
      )}
    </div>
  )
}

