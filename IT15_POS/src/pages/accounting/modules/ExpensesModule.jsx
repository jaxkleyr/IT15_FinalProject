/* ----------------------------------------------------------
   FILE: ExpensesModule.jsx
   PURPOSE: Track, view, and quickly add operational expenses from within accounting.
   CRUD from database via manager API.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Plus, X, FileSearch, Edit3, Save, RefreshCcw, Loader2, CheckCircle2, XCircle, Upload, ImageIcon } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { poseraApiService } from '../../../services/poseraApiService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

function formatAmount(n) {
  if (n == null) return '—'
  const num = typeof n === 'number' ? n : parseFloat(String(n).replace(/[^0-9.-]/g, ''))
  return Number.isFinite(num) ? `₱${num.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : '—'
}

function mapApiToRow(e) {
  return {
    id: e.id ?? 'EXP-' + (e.expense_id ?? ''),
    expense_id: e.expense_id,
    date: (e.date || '').toString().slice(0, 10),
    category: e.category ?? '—',
    description: e.description ?? '—',
    amount: formatAmount(e.amount),
    amountNum: Number(e.amount) || 0,
    paymentMethod: e.paymentMethod ?? e.payment_method ?? 'Cash',
    receipt: e.receipt ?? (e.receipt_attached ? 'Yes' : 'No'),
    receiptUrl: e.receipt_url ?? null,
    // Normalize status to Titlecase so badge map and filter comparisons work
    status: e.status ? (e.status.charAt(0).toUpperCase() + e.status.slice(1).toLowerCase()) : 'Pending',
  }
}

// Upload a file to Cloudinary via the backend proxy and return the URL
async function uploadReceiptImage(file) {
  const baseUrl = poseraApiService.getBaseUrl ? poseraApiService.getBaseUrl() : 'https://posera-backend.runasp.net'
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch(`${baseUrl}/api/cloudinary/upload`, { method: 'POST', body: formData })
  if (!res.ok) throw new Error('Receipt upload failed')
  const data = await res.json()
  if (!data.url) throw new Error('No URL returned from upload')
  return data.url
}

const CATEGORIES = ['Utilities', 'Supplies', 'Salaries', 'Logistics', 'Maintenance', 'Rent', 'Miscellaneous']
const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Petty Cash', 'Check']

export function ExpensesModule() {
  const toolbar = useTableToolbar(['All', 'Paid', 'Unpaid', 'Pending'])
  const [addModal, setAddModal] = useState(false)
  const [viewItem, setViewItem] = useState(null)
  const [editItem, setEditItem] = useState(null)
  const [expenseData, setExpenseData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [toastIsError, setToastIsError] = useState(false)
  const perPage = 10
  const [newExpense, setNewExpense] = useState({ category: '', description: '', amount: '', paymentMethod: 'Cash', receipt: 'No', receiptUrl: null })
  const [uploadingNew, setUploadingNew] = useState(false)
  const [uploadingEdit, setUploadingEdit] = useState(false)
  const newFileRef = useRef(null)
  const editFileRef = useRef(null)

  const fetchExpenses = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await managerApi.getExpenses()
      setExpenseData(Array.isArray(list) ? list.map(mapApiToRow) : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load expenses.')
      setExpenseData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchExpenses()
  }, [fetchExpenses])

  const filtered = expenseData.filter((e) => {
    if (!toolbar.matchesDateRange(e.date)) return false
    if (toolbar.statusFilter !== 'All' && e.status !== toolbar.statusFilter) return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!e.id.toLowerCase().includes(s) && !e.category.toLowerCase().includes(s) && !e.description.toLowerCase().includes(s)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  const handleSaveNew = async () => {
    const amt = parseFloat(String(newExpense.amount).replace(/[^0-9.-]/g, ''))
    if (!newExpense.category || !Number.isFinite(amt) || amt < 0) {
      setToastIsError(true)
      setToast('Please enter category and a valid amount.')
      setTimeout(() => setToast(null), 3000)
      return
    }
    setSaving(true)
    try {
      await managerApi.createExpense({
        category: newExpense.category,
        description: newExpense.description,
        amount: amt,
        paymentMethod: newExpense.paymentMethod,
        receipt: newExpense.receipt,
        receipt_url: newExpense.receiptUrl,
      })
      setAddModal(false)
      setNewExpense({ category: '', description: '', amount: '', paymentMethod: 'Cash', receipt: 'No', receiptUrl: null })
      await fetchExpenses()
      setToastIsError(false)
      setToast('Expense added.')
    } catch (err) {
      setToastIsError(true)
      setToast(err instanceof Error ? err.message : 'Failed to add expense.')
    } finally {
      setSaving(false)
      setTimeout(() => setToast(null), 4000)
    }
  }

  const handleSaveEdit = async () => {
    if (!editItem) return
    const amt = parseFloat(String(editItem.amount).replace(/[^0-9.-]/g, ''))
    if (!Number.isFinite(amt) && editItem.amount !== '') return
    setSaving(true)
    try {
      await managerApi.updateExpense(editItem.id, {
        category: editItem.category,
        description: editItem.description,
        amount: Number.isFinite(amt) ? amt : editItem.amountNum,
        paymentMethod: editItem.paymentMethod,
        receipt: editItem.receipt,
        receipt_url: editItem.receiptUrl,
        status: editItem.status,
      })
      setEditItem(null)
      await fetchExpenses()
      setToastIsError(false)
      setToast('Expense updated.')
    } catch (err) {
      setToastIsError(true)
      setToast(err instanceof Error ? err.message : 'Failed to update expense.')
    } finally {
      setSaving(false)
      setTimeout(() => setToast(null), 4000)
    }
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Expense Tracking"
        subtitle="Record, categorize, and monitor all operational expenses. Data from database."
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => setAddModal(true)}><Plus size={18} /> Add Expense</button>
        }
      />
      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && (
        <div className={`admin-toast ${toastIsError ? 'admin-toast--error' : 'admin-toast--success'}`}>
          <div className="admin-toast__content">
            {toastIsError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{toast}</span>
          </div>
        </div>
      )}
      <Card className="admin-table-card">
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search expenses..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['ID', 'Date', 'Category', 'Description', 'Amount', 'Payment', 'Receipt', 'Status']; const rows = filtered.map((e) => [e.id, e.date, e.category, (e.description || '').slice(0, 50), e.amount, e.paymentMethod, e.receipt, e.status]); await exportTableToPdf({ title: 'Expense Tracking', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} expense(s)`, columns, rows, filename: 'accounting-expenses.pdf' }); }} />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Receipt</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && expenseData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.7)' }}><Loader2 size={24} className="animate-spin" style={{ display: 'inline-block', marginRight: 8 }} />Loading expenses…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No expenses found.</td></tr>
              ) : pageData.map((e) => (
                <tr key={e.id}>
                  <td style={{ fontWeight: 600 }}>{e.id}</td>
                  <td>{e.date}</td>
                  <td>{e.category}</td>
                  <td>{e.description}</td>
                  <td style={{ fontWeight: 600 }}>{e.amount}</td>
                  <td>{e.paymentMethod}</td>
                  <td>{e.receipt}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewItem(e)}><FileSearch size={18} /></button>
                      <button type="button" className="admin-icon-btn admin-btn-edit" title="Edit" onClick={() => setEditItem({ ...e })} aria-label="Edit expense"><Edit3 size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {addModal && (
        <div className="admin-modal-backdrop" onClick={() => setAddModal(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="admin-modal-header">
              <h3>Add New Expense</h3>
              <button type="button" className="admin-modal-close" onClick={() => setAddModal(false)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Category</label><select className="admin-input" value={newExpense.category} onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}>
                  <option value="">Select category</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select></div>
                <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={newExpense.amount} onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })} /></div>
              </div>
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="Brief description..." value={newExpense.description} onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })} /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Payment Method</label><select className="admin-input" value={newExpense.paymentMethod} onChange={(e) => setNewExpense({ ...newExpense, paymentMethod: e.target.value })}>
                  <option>Cash</option><option>Bank Transfer</option><option>Petty Cash</option><option>Check</option>
                </select></div>
                <div className="admin-modal-field"><label>Receipt Attached</label><select className="admin-input" value={newExpense.receipt} onChange={(e) => setNewExpense({ ...newExpense, receipt: e.target.value })}>
                  <option>Yes</option><option>No</option>
                </select></div>
              </div>
              {/* Receipt image upload */}
              <div className="admin-modal-field">
                <label>Receipt Photo (optional)</label>
                <input ref={newFileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  setUploadingNew(true)
                  try {
                    const url = await uploadReceiptImage(file)
                    setNewExpense((prev) => ({ ...prev, receiptUrl: url, receipt: 'Yes' }))
                  } catch (err) {
                    setToastIsError(true); setToast('Receipt upload failed: ' + (err.message || 'Unknown error')); setTimeout(() => setToast(null), 4000)
                  } finally { setUploadingNew(false); e.target.value = '' }
                }} />
                {newExpense.receiptUrl ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <img src={newExpense.receiptUrl} alt="Receipt" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6, border: '1px solid rgba(255,255,255,0.15)', objectFit: 'contain' }} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.8rem' }} onClick={() => newFileRef.current?.click()} disabled={uploadingNew}>
                        {uploadingNew ? <><Loader2 size={14} className="animate-spin" /> Uploading…</> : <><Upload size={14} /> Replace</>}
                      </button>
                      <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.8rem' }} onClick={() => setNewExpense((p) => ({ ...p, receiptUrl: null, receipt: 'No' }))}>Remove</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="admin-btn admin-btn-secondary" onClick={() => newFileRef.current?.click()} disabled={uploadingNew} style={{ gap: 8, width: '100%', justifyContent: 'center' }}>
                    {uploadingNew ? <><Loader2 size={16} className="animate-spin" /> Uploading…</> : <><ImageIcon size={16} /> Upload Receipt Image</>}
                  </button>
                )}
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAddModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSaveNew} disabled={saving || uploadingNew}><Save size={16} /> {saving ? 'Saving…' : 'Save Expense'}</button>
            </div>
          </div>
        </div>
      )}

      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Expense Details — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Category</label><div className="admin-modal-field-value">{viewItem.category}</div></div><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700 }}>{viewItem.amount}</div></div></div>
              <div className="admin-modal-field"><label>Description</label><div className="admin-modal-field-value">{viewItem.description}</div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Payment Method</label><div className="admin-modal-field-value">{viewItem.paymentMethod}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
              {viewItem.receiptUrl && (
                <div className="admin-modal-field">
                  <label>Receipt</label>
                  <img src={viewItem.receiptUrl} alt="Receipt" style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 8, border: '1px solid rgba(255,255,255,0.15)', objectFit: 'contain', marginTop: 4 }} />
                  <a href={viewItem.receiptUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: 6, fontSize: '0.8rem', color: 'rgba(99,179,237,0.9)' }}>Open full image ↗</a>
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
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="admin-modal-header">
              <h3>Edit Expense — {editItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setEditItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>ID</label><div className="admin-modal-field-value">{editItem.id}</div></div>
                <div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{editItem.date}</div></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Category</label>
                  <select className="admin-input" value={editItem.category} onChange={(e) => setEditItem({ ...editItem, category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={editItem.amount} onChange={(e) => setEditItem({ ...editItem, amount: e.target.value })} /></div>
              </div>
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="Brief description..." value={editItem.description} onChange={(e) => setEditItem({ ...editItem, description: e.target.value })} /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Payment Method</label>
                  <select className="admin-input" value={editItem.paymentMethod} onChange={(e) => setEditItem({ ...editItem, paymentMethod: e.target.value })}>
                    <option>Cash</option><option>Bank Transfer</option><option>Petty Cash</option><option>Check</option>
                  </select>
                </div>
                <div className="admin-modal-field"><label>Receipt Attached</label>
                  <select className="admin-input" value={editItem.receipt} onChange={(e) => setEditItem({ ...editItem, receipt: e.target.value })}>
                    <option>Yes</option><option>No</option>
                  </select>
                </div>
              </div>
              {/* Receipt image upload for edit */}
              <div className="admin-modal-field">
                <label>Receipt Photo</label>
                <input ref={editFileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  setUploadingEdit(true)
                  try {
                    const url = await uploadReceiptImage(file)
                    setEditItem((prev) => ({ ...prev, receiptUrl: url, receipt: 'Yes' }))
                  } catch (err) {
                    setToastIsError(true); setToast('Receipt upload failed: ' + (err.message || 'Unknown error')); setTimeout(() => setToast(null), 4000)
                  } finally { setUploadingEdit(false); e.target.value = '' }
                }} />
                {editItem.receiptUrl ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <img src={editItem.receiptUrl} alt="Receipt" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6, border: '1px solid rgba(255,255,255,0.15)', objectFit: 'contain' }} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.8rem' }} onClick={() => editFileRef.current?.click()} disabled={uploadingEdit}>
                        {uploadingEdit ? <><Loader2 size={14} className="animate-spin" /> Uploading…</> : <><Upload size={14} /> Replace</>}
                      </button>
                      <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.8rem' }} onClick={() => setEditItem((p) => ({ ...p, receiptUrl: null, receipt: 'No' }))}>Remove</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="admin-btn admin-btn-secondary" onClick={() => editFileRef.current?.click()} disabled={uploadingEdit} style={{ gap: 8, width: '100%', justifyContent: 'center' }}>
                    {uploadingEdit ? <><Loader2 size={16} className="animate-spin" /> Uploading…</> : <><ImageIcon size={16} /> Upload Receipt Image</>}
                  </button>
                )}
              </div>
              <div className="admin-modal-field"><label>Status</label>
                <select className="admin-input" value={editItem.status} onChange={(e) => setEditItem({ ...editItem, status: e.target.value })}>
                  <option>Paid</option><option>Unpaid</option>
                </select>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSaveEdit} disabled={saving || uploadingEdit}><Save size={16} /> {saving ? 'Saving…' : 'Save Expense'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
