/* ============================================================
   FILE: PurchaseOrderModule.jsx
   PURPOSE: Create purchase orders, restock low inventory (Quick Restock
            auto-fills from low-stock items), manage supplier selection.
            Can request new supplier from within PO flow. Receive/cancel
            POs. Toast for supplier request confirmation.
   ============================================================ */

import React, { useState, useEffect, useCallback } from 'react'
import { RefreshCcw, Plus, AlertTriangle, FileSearch, CheckCircle2, XCircle, X, Save, Send, Loader2, Package } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { activityLogger } from '../../../services/activityLogger'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import { ConfirmModal } from '../../../components/ConfirmModal'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function PurchaseOrderModule() {
  const { showError, showSuccess } = useManagerToast()
  const [purchaseOrders, setPurchaseOrders] = useState([])
  const [inventory, setInventory] = useState([])
  const [products, setProducts] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [viewPO, setViewPO] = useState(null)
  const [viewPOLoading, setViewPOLoading] = useState(false)
  const [viewPOItemsError, setViewPOItemsError] = useState(null)
  const [formData, setFormData] = useState({ supplier_name: '', items: [{ product: '', quantity: '', cost_price: '' }] })
  const [supplierRequestModal, setSupplierRequestModal] = useState(false)
  const [supplierRequestForm, setSupplierRequestForm] = useState({ supplier_name: '', contact_info: '', address: '', reason: '' })
  const [poToast, setPOToast] = useState(null)
  const [poToastExiting, setPOToastExiting] = useState(false)
  const [poConfirm, setPoConfirm] = useState(null) // { type: 'receive' | 'cancel', po }
  const tb = useTableToolbar(['All', 'Pending', 'Approved', 'Received', 'Cancelled'])

  const refetchLists = useCallback((from, to) => {
    managerApi.getPurchaseOrders(from || null, to || null).then(setPurchaseOrders).catch(() => {})
    managerApi.getInventory().then(setInventory).catch(() => {})
    managerApi.getProducts().then(setProducts).catch(() => {})
    managerApi.getSuppliers().then(setSuppliers).catch(() => {})
  }, [])

  useEffect(() => {
    refetchLists(tb.appliedFrom, tb.appliedTo)
  }, [refetchLists, tb.appliedFrom, tb.appliedTo])

  /* Show toast notification for supplier request submit */
  const showPOToast = (msg) => {
    setPOToast(msg); setPOToastExiting(false)
    setTimeout(() => setPOToastExiting(true), 4000)
    setTimeout(() => setPOToast(null), 4500)
  }

  const lowStockItems = inventory.filter(i => i.status === 'Low' || i.status === 'Critical')

  const statusSortOrder = { Pending: 0, Received: 1, Cancelled: 2 }
  const filtered = purchaseOrders
    .filter(po => {
      if (tb.searchTerm && !(
        (po.purchase_order_id || '').toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
        (po.supplier_name || '').toLowerCase().includes(tb.searchTerm.toLowerCase())
      )) return false
      if (tb.statusFilter !== 'All' && po.status !== tb.statusFilter) return false
      if (po.created_at && !tb.inRange(po.created_at)) return false
      return true
    })
    .sort((a, b) => (statusSortOrder[a.status] ?? 3) - (statusSortOrder[b.status] ?? 3) || (new Date(b.created_at) - new Date(a.created_at)))
  const pg = usePagination(filtered.length)

  /* Add empty line item to PO form */
  const addItem = () => {
    setFormData({ ...formData, items: [...formData.items, { product: '', quantity: '', cost_price: '' }] })
  }
  /* Update specific field of line item at index */
  const updateItem = (idx, field, value) => {
    const items = [...formData.items]
    items[idx] = { ...items[idx], [field]: value }
    setFormData({ ...formData, items })
  }
  /* Remove line item from PO form */
  const removeItem = (idx) => {
    setFormData({ ...formData, items: formData.items.filter((_, i) => i !== idx) })
  }
  /* Sum of (qty * cost) for all line items */
  const totalAmount = formData.items.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.cost_price) || 0), 0)

  /* Create new PO via API — stay on Purchase Orders & Restocking and refresh list */
  const handleSave = () => {
    const supplier = suppliers.find(s => (s.supplier_name || '').trim() === (formData.supplier_name || '').trim())
    if (!supplier || !supplier.supplier_id) {
      showError('Please select a supplier from the list.')
      return
    }
    const items = formData.items.filter((i) => i.product && Number(i.quantity) > 0).map((i) => ({ product: i.product, quantity: String(i.quantity), cost_price: i.cost_price || '' }))
    if (items.length === 0) {
      showError('Add at least one product with quantity greater than 0.')
      return
    }
    managerApi.createPurchaseOrder({
      supplier_id: supplier.supplier_id,
      supplier_name: (formData.supplier_name || '').trim(),
      items,
    }).then((created) => {
      setModalOpen(false)
      setFormData({ supplier_name: '', items: [{ product: '', quantity: '', cost_price: '' }] })
      const poId = created?.purchase_order_id ?? created?.id
      activityLogger.log({ action: 'CREATE_PO', entity: 'Purchase Order', details: `Created PO for ${(formData.supplier_name || '').trim()} — ${(formData.items?.length || 0)} item(s)`, category: 'Data Operation', level: 'audit', metadata: { entityId: poId } })
      showSuccess('Purchase order created. It appears in the table below.')
      // Optimistically add to table so manager sees it immediately
      if (created && created.purchase_order_id) {
        setPurchaseOrders((prev) => [
          {
            purchase_order_id: created.purchase_order_id,
            supplier_name: (formData.supplier_name || '').trim(),
            total_amount: totalAmount,
            status: 'Pending',
            created_at: new Date().toISOString(),
            items,
          },
          ...prev,
        ])
      }
      managerApi.getPurchaseOrders().then(setPurchaseOrders).catch(() => {})
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to create purchase order.')
    })
  }

  /* Mark PO as Received */
  const handleReceive = (poId) => {
    managerApi.receivePurchaseOrder(poId).then(() => {
      showSuccess('Purchase order marked as received.')
      managerApi.getPurchaseOrders().then(setPurchaseOrders).catch(() => {})
      managerApi.getInventory().then(setInventory).catch(() => {})
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to receive purchase order.')
    })
  }
  /* Mark PO as Cancelled */
  const handleCancel = (poId) => {
    managerApi.cancelPurchaseOrder(poId).then(() => {
      showSuccess('Purchase order cancelled.')
      managerApi.getPurchaseOrders().then(setPurchaseOrders).catch(() => {})
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to cancel purchase order.')
    })
  }

  /* Open Create PO modal with low-stock items pre-filled */
  const openRestockPO = () => {
    const restockItems = lowStockItems.map(item => {
      const product = products.find(p => p.product_name === item.product_name)
      const minLevel = item.min_level ?? 10
      const suggestedQty = item.status === 'Critical' ? minLevel * 3 : minLevel * 2
      return { product: item.product_name, quantity: String(suggestedQty), cost_price: product ? String(product.cost_price) : '' }
    })
    setFormData({ supplier_name: '', items: restockItems.length > 0 ? restockItems : [{ product: '', quantity: '', cost_price: '' }] })
    setModalOpen(true)
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Purchase Orders & Restocking"
        subtitle="Create POs and manage restocking. Orders are sent to Accounting for disbursement approval (financial approval). Connected to Accounting role."
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            {lowStockItems.length > 0 && (
              <button type="button" className="admin-btn admin-btn-secondary" onClick={openRestockPO} title="Auto-fill PO with low-stock items">
                <RefreshCcw size={16} /> Quick Restock ({lowStockItems.length})
              </button>
            )}
            <button type="button" className="admin-btn admin-btn-primary" onClick={() => { setFormData({ supplier_name: '', items: [{ product: '', quantity: '', cost_price: '' }] }); managerApi.getProducts().then(setProducts).catch(() => {}); managerApi.getSuppliers().then(setSuppliers).catch(() => {}); setModalOpen(true) }}>
              <Plus size={16} /> Create PO
            </button>
          </div>
        }
      />

      {/* Restock Alert Banner */}
      {lowStockItems.length > 0 && (
        <div style={{ padding: '12px 16px', borderRadius: 10, border: '1px solid rgba(251,191,36,0.2)', background: 'rgba(251,191,36,0.06)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={16} style={{ color: 'rgba(251,191,36,0.85)', flexShrink: 0 }} />
          <span style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.65)' }}>
            <strong style={{ color: 'rgba(251,191,36,0.95)' }}>{lowStockItems.length} products</strong> are below minimum stock levels. Use <strong>Quick Restock</strong> to auto-generate a purchase order with suggested quantities.
          </span>
        </div>
      )}

      <Card className="admin-table-card">
        <TableToolbar
        {...tb.toolbarProps}
        searchPlaceholder="Search purchase orders..."
        onExportPdf={async () => {
          const columns = ['PO Number', 'Supplier', 'Total Amount', 'Status', 'Created Date']
          const rows = filtered.map((po) => [
            String(po.purchase_order_id ?? ''),
            String(po.supplier_name ?? '').slice(0, 40),
            `₱${Number(po.total_amount ?? 0).toLocaleString()}`,
            String(po.status ?? ''),
            po.created_at ? new Date(po.created_at).toLocaleDateString() : '—',
          ])
          await exportTableToPdf({ title: 'Purchase Orders', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} PO(s)`, columns, rows, filename: 'manager-purchase-orders.pdf' })
        }}
      />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>PO Number</th>
                <th>Supplier</th>
                <th>Total Amount</th>
                <th>Status</th>
                <th>Created Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pg.slice(filtered).map((po) => (
                <tr key={po.purchase_order_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>{po.purchase_order_id}</td>
                  <td className="admin-table-name">{po.supplier_name}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(po.total_amount).toLocaleString()}</td>
                  <td><ManagerBadge status={po.status} /></td>
                  <td className="admin-table-cell">{new Date(po.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => {
                          setViewPO(po)
                          setViewPOLoading(true)
                          setViewPOItemsError(null)
                          managerApi.getPurchaseOrderById(po.purchase_order_id)
                            .then((full) => setViewPO(full))
                            .catch((err) => setViewPOItemsError(err instanceof Error ? err.message : 'Failed to load order items.'))
                            .finally(() => setViewPOLoading(false))
                        }}><FileSearch size={18} /></button>
                      <button
                        type="button"
                        className="admin-icon-btn admin-btn-approve"
                        title="Receive"
                        disabled={po.status === 'Received' || po.status === 'Cancelled'}
                        onClick={() => setPoConfirm({ type: 'receive', po })}
                      >
                        <CheckCircle2 size={18} />
                      </button>
                      <button
                        type="button"
                        className="admin-icon-btn admin-btn-reject"
                        title="Cancel"
                        disabled={po.status === 'Received' || po.status === 'Cancelled'}
                        onClick={() => setPoConfirm({ type: 'cancel', po })}
                      >
                        <XCircle size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>

      {/* Create PO Modal */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '620px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Create Purchase Order</h3>
              <button type="button" className="admin-modal-close" onClick={() => setModalOpen(false)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field">
                <label>Supplier</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select className="admin-modal-select" style={{ flex: 1 }} value={formData.supplier_name} onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}>
                    <option value="">Select Supplier</option>
                    {suppliers.map(s => <option key={s.supplier_id} value={s.supplier_name || ''}>{s.supplier_name || '—'}</option>)}
                  </select>
                  <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.75rem', padding: '6px 10px', whiteSpace: 'nowrap' }} onClick={() => setSupplierRequestModal(true)} title="Request a new supplier from Owner">
                    <Plus size={13} /> New
                  </button>
                </div>
                <p style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>Only active, owner-approved suppliers are shown. Need a new one? Click "New" to submit a request.</p>
              </div>
              <div className="admin-modal-field">
                <label>Order Items</label>
                {formData.items.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
                    <select className="admin-modal-select" style={{ flex: 2 }} value={item.product} onChange={(e) => {
                      const selectedName = e.target.value
                      const matched = products.find(p => p.product_name === selectedName)
                      const items = [...formData.items]
                      items[idx] = { ...items[idx], product: selectedName, cost_price: matched ? String(matched.cost_price ?? '') : items[idx].cost_price }
                      setFormData({ ...formData, items })
                    }}>
                      <option value="">Product</option>
                      {products.map(p => <option key={p.product_id} value={p.product_name}>{p.product_name} (Stock: {p.current_stock ?? 0})</option>)}
                    </select>
                    <input type="number" className="admin-input" style={{ flex: 1 }} placeholder="Qty" value={item.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} />
                    <input type="number" className="admin-input" style={{ flex: 1 }} placeholder="Cost (₱)" value={item.cost_price} onChange={(e) => updateItem(idx, 'cost_price', e.target.value)} />
                    {formData.items.length > 1 && (
                      <button type="button" className="admin-icon-btn admin-btn-reject" title="Remove" onClick={() => removeItem(idx)}><X size={16} /></button>
                    )}
                  </div>
                ))}
                <button type="button" className="admin-btn admin-btn-secondary" style={{ fontSize: '0.8rem', marginTop: 4 }} onClick={addItem}><Plus size={14} /> Add Item</button>
              </div>
              <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.7)' }}>Total Amount:</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'rgba(167,139,250,0.95)', fontFamily: 'monospace' }}>₱{totalAmount.toLocaleString()}</span>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleSave} disabled={!formData.supplier_name || formData.items.every(i => !i.product)}><Save size={16} /> Create PO</button>
            </div>
          </div>
        </div>
      )}

      {/* Request New Supplier (from PO flow) */}
      {supplierRequestModal && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1001 }} onClick={() => setSupplierRequestModal(false)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Request New Supplier</h3>
              <button type="button" className="admin-modal-close" onClick={() => setSupplierRequestModal(false)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.82rem', marginBottom: 12 }}>
                The Owner/Admin will review and approve this supplier before they become available for purchase orders.
              </p>
              <div className="admin-modal-field">
                <label>Supplier Name <span style={{ color: 'rgba(239,68,68,0.8)' }}>*</span></label>
                <input type="text" className="admin-input" placeholder="e.g. BeautyGoods Distributor" value={supplierRequestForm.supplier_name} onChange={(e) => setSupplierRequestForm({ ...supplierRequestForm, supplier_name: e.target.value })} />
              </div>
              <div className="admin-modal-field">
                <label>Contact Info <span style={{ color: 'rgba(239,68,68,0.8)' }}>*</span></label>
                <input type="text" className="admin-input" placeholder="e.g. sales@supplier.com / +63 912 345 6789" value={supplierRequestForm.contact_info} onChange={(e) => setSupplierRequestForm({ ...supplierRequestForm, contact_info: e.target.value })} />
              </div>
              <div className="admin-modal-field">
                <label>Address / Location</label>
                <input type="text" className="admin-input" placeholder="e.g. 123 Main St, Manila" value={supplierRequestForm.address} onChange={(e) => setSupplierRequestForm({ ...supplierRequestForm, address: e.target.value })} />
              </div>
              <div className="admin-modal-field">
                <label>Reason for Adding <span style={{ color: 'rgba(239,68,68,0.8)' }}>*</span></label>
                <textarea className="admin-input" rows={3} placeholder="Why do you need this supplier?" value={supplierRequestForm.reason} onChange={(e) => setSupplierRequestForm({ ...supplierRequestForm, reason: e.target.value })} style={{ resize: 'vertical', minHeight: 72 }} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setSupplierRequestModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={() => {
                managerApi.createSupplierRequest(supplierRequestForm).then(() => {
                  showPOToast(`Supplier request for "${supplierRequestForm.supplier_name}" submitted to owner for approval.`)
                  showSuccess('Supplier request submitted.')
                  setSupplierRequestModal(false)
                  setSupplierRequestForm({ supplier_name: '', contact_info: '', address: '', reason: '' })
                  managerApi.getSupplierRequests().then(() => {}).catch(() => { /* optional refresh */ })
                }).catch((err) => {
                  showError(err && err.message ? err.message : 'Failed to submit supplier request.')
                })
              }} disabled={!supplierRequestForm.supplier_name || !supplierRequestForm.contact_info || !supplierRequestForm.reason}>
                <Send size={16} /> Submit Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View PO Modal */}
      {viewPO && (
        <div className="admin-modal-backdrop" onClick={() => { setViewPO(null); setViewPOItemsError(null) }}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Purchase Order Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => { setViewPO(null); setViewPOItemsError(null) }}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>PO Number</label><p className="admin-modal-value" style={{ fontFamily: 'monospace' }}>{viewPO.purchase_order_id}</p></div>
              <div className="admin-modal-field"><label>Supplier</label><p className="admin-modal-value">{viewPO.supplier_name}</p></div>
              <div className="admin-modal-field"><label>Total Amount</label><p className="admin-modal-value" style={{ fontWeight: 700, fontSize: '1.1rem' }}>₱{Number(viewPO.total_amount).toLocaleString()}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Status</label><p className="admin-modal-value"><ManagerBadge status={viewPO.status} /></p></div>
                <div className="admin-modal-field"><label>Created</label><p className="admin-modal-value">{new Date(viewPO.created_at).toLocaleString()}</p></div>
              </div>
              <div className="admin-modal-field">
                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Package size={14} /> Order Items
                  {viewPO.items_count != null && <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', fontWeight: 400 }}>({viewPO.items_count} {viewPO.items_count === 1 ? 'item' : 'items'})</span>}
                </label>
                {viewPOLoading ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0', color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem' }}>
                    <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Loading items…
                  </div>
                ) : viewPOItemsError ? (
                  <p style={{ fontSize: '0.82rem', color: 'rgba(239,68,68,0.7)', marginTop: 6 }}>Could not load items: {viewPOItemsError}</p>
                ) : viewPO.items && viewPO.items.length > 0 ? (
                  <div style={{ marginTop: 8, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                      <thead>
                        <tr style={{ background: 'rgba(255,255,255,0.04)' }}>
                          <th style={{ padding: '7px 12px', textAlign: 'left', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>#</th>
                          <th style={{ padding: '7px 12px', textAlign: 'left', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Product</th>
                          <th style={{ padding: '7px 12px', textAlign: 'right', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Qty</th>
                          <th style={{ padding: '7px 12px', textAlign: 'right', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Unit Cost</th>
                          <th style={{ padding: '7px 12px', textAlign: 'right', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Line Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewPO.items.map((item, idx) => (
                          <tr key={idx} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                            <td style={{ padding: '8px 12px', color: 'rgba(255,255,255,0.35)' }}>{idx + 1}</td>
                            <td style={{ padding: '8px 12px', color: 'rgba(255,255,255,0.9)', fontWeight: 500 }}>{item.product}</td>
                            <td style={{ padding: '8px 12px', textAlign: 'right', color: 'rgba(255,255,255,0.75)', fontFamily: 'monospace' }}>{item.qty ?? item.quantity}</td>
                            <td style={{ padding: '8px 12px', textAlign: 'right', color: 'rgba(255,255,255,0.75)', fontFamily: 'monospace' }}>₱{Number(item.unitCost ?? item.cost ?? item.cost_price ?? 0).toLocaleString()}</td>
                            <td style={{ padding: '8px 12px', textAlign: 'right', color: 'rgba(167,139,250,0.9)', fontFamily: 'monospace', fontWeight: 600 }}>₱{Number(item.lineTotal ?? ((item.qty ?? item.quantity) * (item.unitCost ?? item.cost ?? item.cost_price ?? 0))).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.35)', marginTop: 6 }}>No items found.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {poToast && (
        <div className={`admin-toast ${poToastExiting ? 'admin-toast--exiting' : ''}`}>
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {poToast}</div>
        </div>
      )}
      {poConfirm && (
        <ConfirmModal
          open
          onClose={() => setPoConfirm(null)}
          onConfirm={() => {
            if (!poConfirm) return
            const id = poConfirm.po.purchase_order_id
            if (poConfirm.type === 'receive') {
              handleReceive(id)
            } else {
              handleCancel(id)
            }
            setPoConfirm(null)
          }}
          title={poConfirm.type === 'receive' ? 'Mark PO as Received' : 'Cancel Purchase Order'}
          message={
            poConfirm.type === 'receive'
              ? `Are you sure you want to mark PO #${poConfirm.po.purchase_order_id} as Received? This will update stock levels and let Accounting see it as received.`
              : `Are you sure you want to cancel PO #${poConfirm.po.purchase_order_id}? It will move out of Pending and Accounting will see it as Cancelled.`
          }
          confirmLabel={poConfirm.type === 'receive' ? 'Yes, mark as Received' : 'Yes, cancel PO'}
          cancelLabel="No, go back"
          variant={poConfirm.type === 'cancel' ? 'danger' : 'primary'}
        />
      )}
    </div>
  )
}
