/* ----------------------------------------------------------
   FILE: FixedAssetsModule.jsx
   PURPOSE: Fixed asset registry with straight-line depreciation.
            Track equipment, furniture, vehicles, and other long-term
            assets. Stored locally per company.
   ---------------------------------------------------------- */

import React, { useState, useEffect } from 'react'
import { Plus, Edit3, Trash2, X, CheckCircle2, XCircle, FileSearch } from 'lucide-react'
import { TableToolbar, useTableToolbar, Pagination, formatCurrency } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { authService } from '../../../services/authService'
import { poseraApiService } from '../../../services/poseraApiService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

const CATEGORIES = ['Equipment', 'Furniture & Fixtures', 'Vehicle', 'Building', 'Computer/Software', 'Other']

function getKey() {
  const cid = authService.getCompanyId() ?? 'default'
  return `posera_acct_assets_${cid}`
}
function loadAssets() {
  try { const r = localStorage.getItem(getKey()); if (r) return JSON.parse(r) } catch { /* ignore */ }
  return []
}
function saveLocalAssets(list) {
  try { localStorage.setItem(getKey(), JSON.stringify(list)) } catch { /* ignore */ }
}
function apiSaveAssets(list) {
  const cid = authService.getCompanyId()
  if (!cid) return
  poseraApiService.put(`/api/accounting-data/${cid}/assets`, { data: JSON.stringify(list) })
}

/** Straight-line depreciation */
function computeDepreciation(asset) {
  const cost = parseFloat(asset.cost) || 0
  const salvage = parseFloat(asset.salvageValue) || 0
  const life = parseFloat(asset.usefulLife) || 1
  const depreciable = Math.max(0, cost - salvage)
  const annualDepr = depreciable / life

  const purchaseDate = asset.purchaseDate ? new Date(asset.purchaseDate) : null
  const today = new Date()
  let yearsElapsed = 0
  if (purchaseDate && !isNaN(purchaseDate)) {
    const msElapsed = today - purchaseDate
    yearsElapsed = Math.max(0, msElapsed / (1000 * 60 * 60 * 24 * 365.25))
  }
  const accumDepr = Math.min(depreciable, annualDepr * yearsElapsed)
  const nbv = Math.max(salvage, cost - accumDepr)
  return { annualDepr, accumDepr, nbv, depreciable }
}

const BLANK = { name: '', category: 'Equipment', purchaseDate: '', cost: '', salvageValue: '', usefulLife: '5', description: '' }

