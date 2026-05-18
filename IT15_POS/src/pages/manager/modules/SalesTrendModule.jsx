/* ============================================================
   FILE: SalesTrendModule.jsx
   PURPOSE: Sales trend analysis from actual store data - daily/
            weekly/monthly chart, total revenue, transaction count,
            average order value, best-selling products.
   ============================================================ */

import React, { useState, useEffect, useCallback } from 'react'
import { Loader2, Receipt, DollarSign, ShoppingCart } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { EChartsBar } from '../../../components/charts'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

export function SalesTrendModule() {
  const { showError } = useManagerToast()
  const [period, setPeriod] = useState('weekly')

  const getDefaultRange = () => {
    const now = new Date()
    return { start: new Date(now.getFullYear(), 0, 1), end: now }
  }
  const [dateRange, setDateRange] = useState(() => getDefaultRange())
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState('')

  const [trend, setTrend] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchTrend = useCallback(() => {
    setLoading(true)
    managerApi.getSalesTrend(period, appliedFrom || null, appliedTo || null)
      .then(setTrend)
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load sales trend data.')
      })
      .finally(() => setLoading(false))
  }, [period, appliedFrom, appliedTo, showError])

  useEffect(() => { fetchTrend() }, [fetchTrend])

  useEffect(() => {
    const t = setInterval(fetchTrend, 30000)
    return () => clearInterval(t)
  }, [fetchTrend])

  const totalRevenue = trend?.totalRevenue ?? 0
  const transactionCount = trend?.transactionCount ?? 0
  const averageOrderValue = trend?.averageOrderValue ?? 0
  const bestSelling = trend?.bestSelling ?? []
  const chartCategories = trend?.categories ?? []
  const chartSeries = trend?.series ?? []
  const periodDays = trend?.periodDays ?? 30
  const hasChartData = chartCategories.length > 0 && chartSeries.some(v => Number(v) > 0)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Sales Trend Analysis" subtitle="Time-series algorithm from Sales + SaleItems. Daily (last 30 days by date), weekly (by day of week), or monthly (last 6 months). Revenue, transactions, and best-selling products from the database." />

      <div className="manager-toolbar">
        <select className="admin-select" value={period} onChange={(e) => setPeriod(e.target.value)} disabled={loading}>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly (by day of week)</option>
          <option value="monthly">Monthly</option>
        </select>
        <DateRangePicker
          value={dateRange}
          onChange={(range) => {
            setDateRange(range)
            setAppliedFrom(range.start ? toLocalDateString(range.start) : '')
            setAppliedTo(range.end ? toLocalDateString(range.end) : '')
          }}
        />
        <div className="manager-toolbar-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <Card style={{ padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Receipt size={16} style={{ color: 'rgba(255,255,255,0.5)' }} />
            <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Last {periodDays} days</span>
          </Card>
          <Card style={{ padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Revenue:</span>
            <span style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(34,197,94,0.95)', fontFamily: 'monospace' }}>₱{Number(totalRevenue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </Card>
          <Card style={{ padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ShoppingCart size={16} style={{ color: 'rgba(255,255,255,0.5)' }} />
            <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Transactions:</span>
            <span style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', fontFamily: 'monospace' }}>{transactionCount}</span>
          </Card>
          <Card style={{ padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <DollarSign size={16} style={{ color: 'rgba(255,255,255,0.5)' }} />
            <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>Avg order:</span>
            <span style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(167,139,250,0.95)', fontFamily: 'monospace' }}>₱{Number(averageOrderValue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </Card>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 48, gap: 12 }}>
          <Loader2 size={24} className="admin-spin" />
          <span style={{ color: 'rgba(255,255,255,0.6)' }}>Loading sales data...</span>
        </div>
      ) : (
      <div className="manager-two-col">
        <Card style={{ padding: 24 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', marginBottom: 16 }}>Sales Chart ({period})</h3>
          {hasChartData ? (
            <EChartsBar
              categories={chartCategories}
              series={chartSeries}
              height={220}
              valueFormatter="₱%s"
            />
          ) : (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>
              No sales in the last {periodDays} days for this view.
            </div>
          )}
        </Card>

        <Card>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', margin: 0 }}>Best-Selling Products (last {periodDays} days)</h3>
          </div>
          <div>
            {bestSelling.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>No sales data yet.</div>
            ) : bestSelling.map((item, i) => (
              <div key={i} className="manager-low-stock-item">
                <div>
                  <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.95)', margin: 0 }}>{item.name}</p>
                  <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', margin: '4px 0 0' }}>{item.sold} units sold</p>
                </div>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'rgba(34,197,94,0.95)', fontFamily: 'monospace' }}>₱{Number(item.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
      )}
    </div>
  )
}