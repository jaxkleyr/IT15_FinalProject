/* ============================================================
   FILE: StockOverviewModule.jsx
   PURPOSE: Inventory stock overview - current levels, min thresholds,
            suggested reorder quantities, expiry dates. Quick adjust
            stock, quick restock PO, view details. Status filter by
            Normal/Low/Critical.
   ============================================================ */
import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Package, CheckCircle2, AlertTriangle, FileSearch, ShoppingCart, Edit3, X, Save, Loader2 } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function StockOverviewModule() {
  const navigate = useNavigate()
  const { showError, showSuccess } = useManagerToast()
  const [inventoryRaw, setInventoryRaw] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [viewItem, setViewItem] = useState(null)
  const [adjustModal, setAdjustModal] = useState(null)
  const [adjustForm, setAdjustForm] = useState({ quantity_change: '', type: '', reason: '' })
  const [adjustDone, setAdjustDone] = useState([])
  const [restockDone, setRestockDone] = useState([])
  const [restockPOModal, setRestockPOModal] = useState(null)
  const [restockForm, setRestockForm] = useState({ supplier_name: '', quantity: '' })
  const [restockSubmitting, setRestockSubmitting] = useState(false)
  const tb = useTableToolbar(['All', 'Normal', 'Low', 'Critical'])

  useEffect(() => {
    managerApi.getInventory().then(setInventoryRaw).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to load inventory.')
    })
    managerApi.getSuppliers().then(setSuppliers).catch(() => setSuppliers([]))
  }, [showError])

  const inventoryData = inventoryRaw.map(i => {
    const numericMinLevel = typeof i.min_level === 'number' ? i.min_level : (parseInt(i.min_level, 10) || 0)
    const safeMinLevel = numericMinLevel > 0 ? numericMinLevel : 10
    const suggestedReorder = i.status === 'Critical'
      ? safeMinLevel * 3
      : i.status === 'Low'
        ? safeMinLevel * 2
        : safeMinLevel
    const suggestedAction = i.status === 'Critical' ? 'Restock Urgently' : i.status === 'Low' ? 'Reorder Soon' : 'Adequate'
    return {
      ...i,
      product_name: i.product_name ?? '—',
      current_stock: typeof i.current_stock === 'number' ? i.current_stock : (parseInt(i.current_stock, 10) || 0),
      min_level: safeMinLevel,
      expiry_date: i.expiry_date != null && i.expiry_date !== '' ? String(i.expiry_date).slice(0, 10) : '—',
      suggested_reorder: suggestedReorder,
      suggested_action: suggestedAction,
    }
  })

  const statusOrder = { Critical: 0, Low: 1, Normal: 2 }
  // Show all products always; filter only by search (and optional date range). Status filter is for stats/toolbar only.
  const filtered = inventoryData
    .filter(i => {
      if (tb.searchTerm && !(i.product_name || '').toLowerCase().includes(tb.searchTerm.toLowerCase())) return false
      if (i.expiry_date && i.expiry_date !== '—' && !tb.inRange(i.expiry_date)) return false
      return true
    })
    .sort((a, b) => (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3))
  const pg = usePagination(filtered.length)

  const criticalCount = inventoryData.filter(i => i.status === 'Critical').length
  const lowCount = inventoryData.filter(i => i.status === 'Low').length
  const normalCount = inventoryData.filter(i => i.status === 'Normal').length
  const totalItems = inventoryData.length

  const handleQuickAdjust = () => {
    const qty = Number(adjustForm.quantity_change)
    if (!adjustModal?.product_id || isNaN(qty)) return
    managerApi.createAdjustment({
      product_id: adjustModal.product_id,
      quantity_change: qty,
      type: adjustForm.type || 'Correction',
      reason: adjustForm.reason || '',
    }).then(() => {
      setAdjustDone([...adjustDone, adjustModal.product_id])
      setAdjustModal(null)
      setAdjustForm({ quantity_change: '', type: '', reason: '' })
      showSuccess('Stock adjusted. You can view it in Stock Adjustment.')
      managerApi.getInventory().then(setInventoryRaw).catch(() => {})
      navigate('/manager/inventory/adjustment')
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to save adjustment.')
    })
  }

  const handleQuickRestock = (item) => {
    setRestockPOModal(item)
    setRestockForm({ supplier_name: '', quantity: String(item.suggested_reorder > 0 ? item.suggested_reorder : item.min_level || 10) })
  }
  const confirmRestockPO = () => {
    if (!restockPOModal || !restockForm.supplier_name || !restockForm.quantity) {
      if (!restockForm.supplier_name) showError('Please select a supplier.')
      else if (!restockForm.quantity) showError('Please enter a quantity.')
      return
    }
    const supplier = suppliers.find(s => (s.supplier_name || '').trim() === (restockForm.supplier_name || '').trim())
    if (!supplier || !supplier.supplier_id) {
      showError('Selected supplier not found. Try refreshing the page.')
      return
    }
    const qty = Number(restockForm.quantity)
    if (!Number.isFinite(qty) || qty <= 0) {
      showError('Quantity must be a positive number.')
      return
    }
    setRestockSubmitting(true)
    managerApi.createPurchaseOrder({
      supplier_id: supplier.supplier_id,
      supplier_name: restockForm.supplier_name,
      items: [{ product: restockPOModal.product_name, quantity: String(qty), cost_price: '' }],
    }).then(() => {
      setRestockDone([...restockDone, restockPOModal.product_id])
      setRestockPOModal(null)
      showSuccess('Purchase order created. Opening Purchase Orders.')
      managerApi.getInventory().then(setInventoryRaw).catch(() => {})
      navigate('/manager/suppliers/purchase-orders')
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to create purchase order.')
    }).finally(() => setRestockSubmitting(false))
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Stock Overview" subtitle="Real-time stock quantities, movement history, and replenishment planning to prevent shortages." />
      <div className="manager-stats-grid" style={{ marginBottom: 20 }}>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Total Products</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8 }}>{totalItems}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--purple"><Package size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Normal Stock</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(34,197,94,0.95)' }}>{normalCount}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--emerald"><CheckCircle2 size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Low Stock</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(251,191,36,0.95)' }}>{lowCount}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--amber"><AlertTriangle size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Critical Stock</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(239,68,68,0.95)' }}>{criticalCount}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--red"><AlertTriangle size={22} /></div>
          </div>
        </Card>
      </div>
      <Card className="admin-table-card">
        <TableToolbar
          {...tb.toolbarProps}
          searchPlaceholder="Search products..."
          onExportPdf={async () => {
            const columns = ['Product Name', 'Current Stock', 'Minimum Level', 'Suggested Reorder Qty', 'Expiry Date', 'Stock Status', 'Suggested Action']
            const rows = filtered.map((item) => [
              String(item.product_name ?? '').slice(0, 50),
              String(item.current_stock ?? '—'),
              String(item.min_level ?? '—'),
              item.suggested_reorder > 0 ? `+${item.suggested_reorder}` : '—',
              String(item.expiry_date ?? '—'),
              String(item.status ?? ''),
              String(item.suggested_action ?? '—'),
            ])
            await exportTableToPdf({ title: 'Stock Overview', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} item(s)`, columns, rows, filename: 'manager-stock-overview.pdf' })
          }}
        />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Current Stock</th>
                <th>Minimum Level</th>
                <th>Suggested Reorder Qty</th>
                <th>Expiry Date</th>
                <th>Stock Status</th>
                <th>Suggested Action</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pg.slice(filtered).map((item) => (
                <tr key={item.product_id}>
                  <td className="admin-table-name">{item.product_name}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600, color: item.status === 'Critical' ? 'rgba(239,68,68,0.95)' : item.status === 'Low' ? 'rgba(251,191,36,0.95)' : 'rgba(255,255,255,0.85)' }}>{item.current_stock}</td>
                  <td className="admin-table-cell">{item.min_level}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600, fontFamily: 'monospace' }}>
                    {item.suggested_reorder > 0 ? (
                      <span style={{ color: 'rgba(167,139,250,0.95)' }}>+{item.suggested_reorder} units</span>
                    ) : (
                      <span style={{ color: 'rgba(255,255,255,0.35)' }}>—</span>
                    )}
                  </td>
                  <td className="admin-table-cell">{item.expiry_date || '—'}</td>
                  <td><ManagerBadge status={item.status} /></td>
                  <td>
                    <span style={{
                      fontSize: '0.78rem', fontWeight: 600, padding: '4px 10px', borderRadius: 6,
                      background: item.suggested_action === 'Restock Urgently' ? 'rgba(239,68,68,0.12)' : item.suggested_action === 'Reorder Soon' ? 'rgba(251,191,36,0.12)' : 'rgba(34,197,94,0.1)',
                      color: item.suggested_action === 'Restock Urgently' ? 'rgba(239,68,68,0.95)' : item.suggested_action === 'Reorder Soon' ? 'rgba(251,191,36,0.95)' : 'rgba(34,197,94,0.9)',
                    }}>
                      {item.suggested_action}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                      <div className="admin-table-actions" style={{ flexWrap: 'wrap' }}>
                        <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewItem(item)}><FileSearch size={18} /></button>
                        <button
                          type="button"
                          className="admin-icon-btn admin-btn-approve"
                          title="Quick Restock PO"
                          onClick={() => handleQuickRestock(item)}
                        >
                          <ShoppingCart size={18} />
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn admin-btn-edit"
                          title="Quick Adjust Stock"
                          onClick={() => setAdjustModal(item)}
                        >
                          <Edit3 size={18} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {(item.status === 'Low' || item.status === 'Critical') && restockDone.includes(item.product_id) && (
                          <span style={{ fontSize: '0.68rem', color: 'rgba(34,197,94,0.8)', fontWeight: 600 }}>PO Sent</span>
                        )}
                        {adjustDone.includes(item.product_id) && (
                          <span style={{ fontSize: '0.68rem', color: 'rgba(34,197,94,0.8)', fontWeight: 600 }}>Adjusted</span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>
      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '450px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Stock Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Product Name</label><p className="admin-modal-value">{viewItem.product_name}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Current Stock</label><p className="admin-modal-value" style={{ fontWeight: 700, fontSize: '1.1rem', color: viewItem.status === 'Critical' ? 'rgba(239,68,68,0.95)' : viewItem.status === 'Low' ? 'rgba(251,191,36,0.95)' : 'rgba(255,255,255,0.85)' }}>{viewItem.current_stock}</p></div>
                <div className="admin-modal-field"><label>Min Level</label><p className="admin-modal-value" style={{ fontWeight: 700 }}>{viewItem.min_level}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Status</label><p className="admin-modal-value"><ManagerBadge status={viewItem.status} /></p></div>
                <div className="admin-modal-field"><label>Expiry Date</label><p className="admin-modal-value">{viewItem.expiry_date}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Suggested Reorder</label><p className="admin-modal-value" style={{ fontWeight: 700, color: 'rgba(167,139,250,0.95)' }}>{viewItem.suggested_reorder > 0 ? `+${viewItem.suggested_reorder} units` : '—'}</p></div>
                <div className="admin-modal-field"><label>Action</label><p className="admin-modal-value">{viewItem.suggested_action}</p></div>
              </div>
            </div>
          </div>
        </div>
      )}
      {restockPOModal && (
        <div className="admin-modal-backdrop" onClick={() => setRestockPOModal(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Quick Restock — Create PO</h3>
              <button type="button" className="admin-modal-close" onClick={() => setRestockPOModal(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Product</label><p className="admin-modal-value">{restockPOModal.product_name}</p></div>
              <div className="admin-modal-field">
                <label>Supplier</label>
                <select className="admin-modal-select" value={restockForm.supplier_name} onChange={(e) => setRestockForm({ ...restockForm, supplier_name: e.target.value })}>
                  <option value="">Select Supplier</option>
                  {suppliers.map(s => <option key={s.supplier_id} value={s.supplier_name || ''}>{s.supplier_name || '—'}</option>)}
                </select>
                {suppliers.length === 0 && <p style={{ fontSize: '0.8rem', color: 'rgba(251,191,36,0.95)', marginTop: 6 }}>No suppliers yet. Add suppliers in Supplier Directory or ask Admin.</p>}
              </div>
              <div className="admin-modal-field">
                <label>Quantity</label>
                <input type="number" className="admin-input" value={restockForm.quantity} onChange={(e) => setRestockForm({ ...restockForm, quantity: e.target.value })} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setRestockPOModal(null)} disabled={restockSubmitting}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={confirmRestockPO} disabled={!restockForm.supplier_name || !restockForm.quantity || restockSubmitting}>
                {restockSubmitting ? <Loader2 size={16} className="spin" style={{ marginRight: 8 }} /> : <ShoppingCart size={16} />}
                {restockSubmitting ? 'Creating…' : 'Create PO'}
              </button>
            </div>
          </div>
        </div>
      )}
      {adjustModal && (
        <div className="admin-modal-backdrop" onClick={() => setAdjustModal(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Quick Stock Adjustment</h3>
              <button type="button" className="admin-modal-close" onClick={() => setAdjustModal(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Product</label><p className="admin-modal-value">{adjustModal.product_name} (Current: {adjustModal.current_stock})</p></div>
              <div className="admin-modal-field">
                <label>Quantity Change (use negative for decrease)</label>
                <input type="number" className="admin-input" value={adjustForm.quantity_change} onChange={(e) => setAdjustForm({ ...adjustForm, quantity_change: e.target.value })} />
              </div>
              <div className="admin-modal-field">
                <label>Adjustment Type</label>
                <select className="admin-modal-select" value={adjustForm.type} onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}>
                  <option value="">Select Type</option>
                  <option value="Correction">Correction</option>
                  <option value="Damage">Damage</option>
                  <option value="Expired">Expired</option>
                  <option value="Transfer">Transfer</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="admin-modal-field">
                <label>Reason</label>
                <input type="text" className="admin-input" placeholder="Describe reason for adjustment..." value={adjustForm.reason} onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAdjustModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleQuickAdjust} disabled={!adjustForm.quantity_change || !adjustForm.type}><Save size={16} /> Submit Adjustment</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
