/* ----------------------------------------------------------
   COMPONENT: PurchaseOrderReportModule
   PURPOSE: Full purchase order history from actual store data -
            PO number, supplier, amount, status, date.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import { Loader2 } from 'lucide-react'
import '../../admin/admin-ui.css'

export function PurchaseOrderReportModule() {
  const { showError } = useManagerToast()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const tb = useTableToolbar(['All', 'Pending', 'Approved', 'Received', 'Cancelled'])

  const fetchOrders = useCallback(() => {
    setLoading(true)
    managerApi.getPurchaseOrders()
      .then((list) => setOrders(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load purchase orders.')
        setOrders([])
      })
      .finally(() => setLoading(false))
  }, [showError])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  useEffect(() => {
    const t = setInterval(fetchOrders, 30000)
    return () => clearInterval(t)
  }, [fetchOrders])

  const filtered = (orders || []).filter(po => {
    if (tb.searchTerm && !(
      (po.purchase_order_id || '').toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
      (po.supplier_name || '').toLowerCase().includes(tb.searchTerm.toLowerCase())
    )) return false
    if (tb.statusFilter !== 'All' && po.status !== tb.statusFilter) return false
    if (po.created_at && !tb.inRange(po.created_at)) return false
    return true
  })
  const pg = usePagination(filtered.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Purchase Order Report" subtitle="Full history of all purchase orders." />

      <Card className="admin-table-card">
        <TableToolbar
        {...tb.toolbarProps}
        searchPlaceholder="Search purchase orders..."
        onExportPdf={async () => {
          const columns = ['PO Number', 'Supplier', 'Amount', 'Status', 'Date Received']
          const rows = filtered.map((po) => [
            String(po.purchase_order_id ?? ''),
            String(po.supplier_name ?? '').slice(0, 40),
            `₱${Number(po.total_amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
            String(po.status ?? ''),
            po.status === 'Received' && po.created_at ? new Date(po.created_at).toLocaleDateString() : '—',
          ])
          await exportTableToPdf({ title: 'Purchase Order Report', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} PO(s)`, columns, rows, filename: 'manager-po-report.pdf' })
        }}
      />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>PO Number</th>
                <th>Supplier</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date Received</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} className="admin-spin" /> Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="admin-table-empty">No purchase orders found.</td></tr>
              ) : pg.slice(filtered).map((po) => (
                <tr key={po.purchase_order_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>{po.purchase_order_id}</td>
                  <td className="admin-table-name">{po.supplier_name}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(po.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td><ManagerBadge status={po.status} /></td>
                  <td className="admin-table-cell">{po.status === 'Received' && po.created_at ? new Date(po.created_at).toLocaleDateString() : '—'}</td>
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
