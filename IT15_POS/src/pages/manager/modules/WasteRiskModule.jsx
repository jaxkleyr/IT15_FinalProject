/* ============================================================
   FILE: WasteRiskModule.jsx
   PURPOSE: Waste-risk analytics manager module.
   ============================================================ */
import React, { useState, useEffect, useCallback } from 'react'
import { AlertTriangle, DollarSign } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

/* ----------------------------------------------------------
   COMPONENT: WasteRiskModule
   PURPOSE: Waste-risk analytics - products at risk of expiry,
            estimated loss, demand comparison. Powered by Inventory
            & Demand Analytics API.
   ---------------------------------------------------------- */
export function WasteRiskModule() {
  const { showError } = useManagerToast()
  const [wasteRiskRaw, setWasteRiskRaw] = useState([])
  const [loading, setLoading] = useState(true)
  // Toolbar for searching and date filtering within the report
  const tb = useTableToolbar(['All'])

  const fetchWaste = useCallback(() => {
    setLoading(true)
    managerApi.getWasteRisk(tb.appliedFrom || null, tb.appliedTo || null)
      .then((data) => { setWasteRiskRaw(Array.isArray(data) ? data : []) })
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load waste-risk data.')
        setWasteRiskRaw([])
      })
      .finally(() => setLoading(false))
  }, [showError, tb.appliedFrom, tb.appliedTo])

  useEffect(() => { fetchWaste() }, [fetchWaste])

  useEffect(() => {
    const t = setInterval(fetchWaste, 30000)
    return () => clearInterval(t)
  }, [fetchWaste])
  const wasteRisk = Array.isArray(wasteRiskRaw) ? wasteRiskRaw : []
  // Total potential cost of all at-risk inventory
  const totalEstimatedLoss = wasteRisk.reduce((sum, w) => sum + w.estimated_loss, 0)

  const filtered = wasteRisk.filter(item => {
    if (tb.searchTerm && !item.product_name.toLowerCase().includes(tb.searchTerm.toLowerCase())) return false
    if (item.expiry_date && !tb.inRange(item.expiry_date)) return false
    return true
  })
  const pg = usePagination(filtered.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Waste-Risk Analytics" subtitle="Waste Prediction algorithm from Products (ExpiryDate, CurrentStock, CostPrice). Estimated loss = stock × cost for items expiring within 90 days. Feeds Expiry Monitoring and dynamic pricing suggestions." />

      <div className="manager-stats-grid" style={{ marginBottom: 20 }}>
        <Card className="manager-stat-card" hover>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="admin-stat-label">At-Risk Products</p>
              <h3 className="admin-stat-value" style={{ marginTop: 8 }}>{wasteRisk.length}</h3>
            </div>
            <div className="manager-stat-icon manager-stat-icon--red"><AlertTriangle size={22} /></div>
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
        <TableToolbar {...tb.toolbarProps} searchPlaceholder="Search products..." />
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
              </tr>
            </thead>
            <tbody>
              {pg.slice(filtered).map((item, i) => (
                <tr key={i}>
                  <td className="admin-table-name">{item.product_name}</td>
                  <td className="admin-table-cell">{item.expiry_date}</td>
                  <td className="admin-table-cell" style={{ color: item.days_left <= 0 ? 'rgba(239,68,68,0.95)' : item.days_left <= 7 ? 'rgba(251,191,36,0.95)' : 'rgba(255,255,255,0.8)', fontWeight: 600 }}>
                    {item.days_left <= 0 ? 'Expired' : `${item.days_left} Days`}
                  </td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{item.stock_remaining}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(item.cost_price).toLocaleString()}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 700, color: 'rgba(239,68,68,0.95)' }}>₱{Number(item.estimated_loss || 0).toLocaleString()}</td>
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
