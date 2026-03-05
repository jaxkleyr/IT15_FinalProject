/* ============================================================
   FILE: CashierAuditLogModule.jsx
   PURPOSE: Personal cashier audit log from API — recent actions
            with loading state, search, and export.
   ============================================================ */
import React, { useState, useEffect } from 'react'
import { FileDown, Loader2 } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

function formatTs(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  return isNaN(d.getTime()) ? String(ts) : d.toLocaleString()
}

export function CashierAuditLogModule() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const userId = authService.getUserId()

  useEffect(() => {
    setLoading(true)
    if (userId == null) {
      setLogs([])
      setLoading(false)
      return
    }
    managerApi.getAuditLogs({ userId })
      .then((list) => setLogs(Array.isArray(list) ? list : []))
      .catch(() => setLogs([]))
      .finally(() => setLoading(false))
  }, [userId])

  const pg = usePagination(logs.length, 1)
  const paged = pg.slice(logs)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="My Audit Log" subtitle="History of your actions (from database)." />
      <Card className="admin-table-card">
        <div className="admin-table-toolbar">
          <div className="admin-search-row">
            <div className="admin-toolbar-left" />
            <div className="admin-toolbar-right">
              <button
                type="button"
                className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
                onClick={async () => {
                  const columns = ['Timestamp', 'Module', 'Action', 'Details']
                  const rows = logs.map((log) => [
                    formatTs(log.created_at),
                    log.module_name ?? '—',
                    log.action_type ?? '—',
                    (log.details ?? '—').slice(0, 80),
                  ])
                  await exportTableToPdf({
                    title: 'My Audit Log (Cashier)',
                    subtitle: `Exported ${new Date().toLocaleString()} • ${logs.length} entry(ies)`,
                    columns,
                    rows,
                    filename: 'cashier-audit-log.pdf',
                  })
                }}
                title="Export to PDF"
                aria-label="Export to PDF"
              >
                <FileDown size={18} /> Export to PDF
              </button>
            </div>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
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
                <tr><td colSpan={4} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}>
                  <Loader2 size={24} className="admin-spin" style={{ display: 'block', margin: '0 auto 8px' }} />
                  Loading…
                </td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={4} className="admin-table-empty">No audit log entries found.</td></tr>
              ) : (
                paged.map((log) => (
                  <tr key={log.audit_log_id ?? log.auditLogId ?? log.created_at ?? log.details}>
                    <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontSize: 13, color: 'var(--muted, rgba(255,255,255,0.5))' }}>{formatTs(log.created_at)}</td>
                    <td className="admin-table-cell" style={{ color: 'var(--accent, rgba(167,139,250,0.95))', fontWeight: 600 }}>{log.module_name ?? '—'}</td>
                    <td className="admin-table-cell">{log.action_type ?? '—'}</td>
                    <td className="admin-table-cell">{log.details ?? '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {logs.length > 10 && <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />}
      </Card>
    </div>
  )
}
