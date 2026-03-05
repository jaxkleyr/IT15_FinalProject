/* ----------------------------------------------------------
   FILE: AccountingAuditLogModule.jsx
   PURPOSE: Personal audit trail from API — accounting actions
            with loading state, search, pagination, export.
   ---------------------------------------------------------- */

import React, { useState, useEffect } from 'react'
import { Search, X, FileDown, Loader2 } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

function formatTs(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  return isNaN(d.getTime()) ? String(ts) : d.toLocaleString()
}

export function AccountingAuditLogModule() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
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

  const filtered = logs.filter((l) => {
    if (!searchTerm.trim()) return true
    const s = searchTerm.toLowerCase()
    return (
      (l.module_name && l.module_name.toLowerCase().includes(s)) ||
      (l.action_type && l.action_type.toLowerCase().includes(s)) ||
      (l.details && l.details.toLowerCase().includes(s))
    )
  })
  const pg = usePagination(filtered.length, 1)
  const paged = pg.slice(filtered)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="My Audit Log" subtitle="Complete activity log for your accounting actions (from database)." />
      <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div className="admin-search-wrap" style={{ maxWidth: 360 }}>
          <Search size={16} className="admin-search-icon" />
          <input type="text" placeholder="Search audit logs..." className="admin-input admin-search-input" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          {searchTerm && <button type="button" className="admin-search-clear" onClick={() => setSearchTerm('')}><X size={16} /></button>}
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <button
            type="button"
            className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
            onClick={async () => {
              const columns = ['Timestamp', 'Module', 'Action', 'Details']
              const rows = filtered.map((l) => [formatTs(l.created_at), l.module_name ?? '—', l.action_type ?? '—', (l.details ?? '—').slice(0, 80)])
              await exportTableToPdf({ title: 'My Audit Log (Accounting)', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} entry(ies)`, columns, rows, filename: 'accounting-audit-log.pdf' })
            }}
          >
            <FileDown size={18} /> Export to PDF
          </button>
        </div>
      </div>
      <Card className="admin-table-card">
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
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32 }}>
                  <Loader2 size={24} className="admin-spin" style={{ display: 'block', margin: '0 auto 8px' }} />
                  Loading…
                </td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No audit logs found.</td></tr>
              ) : paged.map((l) => (
                <tr key={l.audit_log_id ?? l.auditLogId ?? l.created_at}>
                  <td style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)' }}>{formatTs(l.created_at)}</td>
                  <td style={{ fontWeight: 600 }}>{l.module_name ?? '—'}</td>
                  <td>{l.action_type ?? '—'}</td>
                  <td style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)' }}>{l.details ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > 10 && <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />}
      </Card>
    </div>
  )
}
