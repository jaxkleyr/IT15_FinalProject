/* ============================================================
   FILE: PricingImpactModule.jsx
   PURPOSE: Evaluate how price adjustments affect sales volume and
            profit margins. Before/after price, sales before/after,
            margin comparison. Uses Time-Series evaluation.
   ============================================================ */

import React, { useState, useEffect, useCallback } from 'react'
import { ArrowUpRight, ArrowDownRight, Loader2, TrendingUp } from 'lucide-react'
import { TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function PricingImpactModule() {
  const { showError } = useManagerToast()
  const [priceChanges, setPriceChanges] = useState([])
  const [loading, setLoading] = useState(true)
  const fetchPricing = useCallback(() => {
    setLoading(true)
    managerApi.getPricingImpact()
      .then((list) => setPriceChanges(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load pricing impact data.')
        setPriceChanges([])
      })
      .finally(() => setLoading(false))
  }, [showError])

  useEffect(() => { fetchPricing() }, [fetchPricing])

  useEffect(() => {
    const t = setInterval(fetchPricing, 30000)
    return () => clearInterval(t)
  }, [fetchPricing])
  const tb = useTableToolbar(['All'])

  const filtered = (priceChanges || []).filter(item => {
    if (tb.searchTerm && !item.product.toLowerCase().includes(tb.searchTerm.toLowerCase())) return false
    return true
  })
  const pg = usePagination(filtered.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Pricing Impact Analysis" subtitle="Time-series evaluation from approved price-change requests and SaleItems: sales before vs after request date, margin before/after. Drives dynamic pricing decisions." />

      <Card className="admin-table-card admin-table-card--supplier-pricing">
        <div className="admin-table-card-header">
          <h3 className="admin-table-card-title">Pricing Impact Analysis</h3>
          <p className="admin-table-card-subtitle">Sales and margin before vs after approved price changes. Drives dynamic pricing decisions.</p>
        </div>
        <TableToolbar
          {...tb.toolbarProps}
          searchPlaceholder="Search products..."
          onExportPdf={async () => {
            const columns = ['Product', 'Before Price', 'After Price', 'Sales Before', 'Sales After', 'Change', 'Margin Before', 'Margin After']
            const rows = filtered.map((item) => {
              const salesChange = (item.sales_after ?? 0) - (item.sales_before ?? 0)
              return [
                String(item.product ?? '').slice(0, 40),
                `₱${Number(item.old_price ?? 0).toLocaleString()}`,
                `₱${Number(item.new_price ?? 0).toLocaleString()}`,
                String(item.sales_before ?? '0'),
                String(item.sales_after ?? '0'),
                `${salesChange >= 0 ? '+' : ''}${salesChange}`,
                `₱${Number(item.margin_before ?? 0).toLocaleString()}`,
                `₱${Number(item.margin_after ?? 0).toLocaleString()}`,
              ]
            })
            await exportTableToPdf({ title: 'Pricing Impact Analysis', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} row(s)`, columns, rows, filename: 'manager-pricing-impact.pdf' })
          }}
        />
        <div className="admin-table-wrap">
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 48, gap: 12 }}>
              <Loader2 size={24} className="admin-spin" />
              <span style={{ color: 'rgba(255,255,255,0.6)' }}>Loading pricing impact data...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 48, textAlign: 'center', color: 'rgba(255,255,255,0.5)' }}>
              <TrendingUp size={40} style={{ marginBottom: 12, opacity: 0.5 }} />
              <p style={{ margin: 0, fontSize: '0.95rem' }}>No approved price changes yet for this store.</p>
              <p style={{ margin: '8px 0 0', fontSize: '0.85rem' }}>When price change requests are approved, their impact will appear here.</p>
            </div>
          ) : (
            <table className="admin-table admin-table--striped">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Before Price</th>
                  <th>After Price</th>
                  <th>Sales Before</th>
                  <th>Sales After</th>
                  <th>Change</th>
                  <th>Margin Before</th>
                  <th>Margin After</th>
                </tr>
              </thead>
              <tbody>
                {pg.slice(filtered).map((item, i) => {
                  const salesChange = (item.sales_after ?? 0) - (item.sales_before ?? 0)
                  return (
                    <tr key={i}>
                      <td className="admin-table-name">{item.product}</td>
                      <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(item.old_price ?? 0).toLocaleString()}</td>
                      <td className="admin-table-cell" style={{ fontFamily: 'monospace', color: 'rgba(167,139,250,0.95)' }}>₱{Number(item.new_price ?? 0).toLocaleString()}</td>
                      <td className="admin-table-cell">{item.sales_before}</td>
                      <td className="admin-table-cell" style={{ fontWeight: 600 }}>{item.sales_after}</td>
                      <td className="admin-table-cell" style={{ fontWeight: 600, color: salesChange >= 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {salesChange >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                          {salesChange >= 0 ? '+' : ''}{salesChange}
                        </span>
                      </td>
                      <td className="admin-table-cell">{item.margin_before}%</td>
                      <td className="admin-table-cell" style={{ fontWeight: 600, color: (item.margin_after ?? 0) > (item.margin_before ?? 0) ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>{item.margin_after}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>
    </div>
  )
}
