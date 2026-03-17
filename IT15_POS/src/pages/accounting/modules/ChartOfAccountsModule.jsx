/* ----------------------------------------------------------
   FILE: ChartOfAccountsModule.jsx
   PURPOSE: Master list of all ledger accounts (Assets, Liabilities, Equity,
            Revenue, Expenses). Stored locally per company. Pre-populated with
            standard Philippine business accounts.
   ---------------------------------------------------------- */

import React, { useState, useEffect } from 'react'
import { Plus, Edit3, Trash2, X, CheckCircle2, XCircle } from 'lucide-react'
import { AccountingBadge, TableToolbar, useTableToolbar, Pagination, formatCurrency } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { authService } from '../../../services/authService'
import { poseraApiService } from '../../../services/poseraApiService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

const ACCOUNT_TYPES = ['Asset', 'Liability', 'Equity', 'Revenue', 'Expense']
const ACCOUNT_CATEGORIES = {
  Asset: ['Current Asset', 'Fixed Asset', 'Other Asset'],
  Liability: ['Current Liability', 'Long-term Liability'],
  Equity: ['Equity'],
  Revenue: ['Revenue', 'Other Income'],
  Expense: ['Cost of Sales', 'Operating Expense', 'Other Expense'],
}
const TYPE_COLOR = {
  Asset: 'rgba(34,197,94,0.95)',
  Liability: 'rgba(239,68,68,0.95)',
  Equity: 'rgba(167,139,250,0.95)',
  Revenue: 'rgba(59,130,246,0.95)',
  Expense: 'rgba(251,191,36,0.95)',
}
const DEFAULT_ACCOUNTS = [
  { id: 1,  code: '1100', name: 'Cash on Hand',           type: 'Asset',     category: 'Current Asset' },
  { id: 2,  code: '1200', name: 'Petty Cash',             type: 'Asset',     category: 'Current Asset' },
  { id: 3,  code: '1300', name: 'Accounts Receivable',    type: 'Asset',     category: 'Current Asset' },
  { id: 4,  code: '1400', name: 'Inventory',              type: 'Asset',     category: 'Current Asset' },
  { id: 5,  code: '1500', name: 'Prepaid Expenses',       type: 'Asset',     category: 'Current Asset' },
  { id: 6,  code: '1600', name: 'Equipment',              type: 'Asset',     category: 'Fixed Asset'   },
  { id: 7,  code: '1700', name: 'Furniture & Fixtures',   type: 'Asset',     category: 'Fixed Asset'   },
  { id: 8,  code: '1800', name: 'Accumulated Depreciation', type: 'Asset',   category: 'Fixed Asset'   },
  { id: 9,  code: '2100', name: 'Accounts Payable',       type: 'Liability', category: 'Current Liability' },
  { id: 10, code: '2200', name: 'Accrued Expenses',       type: 'Liability', category: 'Current Liability' },
  { id: 11, code: '2300', name: 'Taxes Payable (VAT)',    type: 'Liability', category: 'Current Liability' },
  { id: 12, code: '2400', name: 'SSS / PhilHealth / Pag-IBIG Payable', type: 'Liability', category: 'Current Liability' },
  { id: 13, code: '3100', name: "Owner's Capital",        type: 'Equity',    category: 'Equity' },
  { id: 14, code: '3200', name: 'Retained Earnings',      type: 'Equity',    category: 'Equity' },
  { id: 15, code: '3300', name: "Owner's Drawing",        type: 'Equity',    category: 'Equity' },
  { id: 16, code: '4100', name: 'Sales Revenue',          type: 'Revenue',   category: 'Revenue' },
  { id: 17, code: '4200', name: 'Service Revenue',        type: 'Revenue',   category: 'Revenue' },
  { id: 18, code: '4300', name: 'Other Income',           type: 'Revenue',   category: 'Other Income'  },
  { id: 19, code: '5100', name: 'Cost of Goods Sold',     type: 'Expense',   category: 'Cost of Sales' },
  { id: 20, code: '5200', name: 'Salaries & Wages',       type: 'Expense',   category: 'Operating Expense' },
  { id: 21, code: '5300', name: 'Rent Expense',           type: 'Expense',   category: 'Operating Expense' },
  { id: 22, code: '5400', name: 'Utilities',              type: 'Expense',   category: 'Operating Expense' },
  { id: 23, code: '5500', name: 'Office Supplies',        type: 'Expense',   category: 'Operating Expense' },
  { id: 24, code: '5600', name: 'Depreciation Expense',   type: 'Expense',   category: 'Operating Expense' },
  { id: 25, code: '5700', name: 'Delivery / Freight',     type: 'Expense',   category: 'Operating Expense' },
  { id: 26, code: '5800', name: 'Advertising & Promotion',type: 'Expense',   category: 'Operating Expense' },
  { id: 27, code: '5900', name: 'Miscellaneous Expense',  type: 'Expense',   category: 'Other Expense' },
]

