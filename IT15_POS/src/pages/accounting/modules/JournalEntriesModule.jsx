/* ----------------------------------------------------------
   FILE: JournalEntriesModule.jsx
   PURPOSE: Record manual general ledger adjustments — depreciation,
            accruals, corrections. Entries are balanced (debits = credits)
            and stored locally per company.
   ---------------------------------------------------------- */

import React, { useState, useEffect } from 'react'
import { Plus, Trash2, X, CheckCircle2, XCircle, FileSearch } from 'lucide-react'
import { TableToolbar, useTableToolbar, Pagination, formatCurrency } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { authService } from '../../../services/authService'
import { poseraApiService } from '../../../services/poseraApiService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

function getKey() {
  const cid = authService.getCompanyId() ?? 'default'
  return `posera_acct_journal_${cid}`
}
function loadEntries() {
  try { const r = localStorage.getItem(getKey()); if (r) return JSON.parse(r) } catch { /* ignore */ }
  return []
}
function saveLocalEntries(list) {
  try { localStorage.setItem(getKey(), JSON.stringify(list)) } catch { /* ignore */ }
}
function apiSaveEntries(list) {
  const cid = authService.getCompanyId()
  if (!cid) return
  poseraApiService.put(`/api/accounting-data/${cid}/journal`, { data: JSON.stringify(list) })
}

function sumField(lines, field) {
  return lines.reduce((s, l) => s + (parseFloat(l[field]) || 0), 0)
}

function blankForm() {
  return {
    date: new Date().toISOString().slice(0, 10),
    reference: '',
    description: '',
    lines: [
      { account: '', debit: '', credit: '' },
      { account: '', debit: '', credit: '' },
    ],
  }
}