export function FixedAssetsModule() {
  const toolbar = useTableToolbar(['All', ...CATEGORIES])
  const [assets, setAssets] = useState(() => loadAssets())
  const [modal, setModal] = useState(null)   // null | 'add' | 'edit' | 'view'
  const [form, setForm] = useState(BLANK)
  const [editId, setEditId] = useState(null)
  const [viewAsset, setViewAsset] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [toast, setToast] = useState(null)
  const [toastErr, setToastErr] = useState(false)
  const perPage = 10

  // Load from backend on mount; fall back to localStorage cache
  useEffect(() => {
    const cid = authService.getCompanyId()
    if (!cid) return
    poseraApiService.get(`/api/accounting-data/${cid}/assets`).then((res) => {
      if (res.ok && res.data?.data) {
        try {
          const parsed = JSON.parse(res.data.data)
          if (Array.isArray(parsed)) { setAssets(parsed); saveLocalAssets(parsed) }
        } catch { /* keep localStorage cache */ }
      }
    }).catch(() => {})
  }, [])

  function showToast(msg, err = false) { setToast(msg); setToastErr(err); setTimeout(() => setToast(null), 3500) }
  function persist(list) { setAssets(list); saveLocalAssets(list); apiSaveAssets(list) }

  function handleSave() {
    if (!form.name.trim() || !form.purchaseDate || !form.cost) { showToast('Name, purchase date, and cost are required.', true); return }
    if (parseFloat(form.cost) <= 0) { showToast('Cost must be greater than zero.', true); return }
    if (modal === 'add') {
      persist([...assets, { ...form, id: Date.now() }])
      showToast('Asset added.')
    } else {
      persist(assets.map((a) => a.id === editId ? { ...a, ...form } : a))
      showToast('Asset updated.')
    }
    setModal(null)
  }

  const filtered = assets.filter((a) => {
    if (toolbar.statusFilter !== 'All' && a.category !== toolbar.statusFilter) return false
    if (toolbar.searchTerm) {
      const t = toolbar.searchTerm.toLowerCase()
      if (!a.name.toLowerCase().includes(t) && !(a.description || '').toLowerCase().includes(t)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  // Summary totals
  const allCalc = assets.map((a) => computeDepreciation(a))
  const totalCost = assets.reduce((s, a) => s + (parseFloat(a.cost) || 0), 0)
  const totalAccumDepr = allCalc.reduce((s, c) => s + c.accumDepr, 0)
  const totalNBV = allCalc.reduce((s, c) => s + c.nbv, 0)
  const totalAnnualDepr = allCalc.reduce((s, c) => s + c.annualDepr, 0)

  const pct = (v, t) => t > 0 ? Math.round((v / t) * 100) : 0

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Fixed Assets Registry"
        subtitle="Track long-term business assets with straight-line depreciation. Net book value = Cost − Accumulated Depreciation."
      />

      {/* Summary cards */}
      {assets.length > 0 && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
          {[
            { label: 'Total Cost', value: formatCurrency(totalCost), color: 'rgba(255,255,255,0.9)' },
            { label: 'Accumulated Depreciation', value: formatCurrency(totalAccumDepr), color: 'rgba(239,68,68,0.9)' },
            { label: 'Net Book Value', value: formatCurrency(totalNBV), color: 'rgba(34,197,94,0.9)' },
            { label: 'Annual Depreciation', value: formatCurrency(totalAnnualDepr), color: 'rgba(251,191,36,0.9)' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '12px 20px', minWidth: 170 }}>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color }}>{value}</div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.55)', marginTop: 2 }}>{label}</div>
              {label === 'Accumulated Depreciation' && totalCost > 0 && (
                <div style={{ marginTop: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 4, height: 4, overflow: 'hidden' }}>
                  <div style={{ width: `${pct(totalAccumDepr, totalCost)}%`, height: '100%', background: 'rgba(239,68,68,0.7)', borderRadius: 4 }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Card className="admin-table-card">
        <TableToolbar
          searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm}
          searchPlaceholder="Search assets..."
          dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange}
          filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)}
          filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions}
          filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter}
          onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll}
          extraActions={
            <button type="button" className="admin-btn admin-btn-primary" style={{ marginLeft: 8 }} onClick={() => { setForm(BLANK); setEditId(null); setModal('add') }}>
              <Plus size={16} /> Add Asset
            </button>
          }
          onExportPdf={async () => exportTableToPdf({
            title: 'Fixed Assets Registry',
            columns: ['Asset Name', 'Category', 'Purchase Date', 'Cost', 'Annual Depr.', 'Accum. Depr.', 'Net Book Value'],
            rows: filtered.map((a) => { const d = computeDepreciation(a); return [a.name, a.category, a.purchaseDate, formatCurrency(a.cost), formatCurrency(d.annualDepr), formatCurrency(d.accumDepr), formatCurrency(d.nbv)] }),
            filename: 'fixed-assets-registry.pdf',
          })}
        />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Asset Name</th><th>Category</th><th>Purchase Date</th>
                <th>Cost</th><th>Annual Depr.</th><th>Accum. Depr.</th>
                <th>Net Book Value</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {assets.length === 0 && !toolbar.searchTerm ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'rgba(255,255,255,0.5)' }}>No assets registered yet. Click <strong>Add Asset</strong> to start tracking.</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No assets match your filters.</td></tr>
              ) : pageData.map((a) => {
                const { annualDepr, accumDepr, nbv } = computeDepreciation(a)
                const fullyDepreciated = nbv <= (parseFloat(a.salvageValue) || 0) + 0.01
                return (
                  <tr key={a.id}>
                    <td style={{ fontWeight: 600 }}>{a.name}</td>
                    <td style={{ fontSize: '0.86rem', color: 'rgba(255,255,255,0.7)' }}>{a.category}</td>
                    <td>{a.purchaseDate}</td>
                    <td>{formatCurrency(parseFloat(a.cost) || 0)}</td>
                    <td style={{ color: 'rgba(251,191,36,0.9)' }}>{formatCurrency(annualDepr)}<span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginLeft: 4 }}>/yr</span></td>
                    <td style={{ color: 'rgba(239,68,68,0.9)' }}>{formatCurrency(accumDepr)}</td>
                    <td style={{ fontWeight: 700, color: fullyDepreciated ? 'rgba(255,255,255,0.35)' : 'rgba(34,197,94,0.95)' }}>
                      {formatCurrency(nbv)}
                      {fullyDepreciated && <span style={{ fontSize: '0.72rem', marginLeft: 6, color: 'rgba(255,255,255,0.35)' }}>Fully depr.</span>}
                    </td>
                    <td>
                      <div className="admin-table-actions">
                        <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => { setViewAsset(a); setModal('view') }}><FileSearch size={17} /></button>
                        <button type="button" className="admin-icon-btn admin-btn-view" title="Edit" onClick={() => { setForm({ name: a.name, category: a.category, purchaseDate: a.purchaseDate, cost: a.cost, salvageValue: a.salvageValue || '', usefulLife: a.usefulLife, description: a.description || '' }); setEditId(a.id); setModal('edit') }}><Edit3 size={17} /></button>
                        <button type="button" className="admin-icon-btn admin-btn-reject" title="Delete" onClick={() => setDeleteId(a.id)}><Trash2 size={17} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* Add/Edit Modal */}
      {(modal === 'add' || modal === 'edit') && (
        <div className="admin-modal-backdrop" onClick={() => setModal(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="admin-modal-header">
              <h3>{modal === 'add' ? 'Add Fixed Asset' : 'Edit Fixed Asset'}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setModal(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Asset Name *</label><input className="admin-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Laptop, Cash Register, Delivery Van" /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Category</label>
                  <select className="admin-input" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="admin-modal-field">
                  <label>Purchase Date *</label>
                  <input type="date" className="admin-input" value={form.purchaseDate} onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))} />
                </div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Cost (₱) *</label><input type="number" className="admin-input" value={form.cost} onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))} min="0" step="0.01" placeholder="0.00" /></div>
                <div className="admin-modal-field"><label>Salvage Value (₱)</label><input type="number" className="admin-input" value={form.salvageValue} onChange={(e) => setForm((f) => ({ ...f, salvageValue: e.target.value }))} min="0" step="0.01" placeholder="0.00" /></div>
              </div>
              <div className="admin-modal-field"><label>Useful Life (years) *</label><input type="number" className="admin-input" value={form.usefulLife} onChange={(e) => setForm((f) => ({ ...f, usefulLife: e.target.value }))} min="1" step="1" placeholder="5" /></div>
              {form.cost && form.usefulLife && (
                <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 8, padding: '10px 14px', marginTop: 4, fontSize: '0.84rem', color: 'rgba(255,255,255,0.65)' }}>
                  Annual depreciation: <strong style={{ color: 'rgba(251,191,36,0.9)' }}>{formatCurrency(Math.max(0, (parseFloat(form.cost) || 0) - (parseFloat(form.salvageValue) || 0)) / Math.max(1, parseFloat(form.usefulLife) || 1))}</strong> / year (straight-line)
                </div>
              )}
              <div className="admin-modal-field"><label>Notes</label><textarea className="admin-input" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Optional notes..." style={{ resize: 'vertical' }} /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSave}><CheckCircle2 size={16} /> Save Asset</button>
            </div>
          </div>
        </div>
      )}

      {/* View Modal */}
      {modal === 'view' && viewAsset && (() => {
        const { annualDepr, accumDepr, nbv, depreciable } = computeDepreciation(viewAsset)
        const cost = parseFloat(viewAsset.cost) || 0
        const pctDepr = cost > 0 ? Math.min(100, Math.round((accumDepr / depreciable) * 100)) : 0
        return (
          <div className="admin-modal-backdrop" onClick={() => setModal(null)}>
            <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500 }}>
              <div className="admin-modal-header">
                <h3>{viewAsset.name}</h3>
                <button type="button" className="admin-modal-close" onClick={() => setModal(null)}><X size={20} /></button>
              </div>
              <div className="admin-modal-body">
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Category</label><div className="admin-modal-field-value">{viewAsset.category}</div></div>
                  <div className="admin-modal-field"><label>Purchase Date</label><div className="admin-modal-field-value">{viewAsset.purchaseDate}</div></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Original Cost</label><div className="admin-modal-field-value">{formatCurrency(cost)}</div></div>
                  <div className="admin-modal-field"><label>Salvage Value</label><div className="admin-modal-field-value">{formatCurrency(parseFloat(viewAsset.salvageValue) || 0)}</div></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Useful Life</label><div className="admin-modal-field-value">{viewAsset.usefulLife} years</div></div>
                  <div className="admin-modal-field"><label>Annual Depreciation</label><div className="admin-modal-field-value" style={{ color: 'rgba(251,191,36,0.9)' }}>{formatCurrency(annualDepr)}</div></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Accumulated Depreciation</label><div className="admin-modal-field-value" style={{ color: 'rgba(239,68,68,0.9)' }}>{formatCurrency(accumDepr)}</div></div>
                  <div className="admin-modal-field"><label>Net Book Value</label><div className="admin-modal-field-value" style={{ color: 'rgba(34,197,94,0.95)', fontWeight: 700 }}>{formatCurrency(nbv)}</div></div>
                </div>
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)', marginBottom: 4 }}>Depreciation Progress ({pctDepr}%)</div>
                  <div style={{ background: 'rgba(255,255,255,0.1)', borderRadius: 6, height: 8, overflow: 'hidden' }}>
                    <div style={{ width: `${pctDepr}%`, height: '100%', background: 'linear-gradient(90deg, rgba(239,68,68,0.7), rgba(239,68,68,0.5))', borderRadius: 6, transition: 'width 0.4s' }} />
                  </div>
                </div>
                {viewAsset.description && <div className="admin-modal-field" style={{ marginTop: 12 }}><label>Notes</label><div className="admin-modal-field-value">{viewAsset.description}</div></div>}
              </div>
              <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModal(null)}>Close</button></div>
            </div>
          </div>
        )
      })()}

      {/* Delete Confirm */}
      {deleteId && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setDeleteId(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3>Delete Asset</h3><button type="button" className="admin-modal-close" onClick={() => setDeleteId(null)}><X size={20} /></button></div>
            <p>Delete <strong>{assets.find((a) => a.id === deleteId)?.name}</strong>? This cannot be undone.</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-danger" onClick={() => { persist(assets.filter((a) => a.id !== deleteId)); setDeleteId(null); showToast('Asset deleted.') }}><Trash2 size={16} /> Delete</button>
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
