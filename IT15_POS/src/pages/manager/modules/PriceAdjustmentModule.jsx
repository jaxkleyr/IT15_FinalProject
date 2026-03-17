/* ============================================================
   FILE: PriceAdjustmentModule.jsx
   PURPOSE: Dynamic pricing requests powered by analytics engine.
            Shows analytics-driven suggestions, submit to owner,
            custom requests, and tracks submitted request status.
   ============================================================ */

import React, { useState, useEffect } from 'react'
import { Plus, X, ClipboardList, CheckCircle2, XCircle, BarChart2, Send, FileSearch, ArrowUpRight, ArrowDownRight, AlertTriangle } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function PriceAdjustmentModule() {
  const { showError, showSuccess } = useManagerToast()
  const [suggestions, setSuggestions] = useState([])
  const [requests, setRequests] = useState([])
  const [products, setProducts] = useState([])

  useEffect(() => {
    managerApi.getPriceSuggestions()
      .then((list) => setSuggestions(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load price suggestions.')
        setSuggestions([])
      })
    managerApi.getPriceRequests()
      .then((list) => setRequests(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load price requests.')
        setRequests([])
      })
    managerApi.getProducts().then((list) => setProducts(Array.isArray(list) ? list : [])).catch(() => setProducts([]))
  }, [showError])
  const [viewRequest, setViewRequest] = useState(null)
  const [submitConfirm, setSubmitConfirm] = useState(null)
  const [customModal, setCustomModal] = useState(null)
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false)
  const [submittingCustom, setSubmittingCustom] = useState(false)
  const tb = useTableToolbar(['All', 'Pending', 'Approved', 'Rejected'])

  const filtered = requests.filter(r => {
    if (tb.searchTerm && !(
      r.request_id.toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
      r.product_name.toLowerCase().includes(tb.searchTerm.toLowerCase())
    )) return false
    if (tb.statusFilter !== 'All' && r.status !== tb.statusFilter) return false
    if (r.submitted_at && !tb.inRange(r.submitted_at)) return false
    return true
  })
  const pgSuggestions = usePagination(suggestions.length)
  const pg = usePagination(filtered.length)

  const handleSubmitSuggestion = (suggestion) => {
    if (submittingSuggestion) return
    setSubmittingSuggestion(true)
    managerApi.createPriceRequest({
      product_name: suggestion.product_name,
      current_price: suggestion.current_price,
      requested_price: suggestion.suggested_price,
      reason: suggestion.reason,
      source: suggestion.source || 'Analytics',
    }).then(() => {
      setSubmitConfirm(null)
      setSuggestions((prev) => prev.filter((s) => (s.product_name || '') !== (suggestion.product_name || '')))
      showSuccess('Price request submitted. It appears in the requests table below and is pending owner approval.')
      managerApi.getPriceRequests().then(setRequests).catch(() => {})
      managerApi.getPriceSuggestions().then(setSuggestions).catch(() => {})
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to submit price request.')
    }).finally(() => {
      setSubmittingSuggestion(false)
      setSubmitConfirm(null)
    })
  }

  const handleSubmitCustom = () => {
    if (!customModal || submittingCustom) return
    setSubmittingCustom(true)
    managerApi.createPriceRequest({
      product_name: customModal.product_name,
      current_price: Number(customModal.current_price),
      requested_price: Number(customModal.requested_price),
      reason: customModal.reason,
      source: 'Manual Request',
    }).then(() => {
      setCustomModal(null)
      showSuccess('Price request submitted. It will appear in the requests table and in the Owner approval module.')
      managerApi.getPriceRequests().then(setRequests).catch(() => {})
      managerApi.getPriceSuggestions().then(setSuggestions).catch(() => {})
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to submit price request.')
    }).finally(() => {
      setSubmittingCustom(false)
    })
  }

  const pendingCount = requests.filter(r => r.status === 'Pending').length
  const approvedCount = requests.filter(r => r.status === 'Approved').length
  const rejectedCount = requests.filter(r => r.status === 'Rejected').length

  const priorityColor = (p) => {
    if (p === 'Critical') return { bg: 'rgba(239,68,68,0.08)', color: 'rgba(239,68,68,0.95)', border: 'rgba(239,68,68,0.2)' }
    if (p === 'High') return { bg: 'rgba(251,191,36,0.08)', color: 'rgba(251,191,36,0.95)', border: 'rgba(251,191,36,0.2)' }
    if (p === 'Medium') return { bg: 'rgba(96,165,250,0.08)', color: 'rgba(96,165,250,0.95)', border: 'rgba(96,165,250,0.2)' }
    return { bg: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.6)', border: 'rgba(255,255,255,0.1)' }
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Dynamic Pricing Requests"
        subtitle="Intelligent price recommendations from analytics. Submit requests here; Admin/Owner approves them in their dashboard. Connected to Admin role."
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setCustomModal({ product_name: '', current_price: '', requested_price: '', reason: '' })}>
            <Plus size={16} /> Custom Request
          </button>
        }
      />
      <div className="manager-stats-grid" style={{ marginBottom: 20 }}>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Pending Requests</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8 }}>{pendingCount}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--amber"><ClipboardList size={22} /></div>
          </div>
          <div style={{ marginTop: 16, fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Awaiting owner approval</div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Approved</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(34,197,94,0.95)' }}>{approvedCount}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--emerald"><CheckCircle2 size={22} /></div>
          </div>
          <div style={{ marginTop: 16, fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Price changes applied</div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Rejected</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(239,68,68,0.95)' }}>{rejectedCount}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--red"><XCircle size={22} /></div>
          </div>
          <div style={{ marginTop: 16, fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Not approved by owner</div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">System Suggestions</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8 }}>{suggestions.length}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--purple"><BarChart2 size={22} /></div>
          </div>
          <div style={{ marginTop: 16, fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>From analytics engine</div>
        </Card>
      </div>
      <Card className="admin-table-card admin-table-card--supplier-pricing" style={{ marginBottom: 20 }}>
        <div className="admin-table-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3 className="admin-table-card-title">Algorithm-Suggested Requests</h3>
            <p className="admin-table-card-subtitle">Auto-generated from Sales Trend, Pricing Impact, Waste Risk &amp; Expiry data. Submit to send for Owner/Admin approval.</p>
          </div>
          <span style={{ fontSize: '0.72rem', padding: '4px 10px', borderRadius: 6, background: 'rgba(167,139,250,0.15)', color: 'rgba(167,139,250,0.95)', fontWeight: 600 }}>Algorithm-based</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table admin-table--striped">
            <thead>
              <tr>
                <th>Product</th>
                <th>Priority</th>
                <th>Current Price</th>
                <th>Suggested Price</th>
                <th>Change</th>
                <th>Reason</th>
                <th>Source</th>
                <th>Est. Loss</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {suggestions.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 40, color: 'rgba(255,255,255,0.45)' }}>
                    No algorithm suggestions at the moment. Suggestions appear when products are near expiry (Waste Risk) or have low stock with strong demand (Sales Trend).
                  </td>
                </tr>
              ) : (
                pgSuggestions.slice(suggestions).map((s) => {
                  const pc = priorityColor(s.priority)
                  const isIncrease = s.suggested_price > s.current_price
                  return (
                    <tr key={s.id}>
                      <td className="admin-table-name">{s.product_name}</td>
                      <td className="admin-table-cell">
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', padding: '3px 8px', borderRadius: 4, background: pc.color, color: '#111', letterSpacing: '0.5px' }}>{s.priority}</span>
                      </td>
                      <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(s.current_price).toLocaleString()}</td>
                      <td className="admin-table-cell" style={{ fontFamily: 'monospace', color: isIncrease ? 'rgba(34,197,94,0.95)' : 'rgba(251,191,36,0.95)', fontWeight: 600 }}>₱{Number(s.suggested_price).toLocaleString()}</td>
                      <td className="admin-table-cell" style={{ fontWeight: 600, color: isIncrease ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                          {isIncrease ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                          {isIncrease ? '+' : '-'}{Math.abs(s.discount_pct)}%
                        </span>
                      </td>
                      <td className="admin-table-cell" style={{ maxWidth: 280, fontSize: '0.82rem', color: 'rgba(255,255,255,0.75)', lineHeight: 1.4 }} title={s.reason}>{s.reason}</td>
                      <td className="admin-table-cell" style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>{s.source}</td>
                      <td className="admin-table-cell">
                        {s.estimated_loss_if_unsold > 0 ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.8rem', color: 'rgba(239,68,68,0.9)', fontFamily: 'monospace' }}>
                            <AlertTriangle size={12} />₱{Number(s.estimated_loss_if_unsold).toLocaleString()}
                          </span>
                        ) : '—'}
                      </td>
                      <td>
                        <div className="admin-table-actions">
                          <button type="button" className="admin-btn admin-btn-primary" style={{ padding: '6px 12px', fontSize: '0.78rem', whiteSpace: 'nowrap' }} onClick={() => setSubmitConfirm(s)}>
                            <Send size={14} /> Submit Request
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pgSuggestions.page} totalPages={pgSuggestions.totalPages} setPage={pgSuggestions.setPage} onPrev={pgSuggestions.goPrev} onNext={pgSuggestions.goNext} />
      </Card>
      <Card className="admin-table-card admin-table-card--supplier-pricing">
        <div className="admin-table-card-header">
          <h3 className="admin-table-card-title">Submitted Requests</h3>
          <p className="admin-table-card-subtitle">Track the status of your price adjustment requests awaiting owner approval</p>
        </div>
        <TableToolbar
          {...tb.toolbarProps}
          searchPlaceholder="Search requests..."
          onExportPdf={async () => {
            const columns = ['Request ID', 'Product', 'Current Price', 'Requested Price', 'Change %', 'Source', 'Status', 'Submitted']
            const rows = filtered.map((r) => [
              String(r.request_id ?? ''),
              String(r.product_name ?? '').slice(0, 40),
              `₱${Number(r.current_price ?? 0).toLocaleString()}`,
              `₱${Number(r.requested_price ?? 0).toLocaleString()}`,
              `${r.requested_price > r.current_price ? '+' : '-'}${Math.abs(r.discount_pct ?? 0)}%`,
              String(r.source ?? '—').slice(0, 30),
              String(r.status ?? ''),
              r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '—',
            ])
            await exportTableToPdf({ title: 'Price Adjustment Requests', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} request(s)`, columns, rows, filename: 'manager-price-adjustments.pdf' })
          }}
        />
        <div className="admin-table-wrap">
          <table className="admin-table admin-table--striped">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Product</th>
                <th>Current Price</th>
                <th>Requested Price</th>
                <th>Change</th>
                <th>Source</th>
                <th>Algorithm</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.4)' }}>No requests found.</td></tr>
              ) : pg.slice(filtered).map((r) => {
                const isIncrease = r.requested_price > r.current_price
                return (
                  <tr key={r.request_id}>
                    <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>{r.request_id}</td>
                    <td className="admin-table-name">{r.product_name}</td>
                    <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(r.current_price).toLocaleString()}</td>
                    <td className="admin-table-cell" style={{ fontFamily: 'monospace', color: 'rgba(167,139,250,0.95)' }}>₱{Number(r.requested_price).toLocaleString()}</td>
                    <td className="admin-table-cell" style={{ fontWeight: 600, color: isIncrease ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        {isIncrease ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                        {isIncrease ? '+' : '-'}{Math.abs(r.discount_pct)}%
                      </span>
                    </td>
                    <td className="admin-table-cell" style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>{r.source}</td>
                    <td className="admin-table-cell" style={{ fontSize: '0.68rem', color: 'rgba(167,139,250,0.7)' }}>Weighted + TS</td>
                    <td><ManagerBadge status={r.status} /></td>
                    <td className="admin-table-cell">{new Date(r.submitted_at).toLocaleDateString()}</td>
                    <td>
                      <div className="admin-table-actions">
                        <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewRequest(r)}><FileSearch size={18} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>
      {submitConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setSubmitConfirm(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Submit Price Adjustment Request</h3>
              <button type="button" className="admin-modal-close" onClick={() => setSubmitConfirm(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.65)', marginBottom: 16, fontSize: '0.88rem' }}>This request will be sent to the Owner/Admin for approval. The price will only change once approved.</p>
              <div className="admin-modal-field"><label>Product</label><p className="admin-modal-value">{submitConfirm.product_name}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Current Price</label><p className="admin-modal-value" style={{ fontFamily: 'monospace' }}>₱{submitConfirm.current_price.toLocaleString()}</p></div>
                <div className="admin-modal-field"><label>Suggested Price</label><p className="admin-modal-value" style={{ fontFamily: 'monospace', color: 'rgba(167,139,250,0.95)', fontWeight: 700 }}>₱{submitConfirm.suggested_price.toLocaleString()}</p></div>
              </div>
              <div className="admin-modal-field">
                <label>Reason (auto-generated from analytics)</label>
                <p className="admin-modal-value" style={{ fontSize: '0.85rem', lineHeight: 1.5, padding: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)' }}>{submitConfirm.reason}</p>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Analytics Source</label><p className="admin-modal-value" style={{ fontSize: '0.85rem' }}>{submitConfirm.source}</p></div>
                <div className="admin-modal-field"><label>Priority</label><p className="admin-modal-value"><span style={{ fontSize: '0.78rem', fontWeight: 600, color: priorityColor(submitConfirm.priority).color }}>{submitConfirm.priority}</span></p></div>
              </div>
              {submitConfirm.estimated_loss_if_unsold > 0 && (
                <div className="admin-modal-field">
                  <label>Estimated Loss if Unsold</label>
                  <p className="admin-modal-value" style={{ fontFamily: 'monospace', color: 'rgba(239,68,68,0.95)', fontWeight: 700 }}>₱{submitConfirm.estimated_loss_if_unsold.toLocaleString()}</p>
                </div>
              )}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setSubmitConfirm(null)} disabled={submittingSuggestion}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={() => handleSubmitSuggestion(submitConfirm)} disabled={submittingSuggestion}><Send size={16} /> {submittingSuggestion ? 'Submitting...' : 'Submit Request'}</button>
            </div>
          </div>
        </div>
      )}
      {viewRequest && (
        <div className="admin-modal-backdrop" onClick={() => setViewRequest(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Request Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewRequest(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Request ID</label><p className="admin-modal-value" style={{ fontFamily: 'monospace' }}>{viewRequest.request_id}</p></div>
              <div className="admin-modal-field"><label>Product</label><p className="admin-modal-value">{viewRequest.product_name}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Current Price</label><p className="admin-modal-value" style={{ fontFamily: 'monospace' }}>₱{Number(viewRequest.current_price).toLocaleString()}</p></div>
                <div className="admin-modal-field"><label>Requested Price</label><p className="admin-modal-value" style={{ fontFamily: 'monospace', color: 'rgba(167,139,250,0.95)', fontWeight: 700 }}>₱{Number(viewRequest.requested_price).toLocaleString()}</p></div>
              </div>
              <div className="admin-modal-field">
                <label>Reason</label>
                <p className="admin-modal-value" style={{ fontSize: '0.85rem', lineHeight: 1.5, padding: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)' }}>{viewRequest.reason}</p>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Status</label><p className="admin-modal-value"><ManagerBadge status={viewRequest.status} /></p></div>
                <div className="admin-modal-field"><label>Analytics Source</label><p className="admin-modal-value" style={{ fontSize: '0.85rem' }}>{viewRequest.source}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Submitted By</label><p className="admin-modal-value">{viewRequest.submitted_by}</p></div>
                <div className="admin-modal-field"><label>Submitted</label><p className="admin-modal-value">{new Date(viewRequest.submitted_at).toLocaleString()}</p></div>
              </div>
              {viewRequest.reviewed_by && (
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Reviewed By</label><p className="admin-modal-value">{viewRequest.reviewed_by}</p></div>
                  <div className="admin-modal-field"><label>Reviewed</label><p className="admin-modal-value">{new Date(viewRequest.reviewed_at).toLocaleString()}</p></div>
                </div>
              )}
              {viewRequest.notes && (
                <div className="admin-modal-field">
                  <label>Owner Notes</label>
                  <p className="admin-modal-value" style={{ fontSize: '0.85rem', padding: 10, background: 'rgba(255,255,255,0.04)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)', lineHeight: 1.5 }}>{viewRequest.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {customModal && (
        <div className="admin-modal-backdrop" onClick={() => setCustomModal(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Custom Price Adjustment Request</h3>
              <button type="button" className="admin-modal-close" onClick={() => setCustomModal(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.82rem', marginBottom: 12 }}>Manually submit a price adjustment request. This requires Owner/Admin approval.</p>
              <div className="admin-modal-field">
                <label>Product</label>
                <select className="admin-modal-select" value={customModal.product_name} onChange={(e) => {
                  const product = products.find(p => p.product_name === e.target.value)
                  setCustomModal({ ...customModal, product_name: e.target.value, current_price: product ? product.selling_price : '' })
                }}>
                  <option value="">Select Product</option>
                  {products.map(p => <option key={p.product_id} value={p.product_name}>{p.product_name} (₱{p.selling_price})</option>)}
                </select>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Current Price (₱)</label>
                  <input type="number" className="admin-input" value={customModal.current_price} disabled style={{ opacity: 0.6 }} />
                </div>
                <div className="admin-modal-field">
                  <label>Requested Price (₱)</label>
                  <input type="number" className="admin-input" value={customModal.requested_price} onChange={(e) => setCustomModal({ ...customModal, requested_price: e.target.value })} placeholder="Enter new price" />
                </div>
              </div>
              {customModal.current_price && customModal.requested_price && (
                <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', fontSize: '0.82rem', color: 'rgba(255,255,255,0.6)' }}>
                  Price change: <strong style={{ color: Number(customModal.requested_price) > Number(customModal.current_price) ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>
                    {Number(customModal.requested_price) > Number(customModal.current_price) ? '+' : ''}{Math.round(((Number(customModal.requested_price) - Number(customModal.current_price)) / Number(customModal.current_price)) * 100)}%
                  </strong> (₱{Number(customModal.current_price).toLocaleString()} → ₱{Number(customModal.requested_price).toLocaleString()})
                </div>
              )}
              <div className="admin-modal-field">
                <label>Reason / Justification</label>
                <input type="text" className="admin-input" value={customModal.reason} onChange={(e) => setCustomModal({ ...customModal, reason: e.target.value })} placeholder="Explain why this price change is needed..." />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setCustomModal(null)} disabled={submittingCustom}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleSubmitCustom} disabled={!customModal.product_name || !customModal.requested_price || !customModal.reason || submittingCustom}>
                <Send size={16} /> {submittingCustom ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
