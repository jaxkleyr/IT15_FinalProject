/* ============================================================
   FILE: InventoryMovementReportModule.jsx
   PURPOSE: Inventory movement report manager module component.
   ============================================================ */
import React, { useState, useEffect, useCallback } from 'react'
import { Loader2 } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

/* ----------------------------------------------------------
   COMPONENT: InventoryMovementReportModule
   PURPOSE: Report of stock in, stock out, and adjustment movements.
            Filter by movement type (IN, OUT, ADJUSTMENT), search,
            date range.
   ---------------------------------------------------------- */
export function InventoryMovementReportModule() {
  const { showError } = useManagerToast()
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const tb = useTableToolbar(['All', 'IN', 'OUT', 'ADJUSTMENT'])

  const fetchMovements = useCallback(() => {
    setLoading(true)
    managerApi.getInventoryMovements()
      .then((list) => setMovements(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load inventory movements.')
      })
      .finally(() => setLoading(false))
  }, [showError])

  useEffect(() => { fetchMovements() }, [fetchMovements])

  useEffect(() => {
    const t = setInterval(fetchMovements, 30000)
    return () => clearInterval(t)
  }, [fetchMovements])

  const filtered = (movements || []).filter(m => {
    if (tb.searchTerm && !(m.product_name || '').toLowerCase().includes(tb.searchTerm.toLowerCase())) return false
    if (tb.statusFilter !== 'All' && m.movement_type !== tb.statusFilter) return false
    if (m.created_at && !tb.inRange(m.created_at)) return false
    return true
  })
  const pg = usePagination(filtered.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Inventory Movement Report" subtitle="Track all stock in, stock out, and adjustment movements." />

      <Card className="admin-table-card">
        <TableToolbar {...tb.toolbarProps} searchPlaceholder="Search movements..." />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Movement Type</th>
                <th>Quantity</th>
                <th>Reference</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} className="admin-spin" /> Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="admin-table-empty">No inventory movements found.</td></tr>
              ) : pg.slice(filtered).map((m) => (
                <tr key={m.movement_id}>
                  <td className="admin-table-name">{m.product_name}</td>
                  <td><ManagerBadge status={m.movement_type} /></td>
                  <td className="admin-table-cell" style={{ color: m.quantity_change > 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)', fontWeight: 600 }}>
                    {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                  </td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>{m.reference}</td>
                  <td className="admin-table-cell">{new Date(m.created_at).toLocaleString()}</td>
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

