/* ============================================================
   FILE: SupplierReportModule.jsx
   PURPOSE: Supplier & purchasing report from actual store data -
            reliability, total spending, fulfillment rate, avg order.
   ============================================================ */

import React, { useState, useEffect, useCallback } from 'react'
import { Truck, DollarSign, ClipboardList, TrendingUp, Loader2 } from 'lucide-react'
import { TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function SupplierReportModule() {
  const { showError } = useManagerToast()
  const [supplierReport, setSupplierReport] = useState([])
  const [loading, setLoading] = useState(true)
  const tb = useTableToolbar(['All'])

  const fetchReport = useCallback(() => {
    setLoading(true)
    managerApi.getSupplierReport()
      .then((list) => setSupplierReport(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load supplier report.')
        setSupplierReport([])
      })
      .finally(() => setLoading(false))
  }, [showError])

  useEffect(() => { fetchReport() }, [fetchReport])

  useEffect(() => {
    const t = setInterval(fetchReport, 30000)
    return () => clearInterval(t)
  }, [fetchReport])

  const totalSupplierSpending = supplierReport.reduce((s, r) => s + (r.total_spending || 0), 0)
  const totalOrders = supplierReport.reduce((s, r) => s + (r.total_orders || 0), 0)

  const filtered = supplierReport.filter(s => {
    if (tb.searchTerm && !s.supplier_name.toLowerCase().includes(tb.searchTerm.toLowerCase())) return false
    return true
  })
  const pg = usePagination(filtered.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Supplier & Purchasing Report" subtitle="Evaluate supplier reliability, transaction history, and purchasing costs." />

      {/* Purchasing KPIs */}
      <div className="manager-stats-grid" style={{ marginBottom: 20 }}>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Active Suppliers</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8 }}>{loading ? '—' : supplierReport.filter(s => s.status).length}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--emerald"><Truck size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Total Purchasing</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, fontFamily: 'monospace', color: 'rgba(167,139,250,0.95)' }}>₱{loading ? '—' : totalSupplierSpending.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--purple"><DollarSign size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Total POs</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8 }}>{supplierReport.reduce((s, r) => s + r.total_orders, 0)}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--amber"><ClipboardList size={22} /></div>
          </div>
        </Card>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">Avg. Order Value</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8, fontFamily: 'monospace' }}>₱{loading ? '—' : (totalOrders > 0 ? Math.round(totalSupplierSpending / totalOrders) : 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--emerald"><TrendingUp size={22} /></div>
          </div>
        </Card>
      </div>

      <Card className="admin-table-card">
        <TableToolbar {...tb.toolbarProps} searchPlaceholder="Search suppliers..." />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Total Orders</th>
                <th>Fulfilled</th>
                <th>Fulfillment Rate</th>
                <th>Total Spending</th>
                <th>Avg. Order Value</th>
                <th>Last Order</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} className="admin-spin" /> Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="admin-table-empty">No supplier data found.</td></tr>
              ) : pg.slice(filtered).map((s) => (
                <tr key={s.supplier_id}>
                  <td className="admin-table-name">{s.supplier_name}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{s.total_orders}</td>
                  <td className="admin-table-cell">{s.received_orders}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600, color: s.fulfillment_rate >= 80 ? 'rgba(34,197,94,0.95)' : s.fulfillment_rate >= 50 ? 'rgba(251,191,36,0.95)' : 'rgba(239,68,68,0.95)' }}>{s.fulfillment_rate}%</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', color: 'rgba(167,139,250,0.95)' }}>₱{Number(s.total_spending || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(s.avg_order_value || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="admin-table-cell">{s.last_order_date != null && s.last_order_date !== '' ? s.last_order_date : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>
    </div>
  )
}