export function JournalEntriesModule() {
  const toolbar = useTableToolbar(['All'])
  const [entries, setEntries] = useState(() => loadEntries())
  const [modal, setModal] = useState(null)     // null | 'add' | 'view'
  const [form, setForm] = useState(blankForm)
  const [viewEntry, setViewEntry] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [toast, setToast] = useState(null)
  const [toastErr, setToastErr] = useState(false)
  const perPage = 10

  // Load from backend on mount
  useEffect(() => {
    const cid = authService.getCompanyId()
    if (!cid) return
    poseraApiService.get(`/api/accounting-data/${cid}/journal`).then((res) => {
      if (res.ok && res.data?.data) {
        try {
          const parsed = JSON.parse(res.data.data)
          if (Array.isArray(parsed)) { setEntries(parsed); saveLocalEntries(parsed) }
        } catch { /* keep cache */ }
      }
    }).catch(() => {})
  }, [])

  function showToast(msg, err = false) { setToast(msg); setToastErr(err); setTimeout(() => setToast(null), 3500) }
  function persist(list) { setEntries(list); saveLocalEntries(list); apiSaveEntries(list) }

  function addLine() { setForm((f) => ({ ...f, lines: [...f.lines, { account: '', debit: '', credit: '' }] })) }
  function removeLine(i) { setForm((f) => ({ ...f, lines: f.lines.filter((_, idx) => idx !== i) })) }
  function updateLine(i, field, val) {
    setForm((f) => { const lines = [...f.lines]; lines[i] = { ...lines[i], [field]: val }; return { ...f, lines } })
  }

  const totalDebit = sumField(form.lines, 'debit')
  const totalCredit = sumField(form.lines, 'credit')
  const balanced = Math.abs(totalDebit - totalCredit) < 0.005 && totalDebit > 0

  function handleSave() {
    if (!form.date || !form.description.trim()) { showToast('Date and description are required.', true); return }
    if (!balanced) { showToast('Debits must equal credits and total must be > 0.', true); return }
    const entry = {
      ...form,
      id: Date.now(),
      totalDebit,
      totalCredit,
      lines: form.lines.filter((l) => l.account || l.debit || l.credit),
    }
    persist([...entries, entry])
    setModal(null)
    setForm(blankForm())
    showToast('Journal entry posted.')
  }

  const filtered = entries
    .filter((e) => {
      if (!toolbar.matchesDateRange(e.date)) return false
      if (toolbar.searchTerm) {
        const t = toolbar.searchTerm.toLowerCase()
        return e.reference.toLowerCase().includes(t) || e.description.toLowerCase().includes(t)
      }
      return true
    })
    .sort((a, b) => b.date.localeCompare(a.date))

  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  const grandDebit = filtered.reduce((s, e) => s + (e.totalDebit || 0), 0)
  const grandCredit = filtered.reduce((s, e) => s + (e.totalCredit || 0), 0)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Journal Entries"
        subtitle="Record manual general ledger adjustments, accruals, depreciation entries, and error corrections. All entries must be balanced (debits = credits)."
      />

      <Card className="admin-table-card">
        <TableToolbar
          searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm}
          searchPlaceholder="Search by reference or description..."
          dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange}
          filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)}
          filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions}
          filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter}
          onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll}
          extraActions={
            <button type="button" className="admin-btn admin-btn-primary" style={{ marginLeft: 8 }} onClick={() => { setForm(blankForm()); setModal('add') }}>
              <Plus size={16} /> New Entry
            </button>
          }
          onExportPdf={async () => exportTableToPdf({
            title: 'Journal Entries',
            columns: ['Date', 'Reference', 'Description', 'Total Debit', 'Total Credit'],
            rows: filtered.map((e) => [e.date, e.reference || '—', e.description, formatCurrency(e.totalDebit), formatCurrency(e.totalCredit)]),
            filename: 'journal-entries.pdf',
          })}
        />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Date</th><th>Reference</th><th>Description</th><th>Total Debit</th><th>Total Credit</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {entries.length === 0 && !toolbar.searchTerm ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40, color: 'rgba(255,255,255,0.5)' }}>No journal entries yet. Click <strong>New Entry</strong> to get started.</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No entries match your filters.</td></tr>
              ) : pageData.map((e) => (
                <tr key={e.id}>
                  <td style={{ fontWeight: 600 }}>{e.date}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.88rem' }}>{e.reference || '—'}</td>
                  <td>{e.description}</td>
                  <td style={{ color: 'rgba(59,130,246,0.95)', fontWeight: 600 }}>{formatCurrency(e.totalDebit)}</td>
                  <td style={{ color: 'rgba(239,68,68,0.95)', fontWeight: 600 }}>{formatCurrency(e.totalCredit)}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View entry" onClick={() => { setViewEntry(e); setModal('view') }}><FileSearch size={17} /></button>
                      <button type="button" className="admin-icon-btn admin-btn-reject" title="Delete" onClick={() => setDeleteId(e.id)}><Trash2 size={17} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr style={{ background: 'rgba(255,255,255,0.04)', fontWeight: 700 }}>
                  <td colSpan={3} style={{ textAlign: 'right', padding: '10px 16px', color: 'rgba(255,255,255,0.7)' }}>Period Totals</td>
                  <td style={{ color: 'rgba(59,130,246,0.95)', padding: '10px 16px' }}>{formatCurrency(grandDebit)}</td>
                  <td style={{ color: 'rgba(239,68,68,0.95)', padding: '10px 16px' }}>{formatCurrency(grandCredit)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* ── New Entry Modal ── */}
      {modal === 'add' && (
        <div className="admin-modal-backdrop" onClick={() => setModal(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700 }}>
            <div className="admin-modal-header">
              <h3>New Journal Entry</h3>
              <button type="button" className="admin-modal-close" onClick={() => setModal(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Date *</label>
                  <input type="date" className="admin-input" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
                </div>
                <div className="admin-modal-field">
                  <label>Reference No.</label>
                  <input className="admin-input" value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} placeholder="e.g. JE-2026-001" />
                </div>
              </div>
              <div className="admin-modal-field">
                <label>Description *</label>
                <input className="admin-input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Describe this adjustment (e.g. Monthly depreciation, Accrued salaries)" />
              </div>

              {/* Line items table */}
              <div style={{ marginTop: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'rgba(255,255,255,0.85)' }}>Line Items</span>
                  <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.8rem', padding: '5px 12px' }} onClick={addLine}><Plus size={14} /> Add Line</button>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                    <thead>
                      <tr style={{ color: 'rgba(255,255,255,0.55)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <th style={{ textAlign: 'left', padding: '5px 8px', width: '46%' }}>Account</th>
                        <th style={{ textAlign: 'right', padding: '5px 8px', width: '22%' }}>Debit (₱)</th>
                        <th style={{ textAlign: 'right', padding: '5px 8px', width: '22%' }}>Credit (₱)</th>
                        <th style={{ width: 36 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {form.lines.map((l, i) => (
                        <tr key={i}>
                          <td style={{ padding: '4px 4px' }}>
                            <input className="admin-input" style={{ fontSize: '0.85rem', padding: '6px 10px' }} value={l.account} onChange={(e) => updateLine(i, 'account', e.target.value)} placeholder="Account name (e.g. Depreciation Expense)" />
                          </td>
                          <td style={{ padding: '4px 4px' }}>
                            <input type="number" className="admin-input" style={{ fontSize: '0.85rem', padding: '6px 10px', textAlign: 'right' }} value={l.debit} onChange={(e) => updateLine(i, 'debit', e.target.value)} min="0" step="0.01" placeholder="0.00" />
                          </td>
                          <td style={{ padding: '4px 4px' }}>
                            <input type="number" className="admin-input" style={{ fontSize: '0.85rem', padding: '6px 10px', textAlign: 'right' }} value={l.credit} onChange={(e) => updateLine(i, 'credit', e.target.value)} min="0" step="0.01" placeholder="0.00" />
                          </td>
                          <td style={{ padding: '4px 4px' }}>
                            {form.lines.length > 2 && (
                              <button type="button" className="admin-icon-btn admin-btn-reject" style={{ padding: 4 }} onClick={() => removeLine(i)}><X size={14} /></button>
                            )}
                          </td>
                        </tr>
                      ))}
                      <tr style={{ borderTop: '1px solid rgba(255,255,255,0.15)', fontWeight: 700 }}>
                        <td style={{ padding: '8px 8px', color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem' }}>Totals</td>
                        <td style={{ textAlign: 'right', padding: '8px 8px', color: 'rgba(59,130,246,0.95)' }}>{formatCurrency(totalDebit)}</td>
                        <td style={{ textAlign: 'right', padding: '8px 8px', color: 'rgba(239,68,68,0.95)' }}>{formatCurrency(totalCredit)}</td>
                        <td />
                      </tr>
                    </tbody>
                  </table>
                </div>
                {totalDebit > 0 && !balanced && (
                  <div style={{ color: 'rgba(239,68,68,0.9)', fontSize: '0.82rem', marginTop: 8 }}>
                    ⚠ Unbalanced by {formatCurrency(Math.abs(totalDebit - totalCredit))}. Debits must equal credits before posting.
                  </div>
                )}
                {balanced && (
                  <div style={{ color: 'rgba(34,197,94,0.9)', fontSize: '0.82rem', marginTop: 8 }}>✓ Entry is balanced — ready to post.</div>
                )}
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" disabled={!balanced} onClick={handleSave}><CheckCircle2 size={16} /> Post Entry</button>
            </div>
          </div>
        </div>
      )}

      {/* ── View Modal ── */}
      {modal === 'view' && viewEntry && (
        <div className="admin-modal-backdrop" onClick={() => setModal(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 580 }}>
            <div className="admin-modal-header">
              <h3>Journal Entry — {viewEntry.date}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setModal(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Reference</label><div className="admin-modal-field-value">{viewEntry.reference || '—'}</div></div>
                <div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewEntry.date}</div></div>
              </div>
              <div className="admin-modal-field"><label>Description</label><div className="admin-modal-field-value">{viewEntry.description}</div></div>
              <div style={{ marginTop: 16 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                  <thead>
                    <tr style={{ color: 'rgba(255,255,255,0.55)', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
                      <th style={{ textAlign: 'left', padding: '6px 8px' }}>Account</th>
                      <th style={{ textAlign: 'right', padding: '6px 8px' }}>Debit</th>
                      <th style={{ textAlign: 'right', padding: '6px 8px' }}>Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(viewEntry.lines || []).map((l, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                        <td style={{ padding: '7px 8px' }}>{l.account || '—'}</td>
                        <td style={{ textAlign: 'right', padding: '7px 8px', color: l.debit ? 'rgba(59,130,246,0.9)' : 'rgba(255,255,255,0.3)' }}>{l.debit ? formatCurrency(parseFloat(l.debit)) : '—'}</td>
                        <td style={{ textAlign: 'right', padding: '7px 8px', color: l.credit ? 'rgba(239,68,68,0.9)' : 'rgba(255,255,255,0.3)' }}>{l.credit ? formatCurrency(parseFloat(l.credit)) : '—'}</td>
                      </tr>
                    ))}
                    <tr style={{ fontWeight: 700, borderTop: '1px solid rgba(255,255,255,0.2)' }}>
                      <td style={{ padding: '8px 8px', color: 'rgba(255,255,255,0.7)' }}>Total</td>
                      <td style={{ textAlign: 'right', padding: '8px 8px', color: 'rgba(59,130,246,0.95)' }}>{formatCurrency(viewEntry.totalDebit)}</td>
                      <td style={{ textAlign: 'right', padding: '8px 8px', color: 'rgba(239,68,68,0.95)' }}>{formatCurrency(viewEntry.totalCredit)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteId && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setDeleteId(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3>Delete Entry</h3><button type="button" className="admin-modal-close" onClick={() => setDeleteId(null)}><X size={20} /></button></div>
            <p>Delete this journal entry? This action cannot be undone.</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-danger" onClick={() => { persist(entries.filter((e) => e.id !== deleteId)); setDeleteId(null); showToast('Entry deleted.') }}>
                <Trash2 size={16} /> Delete
              </button>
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
