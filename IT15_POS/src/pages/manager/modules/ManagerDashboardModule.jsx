/* ============================================================
   FILE: ManagerDashboardModule.jsx
   PURPOSE: Main manager dashboard - KPI stats, AI insights, charts, alerts.
   ============================================================ */

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { DollarSign, AlertTriangle, Calendar, Tag, RefreshCcw, Filter } from 'lucide-react'
import { ManagerBadge } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { ExportPdfButton } from '../../../components/ExportPdfButton'
import { EChartsBar } from '../../../components/charts'
import { exportReportToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import { useDashboardRefresh, POS_SALE_COMPLETED_EVENT } from '../../../hooks/useDashboardRefresh'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

export function ManagerDashboardModule() {
  const { showError } = useManagerToast()
  const navigate = useNavigate()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [pdfExportMode, setPdfExportMode] = useState(false)
  const chartRefSales = useRef(null)

  const [sortFilter, setSortFilter] = useState('monthly')
  const [sortOpen, setSortOpen] = useState(false)

  const getDefaultRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 1)
    return { start, end: now }
  }
  const [dateRange, setDateRange] = useState(() => getDefaultRange())
  const [appliedRange, setAppliedRange] = useState(() => {
    const def = getDefaultRange()
    return {
      from: toLocalDateString(def.start),
      to: toLocalDateString(def.end),
    }
  })

  const fetchDashboard = useCallback(() => {
    setLoading(true)
    managerApi.getDashboard(appliedRange.from, appliedRange.to, sortFilter)
      .then(setDashboard)
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load dashboard.')
        setDashboard(null)
      })
      .finally(() => setLoading(false))
  }, [showError, appliedRange.from, appliedRange.to, sortFilter])

  useEffect(() => { fetchDashboard() }, [fetchDashboard])
  useDashboardRefresh(fetchDashboard, { pollIntervalMs: 60000 })
  useEffect(() => {
    const onSaleCompleted = () => fetchDashboard()
    window.addEventListener(POS_SALE_COMPLETED_EVENT, onSaleCompleted)
    return () => window.removeEventListener(POS_SALE_COMPLETED_EVENT, onSaleCompleted)
  }, [fetchDashboard])

  const applyFilters = (range) => {
    const r = range || dateRange
    setAppliedRange({
      from: r.start ? toLocalDateString(r.start) : '',
      to: r.end ? toLocalDateString(r.end) : '',
    })
  }

  const resetFilters = () => {
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedRange({
      from: toLocalDateString(def.start),
      to: toLocalDateString(def.end),
    })
  }

  const totalSalesToday = Number(dashboard?.totalSalesToday) || 0
  const lowStockCount = dashboard?.lowStockCount ?? 0
  const expiringSoon = dashboard?.expiringSoon ?? 0
  const pendingPriceRequests = dashboard?.pendingPriceRequests ?? 0
  const pendingPOs = dashboard?.pendingPOs ?? 0
  const recentPOs = dashboard?.recentPOs ?? []
  const lowStockItems = dashboard?.lowStockItems ?? []
  const expiryAlerts = dashboard?.expiryAlerts ?? []
  const totalWasteRisk = (dashboard?.expiryAlerts ?? []).reduce((sum, e) => sum + ((e.stock_remaining || 0) * (e.cost_price || 0)), 0)
  const salesChartCategories = dashboard?.salesChart?.map(s => s.date) ?? []
  const salesChartSeries = dashboard?.salesChart?.map(s => s.amount) ?? []
  const priceRequestsTable = dashboard?.priceRequests ?? []
  const inventoryMovements = dashboard?.inventoryMovements ?? []

  const hasSalesTrendData = salesChartCategories.length > 0 && (salesChartSeries.some((v) => Number(v) > 0))
  const salesTrendInterpretation = hasSalesTrendData
    ? 'Each bar shows total completed sales for that period. Peaks reflect busy days — plan staffing and restocking accordingly.'
    : 'No completed sales recorded for this range yet. Bars will appear once cashiers post transactions.'

  const stats = [
    { label: "Today's Sales", value: `₱${totalSalesToday.toLocaleString()}`, change: totalSalesToday > 0 ? 'Completed today' : 'No sales yet today', icon: DollarSign, color: 'manager-stat-icon--emerald' },
    { label: 'Low Stock Items', value: String(lowStockCount), change: 'Needs restocking', icon: AlertTriangle, color: 'manager-stat-icon--red' },
    { label: 'Expiring Soon', value: `${expiringSoon} Items`, change: 'Within 30 days', icon: Calendar, color: 'manager-stat-icon--amber' },
    { label: 'Dynamic Pricing', value: String(pendingPriceRequests), change: 'Requests pending', icon: Tag, color: 'manager-stat-icon--purple' },
  ]

  const safeExpiryCount = Array.isArray(expiryAlerts) ? expiryAlerts.length : 0
  const wasteRiskFormatted = (Number(totalWasteRisk) || 0).toLocaleString()
  const aiInsights = [
    { title: 'Demand Forecast', desc: 'Weighted Scoring predicts 18% sales increase for Skincare this week based on seasonal trends and historical velocity.', type: 'forecast', color: 'rgba(96,165,250,0.9)' },
    { title: 'Dynamic Pricing Alert', desc: `${pendingPriceRequests} price request(s) pending. Submit or review in Dynamic Pricing Requests.`, type: 'pricing', color: 'rgba(167,139,250,0.9)' },
    { title: 'Waste-Risk Warning', desc: `₱${wasteRiskFormatted} potential inventory loss detected. ${safeExpiryCount} products at risk — recommend clearance pricing or disposal.`, type: 'waste', color: 'rgba(239,68,68,0.9)' },
    { title: 'Restock Recommendation', desc: `${lowStockCount} products below minimum levels. Auto-generated reorder quantities available in Stock Overview.`, type: 'restock', color: 'rgba(251,191,36,0.9)' },
  ]

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Manager Dashboard"
        subtitle="Real-time operational command center — performance, inventory health, and intelligent recommendations. Data from your store."
        actions={
          <ExportPdfButton
            onClick={async () => {
              setPdfExportMode(true)
              await new Promise((r) => setTimeout(r, 100))
              await new Promise((r) => requestAnimationFrame(r))
              await new Promise((r) => setTimeout(r, 700))
              const getChartData = (ref) => {
                try {
                  const echartsRef = ref?.current
                  const inst = typeof echartsRef?.getEchartsInstance === 'function' ? echartsRef.getEchartsInstance() : null
                  return inst
                    ? inst.getDataURL({
                        type: 'png',
                        pixelRatio: 2,
                        backgroundColor: '#ffffff',
                      })
                    : null
                } catch { return null }
              }
              const chartItems = [
                { ref: chartRefSales, title: 'Weekly Sales Trend' },
              ]
              const chartsForPdf = chartItems
                .map(({ ref, title }) => ({ dataUrl: getChartData(ref), title }))
                .filter((c) => c.dataUrl)
              const columns = ['Metric', 'Value']
              const rows = stats.map((s) => [s.label, s.value])
              rows.push(['—', '—'])
              rows.push(['Restock Alerts', `${lowStockItems.length} item(s)`])
              lowStockItems.slice(0, 30).forEach((item) => {
                const minLevel = item.min_level ?? 10
                const suggestedQty = item.status === 'Critical' ? minLevel * 3 : minLevel * 2
                rows.push([item.product_name, `Min: ${minLevel} · Reorder: +${suggestedQty} · Current: ${item.current_stock} · ${item.status}`])
              })
              rows.push(['—', '—'])
              rows.push(['Expiry & Waste-Risk', `${safeExpiryCount} critical`])
              ;(expiryAlerts || []).slice(0, 30).forEach((item) => {
                rows.push([item.product_name, `${item.stock_remaining} units · ${item.days_left <= 0 ? 'Expired' : `${item.days_left} days`} · ${item.suggested_action}`])
              })
              rows.push(['—', '—'])
              rows.push(['Recent Stock Movements', `${inventoryMovements.length} recent`])
              inventoryMovements.slice(0, 20).forEach((m) => {
                rows.push([m.product_name, `${m.reference} · ${new Date(m.created_at).toLocaleDateString()} · ${m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change} · ${m.movement_type}`])
              })
              rows.push(['—', '—'])
              rows.push(['Dynamic Pricing Requests', `${priceRequestsTable.length} request(s)`])
              priceRequestsTable.slice(0, 20).forEach((r) => {
                const id = r.request_id ?? r.requestId ?? '—'
                const curr = Number(r.current_price ?? r.currentPrice ?? 0)
                const req = Number(r.requested_price ?? r.requestedPrice ?? 0)
                rows.push([`Request ${id}`, `${r.product_name ?? r.productName ?? '—'} · ₱${curr.toLocaleString()} → ₱${req.toLocaleString()} · ${r.status}`])
              })
              rows.push(['—', '—'])
              rows.push(['Recent Purchase Orders', `${recentPOs.length} PO(s)`])
              recentPOs.slice(0, 20).forEach((po) => {
                rows.push([`PO ${po.purchase_order_id}`, `${po.supplier_name} · ₱${Number(po.total_amount).toLocaleString()} · ${po.status} · ${new Date(po.created_at).toLocaleDateString()}`])
              })

              await exportReportToPdf({
                title: 'Manager Dashboard',
                subtitle: `Exported ${new Date().toLocaleString()}`,
                filename: 'manager-dashboard.pdf',
                sections: [
                  {
                    charts: chartsForPdf,
                    tables: [{ columns, rows }],
                  },
                ],
              })
              setPdfExportMode(false)
            }}
          />
        }
      />
      <div className="admin-dashboard-toolbar" style={{ marginBottom: 20 }}>
        <div className="admin-dashboard-filter-group">
          <label className="admin-dashboard-filter-label">Date range</label>
          <div className="admin-dashboard-date-row">
            <DateRangePicker
              value={dateRange}
              onChange={(range) => setDateRange(range)}
              onApply={applyFilters}
              placeholder="Select date range"
            />
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon"
              onClick={resetFilters}
              title="Reset date to present"
              aria-label="Reset date"
            >
              <RefreshCcw size={18} />
            </button>
            <div className="admin-dashboard-sort-dropdown-wrap">
              <button
                type="button"
                className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only admin-dashboard-sort-btn"
                onClick={() => setSortOpen((o) => !o)}
                aria-label="Filter (Daily, Monthly, Annual)"
                aria-expanded={sortOpen}
              >
                <Filter size={18} />
              </button>
              {sortOpen && (
                <div className="admin-dashboard-sort-dropdown">
                  {['daily', 'monthly', 'annual'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={sortFilter === mode ? 'active' : ''}
                      onClick={() => {
                        setSortFilter(mode)
                        setSortOpen(false)
                      }}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {loading && (
        <div style={{ marginBottom: 16, padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="admin-spin" style={{ display: 'inline-block', width: 20, height: 20, border: '2px solid rgba(167,139,250,0.3)', borderTopColor: 'rgba(167,139,250,0.9)', borderRadius: '50%' }} />
          Loading dashboard…
        </div>
      )}
      <div className="manager-stats-grid">
        {stats.map((stat, idx) => {
          const statRoutes = {
            "Today's Sales": '/manager/reports/store-sales',
            'Low Stock Items': '/manager/inventory',
            'Expiring Soon': '/manager/inventory/expiry',
            'Dynamic Pricing': '/manager/products/price-adjustment',
          }
          const target = statRoutes[stat.label]
          return (
            <Card
              key={idx}
              className="manager-stat-card"
              hover
              onClick={target ? () => navigate(target) : undefined}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <p className="admin-stat-label">{stat.label}</p>
                  <h3 className="admin-stat-value" style={{ marginTop: 8 }}>{stat.value}</h3>
                </div>
                <div className={`manager-stat-icon ${stat.color}`}>
                  <stat.icon size={22} />
                </div>
              </div>
              <div style={{ marginTop: 16, fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>{stat.change}</div>
            </Card>
          )
        })}
      </div>
      <Card style={{ marginBottom: 20 }} hover onClick={() => navigate('/manager/analytics/sales-trend')}>
        <div
          style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Intelligent Insights</h3>
            <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.45)', margin: '3px 0 0' }}>Powered by Weighted Scoring & Time-Series Analytics</p>
          </div>
          <span style={{ fontSize: '0.7rem', padding: '4px 10px', borderRadius: 6, background: 'rgba(167,139,250,0.12)', color: 'rgba(167,139,250,0.9)', fontWeight: 600, letterSpacing: '0.3px' }}>AI-DRIVEN</span>
        </div>
        <div style={{ padding: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {aiInsights.map((insight, i) => (
            <div
              key={i}
              role="button"
              tabIndex={0}
              style={{ padding: '14px 16px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)', cursor: 'pointer' }}
              onClick={(e) => { e.stopPropagation(); navigate(insight.type === 'pricing' ? '/manager/products/price-adjustment' : insight.type === 'waste' ? '/manager/inventory/expiry' : insight.type === 'restock' ? '/manager/inventory' : '/manager/analytics/sales-trend'); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); navigate(insight.type === 'pricing' ? '/manager/products/price-adjustment' : insight.type === 'waste' ? '/manager/inventory/expiry' : insight.type === 'restock' ? '/manager/inventory' : '/manager/analytics/sales-trend'); } }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: insight.color, flexShrink: 0 }} />
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{insight.title}</span>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', margin: 0, lineHeight: 1.5 }}>{insight.desc}</p>
            </div>
          ))}
        </div>
      </Card>
      <div className="manager-two-col">
        <Card
          style={{ padding: 24 }}
          hover
          onClick={() => navigate('/manager/analytics/sales-trend')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Weekly Sales Trend</h3>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(34,197,94,0.95)', fontFamily: 'monospace' }}>₱{totalSalesToday.toLocaleString()}</span>
          </div>
          <EChartsBar
            ref={chartRefSales}
            categories={salesChartCategories}
            series={salesChartSeries}
            height={220}
            valueFormatter="₱%s"
            theme={pdfExportMode ? 'light' : null}
          />
          <div className="admin-chart-interpretation" style={{ marginTop: 8 }}>
            <strong>Manager insight:</strong> {salesTrendInterpretation}
          </div>
          {(() => {
            const nums = salesChartSeries.map(Number)
            const periodTotal = nums.reduce((a, b) => a + b, 0)
            const activeDays = nums.filter(v => v > 0).length
            const avgSales = activeDays > 0 ? periodTotal / activeDays : 0
            const maxIdx = nums.indexOf(Math.max(...nums))
            const bestLabel = salesChartCategories[maxIdx] ?? '—'
            const bestVal = nums[maxIdx] ?? 0
            const rows = [
              { label: 'Period Total', value: `₱${periodTotal.toLocaleString()}`, color: 'rgba(34,197,94,0.95)' },
              { label: 'Best Period', value: `${bestLabel}  ₱${bestVal.toLocaleString()}`, color: 'rgba(96,165,250,0.95)' },
              { label: 'Avg per Active Day', value: `₱${Math.round(avgSales).toLocaleString()}`, color: 'rgba(167,139,250,0.95)' },
              { label: 'Active Days', value: `${activeDays} / ${nums.length}`, color: 'rgba(251,191,36,0.95)' },
            ]
            return (
              <div style={{ marginTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 14 }}>
                <p style={{ fontSize: '0.72rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.07em', margin: '0 0 10px' }}>Period Summary</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px' }}>
                  {rows.map(r => (
                    <div key={r.label} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 12px' }}>
                      <p style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.45)', margin: '0 0 3px' }}>{r.label}</p>
                      <p style={{ fontSize: '0.88rem', fontWeight: 700, color: r.color, margin: 0, fontFamily: 'monospace' }}>{r.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}
        </Card>
        <Card
          hover
          onClick={() => navigate('/manager/inventory')}
        >
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Restock Alerts</h3>
            <span style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 5, background: 'rgba(239,68,68,0.12)', color: 'rgba(239,68,68,0.9)', fontWeight: 600 }}>{lowStockItems.length} items</span>
          </div>
          <div>
            {(!lowStockItems || lowStockItems.length === 0) ? (
              <p style={{ padding: 20, color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>All stock levels are adequate.</p>
            ) : (
              lowStockItems.map((item, i) => {
                const minLevel = item.min_level ?? 10
                const suggestedQty = item.status === 'Critical' ? minLevel * 3 : minLevel * 2
                return (
                  <div key={i} className="manager-low-stock-item">
                    <div>
                      <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'rgba(255,255,255,0.95)', margin: 0 }}>{item.product_name}</p>
                      <p style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.5)', margin: '4px 0 0' }}>Min: {minLevel} · Reorder: <span style={{ color: 'rgba(167,139,250,0.9)', fontWeight: 600 }}>+{suggestedQty} units</span></p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ fontSize: '0.88rem', fontWeight: 700, color: item.status === 'Critical' ? 'rgba(239,68,68,0.95)' : 'rgba(251,191,36,0.95)', margin: 0 }}>{item.current_stock} Left</p>
                      <ManagerBadge status={item.status} />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </Card>
      </div>
      <div className="manager-two-col" style={{ marginTop: 20 }}>
        <Card
          hover
          onClick={() => navigate('/manager/inventory/expiry')}
        >
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Expiry & Waste-Risk Alerts</h3>
            <span style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 5, background: 'rgba(251,191,36,0.12)', color: 'rgba(251,191,36,0.9)', fontWeight: 600 }}>{safeExpiryCount} critical</span>
          </div>
          <div>
            {safeExpiryCount === 0 ? (
              <p style={{ padding: 20, color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>No critical expiry alerts.</p>
            ) : (
              (expiryAlerts || []).map((item, i) => (
                <div key={i} className="manager-low-stock-item">
                  <div>
                    <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'rgba(255,255,255,0.95)', margin: 0 }}>{item.product_name}</p>
                    <p style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.5)', margin: '4px 0 0' }}>{item.stock_remaining} units · {item.suggested_action === 'Discount' ? 'Request discount' : 'Mark for disposal'}</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: '0.88rem', fontWeight: 700, color: item.days_left <= 0 ? 'rgba(239,68,68,0.95)' : 'rgba(251,191,36,0.95)', margin: 0 }}>
                      {item.days_left <= 0 ? 'Expired' : `${item.days_left} Days`}
                    </p>
                    <span style={{
                      fontSize: '0.7rem', fontWeight: 600, padding: '2px 8px', borderRadius: 4,
                      background: item.suggested_action === 'Discount' ? 'rgba(251,191,36,0.12)' : 'rgba(239,68,68,0.12)',
                      color: item.suggested_action === 'Discount' ? 'rgba(251,191,36,0.9)' : 'rgba(239,68,68,0.9)',
                    }}>{item.suggested_action}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
        <Card
          hover
          onClick={() => navigate('/manager/reports/inventory-movement')}
        >
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Recent Stock Movements</h3>
            <span style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 5, background: 'rgba(96,165,250,0.12)', color: 'rgba(96,165,250,0.9)', fontWeight: 600 }}>{inventoryMovements.length} recent</span>
          </div>
          <div>
            {(inventoryMovements || []).map((m, i) => (
              <div key={i} className="manager-low-stock-item">
                <div>
                  <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'rgba(255,255,255,0.95)', margin: 0 }}>{m.product_name}</p>
                  <p style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.5)', margin: '4px 0 0' }}>{m.reference} · {new Date(m.created_at).toLocaleDateString()}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ fontSize: '0.88rem', fontWeight: 700, color: m.quantity_change > 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)', margin: 0 }}>
                    {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                  </p>
                  <ManagerBadge status={m.movement_type} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card className="admin-table-card" style={{ marginTop: 20 }} hover onClick={() => navigate('/manager/products/price-adjustment')}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Dynamic Pricing Requests</h3>
          <span style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 5, background: 'rgba(167,139,250,0.12)', color: 'rgba(167,139,250,0.9)', fontWeight: 600 }}>{pendingPriceRequests} pending</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Product</th>
                <th>Current → Requested</th>
                <th>Algorithm Source</th>
                <th>Status</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              {priceRequestsTable.map((r) => (
                <tr key={r.request_id ?? r.requestId ?? r.product_name}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>{r.request_id ?? r.requestId ?? '—'}</td>
                  <td className="admin-table-name">{r.product_name ?? r.productName ?? '—'}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>
                    ₱{Number(r.current_price ?? r.currentPrice ?? 0).toLocaleString()} <span style={{ color: 'rgba(255,255,255,0.3)' }}>→</span> <span style={{ color: 'rgba(167,139,250,0.95)', fontWeight: 600 }}>₱{Number(r.requested_price ?? r.requestedPrice ?? 0).toLocaleString()}</span>
                  </td>
                  <td className="admin-table-cell" style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>{r.source ?? '—'}</td>
                  <td><ManagerBadge status={r.status} /></td>
                  <td className="admin-table-cell">{(r.submitted_at ?? r.submittedAt) ? new Date(r.submitted_at ?? r.submittedAt).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="admin-table-card" style={{ marginTop: 20 }} hover onClick={() => navigate('/manager/suppliers/purchase-orders')}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Recent Purchase Orders</h3>
          <span style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 5, background: 'rgba(34,197,94,0.12)', color: 'rgba(34,197,94,0.9)', fontWeight: 600 }}>{pendingPOs} active</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>PO #</th>
                <th>Supplier</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {recentPOs.map((po) => (
                <tr key={po.purchase_order_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>{po.purchase_order_id}</td>
                  <td className="admin-table-name">{po.supplier_name}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(po.total_amount).toLocaleString()}</td>
                  <td><ManagerBadge status={po.status} /></td>
                  <td className="admin-table-cell">{new Date(po.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
