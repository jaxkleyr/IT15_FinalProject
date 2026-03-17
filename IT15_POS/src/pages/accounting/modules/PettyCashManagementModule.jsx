/* ----------------------------------------------------------
   FILE: PettyCashManagementModule.jsx
   PURPOSE: Manage petty cash fund usage, approvals, and replenishments.
   Log expense and replenish from API; after approve, list refetches so Pending stays at top.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { RefreshCcw, Plus, FileSearch, CheckCircle2, XCircle, X, Save, Loader2, Upload, ImageIcon, Edit3 } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination } from './_shared'
import { managerApi } from '../../../services/managerApi'
import { poseraApiService } from '../../../services/poseraApiService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

async function uploadReceiptImage(file) {
  const baseUrl = (typeof poseraApiService.getBaseUrl === 'function' ? poseraApiService.getBaseUrl() : null) ?? 'https://posera-backend.runasp.net'
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch(`${baseUrl}/api/cloudinary/upload`, { method: 'POST', body: formData })
  if (!res.ok) throw new Error('Receipt upload failed')
  const data = await res.json()
  if (!data.url) throw new Error('No URL returned from upload')
  return data.url
}

export function PettyCashManagementModule() {
  const toolbar = useTableToolbar(['All', 'Expense', 'Replenished', 'Pending', 'Approved', 'Rejected'])
  const [addModal, setAddModal] = useState(false)
  const [replenishModal, setReplenishModal] = useState(false)
  const [viewItem, setViewItem] = useState(null)
  const [pettyData, setPettyData] = useState([])
  const [balance, setBalance] = useState({ balance: 0, ceiling: 5000 })
  const [loading, setLoading] = useState(true)
  const [balanceLoading, setBalanceLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [pettyApproveConfirm, setPettyApproveConfirm] = useState(null)
  const [pettyDeclineConfirm, setPettyDeclineConfirm] = useState(null)
  const [pettyToast, setPettyToast] = useState(null)
  const [pettyToastIsError, setPettyToastIsError] = useState(false)
  const [newExpense, setNewExpense] = useState({ description: '', amount: '', requestedBy: '', receipt: 'No', receiptUrl: null })
  const [newReplenish, setNewReplenish] = useState({ amount: '', source: 'Main Cash Fund', note: '' })
  const [editItem, setEditItem] = useState(null)
  const [uploadingNew, setUploadingNew] = useState(false)
  const [uploadingEdit, setUploadingEdit] = useState(false)
  const newFileRef = useRef(null)
  const editFileRef = useRef(null)
  const perPage = 10

  const fetchPettyCash = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getPettyCash()
      setPettyData(Array.isArray(list) ? list : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load petty cash.')
      setPettyData([])
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchBalance = useCallback(async () => {
    setBalanceLoading(true)
    try {
      const data = await managerApi.getPettyCashBalance()
      setBalance({ balance: data.balance ?? 0, ceiling: data.ceiling ?? 5000 })
    } catch {
      setBalance({ balance: 0, ceiling: 5000 })
    } finally {
      setBalanceLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPettyCash()
  }, [fetchPettyCash])
  useEffect(() => {
    fetchBalance()
  }, [fetchBalance])

  const filtered = pettyData.filter((pc) => {
    if (!toolbar.matchesDateRange(pc.date)) return false
    if (toolbar.statusFilter === 'Expense' && pc.type !== 'Expense') return false
    if (toolbar.statusFilter === 'Replenished' && pc.type !== 'Replenished') return false
    if (toolbar.statusFilter === 'Pending' && pc.status !== 'Pending') return false
    if (toolbar.statusFilter === 'Approved' && pc.status !== 'Approved') return false
    if (toolbar.statusFilter === 'Rejected' && pc.status !== 'Rejected') return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!pc.id.toLowerCase().includes(s) && !(pc.description || '').toLowerCase().includes(s) && !(pc.requestedBy || '').toLowerCase().includes(s)) return false
    }
    return true
  })
  const statusOrder = { Pending: 0, Approved: 1, Rejected: 2 }
  const sorted = [...filtered].sort((a, b) => (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3))
  const totalPages = Math.ceil(sorted.length / perPage)
  const pageData = sorted.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)
  const currentBalance = Number(balance.balance) || 0
  const totalFund = Number(balance.ceiling) || 5000
  const balancePct = totalFund > 0 ? Math.round((currentBalance / totalFund) * 100) : 0

  const handleLogExpense = async () => {
    const amt = parseFloat(String(newExpense.amount).replace(/[^0-9.-]/g, ''))
    if (!Number.isFinite(amt) || amt <= 0) {
      setPettyToastIsError(true)
      setPettyToast('Enter a valid positive amount.')
      setTimeout(() => setPettyToast(null), 3000)
      return
    }
    setSaving(true)
    try {
      await managerApi.createPettyCashEntry({ type: 'Expense', amount: amt, description: newExpense.description, receipt: newExpense.receipt, receipt_url: newExpense.receiptUrl ?? null })
      setAddModal(false)
      setNewExpense({ description: '', amount: '', requestedBy: '', receipt: 'No', receiptUrl: null })
      await fetchPettyCash()
      setPettyToastIsError(false)
      setPettyToast('Expense logged.')
    } catch (err) {
      setPettyToastIsError(true)
      setPettyToast(err instanceof Error ? err.message : 'Failed to log expense.')
    } finally {
      setSaving(false)
      setTimeout(() => setPettyToast(null), 4000)
    }
  }

  const handleSaveEditPetty = async () => {
    if (!editItem) return
    const amt = parseFloat(String(editItem.amountNum ?? editItem.amount).replace(/[^0-9.-]/g, ''))
    if (!Number.isFinite(amt) || amt <= 0) {
      setPettyToastIsError(true)
      setPettyToast('Enter a valid positive amount.')
      setTimeout(() => setPettyToast(null), 3000)
      return
    }
    setSaving(true)
    try {
      await managerApi.updatePettyCashEntry(editItem.pettyCashId ?? editItem.id, { description: editItem.description, amount: amt, receipt_url: editItem.receiptUrl ?? null })
      setEditItem(null)
      await fetchPettyCash()
      setPettyToastIsError(false)
      setPettyToast('Petty cash entry updated.')
    } catch (err) {
      setPettyToastIsError(true)
      setPettyToast(err instanceof Error ? err.message : 'Update failed.')
    } finally {
      setSaving(false)
      setTimeout(() => setPettyToast(null), 4000)
    }
  }

  const handleReplenish = async () => {
    const amt = parseFloat(String(newReplenish.amount).replace(/[^0-9.-]/g, ''))
    if (!Number.isFinite(amt) || amt <= 0) {
      setPettyToastIsError(true)
      setPettyToast('Enter a valid positive amount.')
      setTimeout(() => setPettyToast(null), 3000)
      return
    }
    setSaving(true)
    try {
      await managerApi.createPettyCashEntry({ type: 'Replenished', amount: amt, description: 'Fund replenishment', source: newReplenish.source, note: newReplenish.note })
      setReplenishModal(false)
      setNewReplenish({ amount: '', source: 'Main Cash Fund', note: '' })
      await fetchPettyCash()
      await fetchBalance()
      setPettyToastIsError(false)
      setPettyToast('Replenishment logged. Balance updates after approval.')
    } catch (err) {
      setPettyToastIsError(true)
      setPettyToast(err instanceof Error ? err.message : 'Failed to log replenishment.')
    } finally {
      setSaving(false)
      setTimeout(() => setPettyToast(null), 4000)
    }
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Petty Cash Management"
        subtitle="Track petty cash allocations, usage, and replenishment. Pending entries appear at the top."
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      {pettyToast && (
        <div className={`admin-toast ${pettyToastIsError ? 'admin-toast--error' : 'admin-toast--success'}`}>
          <div className="admin-toast__content">
            {pettyToastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{pettyToast}</span>
          </div>
        </div>
      )}

      <Card className="admin-card" hover style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)', marginBottom: 4 }}>Current Petty Cash Balance</div>
            {balanceLoading ? <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>…</div> : <div className="accounting-petty-cash-amount">₱{currentBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</div>}
            <div style={{ marginTop: 8 }}>
              <div className="accounting-progress-bar" style={{ width: 200 }}>
                <div className={`accounting-progress-fill ${balancePct > 40 ? 'accounting-progress-fill--green' : balancePct > 20 ? 'accounting-progress-fill--amber' : 'accounting-progress-fill--red'}`} style={{ width: `${balancePct}%` }} />
              </div>
              <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>{balancePct}% of ₱{totalFund.toLocaleString('en-PH', { minimumFractionDigits: 2 })} fund</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setReplenishModal(true)}><RefreshCcw size={16} /> Replenish Fund</button>
            <button type="button" className="admin-btn admin-btn-primary" onClick={() => setAddModal(true)}><Plus size={16} /> Log Expense</button>
          </div>
        </div>
      </Card>

      <Card className="admin-table-card">
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search petty cash..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['ID', 'Date', 'Description', 'Amount', 'Type', 'Requested By', 'Status']; const rows = sorted.map((pc) => [pc.id, pc.date, (pc.description || '').slice(0, 40), pc.amount, pc.type === 'Replenished' ? 'Replenished' : 'Expense', pc.requestedBy, pc.status]); await exportTableToPdf({ title: 'Petty Cash Management', subtitle: `Exported ${new Date().toLocaleString()} • ${sorted.length} record(s)`, columns, rows, filename: 'accounting-petty-cash.pdf' }); }} />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Date</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Type</th>
                <th>Requested By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && pettyData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={24} className="animate-spin" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No petty cash records found.</td></tr>
              ) : pageData.map((pc) => (
                <tr key={pc.id}>
                  <td style={{ fontWeight: 600 }}>{pc.id}</td>
                  <td>{pc.date}</td>
                  <td>{pc.description}</td>
                  <td style={{ fontWeight: 600 }}>{pc.amount}</td>
                  <td><AccountingBadge status={pc.type === 'Replenished' ? 'Replenished' : 'Expense'} /></td>
                  <td>{pc.requestedBy}</td>
                  <td><AccountingBadge status={pc.status} /></td>
                  <td style={{ paddingRight: '20px' }}>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewItem(pc)}><FileSearch size={18} /></button>
                      <button type="button" className="admin-icon-btn admin-btn-edit" title="Edit" onClick={() => setEditItem({ ...pc })}><Edit3 size={18} /></button>
                      {pc.status === 'Pending' && (
                        <>
                          <button type="button" className="admin-icon-btn admin-btn-approve" title="Approve" onClick={() => setPettyApproveConfirm(pc)}><CheckCircle2 size={18} /></button>
                          <button type="button" className="admin-icon-btn admin-btn-reject" title="Decline" onClick={() => setPettyDeclineConfirm(pc)}><XCircle size={18} /></button>
                        </>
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

      {pettyDeclineConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setPettyDeclineConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Decline Petty Cash</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPettyDeclineConfirm(null)}><X size={20} /></button>
            </div>
            <p>Decline petty cash entry <strong>{pettyDeclineConfirm.id}</strong> ({pettyDeclineConfirm.amount}) requested by <strong>{pettyDeclineConfirm.requestedBy}</strong>? This will mark it as <strong>Rejected</strong>.</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPettyDeclineConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-danger" onClick={async () => {
                try {
                  await managerApi.rejectPettyCashEntry(pettyDeclineConfirm.id)
                  setPettyToastIsError(false); setPettyToast(`Petty cash entry ${pettyDeclineConfirm.id} declined.`)
                  setPettyDeclineConfirm(null); await fetchPettyCash()
                } catch (e) { setPettyToastIsError(true); setPettyToast(e instanceof Error ? e.message : 'Decline failed.') }
                setTimeout(() => setPettyToast(null), 4000)
              }}><XCircle size={16} /> Decline</button>
            </div>
          </div>
        </div>
      )}

      {pettyApproveConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setPettyApproveConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Approve Petty Cash</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPettyApproveConfirm(null)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to approve petty cash entry <strong>{pettyApproveConfirm.id}</strong> ({pettyApproveConfirm.amount}) requested by <strong>{pettyApproveConfirm.requestedBy}</strong>?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPettyApproveConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={async () => {
                try {
                  await managerApi.approvePettyCashEntry(pettyApproveConfirm.id)
                  setPettyToastIsError(false)
                  setPettyToast(`Petty cash entry ${pettyApproveConfirm.id} approved.`)
                  setPettyApproveConfirm(null)
                  await fetchPettyCash()
                  await fetchBalance()
                } catch (e) {
                  setPettyToastIsError(true)
                  setPettyToast(e instanceof Error ? e.message : 'Approval failed.')
                }
                setTimeout(() => setPettyToast(null), 4000)
              }}><CheckCircle2 size={16} /> Approve</button>
            </div>
          </div>
        </div>
      )}

      {addModal && (
        <div className="admin-modal-backdrop" onClick={() => setAddModal(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>Log Petty Cash Expense</h3>
              <button type="button" className="admin-modal-close" onClick={() => setAddModal(false)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="What was the expense for?" value={newExpense.description} onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })} /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={newExpense.amount} onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })} /></div>
              </div>
              <div className="admin-modal-field">
                <label>Receipt Photo</label>
                <input
                  ref={newFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    setUploadingNew(true)
                    try {
                      const url = await uploadReceiptImage(file)
                      setNewExpense(p => ({ ...p, receiptUrl: url, receipt: 'Yes' }))
                    } catch {
                      setPettyToastIsError(true)
                      setPettyToast('Receipt upload failed.')
                      setTimeout(() => setPettyToast(null), 3000)
                    } finally {
                      setUploadingNew(false)
                      e.target.value = ''
                    }
                  }}
                />
                {newExpense.receiptUrl ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <img src={newExpense.receiptUrl} alt="Receipt" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6, objectFit: 'contain', border: '1px solid rgba(255,255,255,0.15)' }} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.8rem', padding: '4px 10px' }} onClick={() => newFileRef.current?.click()} disabled={uploadingNew}><Upload size={13} /> {uploadingNew ? 'Uploading…' : 'Replace'}</button>
                      <button type="button" className="admin-btn admin-btn-danger" style={{ fontSize: '0.8rem', padding: '4px 10px' }} onClick={() => setNewExpense(p => ({ ...p, receiptUrl: null, receipt: 'No' }))} disabled={uploadingNew}>Remove</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="admin-btn admin-btn-secondary" style={{ width: '100%', justifyContent: 'center', gap: 8 }} onClick={() => newFileRef.current?.click()} disabled={uploadingNew}>
                    {uploadingNew ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />}
                    {uploadingNew ? 'Uploading…' : 'Upload Receipt Photo'}
                  </button>
                )}
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAddModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleLogExpense} disabled={saving || uploadingNew}><Save size={16} /> {saving ? 'Saving…' : 'Log Expense'}</button>
            </div>
          </div>
        </div>
      )}

      {replenishModal && (
        <div className="admin-modal-backdrop" onClick={() => setReplenishModal(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>Replenish Petty Cash Fund</h3>
              <button type="button" className="admin-modal-close" onClick={() => setReplenishModal(false)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem', marginBottom: 16 }}>Current balance: <strong>₱{currentBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong> / ₱{totalFund.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>
              <div className="admin-modal-field"><label>Replenishment Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={newReplenish.amount} onChange={(e) => setNewReplenish({ ...newReplenish, amount: e.target.value })} /></div>
              <div className="admin-modal-field"><label>Source</label><select className="admin-input" value={newReplenish.source} onChange={(e) => setNewReplenish({ ...newReplenish, source: e.target.value })}><option>Main Cash Fund</option><option>Bank Withdrawal</option></select></div>
              <div className="admin-modal-field"><label>Note</label><input className="admin-input" type="text" placeholder="Optional note..." value={newReplenish.note} onChange={(e) => setNewReplenish({ ...newReplenish, note: e.target.value })} /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setReplenishModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleReplenish} disabled={saving}><RefreshCcw size={16} /> {saving ? 'Saving…' : 'Replenish'}</button>
            </div>
          </div>
        </div>
      )}

      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>Petty Cash — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Type</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.type} /></div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700 }}>{viewItem.amount}</div></div></div>
              <div className="admin-modal-field"><label>Description</label><div className="admin-modal-field-value">{viewItem.description}</div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Requested By</label><div className="admin-modal-field-value">{viewItem.requestedBy}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
              {viewItem.receiptUrl && (
                <div className="admin-modal-field" style={{ marginTop: 8 }}>
                  <label>Receipt Photo</label>
                  <img src={viewItem.receiptUrl} alt="Receipt" style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 8, objectFit: 'contain', border: '1px solid rgba(255,255,255,0.15)', display: 'block' }} />
                  <a href={viewItem.receiptUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', color: 'rgba(99,179,237,0.9)', display: 'inline-block', marginTop: 6 }}>Open full image ↗</a>
                </div>
              )}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {editItem && (
        <div className="admin-modal-backdrop" onClick={() => setEditItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>Edit Petty Cash — {editItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setEditItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="Description" value={editItem.description ?? ''} onChange={(e) => setEditItem(p => ({ ...p, description: e.target.value }))} /></div>
              <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={editItem.amountNum ?? editItem.amount ?? ''} onChange={(e) => setEditItem(p => ({ ...p, amountNum: e.target.value }))} /></div>
              <div className="admin-modal-field">
                <label>Receipt Photo</label>
                <input
                  ref={editFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    setUploadingEdit(true)
                    try {
                      const url = await uploadReceiptImage(file)
                      setEditItem(p => ({ ...p, receiptUrl: url }))
                    } catch {
                      setPettyToastIsError(true)
                      setPettyToast('Receipt upload failed.')
                      setTimeout(() => setPettyToast(null), 3000)
                    } finally {
                      setUploadingEdit(false)
                      e.target.value = ''
                    }
                  }}
                />
                {editItem.receiptUrl ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <img src={editItem.receiptUrl} alt="Receipt" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6, objectFit: 'contain', border: '1px solid rgba(255,255,255,0.15)' }} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.8rem', padding: '4px 10px' }} onClick={() => editFileRef.current?.click()} disabled={uploadingEdit}><Upload size={13} /> {uploadingEdit ? 'Uploading…' : 'Replace'}</button>
                      <button type="button" className="admin-btn admin-btn-danger" style={{ fontSize: '0.8rem', padding: '4px 10px' }} onClick={() => setEditItem(p => ({ ...p, receiptUrl: null }))} disabled={uploadingEdit}>Remove</button>
                    </div>
                    <a href={editItem.receiptUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', color: 'rgba(99,179,237,0.9)' }}>Open full image ↗</a>
                  </div>
                ) : (
                  <button type="button" className="admin-btn admin-btn-secondary" style={{ width: '100%', justifyContent: 'center', gap: 8 }} onClick={() => editFileRef.current?.click()} disabled={uploadingEdit}>
                    {uploadingEdit ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />}
                    {uploadingEdit ? 'Uploading…' : 'Upload Receipt Photo'}
                  </button>
                )}
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSaveEditPetty} disabled={saving || uploadingEdit}><Save size={16} /> {saving ? 'Saving…' : 'Save Changes'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
