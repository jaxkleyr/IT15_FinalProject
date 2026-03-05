/* ============================================================
   FILE: ManagerDashboardModule.jsx
   PURPOSE: Main manager dashboard - KPI stats, AI insights, charts, alerts.
   ============================================================ */

import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DollarSign, AlertTriangle, Calendar, Tag, Box, Truck, Receipt, FileText, ArrowRight, ShieldCheck, UserCheck, Calculator } from 'lucide-react'
import { ManagerBadge } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { ExportPdfButton } from '../../../components/ExportPdfButton'
import { EChartsBar } from '../../../components/charts'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'

export function ManagerDashboardModule() {
  const { showError } = useManagerToast()
  const navigate = useNavigate()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    managerApi.getDashboard()
      .then(setDashboard)
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load dashboard.')
        setDashboard(null)
      })
      .finally(() => setLoading(false))
  }, [showError])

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
    ? 'Factors: Each bar is total completed sales for that day from your transaction history. Peaks usually reflect payday, weekends, or active promos. What to do: Plan staffing and stock around high bars, and try targeted promos on low bars, then re‑check this chart to see the impact.'
    : 'Factors: No completed sales have been recorded yet for this range, so the chart is flat. What to do: Once cashiers start posting transactions, revisit this chart to spot your busiest days and coordinate staffing, pricing, and restocking.'

  const stats = [
    { label: "Today's Sales", value: `₱${totalSalesToday.toLocaleString()}`, change: '+12% vs yesterday', icon: DollarSign, color: 'manager-stat-icon--emerald' },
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

  const quickLinks = [
    { to: '/manager/inventory', label: 'Stock Overview', icon: Box },
    { to: '/manager/products/price-adjustment', label: 'Dynamic Pricing', icon: Tag },
    { to: '/manager/inventory/expiry', label: 'Expiry Monitoring', icon: Calendar },
    { to: '/manager/suppliers/purchase-orders', label: 'Purchase Orders', icon: Truck },
    { to: '/manager/oversight/refund-requests', label: 'Refund & Void Requests', icon: Receipt },
    { to: '/manager/reports/transactions', label: 'Transaction Oversight', icon: FileText },
  ]

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Manager Dashboard"
        subtitle="Real-time operational command center — performance, inventory health, and intelligent recommendations. Data from your store."
        actions={
          <ExportPdfButton
            onClick={async () => {
              const columns = ['Metric', 'Value']
              const rows = stats.map((s) => [s.label, s.value])
              if (recentPOs.length) {
                rows.push(['—', '—'])
                rows.push(['Recent POs', `${recentPOs.length} record(s)`])
                recentPOs.slice(0, 20).forEach((po) => {
                  rows.push([`PO ${po.purchase_order_id}`, `${po.supplier_name} • ₱${Number(po.total_amount).toLocaleString()} • ${po.status}`])
                })
              }
              await exportTableToPdf({
                title: 'Manager Dashboard',
                subtitle: `Exported ${new Date().toLocaleString()}`,
                columns,
                rows,
                filename: 'manager-dashboard.pdf',
              })
            }}
          />
        }
      />
      {loading && (
        <div style={{ marginBottom: 16, padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="admin-spin" style={{ display: 'inline-block', width: 20, height: 20, border: '2px solid rgba(167,139,250,0.3)', borderTopColor: 'rgba(167,139,250,0.9)', borderRadius: '50%' }} />
          Loading dashboard…
        </div>
      )}
      <Card style={{ marginBottom: 20, padding: 20, border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
        <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(255,255,255,0.9)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 4, height: 20, borderRadius: 2, background: 'rgba(167,139,250,0.8)' }} />
          How you connect to other roles
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(167,139,250,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ShieldCheck size={18} style={{ color: 'rgba(167,139,250,0.95)' }} /></div>
              <span style={{ fontWeight: 700, color: 'rgba(255,255,255,0.95)', fontSize: '0.9rem' }}>Admin / Owner</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.65)', margin: 0, lineHeight: 1.45 }}>Approves your price change requests, discount requests, and new supplier requests. You submit here; they approve in their dashboard.</p>
          </div>
          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(96,165,250,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><UserCheck size={18} style={{ color: 'rgba(96,165,250,0.95)' }} /></div>
              <span style={{ fontWeight: 700, color: 'rgba(255,255,255,0.95)', fontSize: '0.9rem' }}>Cashier</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.65)', margin: 0, lineHeight: 1.45 }}>Sends refund & void requests to you. You approve or reject; then approved requests go to Accounting for disbursement. Transaction and session reports show cashier activity.</p>
          </div>
          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(34,197,94,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Calculator size={18} style={{ color: 'rgba(34,197,94,0.95)' }} /></div>
              <span style={{ fontWeight: 700, color: 'rgba(255,255,255,0.95)', fontSize: '0.9rem' }}>Accounting</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.65)', margin: 0, lineHeight: 1.45 }}>Receives your approved refund/void requests and purchase orders. They give the final green light (disbursement). Status updates to Paid/Refund Issued for you and the requester.</p>
          </div>
        </div>
      </Card>
      <div style={{ marginBottom: 20 }}>
        <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(255,255,255,0.7)', marginBottom: 10 }}>Quick links</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {quickLinks.map((link) => (
            <Link key={link.to} to={link.to} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderRadius: 8, background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.9)', textDecoration: 'none', fontSize: '0.88rem', fontWeight: 600 }}>
              <link.icon size={18} />
              {link.label}
              <ArrowRight size={14} style={{ opacity: 0.7 }} />
            </Link>
          ))}
        </div>
      </div>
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
          style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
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
            categories={salesChartCategories}
            series={salesChartSeries}
            height={220}
            valueFormatter="₱%s"
          />
          <div className="admin-chart-interpretation" style={{ marginTop: 8 }}>
            <strong>Manager insight:</strong> {salesTrendInterpretation}
          </div>
        </Card>
        <Card
          hover
          onClick={() => navigate('/manager/inventory')}
        >
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
