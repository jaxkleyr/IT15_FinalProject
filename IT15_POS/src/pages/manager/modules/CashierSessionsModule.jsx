/* ----------------------------------------------------------
   COMPONENT: CashierSessionsModule
   PURPOSE: Monitor cashier sessions from actual store data - active
            sessions, transactions, sales, returns, cash variance.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { FileSearch, X, Loader2 } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function CashierSessionsModule() {
  const { showError } = useManagerToast()
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const tb = useTableToolbar(['All', 'Open', 'Closed'])
  const [viewSession, setViewSession] = useState(null)

  const fetchSessions = useCallback(() => {
    setLoading(true)
    managerApi.getCashierSessionsReport(tb.appliedFrom || null, tb.appliedTo || null)
      .then((list) => setSessions(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load cashier sessions.')
        setSessions([])
      })
      .finally(() => setLoading(false))
  }, [showError, tb.appliedFrom, tb.appliedTo])

  useEffect(() => { fetchSessions() }, [fetchSessions])

  useEffect(() => {
    const t = setInterval(fetchSessions, 30000)
    return () => clearInterval(t)
  }, [fetchSessions])

  const filtered = sessions.filter(s => {
    if (tb.searchTerm && !((s.cashier || '').toLowerCase().includes(tb.searchTerm.toLowerCase()) || String(s.session_id).includes(tb.searchTerm))) return false
    if (tb.statusFilter !== 'All' && s.status !== tb.statusFilter) return false
    if (s.opened_at && !tb.inRange(s.opened_at)) return false
    return true
  })
  const pg = usePagination(filtered.length)
  const activeSessions = sessions.filter(s => (s.status || '').toLowerCase() === 'open')
  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Cashier Sessions" subtitle="Monitor active cashier sessions, performance, and cash variances. Data from Cashier role (open/close session, sales). Connected to Cashier role." />
      <div className="admin-stats-grid" style={{ marginBottom: 24 }}>
        <Card className="admin-stat-card" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top"><p className="admin-stat-label">Active Sessions</p></div>
          <h3 className="admin-stat-value" style={{ color: 'rgba(34,197,94,0.95)' }}>{activeSessions.length}</h3>
        </Card>
        <Card className="admin-stat-card" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top"><p className="admin-stat-label">Total Cashiers</p></div>
          <h3 className="admin-stat-value">{loading ? '—' : [...new Set(sessions.map(s => s.cashier))].length}</h3>
        </Card>
        <Card className="admin-stat-card" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top"><p className="admin-stat-label">Total Sales</p></div>
          <h3 className="admin-stat-value">₱{loading ? '—' : sessions.reduce((s, a) => s + (a.total_sales || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
        </Card>
        <Card className="admin-stat-card" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top"><p className="admin-stat-label">Cash Variance Alerts</p></div>
          <h3 className="admin-stat-value" style={{ color: sessions.some(s => Math.abs(s.variance || 0) > 100) ? 'rgba(239,68,68,0.95)' : 'rgba(34,197,94,0.95)' }}>{loading ? '—' : sessions.filter(s => Math.abs(s.variance || 0) > 100).length}</h3>
        </Card>
      </div>
      {activeSessions.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.9)', marginBottom: 12 }}>Currently Active</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {activeSessions.map(s => (
              <Card key={s.session_id} className="admin-stat-card" hover style={{ cursor: 'pointer' }} onClick={() => setViewSession(s)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg, #6366f1, #a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 14 }}>{s.cashier.charAt(0)}</div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 600, color: 'rgba(255,255,255,0.95)' }}>{s.cashier}</p>
                    <p style={{ margin: 0, fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>Since {new Date(s.opened_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <div style={{ marginLeft: 'auto', width: 10, height: 10, borderRadius: '50%', background: 'rgba(34,197,94,0.9)', boxShadow: '0 0 8px rgba(34,197,94,0.4)' }} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>Transactions</p><p style={{ margin: '2px 0 0', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{s.transactions}</p></div>
                  <div><p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>Sales</p><p style={{ margin: '2px 0 0', fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>₱{Number(s.total_sales || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p></div>
                  <div><p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>Returns</p><p style={{ margin: '2px 0 0', fontWeight: 600, color: (s.returns || 0) > 0 ? 'rgba(239,68,68,0.9)' : 'rgba(255,255,255,0.6)' }}>{s.returns}</p></div>
                  <div><p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>Opening Cash</p><p style={{ margin: '2px 0 0', fontWeight: 600, color: 'rgba(255,255,255,0.8)' }}>₱{Number(s.opening_cash || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p></div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
      <Card className="admin-table-card">
        <TableToolbar
        {...tb.toolbarProps}
        searchPlaceholder="Search cashier or session ID..."
        onExportPdf={async () => {
          const columns = ['Session', 'Cashier', 'Opened', 'Closed', 'Transactions', 'Sales', 'Returns', 'Variance', 'Status']
          const rows = filtered.map((s) => [
            `#${s.session_id ?? ''}`,
            String(s.cashier ?? '—').slice(0, 30),
            s.opened_at ? new Date(s.opened_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—',
            s.closed_at ? new Date(s.closed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—',
            String(s.transactions ?? '0'),
            `₱${Number(s.total_sales || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
            `${s.returns ?? 0} (₱${Number(s.return_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })})`,
            (s.variance || 0) === 0 ? '₱0' : `${(s.variance || 0) > 0 ? '+' : ''}₱${Number(s.variance || 0).toLocaleString()}`,
            String(s.status ?? ''),
          ])
          await exportTableToPdf({ title: 'Cashier Sessions', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} session(s)`, columns, rows, filename: 'manager-cashier-sessions.pdf' })
        }}
      />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Session</th>
                <th>Cashier</th>
                <th>Opened</th>
                <th>Closed</th>
                <th>Transactions</th>
                <th style={{ textAlign: 'right' }}>Sales</th>
                <th>Returns</th>
                <th>Variance</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} className="admin-spin" /> Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={10} className="admin-table-empty">No sessions found.</td></tr>
              ) : pg.slice(filtered).map(s => (
                <tr key={s.session_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 600 }}>#{s.session_id}</td>
                  <td className="admin-table-cell">{s.cashier}</td>
                  <td className="admin-table-cell">{new Date(s.opened_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="admin-table-cell">{s.closed_at ? new Date(s.closed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                  <td className="admin-table-cell">{s.transactions}</td>
                  <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 600 }}>₱{Number(s.total_sales || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="admin-table-cell" style={{ color: (s.returns || 0) > 0 ? 'rgba(239,68,68,0.9)' : 'inherit' }}>{s.returns} (₱{Number(s.return_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })})</td>
                  <td className="admin-table-cell" style={{ color: (s.variance || 0) < 0 ? 'rgba(239,68,68,0.9)' : (s.variance || 0) > 0 ? 'rgba(34,197,94,0.9)' : 'inherit', fontWeight: 600 }}>{(s.variance || 0) === 0 ? '₱0' : `${(s.variance || 0) > 0 ? '+' : ''}₱${Number(s.variance || 0).toLocaleString()}`}</td>
                  <td><ManagerBadge status={s.status} /></td>
                  <td><div className="admin-table-actions"><button type="button" className="admin-icon-btn admin-btn-view" title="View Session" onClick={() => setViewSession(s)}><FileSearch size={18} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>
      {viewSession && (
        <div className="admin-modal-backdrop" onClick={() => setViewSession(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Session #{viewSession.session_id} — {viewSession.cashier}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewSession(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><p className="admin-field-label">Status</p><ManagerBadge status={viewSession.status} /></div>
                <div><p className="admin-field-label">Opened At</p><p className="admin-field-value">{new Date(viewSession.opened_at).toLocaleString()}</p></div>
                <div><p className="admin-field-label">Closed At</p><p className="admin-field-value">{viewSession.closed_at ? new Date(viewSession.closed_at).toLocaleString() : 'Still open'}</p></div>
                <div><p className="admin-field-label">Opening Cash</p><p className="admin-field-value">₱{Number(viewSession.opening_cash || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p></div>
                <div><p className="admin-field-label">Transactions</p><p className="admin-field-value" style={{ fontWeight: 700 }}>{viewSession.transactions}</p></div>
                <div><p className="admin-field-label">Total Sales</p><p className="admin-field-value" style={{ fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>₱{Number(viewSession.total_sales ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p></div>
                <div><p className="admin-field-label">Returns</p><p className="admin-field-value" style={{ color: (viewSession.returns ?? 0) > 0 ? 'rgba(239,68,68,0.9)' : 'inherit' }}>{viewSession.returns ?? 0} (₱{Number(viewSession.return_amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })})</p></div>
                <div><p className="admin-field-label">Cash Variance</p><p className="admin-field-value" style={{ fontWeight: 700, color: (viewSession.variance ?? 0) < 0 ? 'rgba(239,68,68,0.9)' : (viewSession.variance ?? 0) > 0 ? 'rgba(251,191,36,0.9)' : 'rgba(34,197,94,0.9)' }}>{(viewSession.variance ?? 0) === 0 ? '₱0 (Balanced)' : `${(viewSession.variance ?? 0) > 0 ? '+' : ''}₱${Number(viewSession.variance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}</p></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
