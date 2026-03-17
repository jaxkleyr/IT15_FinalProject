/* ============================================================
   FILE: StockAdjustmentModule.jsx
   PURPOSE: Record and view stock adjustments (damage, correction, expired).
   ============================================================ */
import React, { useState, useEffect } from 'react'
import { Plus, X, Save } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { activityLogger } from '../../../services/activityLogger'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function StockAdjustmentModule() {
  const { showError, showSuccess } = useManagerToast()
  const [adjustments, setAdjustments] = useState([])
  const [inventory, setInventory] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ product_name: '', product_id: null, current_stock: '', quantity_change: '', type: 'Correction', reason: '' })
  const tb = useTableToolbar(['All', 'Damage', 'Correction', 'Expired'])

  useEffect(() => {
    managerApi.getAdjustments()
      .then((list) => setAdjustments(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load adjustments.')
        setAdjustments([])
      })
    managerApi.getInventory()
      .then((list) => setInventory(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load inventory.')
        setInventory([])
      })
  }, [showError])

  const filtered = adjustments.filter(adj => {
    if (tb.searchTerm && !adj.product_name.toLowerCase().includes(tb.searchTerm.toLowerCase())) return false
    if (tb.statusFilter !== 'All' && adj.type !== tb.statusFilter) return false
    if (adj.created_at && !tb.inRange(adj.created_at.slice(0, 10))) return false
    return true
  })
  const pg = usePagination(filtered.length)

  const openAdd = () => {
    setForm({ product_name: '', product_id: null, current_stock: '', quantity_change: '', type: 'Correction', reason: '' })
    setModalOpen(true)
  }
  const onProductSelect = (item) => {
    setForm(f => ({ ...f, product_name: item.product_name, product_id: item.product_id, current_stock: String(item.current_stock) }))
  }
  const handleSave = () => {
    const qty = parseInt(form.quantity_change, 10)
    if (!form.product_id || isNaN(qty)) return
    managerApi.createAdjustment({
      product_id: form.product_id,
      quantity_change: qty,
      type: form.type,
      reason: form.reason || '—',
    }).then(() => {
      setModalOpen(false)
      activityLogger.log({ action: 'CREATE_ADJUSTMENT', entity: 'Inventory', details: `Stock adjustment: ${form.type} — ${form.product_name} qty ${form.quantity_change}`, category: 'Data Operation', level: 'audit', metadata: { product_id: form.product_id } })
      showSuccess('Adjustment saved.')
      managerApi.getAdjustments().then(setAdjustments).catch(() => {})
      managerApi.getInventory().then(setInventory).catch(() => {})
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to save adjustment.')
    })
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Stock Adjustment"
        subtitle="Record and view stock adjustments (damage, correction, expired removal)."
        actions={
          <button type="button" className="admin-btn admin-btn-primary" onClick={openAdd}>
            <Plus size={18} /> New Adjustment
          </button>
        }
      />
      <Card className="admin-table-card">
        <TableToolbar
        {...tb.toolbarProps}
        searchPlaceholder="Search by product..."
        onExportPdf={async () => {
          const columns = ['Adjustment ID', 'Product', 'Current Stock', 'Change', 'Type', 'Reason', 'By', 'Date']
          const rows = filtered.map((adj) => [
            String(adj.adjustment_id ?? adj.inventory_movement_id ?? ''),
            String(adj.product_name ?? '').slice(0, 40),
            String(adj.current_stock ?? '—'),
            `${adj.quantity_change >= 0 ? '+' : ''}${adj.quantity_change ?? 0}`,
            String(adj.type ?? ''),
            String(adj.reason ?? '—').slice(0, 40),
            String(adj.adjusted_by ?? '—').slice(0, 30),
            adj.created_at ? new Date(adj.created_at).toLocaleString() : '—',
          ])
          await exportTableToPdf({ title: 'Stock Adjustments', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} adjustment(s)`, columns, rows, filename: 'manager-stock-adjustments.pdf' })
        }}
      />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Adjustment ID</th>
                <th>Product</th>
                <th>Current Stock</th>
                <th>Change</th>
                <th>Type</th>
                <th>Reason</th>
                <th>By</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="admin-table-empty">No adjustments found.</td></tr>
              ) : pg.slice(filtered).map((adj) => (
                <tr key={adj.adjustment_id || adj.inventory_movement_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 600 }}>{adj.adjustment_id}</td>
                  <td className="admin-table-name">{adj.product_name}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{adj.current_stock}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', color: adj.quantity_change >= 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>
                    {adj.quantity_change >= 0 ? '+' : ''}{adj.quantity_change}
                  </td>
                  <td><ManagerBadge status={adj.type} /></td>
                  <td className="admin-table-cell">{adj.reason}</td>
                  <td className="admin-table-cell">{adj.adjusted_by}</td>
                  <td className="admin-table-cell">{adj.created_at ? new Date(adj.created_at).toLocaleString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>

      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">New Stock Adjustment</h3>
              <button type="button" className="admin-modal-close" onClick={() => setModalOpen(false)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field">
                <label>Product</label>
                <select
                  className="admin-input"
                  value={form.product_id ?? ''}
                  onChange={(e) => {
                    const id = e.target.value ? Number(e.target.value) : null
                    const item = inventory.find(i => i.product_id === id)
                    if (item) onProductSelect(item)
                  }}
                >
                  <option value="">Select product</option>
                  {inventory.map(i => (
                    <option key={i.product_id} value={i.product_id}>{i.product_name} (stock: {i.current_stock})</option>
                  ))}
                </select>
              </div>
              <div className="admin-modal-field">
                <label>Quantity change (+ or -)</label>
                <input
                  type="number"
                  className="admin-input"
                  placeholder="e.g. -2 or +10"
                  value={form.quantity_change}
                  onChange={e => setForm(f => ({ ...f, quantity_change: e.target.value }))}
                />
              </div>
              <div className="admin-modal-field">
                <label>Type</label>
                <select className="admin-input" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                  <option value="Damage">Damage</option>
                  <option value="Correction">Correction</option>
                  <option value="Expired">Expired</option>
                </select>
              </div>
              <div className="admin-modal-field">
                <label>Reason</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Brief reason"
                  value={form.reason}
                  onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSave} disabled={!form.product_id || !form.quantity_change}><Save size={16} /> Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
