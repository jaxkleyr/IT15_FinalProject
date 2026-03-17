/* ----------------------------------------------------------
   COMPONENT: StoreSalesReportModule
   PURPOSE: Store-level sales & performance - revenue, transactions,
            weekly summary, sales by category, top products. View
            week/product detail modals. KPIs and growth metrics.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { DollarSign, ClipboardList, TrendingUp, Package, FileSearch, X, ArrowUpRight, ArrowDownRight, Loader2 } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function StoreSalesReportModule() {
  const { showError } = useManagerToast()
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const tb = useTableToolbar(['All'])
  const tbCat = useTableToolbar(['All'])
  const tbTop = useTableToolbar(['All'])
  const [viewWeek, setViewWeek] = useState(null)
  const [viewProduct, setViewProduct] = useState(null)

  const fetchReport = useCallback(() => {
    setLoading(true)
    managerApi.getStoreSalesReport()
      .then(setReport)
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load store sales report.')
        setReport(null)
      })
      .finally(() => setLoading(false))
  }, [showError])

  useEffect(() => { fetchReport() }, [fetchReport])

  useEffect(() => {
    const t = setInterval(fetchReport, 30000)
    return () => clearInterval(t)
  }, [fetchReport])

  const weeklySales = Array.isArray(report?.weeklySales) ? report.weeklySales : []
  const totalRevenue = Number(report?.totalRevenue ?? 0)
  const totalTransactions = Number(report?.totalTransactions ?? 0)
  const totalUnits = weeklySales.reduce((s, w) => s + (w.units_sold ?? w.unitsSold ?? 0), 0)
  const avgTransaction = totalTransactions > 0 ? Math.round(totalRevenue / totalTransactions) : 0
  const categorySales = Array.isArray(report?.categorySales) ? report.categorySales : []
  const topProducts = Array.isArray(report?.topProducts) ? report.topProducts : []
  const filteredWeekly = weeklySales.filter(w => !tb.searchTerm || (w.period || '').toLowerCase().includes(tb.searchTerm.toLowerCase()))
  const filteredCategory = categorySales.filter(c => !tbCat.searchTerm || (c.category || '').toLowerCase().includes(tbCat.searchTerm.toLowerCase()))
  const filteredTop = topProducts.filter(p => !tbTop.searchTerm || (p.name || '').toLowerCase().includes(tbTop.searchTerm.toLowerCase()))
  const pgWeekly = usePagination(filteredWeekly.length)
  const pgCategory = usePagination(filteredCategory.length)
  const pgTop = usePagination(filteredTop.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Store Sales & Performance" subtitle="Store-level summaries of revenue, trends, and operational KPIs for management review." />
      <div className="admin-stats-grid" style={{ marginBottom: 24 }}>
        <Card className="admin-stat-card admin-stat-card--box" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Total Revenue</p>
            <div className="admin-stat-icon admin-stat-icon--emerald"><DollarSign size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">₱{loading ? '—' : totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
            <div className="admin-stat-change-row">
              <span className="admin-stat-muted">from store sales data</span>
            </div>
          </div>
        </Card>
        <Card className="admin-stat-card admin-stat-card--box" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Total Transactions</p>
            <div className="admin-stat-icon admin-stat-icon--blue"><ClipboardList size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">{loading ? '—' : totalTransactions}</h3>
            <div className="admin-stat-change-row">
              <span className="admin-stat-muted">all completed sales</span>
            </div>
          </div>
        </Card>
        <Card className="admin-stat-card admin-stat-card--box" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Avg. Transaction</p>
            <div className="admin-stat-icon admin-stat-icon--indigo"><TrendingUp size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">₱{avgTransaction.toLocaleString()}</h3>
            <div className="admin-stat-change-row">
              <span className="admin-stat-muted">per transaction</span>
            </div>
          </div>
        </Card>
        <Card className="admin-stat-card admin-stat-card--box" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Units Sold</p>
            <div className="admin-stat-icon admin-stat-icon--emerald"><Package size={20} /></div>
          </div>
          <div className="admin-stat-card-row admin-stat-card-row--bottom">
            <h3 className="admin-stat-value">{loading ? '—' : totalUnits}</h3>
            <div className="admin-stat-change-row">
              <span className="admin-stat-muted">total items sold</span>
            </div>
          </div>
        </Card>
      </div>
      <SectionHeader title="Weekly Revenue Summary" subtitle="Revenue breakdown by week with growth metrics." />
      <Card className="admin-table-card" style={{ marginBottom: 20 }}>
        <TableToolbar {...tb.toolbarProps} searchPlaceholder="Search periods..." />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Revenue</th>
                <th>Transactions</th>
                <th>Avg. Transaction</th>
                <th>Units Sold</th>
                <th>Growth</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} className="admin-spin" /> Loading...</td></tr>
              ) : filteredWeekly.length > 0
                ? pgWeekly.slice(filteredWeekly).map((w, i) => (
                <tr key={i}>
                  <td>
                    <div className="admin-table-user">
                      <div className="admin-table-avatar">{(w.period || 'W').charAt(0)}</div>
                      <div><div className="admin-table-name">{w.period}</div></div>
                    </div>
                  </td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>₱{Number(w.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{w.transactions}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(w.avg_transaction ?? w.avgTransaction ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{w.units_sold ?? w.unitsSold ?? 0}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600, color: (w.growth || '').toString().startsWith('+') ? 'rgba(34,197,94,0.95)' : 'rgba(255,255,255,0.5)' }}>{w.growth ?? '—'}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Week Details" onClick={() => setViewWeek(w)}><FileSearch size={18} /></button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>
              ) }
            </tbody>
          </table>
        </div>
        <PaginationBar page={pgWeekly.page} totalPages={pgWeekly.totalPages} setPage={pgWeekly.setPage} onPrev={pgWeekly.goPrev} onNext={pgWeekly.goNext} />
      </Card>
      <SectionHeader title="Sales by Category" subtitle="Revenue distribution across product categories." />
      <Card className="admin-table-card" style={{ marginBottom: 20 }}>
        <TableToolbar {...tbCat.toolbarProps} searchPlaceholder="Search categories..." />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Revenue</th>
                <th>% Share</th>
                <th>Units Sold</th>
                <th>Top Product</th>
                <th>Growth</th>
              </tr>
            </thead>
            <tbody>
              {!loading && filteredCategory.length > 0
                ? pgCategory.slice(filteredCategory).map((cat, i) => (
                <tr key={i}>
                  <td>
                    <div className="admin-table-user">
                      <div className="admin-table-avatar">{cat.category.charAt(0)}</div>
                      <div><div className="admin-table-name">{cat.category}</div></div>
                    </div>
                  </td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>₱{Number(cat.revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="admin-table-cell">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 40, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                        <div style={{ width: `${cat.pct ?? 0}%`, height: '100%', borderRadius: 3, background: 'rgba(167,139,250,0.7)' }} />
                      </div>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600, fontFamily: 'monospace' }}>{cat.pct ?? 0}%</span>
                    </div>
                  </td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{cat.units ?? 0}</td>
                  <td className="admin-table-cell" style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.7)' }}>{cat.top_product ?? cat.topProduct ?? '—'}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600, color: (cat.growth || '').toString().startsWith('+') ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>{cat.growth ?? '—'}</td>
                </tr>
              )) : (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pgCategory.page} totalPages={pgCategory.totalPages} setPage={pgCategory.setPage} onPrev={pgCategory.goPrev} onNext={pgCategory.goNext} />
      </Card>
      <SectionHeader title="Top Performing Products" subtitle="Highest-performing products by units sold and revenue." />
      <Card className="admin-table-card">
        <TableToolbar {...tbTop.toolbarProps} searchPlaceholder="Search products..." />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Product Name</th>
                <th>Category</th>
                <th>Units Sold</th>
                <th>Revenue</th>
                <th>Margin</th>
                <th>Trend</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {!loading && filteredTop.length > 0
                ? pgTop.slice(filteredTop).map((p, i) => (
                <tr key={i}>
                  <td className="admin-table-cell" style={{ fontWeight: 700, color: 'rgba(167,139,250,0.9)' }}>{i + 1}</td>
                  <td>
                    <div className="admin-table-user">
                      <div className="admin-table-avatar">{(p.name ?? '').charAt(0) || '?'}</div>
                      <div><div className="admin-table-name">{p.name ?? '—'}</div></div>
                    </div>
                  </td>
                  <td className="admin-table-cell"><ManagerBadge status={p.category ?? '—'} /></td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{p.sold ?? 0}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>₱{Number(p.revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="admin-table-cell" style={{ fontWeight: 600, color: (p.margin ?? 0) >= 50 ? 'rgba(34,197,94,0.95)' : 'rgba(251,191,36,0.95)' }}>{p.margin ?? 0}%</td>
                  <td className="admin-table-cell">
                    {(p.trend ?? 'stable') === 'up' && <span style={{ color: 'rgba(34,197,94,0.9)', display: 'flex', alignItems: 'center', gap: 4 }}><ArrowUpRight size={14} /> Up</span>}
                    {(p.trend ?? '') === 'down' && <span style={{ color: 'rgba(239,68,68,0.9)', display: 'flex', alignItems: 'center', gap: 4 }}><ArrowDownRight size={14} /> Down</span>}
                    {(p.trend ?? 'stable') === 'stable' && <span style={{ color: 'rgba(255,255,255,0.5)' }}>Stable</span>}
                  </td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Product Details" onClick={() => setViewProduct(p)}><FileSearch size={18} /></button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pgTop.page} totalPages={pgTop.totalPages} setPage={pgTop.setPage} onPrev={pgTop.goPrev} onNext={pgTop.goNext} />
      </Card>
      {viewWeek && (
        <div className="admin-modal-backdrop" onClick={() => setViewWeek(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Weekly Performance</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewWeek(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Period</label><p className="admin-modal-value">{viewWeek.period ?? '—'}</p></div>
              <div className="admin-modal-field-row">
              <div className="admin-modal-field"><label>Revenue</label><p className="admin-modal-value" style={{ fontWeight: 700, fontSize: '1.1rem', color: 'rgba(34,197,94,0.95)', fontFamily: 'monospace' }}>₱{Number(viewWeek.revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p></div>
              <div className="admin-modal-field"><label>Growth</label><p className="admin-modal-value" style={{ fontWeight: 700, color: (viewWeek.growth ?? '').toString().startsWith('+') ? 'rgba(34,197,94,0.95)' : 'rgba(255,255,255,0.5)' }}>{viewWeek.growth ?? '—'}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Transactions</label><p className="admin-modal-value" style={{ fontWeight: 700 }}>{viewWeek.transactions ?? 0}</p></div>
                <div className="admin-modal-field"><label>Avg. Transaction</label><p className="admin-modal-value" style={{ fontFamily: 'monospace' }}>₱{Number(viewWeek.avg_transaction ?? viewWeek.avgTransaction ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p></div>
              </div>
              <div className="admin-modal-field"><label>Units Sold</label><p className="admin-modal-value" style={{ fontWeight: 700 }}>{viewWeek.units_sold ?? viewWeek.unitsSold ?? 0}</p></div>
            </div>
          </div>
        </div>
      )}
      {viewProduct && (
        <div className="admin-modal-backdrop" onClick={() => setViewProduct(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Product Performance</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewProduct(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Product</label><p className="admin-modal-value">{viewProduct.name ?? '—'}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Category</label><p className="admin-modal-value">{viewProduct.category ?? '—'}</p></div>
                <div className="admin-modal-field"><label>Trend</label><p className="admin-modal-value" style={{ color: viewProduct.trend === 'up' ? 'rgba(34,197,94,0.95)' : viewProduct.trend === 'down' ? 'rgba(239,68,68,0.95)' : 'rgba(255,255,255,0.7)' }}>{viewProduct.trend === 'up' ? 'Trending Up' : viewProduct.trend === 'down' ? 'Trending Down' : 'Stable'}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Units Sold</label><p className="admin-modal-value" style={{ fontWeight: 700 }}>{viewProduct.sold ?? 0}</p></div>
                <div className="admin-modal-field"><label>Revenue</label><p className="admin-modal-value" style={{ fontWeight: 700, color: 'rgba(34,197,94,0.95)', fontFamily: 'monospace' }}>₱{Number(viewProduct.revenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p></div>
              </div>
              <div className="admin-modal-field"><label>Profit Margin</label><p className="admin-modal-value" style={{ fontWeight: 700, color: (viewProduct.margin ?? 0) >= 50 ? 'rgba(34,197,94,0.95)' : 'rgba(251,191,36,0.95)' }}>{viewProduct.margin ?? 0}%</p></div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
