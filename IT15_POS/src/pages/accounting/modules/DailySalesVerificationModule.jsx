/* ----------------------------------------------------------
   FILE: DailySalesVerificationModule.jsx
   PURPOSE: Compare POS-recorded sales vs physical cash count and resolve discrepancies.
   Data from backend; after verify, list refetches so discrepancy rows stay at top.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { FileSearch, X, CheckCircle2, XCircle, RefreshCcw, Loader2 } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

const VERIFIED_BY_PLACEHOLDER = 'Pending'

function formatRow(r) {
  const fmt = (v) => {
    const n = Number(v) || 0
    const s = `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
    return typeof v === 'string' && v.includes('₱') ? v : s
  }
  const posTotal = r.pos_total ?? r.posTotal ?? r.totalSales ?? 0
  const cashCount = r.cash_count ?? r.cashCount ?? posTotal
  const variance = r.variance ?? (Number(posTotal) - Number(cashCount))
  const verifiedByRaw = r.verified_by ?? r.verifiedBy ?? ''
  const verifiedBy = (typeof verifiedByRaw === 'string' && verifiedByRaw.trim()) ? verifiedByRaw.trim() : VERIFIED_BY_PLACEHOLDER
  const varFmt = typeof variance === 'number'
    ? `₱${variance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
    : (variance ?? '₱0.00')
  return {
    date: typeof r.date === 'string' ? r.date.slice(0, 10) : String(r.date).slice(0, 10),
    posTotal: fmt(posTotal),
    cashCount: fmt(cashCount),
    variance: varFmt,
    status: r.status ?? 'Matched',
    verifiedBy,
    verifiedAt: r.verified_at ?? null,
  }
}

export function DailySalesVerificationModule() {
  const toolbar = useTableToolbar(['All', 'Matched', 'Discrepancy', 'Verified', 'Rejected'])
  const [verifyModal, setVerifyModal] = useState(null)
  const [salesData, setSalesData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [verifyConfirm, setVerifyConfirm] = useState(null)
  const [rejectConfirm, setRejectConfirm] = useState(null)
  const [verifyToast, setVerifyToast] = useState(null)
  const [verifyToastIsError, setVerifyToastIsError] = useState(false)
  const [resolutionNote, setResolutionNote] = useState('')
  const perPage = 10

  const fetchDailySales = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getDailySalesVerification()
      setSalesData(Array.isArray(list) ? list.map(formatRow) : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load daily sales.')
      setSalesData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDailySales()
  }, [fetchDailySales])

  const statusOrder = { Discrepancy: 0, Matched: 1, Verified: 2, Rejected: 2 }
  const filtered = salesData
    .filter((s) => {
      if (!toolbar.matchesDateRange(s.date)) return false
      if (toolbar.statusFilter !== 'All' && s.status !== toolbar.statusFilter) return false
      if (toolbar.searchTerm) {
        const t = toolbar.searchTerm.toLowerCase()
        if (!s.date.includes(t) && !s.verifiedBy.toLowerCase().includes(t)) return false
      }
      return true
    })
    .sort((a, b) => (statusOrder[a.status] ?? 1) - (statusOrder[b.status] ?? 1))
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Daily Sales Verification"
        subtitle="Confirm cashier-recorded sales against system totals and detect discrepancies. Discrepancies appear at the top."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      <Card className="admin-table-card">
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search by date..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['Date', 'POS Total', 'Cash Count', 'Variance', 'Status', 'Verified By']; const rows = filtered.map((s) => [s.date, s.posTotal, s.cashCount, s.variance, s.status, s.verifiedBy || 'Pending']); await exportTableToPdf({ title: 'Daily Sales Verification', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} record(s)`, columns, rows, filename: 'accounting-daily-sales-verification.pdf' }); }} />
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
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && salesData.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={24} className="animate-spin" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No sales records found.</td></tr>
              ) : pageData.map((s) => (
                <tr key={s.date}>
                  <td style={{ fontWeight: 600 }}>{s.date}</td>
                  <td>{s.posTotal}</td>
                  <td>{s.cashCount}</td>
                  <td style={{ fontWeight: 600, color: s.variance === '₱0.00' ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>{s.variance}</td>
                  <td><AccountingBadge status={s.status} /></td>
                  <td>{s.verifiedBy}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setVerifyModal(s)}><FileSearch size={18} /></button>
                      {(() => { const canAct = s.status === 'Discrepancy'; return (
                        <>
                          <button type="button" className={`admin-icon-btn admin-btn-approve ${!canAct ? 'admin-btn-action-done' : ''}`} title={canAct ? 'Verify & Mark Matched' : 'Already resolved'} disabled={!canAct} onClick={() => canAct && setVerifyConfirm(s)}><CheckCircle2 size={18} /></button>
                          <button type="button" className={`admin-icon-btn admin-btn-reject ${!canAct ? 'admin-btn-action-done' : ''}`} title={canAct ? 'Reject — Flag for Review' : 'Already resolved'} disabled={!canAct} onClick={() => canAct && setRejectConfirm(s)}><XCircle size={18} /></button>
                        </>
                      )})()}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {verifyModal && (
        <div className="admin-modal-backdrop" onClick={() => setVerifyModal(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Sales Verification — {verifyModal.date}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setVerifyModal(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>POS Total</label><div className="admin-modal-field-value">{verifyModal.posTotal}</div></div><div className="admin-modal-field"><label>Physical Cash Count</label><div className="admin-modal-field-value">{verifyModal.cashCount}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Variance</label><div className="admin-modal-field-value" style={{ color: verifyModal.variance === '₱0.00' ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)', fontWeight: 700 }}>{verifyModal.variance}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={verifyModal.status} /></div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Verified By</label><div className="admin-modal-field-value">{verifyModal.verifiedBy || VERIFIED_BY_PLACEHOLDER}</div></div></div>
              {verifyModal.verifiedAt && (
                <div className="admin-modal-field"><label>Verified At</label><div className="admin-modal-field-value">{new Date(verifyModal.verifiedAt).toLocaleString()}</div></div>
              )}
              {verifyModal.status === 'Discrepancy' && (
                <div className="admin-modal-field">
                  <label>Resolution Note</label>
                  <textarea className="admin-input" rows={3} placeholder="Explain the discrepancy and resolution..." style={{ resize: 'vertical', minHeight: 80 }} value={resolutionNote} onChange={(e) => setResolutionNote(e.target.value)} />
                </div>
              )}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setVerifyModal(null)}>Close</button>
              {verifyModal.status === 'Discrepancy' && (
                <button type="button" className="admin-btn admin-btn-primary" onClick={() => setVerifyConfirm(verifyModal)}><CheckCircle2 size={16} /> Mark as Verified</button>
              )}
            </div>
          </div>
        </div>
      )}

      {verifyConfirm && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setVerifyConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Confirm Verification</h3>
              <button type="button" className="admin-modal-close" onClick={() => setVerifyConfirm(null)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to mark the sales record for <strong>{verifyConfirm.date}</strong> (variance: <strong>{verifyConfirm.variance}</strong>) as verified?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setVerifyConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={async () => {
                try {
                  await managerApi.verifyDailySales(verifyConfirm.date)
                  setVerifyToast('Sales record marked as verified.')
                  setVerifyConfirm(null)
                  setVerifyModal(null)
                  setResolutionNote('')
                  await fetchDailySales()
                } catch (e) {
                  setVerifyToast(e instanceof Error ? e.message : 'Verification failed.')
                }
                setTimeout(() => setVerifyToast(null), 4000)
              }}><CheckCircle2 size={16} /> Confirm</button>
            </div>
          </div>
        </div>
      )}

      {rejectConfirm && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setRejectConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Reject Sales Record</h3>
              <button type="button" className="admin-modal-close" onClick={() => setRejectConfirm(null)}><X size={20} /></button>
            </div>
            <p>Flag the sales record for <strong>{rejectConfirm.date}</strong> (variance: <strong>{rejectConfirm.variance}</strong>) as rejected/unresolved?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setRejectConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-danger" onClick={async () => {
                try {
                  await managerApi.rejectDailySales(rejectConfirm.date)
                  setVerifyToastIsError(false)
                  setVerifyToast('Sales record flagged as rejected.')
                  setRejectConfirm(null)
                  setVerifyModal(null)
                  setResolutionNote('')
                  await fetchDailySales()
                } catch (e) {
                  setVerifyToastIsError(true)
                  setVerifyToast(e instanceof Error ? e.message : 'Reject failed.')
                }
                setTimeout(() => setVerifyToast(null), 4000)
              }}><XCircle size={16} /> Reject</button>
            </div>
          </div>
        </div>
      )}

      {verifyToast && (
        <div className={`admin-toast ${verifyToastIsError ? 'admin-toast--error' : 'admin-toast--success'}`}>
          <div className="admin-toast__content">
            {verifyToastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{verifyToast}</span>
          </div>
        </div>
      )}
    </div>
  )
}
