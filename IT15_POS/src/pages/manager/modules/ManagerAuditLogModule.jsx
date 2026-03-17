/* ----------------------------------------------------------
   COMPONENT: ManagerAuditLogModule
   PURPOSE: Manager's action history - timestamp, module, action
            type, details. Search and date range filter.
   ---------------------------------------------------------- */

import React, { useState, useEffect } from 'react'
import { TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

export function ManagerAuditLogModule() {
  const { showError } = useManagerToast()
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const tb = useTableToolbar(['All'])

  useEffect(() => {
    setLoading(true)
    const user = authService.getUser()
    managerApi.getAuditLogs({ userId: user?.id })
      .then((list) => setLogs(Array.isArray(list) ? list : []))
      .catch((err) => {
        showError(err && err.message ? err.message : 'Failed to load audit logs.')
        setLogs([])
      })
      .finally(() => setLoading(false))
  }, [showError])

  const filtered = logs.filter(log => {
    if (tb.searchTerm && !(
      (log.module_name || '').toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
      (log.details || '').toLowerCase().includes(tb.searchTerm.toLowerCase())
    )) return false
    if (log.created_at && !tb.inRange(log.created_at)) return false
    return true
  })
  const pg = usePagination(filtered.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="My Audit Log" subtitle="History of your recent actions (from database)." />
      <Card className="admin-table-card admin-table-card--supplier-pricing">
        <div className="admin-table-card-header">
          <h3 className="admin-table-card-title">My Audit Log</h3>
          <p className="admin-table-card-subtitle">History of your recent actions (from database).</p>
        </div>
        <TableToolbar
          {...tb.toolbarProps}
          searchPlaceholder="Search audit logs..."
          onExportPdf={async () => {
            const columns = ['Timestamp', 'Module', 'Action', 'Details']
            const rows = filtered.map((log) => [
              log.created_at ? new Date(log.created_at).toLocaleString() : '—',
              String(log.module_name ?? '—').slice(0, 30),
              String(log.action_type ?? '—').slice(0, 40),
              String(log.details ?? '—').slice(0, 60),
            ])
            await exportTableToPdf({ title: 'Manager Audit Log', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} entry(ies)`, columns, rows, filename: 'manager-audit-log.pdf' })
          }}
        />
        <div className="admin-table-wrap">
          <table className="admin-table admin-table--striped">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Module</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}>Loading…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={4} className="admin-table-empty">No audit log entries found.</td></tr>
              ) : pg.slice(filtered).map((log) => (
                <tr key={log.audit_log_id ?? log.auditLogId ?? log.created_at}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>{log.created_at ? new Date(log.created_at).toLocaleString() : '—'}</td>
                  <td className="admin-table-cell" style={{ color: 'rgba(167,139,250,0.95)', fontWeight: 600 }}>{log.module_name ?? '—'}</td>
                  <td className="admin-table-cell">{log.action_type ?? '—'}</td>
                  <td className="admin-table-cell">{log.details ?? '—'}</td>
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
