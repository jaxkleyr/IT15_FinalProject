/* ----------------------------------------------------------
   FILE: CashInOutAuditModule.jsx
   PURPOSE: Register and audit manual cash movements (cash in/out).
   Log entry and approve from API; after approve, list refetches so Pending stays at top.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { Plus, Save, FileSearch, X, CheckCircle2, RefreshCcw, Loader2 } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import '../../admin/admin-ui.css'

export function CashInOutAuditModule() {
  const toolbar = useTableToolbar(['All', 'Cash In', 'Cash Out', 'Pending', 'Approved'])
  const [viewItem, setViewItem] = useState(null)
  const [addModal, setAddModal] = useState(false)
  const [cashData, setCashData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [approveConfirm, setApproveConfirm] = useState(null)
  const [cashToast, setCashToast] = useState(null)
  const [newEntry, setNewEntry] = useState({ type: 'Cash In', amount: '', description: '', justification: '' })
  const perPage = 10

  const fetchAudit = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getCashFlowAudit()
      setCashData(Array.isArray(list) ? list : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cash movements.')
      setCashData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAudit()
  }, [fetchAudit])

  const filtered = cashData.filter((c) => {
    if (!toolbar.matchesDateRange(c.date)) return false
    if (toolbar.statusFilter === 'Cash In' && c.type !== 'Cash In') return false
    if (toolbar.statusFilter === 'Cash Out' && c.type !== 'Cash Out') return false
    if (toolbar.statusFilter === 'Pending' && c.status !== 'Pending') return false
    if (toolbar.statusFilter === 'Approved' && c.status !== 'Approved') return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!c.id.toLowerCase().includes(s) && !(c.description || '').toLowerCase().includes(s) && !(c.authorizedBy || '').toLowerCase().includes(s)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  const handleSaveEntry = async () => {
    const amt = parseFloat(String(newEntry.amount).replace(/[^0-9.-]/g, ''))
    if (!Number.isFinite(amt) || amt <= 0) {
      setCashToast('Enter a valid positive amount.')
      setTimeout(() => setCashToast(null), 3000)
      return
    }
    setSaving(true)
    try {
      await managerApi.createCashFlowAuditEntry({
        type: newEntry.type,
        amount: amt,
        description: newEntry.description,
        justification: newEntry.justification,
      })
      setAddModal(false)
      setNewEntry({ type: 'Cash In', amount: '', description: '', justification: '' })
      await fetchAudit()
      setCashToast('Cash movement logged.')
    } catch (err) {
      setCashToast(err instanceof Error ? err.message : 'Failed to log entry.')
    } finally {
      setSaving(false)
      setTimeout(() => setCashToast(null), 4000)
    }
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Cash In/Out Audit"
        subtitle="Log and audit all manual cash additions or deductions. Pending entries appear at the top."
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setAddModal(true)}><Plus size={18} /> Log Entry</button>
        }
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      {cashToast && <div className="admin-toast"><div className="admin-toast__content"><CheckCircle2 size={18} /> {cashToast}</div></div>}
      <Card className="admin-table-card">
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search cash movements..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Date</th>
                <th>Time</th>
                <th>Type</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Authorized By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && cashData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={24} className="animate-spin" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No cash movements found.</td></tr>
              ) : pageData.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 600 }}>{c.id}</td>
                  <td>{c.date}</td>
                  <td>{c.time}</td>
                  <td><AccountingBadge status={c.type} /></td>
                  <td>{c.description}</td>
                  <td style={{ fontWeight: 600 }}>{c.amount}</td>
                  <td>{c.authorizedBy}</td>
                  <td><AccountingBadge status={c.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewItem(c)}><FileSearch size={18} /></button>
                      {c.status === 'Pending' && (
                        <button type="button" className="admin-icon-btn admin-btn-approve" title="Approve" onClick={() => setApproveConfirm(c)}><CheckCircle2 size={18} /></button>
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

      {approveConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setApproveConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Approve Cash Entry</h3>
              <button type="button" className="admin-modal-close" onClick={() => setApproveConfirm(null)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to approve cash entry <strong>{approveConfirm.id}</strong> ({approveConfirm.type} — {approveConfirm.amount})?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setApproveConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={async () => {
                try {
                  await managerApi.approveCashFlowAuditEntry(approveConfirm.id)
                  setCashToast(`Cash entry ${approveConfirm.id} approved.`)
                  setApproveConfirm(null)
                  await fetchAudit()
                } catch (e) {
                  setCashToast(e instanceof Error ? e.message : 'Approval failed.')
                }
                setTimeout(() => setCashToast(null), 4000)
              }}><CheckCircle2 size={16} /> Approve</button>
            </div>
          </div>
        </div>
      )}

      {addModal && (
        <div className="admin-modal-backdrop" onClick={() => setAddModal(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Log Cash Movement</h3>
              <button type="button" className="admin-modal-close" onClick={() => setAddModal(false)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Type</label><select className="admin-input" value={newEntry.type} onChange={(e) => setNewEntry({ ...newEntry, type: e.target.value })}><option>Cash In</option><option>Cash Out</option></select></div>
                <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={newEntry.amount} onChange={(e) => setNewEntry({ ...newEntry, amount: e.target.value })} /></div>
              </div>
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="Brief description..." value={newEntry.description} onChange={(e) => setNewEntry({ ...newEntry, description: e.target.value })} /></div>
              <div className="admin-modal-field"><label>Justification</label><textarea className="admin-input" rows={3} placeholder="Reason for this cash movement..." style={{ resize: 'vertical', minHeight: 80 }} value={newEntry.justification} onChange={(e) => setNewEntry({ ...newEntry, justification: e.target.value })} /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAddModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSaveEntry} disabled={saving}><Save size={16} /> {saving ? 'Saving…' : 'Save Entry'}</button>
            </div>
          </div>
        </div>
      )}

      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Cash Entry — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Type</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.type} /></div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date} {viewItem.time}</div></div><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700 }}>{viewItem.amount}</div></div></div>
              <div className="admin-modal-field"><label>Description</label><div className="admin-modal-field-value">{viewItem.description}</div></div>
              <div className="admin-modal-field"><label>Justification</label><div className="admin-modal-field-value">{viewItem.justification}</div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Authorized By</label><div className="admin-modal-field-value">{viewItem.authorizedBy}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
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
