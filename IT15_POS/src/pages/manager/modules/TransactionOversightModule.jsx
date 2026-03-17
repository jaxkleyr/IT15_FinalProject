/* ======================================================================
   TRANSACTION OVERSIGHT MODULE
   Manager can view all store transactions (actual data) with filtering.
   ====================================================================== */

import React, { useState, useEffect, useCallback } from 'react'
import { FileSearch, X, Loader2 } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function TransactionOversightModule() {
  const { showError } = useManagerToast()
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const tb = useTableToolbar(['All', 'Completed', 'Refunded', 'Voided'])
  const [viewTx, setViewTx] = useState(null)

  const fetchTransactions = useCallback(() => {
    setLoading(true)
    managerApi.getTransactionsReport(tb.appliedFrom || null, tb.appliedTo || null)
      .then((list) => setTransactions(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load transactions.')
        setTransactions([])
      })
      .finally(() => setLoading(false))
  }, [showError, tb.appliedFrom, tb.appliedTo])

  useEffect(() => { fetchTransactions() }, [fetchTransactions])

  useEffect(() => {
    const t = setInterval(fetchTransactions, 30000)
    return () => clearInterval(t)
  }, [fetchTransactions])

  const filtered = transactions.filter(tx => {
    if (tb.searchTerm && !(
      String(tx.sale_id).includes(tb.searchTerm) ||
      (tx.cashier || '').toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
      (tx.payment_method || '').toLowerCase().includes(tb.searchTerm.toLowerCase())
    )) return false
    if (tb.statusFilter !== 'All' && tx.status !== tb.statusFilter) return false
    if (tx.sale_date && !tb.inRange(tx.sale_date)) return false
    return true
  })
  const pg = usePagination(filtered.length)

  const completed = transactions.filter(t => t.status === 'Completed')
  const totalRevenue = completed.reduce((s, t) => s + (t.total_amount || 0), 0)
  const refundsVoids = transactions.filter(t => t.status === 'Refunded' || t.status === 'Voided').length
  const avgTx = completed.length > 0 ? totalRevenue / completed.length : 0

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Transaction Oversight" subtitle="View all store transactions from cashier activity. Data comes from Cashier role (sales, refunds). Real data from database." />

      <div className="admin-stats-grid" style={{ marginBottom: 24 }}>
        <Card className="admin-stat-card" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Total Transactions</p>
          </div>
          <h3 className="admin-stat-value">{loading ? '—' : transactions.length}</h3>
        </Card>
        <Card className="admin-stat-card" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Total Revenue</p>
          </div>
          <h3 className="admin-stat-value">₱{loading ? '—' : totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
        </Card>
        <Card className="admin-stat-card" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Refunds / Voids</p>
          </div>
          <h3 className="admin-stat-value" style={{ color: 'rgba(239,68,68,0.95)' }}>{loading ? '—' : refundsVoids}</h3>
        </Card>
        <Card className="admin-stat-card" hover>
          <div className="admin-stat-card-row admin-stat-card-row--top">
            <p className="admin-stat-label">Avg Transaction</p>
          </div>
          <h3 className="admin-stat-value">₱{loading ? '—' : Math.round(avgTx).toLocaleString()}</h3>
        </Card>
      </div>

      <Card className="admin-table-card">
        <TableToolbar
        {...tb.toolbarProps}
        searchPlaceholder="Search by ID, cashier, method..."
        onExportPdf={async () => {
          const columns = ['TXN ID', 'Date & Time', 'Cashier', 'Items', 'Payment', 'Status', 'Total']
          const rows = filtered.map((tx) => [
            `#${tx.sale_id ?? ''}`,
            tx.sale_date ? `${new Date(tx.sale_date).toLocaleDateString()} ${new Date(tx.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '—',
            String(tx.cashier ?? '—').slice(0, 30),
            `${tx.items_count ?? (tx.items || []).length} items`,
            String(tx.payment_method ?? ''),
            String(tx.status ?? ''),
            `₱${Number(tx.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
          ])
          await exportTableToPdf({ title: 'Transaction Oversight', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} transaction(s)`, columns, rows, filename: 'manager-transactions.pdf' })
        }}
      />
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>TXN ID</th>
                <th>Date & Time</th>
                <th>Cashier</th>
                <th>Items</th>
                <th>Payment</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Total</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}><Loader2 size={24} className="admin-spin" /> Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="admin-table-empty">No transactions found.</td></tr>
              ) : pg.slice(filtered).map(tx => (
                <tr key={tx.sale_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 600 }}>#{tx.sale_id}</td>
                  <td className="admin-table-cell">{tx.sale_date ? `${new Date(tx.sale_date).toLocaleDateString()} ${new Date(tx.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '—'}</td>
                  <td className="admin-table-cell">{tx.cashier}</td>
                  <td className="admin-table-cell">{tx.items_count ?? (tx.items || []).length} items</td>
                  <td><ManagerBadge status={tx.payment_method} /></td>
                  <td><ManagerBadge status={tx.status} /></td>
                  <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700 }}>₱{Number(tx.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td><div className="admin-table-actions"><button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewTx(tx)}><FileSearch size={18} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>

      {viewTx && (
        <div className="admin-modal-backdrop" onClick={() => setViewTx(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Transaction #{viewTx.sale_id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewTx(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div><p className="admin-field-label">Date</p><p className="admin-field-value">{new Date(viewTx.sale_date).toLocaleDateString()}</p></div>
                <div><p className="admin-field-label">Time</p><p className="admin-field-value">{new Date(viewTx.sale_date).toLocaleTimeString()}</p></div>
                <div><p className="admin-field-label">Cashier</p><p className="admin-field-value">{viewTx.cashier}</p></div>
                <div><p className="admin-field-label">Payment</p><p className="admin-field-value">{viewTx.payment_method}</p></div>
                <div><p className="admin-field-label">Status</p><ManagerBadge status={viewTx.status} /></div>
                <div><p className="admin-field-label">Total</p><p className="admin-field-value" style={{ fontWeight: 700, fontSize: '1.1rem' }}>₱{Number(viewTx.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p></div>
              </div>
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                <p className="admin-field-label" style={{ marginBottom: 8 }}>Items Purchased</p>
                {(viewTx.items || []).map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.9rem', color: 'rgba(255,255,255,0.85)' }}>
                    <span>{item.qty}x {item.name}</span>
                    <span style={{ fontWeight: 600 }}>₱{(item.qty * item.price).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
