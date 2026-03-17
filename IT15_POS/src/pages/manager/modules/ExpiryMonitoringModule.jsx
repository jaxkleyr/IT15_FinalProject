/* ============================================================
   FILE: ExpiryMonitoringModule.jsx
   PURPOSE: Monitor products nearing or past expiry. Days left, estimated loss, suggested action.
   Actions: View, Request Discount (price request), Record disposal (adjust stock).
   ============================================================ */

import React, { useState, useEffect } from 'react'
import { XCircle, AlertTriangle, Calendar, DollarSign, FileSearch, Percent, Package, X } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function ExpiryMonitoringModule() {
  const { showError, showSuccess } = useManagerToast()
  const [expiryRaw, setExpiryRaw] = useState([])
  const [discountRequests, setDiscountRequests] = useState([])
  const [viewItem, setViewItem] = useState(null)
  const [priceRequestItem, setPriceRequestItem] = useState(null)
  const [adjustItem, setAdjustItem] = useState(null)
  const [adjustForm, setAdjustForm] = useState({ quantity_change: '', reason: '' })
  const tb = useTableToolbar(['All', '30days', '7days', 'expired'])

  const fetchExpiryAndDiscount = () => {
    managerApi.getExpiry().then((d) => setExpiryRaw(Array.isArray(d) ? d : [])).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to load expiry data.')
    })
    managerApi.getDiscountRequests().then((list) => setDiscountRequests(Array.isArray(list) ? list : [])).catch(() => setDiscountRequests([]))
  }

  useEffect(() => {
    fetchExpiryAndDiscount()
  }, [showError])

  const rows = (expiryRaw || []).map(e => {
    const costPrice = e.cost_price ?? (e.estimated_loss != null ? 0 : 300)
    const estimated = e.estimated_loss != null ? e.estimated_loss : (e.stock_remaining ?? 0) * costPrice
    return { ...e, cost_price: costPrice, estimated_loss: estimated }
  })
  const totalEstimatedLoss = rows.reduce((sum, w) => sum + (w.estimated_loss || 0), 0)
  // Show all products in the list; allow narrowing only by search term and optional date range.
  const filtered = rows.filter(item => {
    if (tb.searchTerm && !item.product_name.toLowerCase().includes(tb.searchTerm.toLowerCase())) return false
    if (item.expiry_date && !tb.inRange(item.expiry_date)) return false
    return true
  })
  const pgFiltered = usePagination(filtered.length)
  const pgRequests = usePagination(discountRequests.length)
  const expiringCount = rows.filter(r => r.days_left <= 7 && r.days_left > 0).length
  const expiredCount = rows.filter(r => r.days_left <= 0).length

  const handleRequestDiscount = (item) => {
    const currentPrice = Number(item.selling_price) || Number(item.cost_price) || 300
    const suggestedPrice = item.days_left <= 7 ? Math.round(currentPrice * 0.85) : Math.round(currentPrice * 0.9)
    managerApi.createDiscountRequest({
      product_name: item.product_name,
      current_price: currentPrice,
      requested_price: suggestedPrice,
      reason: item.days_left <= 0 ? 'Expired – dispose' : `Expiring in ${item.days_left} days – recommend discount (Expiry Monitoring)`,
      source: 'Expiry Monitoring',
    }).then(() => {
      setPriceRequestItem(null)
      showSuccess('Discount request submitted. It appears in the table below and in Owner → Permission & Approval → Discount Request.')
      fetchExpiryAndDiscount()
    }).catch((err) => {
      setPriceRequestItem(null)
      showError(err && err.message ? err.message : 'Failed to submit request.')
    })
  }

  const handleRecordDisposal = () => {
    if (!adjustItem || adjustForm.quantity_change === '' || adjustForm.quantity_change == null) return
    const qty = parseInt(adjustForm.quantity_change, 10)
    if (isNaN(qty) || qty >= 0) {
      showError('Quantity must be a negative number (e.g. -5) to record disposal.')
      return
    }
    const productId = adjustItem.product_id
    if (!productId) {
      showError('Product not found. Try refreshing the list.')
      return
    }
    managerApi.createAdjustment({
      product_id: productId,
      quantity_change: qty,
      type: 'Expired',
      reason: adjustForm.reason || 'Disposed – expiry',
    }).then(() => {
      setAdjustItem(null)
      setAdjustForm({ quantity_change: '', reason: '' })
      managerApi.getExpiry().then(setExpiryRaw).catch(() => {})
      showSuccess('Disposal recorded. Values will update based on latest data.')
    }).catch((err) => {
      showError(err && err.message ? err.message : 'Failed to record disposal.')
    })
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Expiry Monitoring" subtitle="Monitor products nearing or past expiry. Request discount for clearance; discount requests go to Admin/Owner for approval. Connected to Admin role." />
      <div className="manager-stats-grid" style={{ marginBottom: 20 }}>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Products Tracked</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8 }}>{rows.length}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--purple"><Calendar size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Expiring Within 7 Days</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(251,191,36,0.95)' }}>{expiringCount}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--amber"><AlertTriangle size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Already Expired</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(239,68,68,0.95)' }}>{expiredCount}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--red"><XCircle size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Estimated Total Loss</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, color: 'rgba(239,68,68,0.95)' }}>₱{totalEstimatedLoss.toLocaleString()}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--amber"><DollarSign size={22} /></div>
          </div>
        </Card>
      </div>
      <Card className="admin-table-card">
        <TableToolbar
        {...tb.toolbarProps}
        searchPlaceholder="Search products..."
        onExportPdf={async () => {
          const columns = ['Product', 'Expiry Date', 'Days Left', 'Stock Remaining', 'Cost Price', 'Estimated Loss', 'Suggested Action']
          const rows = filtered.map((item) => [
            String(item.product_name ?? '').slice(0, 40),
            String(item.expiry_date ?? '—'),
            item.days_left <= 0 ? 'Expired' : `${item.days_left} Days`,
            String(item.stock_remaining ?? '—'),
            `₱${Number(item.cost_price ?? 0).toLocaleString()}`,
            `₱${Number(item.estimated_loss ?? 0).toLocaleString()}`,
            String(item.suggested_action ?? '—'),
          ])
          await exportTableToPdf({ title: 'Expiry Monitoring', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} item(s)`, columns, rows, filename: 'manager-expiry-monitoring.pdf' })
        }}
      />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Expiry Date</th>
                <th>Days Left</th>
                <th>Stock Remaining</th>
                <th>Cost Price</th>
                <th>Estimated Loss</th>
                <th>Suggested Action</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pgFiltered.slice(filtered).map((item, i) => (
                <tr key={item.product_id || i}>
                  <td className="admin-table-name">{item.product_name}</td>
                  <td className="admin-table-cell">{item.expiry_date}</td>
                  <td className="admin-table-cell" style={{ color: item.days_left <= 0 ? 'rgba(239,68,68,0.95)' : item.days_left <= 7 ? 'rgba(251,191,36,0.95)' : 'rgba(255,255,255,0.8)', fontWeight: 600 }}>
                    {item.days_left <= 0 ? 'Expired' : `${item.days_left} Days`}
                  </td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{item.stock_remaining}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(item.cost_price).toLocaleString()}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 700, color: 'rgba(239,68,68,0.95)' }}>₱{Number(item.estimated_loss).toLocaleString()}</td>
                  <td><ManagerBadge status={item.suggested_action} label={item.suggested_action} /></td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                      <div className="admin-table-actions" style={{ flexWrap: 'wrap' }}>
                        <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewItem(item)}><FileSearch size={18} /></button>
                        <button type="button" className="admin-icon-btn admin-btn-edit" title="Request Discount" onClick={() => setPriceRequestItem(item)}><Percent size={18} /></button>
                        <button type="button" className="admin-icon-btn admin-btn-reject" title="Record Disposal" onClick={() => {
                          setAdjustItem(item)
                          setAdjustForm({ quantity_change: item.stock_remaining ? String(-item.stock_remaining) : '-1', reason: 'Expired / disposed' })
                        }}><Package size={18} /></button>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pgFiltered.page} totalPages={pgFiltered.totalPages} setPage={pgFiltered.setPage} onPrev={pgFiltered.goPrev} onNext={pgFiltered.goNext} />
      </Card>

      {discountRequests.length > 0 && (
        <Card className="admin-table-card" style={{ marginTop: 20 }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Submitted Discount Requests</h3>
            <p style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)', margin: '4px 0 0' }}>Pending requests appear at the top. Updates when owner approves or rejects.</p>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Product</th>
                  <th>Current → Requested Price</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {pgRequests.slice(discountRequests).map((r) => (
                  <tr key={r.request_id}>
                    <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>{r.request_id}</td>
                    <td className="admin-table-name">{r.product_name || '—'}</td>
                    <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(r.current_price).toLocaleString()} → ₱{Number(r.requested_price).toLocaleString()}</td>
                    <td className="admin-table-cell" style={{ fontSize: '0.8rem', maxWidth: 200 }}>{r.reason || '—'}</td>
                    <td><ManagerBadge status={r.status} /></td>
                    <td className="admin-table-cell">{r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar page={pgRequests.page} totalPages={pgRequests.totalPages} setPage={pgRequests.setPage} onPrev={pgRequests.goPrev} onNext={pgRequests.goNext} />
        </Card>
      )}

      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Expiry Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Product</label><p className="admin-modal-value">{viewItem.product_name}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Expiry Date</label><p className="admin-modal-value">{viewItem.expiry_date}</p></div>
                <div className="admin-modal-field"><label>Days Left</label><p className="admin-modal-value">{viewItem.days_left <= 0 ? 'Expired' : viewItem.days_left}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Stock</label><p className="admin-modal-value">{viewItem.stock_remaining}</p></div>
                <div className="admin-modal-field"><label>Estimated Loss</label><p className="admin-modal-value" style={{ color: 'rgba(239,68,68,0.95)', fontWeight: 700 }}>₱{Number(viewItem.estimated_loss).toLocaleString()}</p></div>
              </div>
              <div className="admin-modal-field"><label>Suggested Action</label><p className="admin-modal-value"><ManagerBadge status={viewItem.suggested_action} label={viewItem.suggested_action} /></p></div>
            </div>
          </div>
        </div>
      )}

      {priceRequestItem && (
        <div className="admin-modal-backdrop" onClick={() => setPriceRequestItem(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Request Price Discount</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPriceRequestItem(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <p className="admin-modal-value">{priceRequestItem.product_name}</p>
              <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.6)', marginTop: 8 }}>Submit a price change request to admin for this expiring product.</p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPriceRequestItem(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => handleRequestDiscount(priceRequestItem)}><Percent size={16} /> Submit Request</button>
            </div>
          </div>
        </div>
      )}

      {adjustItem && (
        <div className="admin-modal-backdrop" onClick={() => setAdjustItem(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Record Disposal (Expired)</h3>
              <button type="button" className="admin-modal-close" onClick={() => setAdjustItem(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Product</label><p className="admin-modal-value">{adjustItem.product_name}</p></div>
              <div className="admin-modal-field">
                <label>Quantity (negative = decrease)</label>
                <input type="number" className="admin-input" value={adjustForm.quantity_change} onChange={(e) => setAdjustForm({ ...adjustForm, quantity_change: e.target.value })} />
              </div>
              <div className="admin-modal-field">
                <label>Reason</label>
                <input type="text" className="admin-input" placeholder="e.g. Expired, disposed" value={adjustForm.reason} onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAdjustItem(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleRecordDisposal} disabled={!adjustForm.quantity_change || parseInt(adjustForm.quantity_change, 10) >= 0}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
