/* ============================================================
   FILE: SupplierListModule.jsx
   PURPOSE: View approved supplier directory (owner-managed).
            Request new suppliers for owner approval. Track
            submitted supplier requests (Pending/Approved/Rejected).
   ============================================================ */

import React, { useState, useEffect } from 'react'
import { Send, AlertTriangle, FileSearch, X } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

function supplierAvatarColor(name) {
  const colors = ['#7c3aed', '#4f46e5', '#0284c7', '#0891b2', '#059669', '#ca8a04', '#dc2626', '#be185d']
  return colors[(name || 'A').toUpperCase().charCodeAt(0) % colors.length]
}

export function SupplierListModule() {
  const { showError, showSuccess } = useManagerToast()
  const [suppliers, setSuppliers] = useState([])
  const [requests, setRequests] = useState([])
  const [viewSupplier, setViewSupplier] = useState(null)
  const [requestModal, setRequestModal] = useState(false)
  const [requestForm, setRequestForm] = useState({ supplier_name: '', contact_person: '', email: '', contact_number: '', status: 'Active', address: '', reason: '' })
  const [viewRequest, setViewRequest] = useState(null)
  const tb = useTableToolbar(['All', 'Active', 'Inactive'])
  const tbReq = useTableToolbar(['All', 'Pending', 'Approved', 'Rejected'])

  useEffect(() => {
    managerApi.getSuppliers().then(setSuppliers).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to load suppliers.')
    })
    managerApi.getSupplierRequests().then(setRequests).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to load supplier requests.')
    })
  }, [showError])

  const filtered = suppliers.filter(s => {
    if (tb.searchTerm && !(
      s.supplier_name.toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
      (s.contact_info && s.contact_info.toLowerCase().includes(tb.searchTerm.toLowerCase()))
    )) return false
    if (tb.statusFilter === 'Active' && !s.status) return false
    if (tb.statusFilter === 'Inactive' && s.status) return false
    return true
  })

  const filteredRequests = requests.filter(r => {
    if (tbReq.searchTerm && !r.supplier_name.toLowerCase().includes(tbReq.searchTerm.toLowerCase())) return false
    if (tbReq.statusFilter !== 'All' && r.status !== tbReq.statusFilter) return false
    if (r.submitted_at && !tbReq.inRange(r.submitted_at)) return false
    return true
  })
  const pgFiltered = usePagination(filtered.length)
  const pgRequests = usePagination(filteredRequests.length)

  /* Submit new supplier request for owner approval */
  const handleSubmitRequest = () => {
    managerApi.createSupplierRequest(requestForm).then(() => {
      setRequestModal(false)
      setRequestForm({ supplier_name: '', contact_person: '', email: '', contact_number: '', status: 'Active', address: '', reason: '' })
      showSuccess('Supplier request submitted.')
      managerApi.getSupplierRequests().then(setRequests).catch(() => {})
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to submit supplier request.')
    })
  }

  const pendingCount = requests.filter(r => r.status === 'Pending').length

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Supplier Directory"
        subtitle="View approved suppliers (Owner-managed). Request new suppliers here; Admin/Owner approves in their dashboard. Connected to Admin role."
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setRequestModal(true)}>
            <Send size={16} /> Request New Supplier
          </button>
        }
      />

      {/* Info Banner */}
      <div style={{ padding: '12px 16px', borderRadius: 10, border: '1px solid rgba(96,165,250,0.2)', background: 'rgba(96,165,250,0.06)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
        <AlertTriangle size={16} style={{ color: 'rgba(96,165,250,0.85)', flexShrink: 0 }} />
        <span style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.65)' }}>
          Supplier records are managed by the Owner/Admin. To add a new supplier, submit a request using the button above. You can select approved suppliers when creating Purchase Orders.
        </span>
      </div>

      {/* Approved Supplier Directory — same layout as My Supplier Requests (title, subtitle, toolbar, table) */}
      <Card className="admin-table-card admin-table-card--supplier-pricing" style={{ marginBottom: 20 }}>
        <div className="admin-table-card-header">
          <h3 className="admin-table-card-title">Approved Suppliers</h3>
          <p className="admin-table-card-subtitle">Managed by Owner — select these when creating purchase orders</p>
        </div>
        <TableToolbar
          {...tb.toolbarProps}
          searchPlaceholder="Search suppliers..."
          onExportPdf={async () => {
            const columns = ['Supplier Name', 'Contact Person', 'Email', 'Contact Number', 'Address', 'Status', 'Total POs']
            const rows = filtered.map((s) => [
              String(s.supplier_name ?? '').slice(0, 40),
              String(s.contact_person ?? '—').slice(0, 30),
              String(s.email ?? '—').slice(0, 30),
              String(s.contact_number ?? '—').slice(0, 20),
              String(s.address ?? '—').slice(0, 50),
              s.status ? 'Active' : 'Inactive',
              String(s.total_orders ?? '0'),
            ])
            await exportTableToPdf({ title: 'Approved Suppliers', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} supplier(s)`, columns, rows, filename: 'manager-suppliers.pdf' })
          }}
        />
        <div className="admin-table-wrap">
          <table className="admin-table admin-table--striped">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Address</th>
                <th>Contact Person</th>
                <th>Email</th>
                <th>Contact Number</th>
                <th>Status</th>
                <th>Total POs</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.4)' }}>No suppliers found.</td></tr>
              ) : pgFiltered.slice(filtered).map((s) => (
                <tr key={s.supplier_id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: 8, background: supplierAvatarColor(s.supplier_name), display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: '1rem', flexShrink: 0 }}>
                        {(s.supplier_name || '?')[0].toUpperCase()}
                      </div>
                      <div>
                        <div className="admin-table-name" style={{ marginBottom: 1 }}>{s.supplier_name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.35)' }}>{s.supplier_id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="admin-table-cell" style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.6)' }}>{s.address || '—'}</td>
                  <td className="admin-table-cell">{s.contact_person || '—'}</td>
                  <td className="admin-table-cell" style={{ fontSize: '0.82rem' }}>{s.email || '—'}</td>
                  <td className="admin-table-cell">{s.contact_number || '—'}</td>
                  <td><ManagerBadge status={s.status ? 'Active' : 'Inactive'} /></td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{s.total_orders}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewSupplier(s)}><FileSearch size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pgFiltered.page} totalPages={pgFiltered.totalPages} setPage={pgFiltered.setPage} onPrev={pgFiltered.goPrev} onNext={pgFiltered.goNext} />
      </Card>

      {/* My Supplier Requests — matches reference: title, subtitle, toolbar (search, date range, reset, filter, Export to PDF), striped table */}
      <Card className="admin-table-card admin-table-card--supplier-pricing">
        <div className="admin-table-card-header admin-table-card-header--with-badge">
          <div>
            <h3 className="admin-table-card-title">My Supplier Requests</h3>
            <p className="admin-table-card-subtitle">Track supplier requests submitted for owner approval</p>
          </div>
          {pendingCount > 0 && <span className="admin-table-card-pending-badge">{pendingCount} pending</span>}
        </div>
        <TableToolbar
          {...tbReq.toolbarProps}
          searchPlaceholder="Search requests..."
          onExportPdf={async () => {
            const columns = ['Supplier Name', 'Status', 'Submitted By', 'Date Submitted']
            const rows = filteredRequests.map((r) => [
              String(r.supplier_name ?? '').slice(0, 40),
              String(r.status ?? ''),
              String(r.submitted_by ?? '—'),
              r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '—',
            ])
            await exportTableToPdf({ title: 'My Supplier Requests', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} request(s)`, columns, rows, filename: 'manager-supplier-requests.pdf' })
          }}
        />
        <div className="admin-table-wrap">
          <table className="admin-table admin-table--striped">
            <thead>
              <tr>
                <th>Supplier Name</th>
                <th>Status</th>
                <th>Submitted By</th>
                <th>Date Submitted</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.4)' }}>No supplier requests found.</td></tr>
              ) : pgRequests.slice(filteredRequests).map((r) => (
                <tr key={r.request_id}>
                  <td className="admin-table-name">{r.supplier_name || '—'}</td>
                  <td><ManagerBadge status={r.status} /></td>
                  <td className="admin-table-cell">{r.submitted_by || '—'}</td>
                  <td className="admin-table-cell">{r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '—'}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewRequest(r)}><FileSearch size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pgRequests.page} totalPages={pgRequests.totalPages} setPage={pgRequests.setPage} onPrev={pgRequests.goPrev} onNext={pgRequests.goNext} />
      </Card>

      {/* View Supplier Details Modal */}
      {viewSupplier && (
        <div className="admin-modal-backdrop" onClick={() => setViewSupplier(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '450px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Supplier Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewSupplier(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Supplier Name</label><p className="admin-modal-value">{viewSupplier.supplier_name}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Contact Person</label><p className="admin-modal-value">{viewSupplier.contact_person || '—'}</p></div>
                <div className="admin-modal-field"><label>Email</label><p className="admin-modal-value">{viewSupplier.email || '—'}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Contact Number</label><p className="admin-modal-value">{viewSupplier.contact_number || '—'}</p></div>
                <div className="admin-modal-field"><label>Status</label><p className="admin-modal-value"><ManagerBadge status={viewSupplier.status ? 'Active' : 'Inactive'} /></p></div>
              </div>
              <div className="admin-modal-field"><label>Address</label><p className="admin-modal-value">{viewSupplier.address || '—'}</p></div>
              <div className="admin-modal-field"><label>Total POs</label><p className="admin-modal-value" style={{ fontWeight: 700, fontSize: '1.1rem' }}>{viewSupplier.total_orders}</p></div>
            </div>
          </div>
        </div>
      )}

      {/* Request New Supplier Modal */}
      {requestModal && (
        <div className="admin-modal-backdrop" onClick={() => setRequestModal(false)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Request New Supplier</h3>
              <button type="button" className="admin-modal-close" onClick={() => setRequestModal(false)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field">
                <label>Supplier Name <span style={{ color: 'rgba(239,68,68,0.8)' }}>*</span></label>
                <input type="text" className="admin-input" placeholder="e.g. BeautyGoods Distributor" value={requestForm.supplier_name} onChange={(e) => setRequestForm({ ...requestForm, supplier_name: e.target.value })} />
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Contact Person</label>
                  <input type="text" className="admin-input" placeholder="e.g. Juan Dela Cruz" value={requestForm.contact_person} onChange={(e) => setRequestForm({ ...requestForm, contact_person: e.target.value })} />
                </div>
                <div className="admin-modal-field">
                  <label>Email</label>
                  <input type="email" className="admin-input" placeholder="e.g. supplier@email.com" value={requestForm.email} onChange={(e) => setRequestForm({ ...requestForm, email: e.target.value })} />
                </div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Contact Number</label>
                  <input type="text" className="admin-input" placeholder="e.g. 09XX XXX XXXX" value={requestForm.contact_number} onChange={(e) => setRequestForm({ ...requestForm, contact_number: e.target.value })} />
                </div>
                <div className="admin-modal-field">
                  <label>Status</label>
                  <select className="admin-input" value={requestForm.status} onChange={(e) => setRequestForm({ ...requestForm, status: e.target.value })}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="admin-modal-field">
                <label>Address</label>
                <input type="text" className="admin-input" placeholder="e.g. 123 Main St, Manila" value={requestForm.address} onChange={(e) => setRequestForm({ ...requestForm, address: e.target.value })} />
              </div>
              <div className="admin-modal-field">
                <label>Reason for Recommendation <span style={{ color: 'rgba(239,68,68,0.8)' }}>*</span></label>
                <textarea className="admin-input" rows={3} placeholder="e.g. Better pricing on skincare products, faster delivery..." value={requestForm.reason} onChange={(e) => setRequestForm({ ...requestForm, reason: e.target.value })} style={{ resize: 'vertical', minHeight: 72 }} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setRequestModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleSubmitRequest} disabled={!requestForm.supplier_name || !requestForm.reason}>
                <Send size={16} /> Submit Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Supplier Request Details Modal */}
      {viewRequest && (
        <div className="admin-modal-backdrop" onClick={() => setViewRequest(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Supplier Request Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewRequest(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              {(() => {
                const parts = (viewRequest.contact_info || '').split('||')
                const cp = parts[0] || '—'
                const em = parts[1] || '—'
                const cn = parts[2] || '—'
                return (
                  <>
                    <div className="admin-modal-field-row">
                      <div className="admin-modal-field"><label>Request ID</label><p className="admin-modal-value" style={{ fontFamily: 'monospace' }}>{viewRequest.request_id}</p></div>
                      <div className="admin-modal-field"><label>Status</label><p className="admin-modal-value"><ManagerBadge status={viewRequest.status} /></p></div>
                    </div>
                    <div className="admin-modal-field"><label>Supplier Name</label><p className="admin-modal-value">{viewRequest.supplier_name || '—'}</p></div>
                    <div className="admin-modal-field-row">
                      <div className="admin-modal-field"><label>Contact Person</label><p className="admin-modal-value">{cp}</p></div>
                      <div className="admin-modal-field"><label>Email</label><p className="admin-modal-value">{em}</p></div>
                    </div>
                    <div className="admin-modal-field-row">
                      <div className="admin-modal-field"><label>Contact Number</label><p className="admin-modal-value">{cn}</p></div>
                      <div className="admin-modal-field"><label>Address</label><p className="admin-modal-value">{viewRequest.address || '—'}</p></div>
                    </div>
                    <div className="admin-modal-field"><label>Reason</label><p className="admin-modal-value" style={{ whiteSpace: 'pre-wrap' }}>{viewRequest.reason || '—'}</p></div>
                    <div className="admin-modal-field-row">
                      <div className="admin-modal-field"><label>Submitted By</label><p className="admin-modal-value">{viewRequest.submitted_by || '—'}</p></div>
                      <div className="admin-modal-field"><label>Date Submitted</label><p className="admin-modal-value">{viewRequest.submitted_at ? new Date(viewRequest.submitted_at).toLocaleString() : '—'}</p></div>
                    </div>
                  </>
                )
              })()}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewRequest(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