function getKey() {
  const cid = authService.getCompanyId() ?? 'default'
  return `posera_acct_coa_${cid}`
}
function loadAccounts() {
  try { const r = localStorage.getItem(getKey()); if (r) return JSON.parse(r) } catch { /* ignore */ }
  return DEFAULT_ACCOUNTS
}
function saveLocalAccounts(list) {
  try { localStorage.setItem(getKey(), JSON.stringify(list)) } catch { /* ignore */ }
}
function apiSaveAccounts(list) {
  const cid = authService.getCompanyId()
  if (!cid) return
  poseraApiService.put(`/api/accounting-data/${cid}/coa`, { data: JSON.stringify(list) })
}
const BLANK = { code: '', name: '', type: 'Asset', category: 'Current Asset' }

export function ChartOfAccountsModule() {
  const toolbar = useTableToolbar(['All', ...ACCOUNT_TYPES])
  const [accounts, setAccounts] = useState(() => loadAccounts())
  const [modal, setModal] = useState(null)   // null | 'add' | 'edit'
  const [form, setForm] = useState(BLANK)
  const [editId, setEditId] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [toast, setToast] = useState(null)
  const [toastErr, setToastErr] = useState(false)
  const perPage = 15

  // Load from backend on mount; backend takes precedence over localStorage defaults
  useEffect(() => {
    const cid = authService.getCompanyId()
    if (!cid) return
    poseraApiService.get(`/api/accounting-data/${cid}/coa`).then((res) => {
      if (res.ok && res.data?.data) {
        try {
          const parsed = JSON.parse(res.data.data)
          if (Array.isArray(parsed)) { setAccounts(parsed); saveLocalAccounts(parsed) }
        } catch { /* keep defaults */ }
      }
    }).catch(() => {})
  }, [])

  function showToast(msg, err = false) { setToast(msg); setToastErr(err); setTimeout(() => setToast(null), 3500) }
  function persist(list) { setAccounts(list); saveLocalAccounts(list); apiSaveAccounts(list) }

  function handleFormChange(field, val) {
    setForm((f) => {
      const next = { ...f, [field]: val }
      if (field === 'type') next.category = (ACCOUNT_CATEGORIES[val] || [])[0] || ''
      return next
    })
  }

  function handleSave() {
    if (!form.code.trim() || !form.name.trim()) { showToast('Account code and name are required.', true); return }
    if (modal === 'add' && accounts.some((a) => a.code === form.code.trim())) { showToast('Account code already exists.', true); return }
    if (modal === 'add') {
      persist([...accounts, { ...form, code: form.code.trim(), name: form.name.trim(), id: Date.now() }])
      showToast('Account added.')
    } else {
      persist(accounts.map((a) => a.id === editId ? { ...a, ...form, code: form.code.trim(), name: form.name.trim() } : a))
      showToast('Account updated.')
    }
    setModal(null)
  }

  const filtered = accounts.filter((a) => {
    if (toolbar.statusFilter !== 'All' && a.type !== toolbar.statusFilter) return false
    if (toolbar.searchTerm) {
      const t = toolbar.searchTerm.toLowerCase()
      if (!a.code.toLowerCase().includes(t) && !a.name.toLowerCase().includes(t) && !a.category.toLowerCase().includes(t)) return false
    }
    return true
  }).sort((a, b) => a.code.localeCompare(b.code))

  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  // Summary counts by type
  const typeSummary = ACCOUNT_TYPES.map((t) => ({ type: t, count: accounts.filter((a) => a.type === t).length }))

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Chart of Accounts"
        subtitle="Master list of all ledger accounts. Categorized by type for use in journal entries, reports, and compliance. Pre-loaded with standard Philippine business accounts."
      />

      {/* Type summary cards */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        {typeSummary.map(({ type, count }) => (
          <div key={type} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 18px', minWidth: 100, textAlign: 'center' }}>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: TYPE_COLOR[type] }}>{count}</div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>{type} accounts</div>
          </div>
        ))}
        <div style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '10px 18px', minWidth: 100, textAlign: 'center' }}>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'rgba(255,255,255,0.9)' }}>{accounts.length}</div>
          <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>Total accounts</div>
        </div>
      </div>

      <Card className="admin-table-card">
        <TableToolbar
          searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm}
          searchPlaceholder="Search by code or name..."
          dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange}
          filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)}
          filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions}
          filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter}
          onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll}
          extraActions={<button type="button" className="admin-btn admin-btn-primary" style={{ marginLeft: 8 }} onClick={() => { setForm(BLANK); setEditId(null); setModal('add') }}><Plus size={16} /> Add Account</button>}
          onExportPdf={async () => exportTableToPdf({ title: 'Chart of Accounts', subtitle: `${accounts.length} accounts`, columns: ['Code', 'Name', 'Type', 'Category'], rows: filtered.map((a) => [a.code, a.name, a.type, a.category]), filename: 'chart-of-accounts.pdf' })}
        />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Code</th><th>Account Name</th><th>Type</th><th>Category</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {pageData.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No accounts found.</td></tr>
              ) : pageData.map((a) => (
                <tr key={a.id}>
                  <td style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.95rem', letterSpacing: '0.03em' }}>{a.code}</td>
                  <td style={{ fontWeight: 600 }}>{a.name}</td>
                  <td><span style={{ color: TYPE_COLOR[a.type] || 'inherit', fontWeight: 600, fontSize: '0.85rem' }}>{a.type}</span></td>
                  <td style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.88rem' }}>{a.category}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="Edit" onClick={() => { setForm({ code: a.code, name: a.name, type: a.type, category: a.category }); setEditId(a.id); setModal('edit') }}><Edit3 size={17} /></button>
                      <button type="button" className="admin-icon-btn admin-btn-reject" title="Delete" onClick={() => setDeleteId(a.id)}><Trash2 size={17} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* Add/Edit Modal */}
      {modal && (
        <div className="admin-modal-backdrop" onClick={() => setModal(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="admin-modal-header">
              <h3>{modal === 'add' ? 'Add Account' : 'Edit Account'}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setModal(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field">
                <label>Account Code *</label>
                <input className="admin-input" value={form.code} onChange={(e) => handleFormChange('code', e.target.value)} placeholder="e.g. 1100" style={{ fontFamily: 'monospace' }} />
              </div>
              <div className="admin-modal-field">
                <label>Account Name *</label>
                <input className="admin-input" value={form.name} onChange={(e) => handleFormChange('name', e.target.value)} placeholder="e.g. Cash on Hand" />
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Type</label>
                  <select className="admin-input" value={form.type} onChange={(e) => handleFormChange('type', e.target.value)}>
                    {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="admin-modal-field">
                  <label>Category</label>
                  <select className="admin-input" value={form.category} onChange={(e) => handleFormChange('category', e.target.value)}>
                    {(ACCOUNT_CATEGORIES[form.type] || []).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSave}><CheckCircle2 size={16} /> Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteId && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setDeleteId(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>Delete Account</h3>
              <button type="button" className="admin-modal-close" onClick={() => setDeleteId(null)}><X size={20} /></button>
            </div>
            <p>Delete <strong>{accounts.find((a) => a.id === deleteId)?.name}</strong>? This cannot be undone.</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-danger" onClick={() => { persist(accounts.filter((a) => a.id !== deleteId)); setDeleteId(null); showToast('Account deleted.') }}><Trash2 size={16} /> Delete</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`admin-toast ${toastErr ? 'admin-toast--error' : 'admin-toast--success'}`}>
          <div className="admin-toast__content">{toastErr ? <XCircle size={18} /> : <CheckCircle2 size={18} />}<span>{toast}</span></div>
        </div>
      )}
    </div>
  )
}
