/* ============================================================
   FILE: CashSessionModule.jsx
   PURPOSE: Cash session management (open/close drawer) and
            historical session variance tracking. Backend-driven.
   ============================================================ */
import React, { useState, useEffect, useCallback } from 'react'
import {
  X,
  AlertTriangle,
  Clock,
  Banknote,
  DollarSign,
  CreditCard,
  RotateCcw,
  History,
  Lock,
  Loader2,
  RefreshCcw,
} from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { CashierBadge } from './_shared'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import '../../admin/admin-ui.css'

// --- Session Modal (Open / Close Cash) ---
function SessionModal({ isOpen, onClose, type, onConfirm, isSubmitting, error, expectedInDrawer }) {
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (isOpen) {
      setAmount('')
      setNotes('')
    }
  }, [isOpen])

  if (!isOpen || !type) return null

  const numAmount = parseFloat(amount)
  const isValidAmount = amount.trim() !== '' && !isNaN(numAmount) && (type === 'open' ? numAmount >= 0 : true)
  const expectedNum = expectedInDrawer != null ? Number(expectedInDrawer) : null

  return (
    <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && !isSubmitting && onClose()}>
      <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h3 className="admin-modal-title">{type === 'open' ? 'Open Cash Session' : 'Close Cash Session'}</h3>
          <button type="button" className="admin-modal-close" onClick={onClose} disabled={isSubmitting} aria-label="Close">
            <X size={22} />
          </button>
        </div>
        <div className="admin-modal-body">
          {error && (
            <div style={{ padding: 12, marginBottom: 16, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, fontSize: 13, color: 'rgba(239,68,68,0.95)' }}>
              {error}
            </div>
          )}
          {type === 'close' && expectedNum != null && !Number.isNaN(expectedNum) && (
            <div style={{ padding: 12, marginBottom: 16, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 8, fontSize: 13 }}>
              <p style={{ margin: 0, fontWeight: 600, color: 'rgba(255,255,255,0.95)' }}>Expected in drawer</p>
              <p style={{ margin: '4px 0 0', fontSize: '1.25rem', fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>₱{expectedNum.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
              <p style={{ margin: '6px 0 0', fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Count all cash in the drawer and enter the total below. Over/short will be calculated automatically.</p>
            </div>
          )}
          <div className="admin-modal-field">
            <label>{type === 'open' ? 'Opening float (cash in drawer at start)' : 'Total cash counted'}</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.5)' }}>₱</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="admin-input"
                style={{ paddingLeft: 32 }}
                placeholder="0.00"
                disabled={isSubmitting}
              />
            </div>
          </div>
          <div className="admin-modal-field">
            <label>Notes (optional)</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="admin-input"
              style={{ resize: 'none', minHeight: 80 }}
              placeholder="e.g. large bills, discrepancy reason..."
              disabled={isSubmitting}
            />
          </div>
          {type === 'close' && (
            <div style={{ padding: 12, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 8, fontSize: 12, color: 'rgba(251,191,36,0.95)', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>Expected = opening + cash sales − approved refunds. Variance (over/short) is saved for audit.</span>
            </div>
          )}
        </div>
        <div className="admin-modal-actions">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={isSubmitting}>Cancel</button>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            disabled={isSubmitting || !amount.trim() || (type === 'open' && (isNaN(numAmount) || numAmount < 0)) || (type === 'close' && (isNaN(numAmount) || numAmount < 0))}
            onClick={() => onConfirm(amount)}
          >
            {isSubmitting ? <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite', marginRight: 8 }} /> Please wait...</> : `Confirm ${type === 'open' ? 'Open' : 'Close'}`}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------
   COMPONENT: CashSessionModule
   PURPOSE: Lets the cashier open/close cash sessions via backend,
            shows current session status and today's stats,
            and displays session history from the database.
   ---------------------------------------------------------- */
export function CashSessionModule() {
  const userId = authService.getUserId()
  const [currentSession, setCurrentSession] = useState(null)
  const [sessionHistory, setSessionHistory] = useState([])
  const [todayStats, setTodayStats] = useState({ cash_sales_today: 0, refunds_today: 0 })
  const [loading, setLoading] = useState(true)
  const [modalType, setModalType] = useState(null)
  const [modalSubmitting, setModalSubmitting] = useState(false)
  const [modalError, setModalError] = useState(null)

  const fetchCurrentAndStats = useCallback(() => {
    if (userId == null) {
      setLoading(false)
      return
    }
    setLoading(true)
    Promise.all([
      managerApi.getCurrentCashSession(userId).catch(() => null),
      managerApi.getCashSessionTodayStats(userId).catch(() => ({ cash_sales_today: 0, refunds_today: 0 })),
    ])
      .then(([session, stats]) => {
        setCurrentSession(session && (session.session_id != null || session.sessionId != null) ? session : null)
        setTodayStats(stats || { cash_sales_today: 0, refunds_today: 0 })
      })
      .catch(() => {
        setCurrentSession(null)
        setTodayStats({ cash_sales_today: 0, refunds_today: 0 })
      })
      .finally(() => setLoading(false))
  }, [userId])

  const fetchHistory = useCallback(() => {
    if (userId == null) return
    managerApi.getCashSessionsHistory(userId)
      .then((list) => setSessionHistory(Array.isArray(list) ? list : []))
      .catch(() => setSessionHistory([]))
  }, [userId])

  useEffect(() => { fetchCurrentAndStats(); fetchHistory() }, [fetchCurrentAndStats, fetchHistory])
  useEffect(() => { if (!modalType) fetchHistory() }, [modalType, fetchHistory])

  const handleSessionConfirm = async (amount) => {
    if (userId == null) return
    const num = parseFloat(amount)
    if (isNaN(num) || (modalType === 'open' && num < 0)) return
    setModalSubmitting(true)
    setModalError(null)
    try {
      if (modalType === 'open') {
        await managerApi.openCashSession(userId, num)
        setCurrentSession(await managerApi.getCurrentCashSession(userId))
        setModalType(null)
      } else if (modalType === 'close' && currentSession) {
        const sessionId = currentSession.session_id ?? currentSession.sessionId
        await managerApi.closeCashSession(sessionId, num)
        setCurrentSession(null)
        setModalType(null)
        fetchCurrentAndStats()
      }
    } catch (err) {
      setModalError(err?.message || 'Request failed. Please try again.')
    } finally {
      setModalSubmitting(false)
    }
  }

  const isSessionOpen = currentSession != null
  const openingBalance = isSessionOpen ? (currentSession.opening_cash ?? 0) : 0
  const cashSalesToday = todayStats.cash_sales_today ?? 0
  const refundsToday = todayStats.refunds_today ?? 0
  const expectedDrawer = isSessionOpen ? openingBalance + cashSalesToday - refundsToday : 0

  return (
    <div className="admin-module admin-animate-fade-in">
      <SessionModal
        isOpen={!!modalType}
        onClose={() => { setModalType(null); setModalError(null) }}
        type={modalType}
        onConfirm={handleSessionConfirm}
        isSubmitting={modalSubmitting}
        error={modalError}
        expectedInDrawer={modalType === 'close' ? expectedDrawer : undefined}
      />
      <SectionHeader
        title="Cash Session Management"
        subtitle="Open with your starting float; only cash sales add to the drawer and approved refunds subtract. Count cash and close to record variance (over/short) for audit."
      />

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 24, color: 'rgba(255,255,255,0.6)' }}>
          <Loader2 size={24} style={{ animation: 'spin 1s linear infinite' }} />
          <span>Loading session status...</span>
        </div>
      ) : (
        <>
          {/* Session Status Banner */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, padding: '16px 20px', background: isSessionOpen ? 'rgba(34,197,94,0.08)' : 'rgba(148,163,184,0.08)', border: `1px solid ${isSessionOpen ? 'rgba(34,197,94,0.2)' : 'rgba(148,163,184,0.2)'}`, borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: isSessionOpen ? 'rgba(34,197,94,0.95)' : 'rgba(148,163,184,0.95)', boxShadow: isSessionOpen ? '0 0 8px rgba(34,197,94,0.4)' : 'none' }} />
              <span style={{ fontWeight: 600, color: 'rgba(255,255,255,0.9)', fontSize: 14 }}>
                Current Session: <CashierBadge status={isSessionOpen ? 'Open' : 'Closed'} />
              </span>
              {isSessionOpen && currentSession?.opened_at && (
                <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, marginLeft: 8 }}>
                  Opened {new Date(currentSession.opened_at).toLocaleString()}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              {!isSessionOpen ? (
                <button type="button" className="admin-btn admin-btn-primary" style={{ padding: '10px 24px' }} onClick={() => setModalType('open')} disabled={userId == null}>
                  <Clock size={18} /> Open Cash Session
                </button>
              ) : (
                <button type="button" className="admin-btn admin-btn-danger" style={{ padding: '10px 24px' }} onClick={() => setModalType('close')}>
                  <Lock size={18} /> Close Cash Session
                </button>
              )}
            </div>
          </div>

          {/* Stats Cards — session-scoped when session is open (industry standard) */}
          <div className="admin-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 32 }}>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Opening float</p>
                <div className="admin-stat-icon admin-stat-icon--blue">
                  <Banknote size={20} />
                </div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value">₱{Number(openingBalance).toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
              <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>Cash in drawer at session start</p>
            </Card>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Cash sales (this session)</p>
                <div className="admin-stat-icon admin-stat-icon--emerald">
                  <DollarSign size={20} />
                </div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value" style={{ color: 'rgba(34,197,94,0.95)' }}>₱{Number(cashSalesToday).toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
              <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>CASH payments only; card/online don&apos;t affect drawer</p>
            </Card>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Expected in drawer</p>
                <div className="admin-stat-icon admin-stat-icon--indigo">
                  <CreditCard size={20} />
                </div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value" style={{ color: 'rgba(167,139,250,0.95)' }}>₱{Number(expectedDrawer).toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
              <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>Opening + cash sales − refunds</p>
            </Card>
            <Card className="admin-stat-card admin-stat-card--box" hover>
              <div className="admin-stat-card-row admin-stat-card-row--top">
                <p className="admin-stat-label">Refunds (this session)</p>
                <div className="admin-stat-icon" style={{ background: 'rgba(239,68,68,0.15)', color: 'rgba(239,68,68,0.95)' }}>
                  <RotateCcw size={20} />
                </div>
              </div>
              <div className="admin-stat-card-row admin-stat-card-row--bottom">
                <h3 className="admin-stat-value" style={{ color: 'rgba(239,68,68,0.95)' }}>₱{Number(refundsToday).toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
              </div>
              <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>Approved refunds paid from drawer</p>
            </Card>
          </div>
        </>
      )}

      {/* Session History Table */}
      <SessionHistoryTable sessionHistory={sessionHistory} onRefresh={fetchHistory} loading={loading} />
    </div>
  )
}

// Session history table – data from backend
function SessionHistoryTable({ sessionHistory, onRefresh, loading }) {
  const [sessionStatusFilter, setSessionStatusFilter] = useState('All')
  const filtered = sessionHistory.filter((s) => sessionStatusFilter === 'All' || (s.status || 'Closed') === sessionStatusFilter)
  const pg = usePagination(filtered.length)
  const paged = pg.slice(filtered)

  return (
    <Card className="admin-table-card">
      <div className="admin-table-toolbar">
        <div className="admin-search-row">
          <div className="admin-toolbar-left">
            <h3 style={{ margin: 0, fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <History size={18} style={{ flexShrink: 0, color: 'rgba(167,139,250,0.9)' }} /> Session History
            </h3>
          </div>
          <div className="admin-toolbar-right" style={{ display: 'flex', gap: 10 }}>
            <select
              className="admin-select"
              value={sessionStatusFilter}
              onChange={(e) => setSessionStatusFilter(e.target.value)}
              style={{ height: 40, minWidth: 140 }}
              aria-label="Filter by status"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Session</th>
              <th>Opened</th>
              <th>Closed</th>
              <th style={{ textAlign: 'right' }}>Opening</th>
              <th style={{ textAlign: 'right' }}>Expected</th>
              <th style={{ textAlign: 'right' }}>Actual Close</th>
              <th style={{ textAlign: 'right' }}>Variance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr>
                <td colSpan={8} className="admin-table-cell" style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>
                  No session history yet. Open and close a cash session to see records here.
                </td>
              </tr>
            ) : (
              paged.map((s) => {
                const sid = s.session_id ?? s.sessionId
                const openedAt = s.opened_at ?? s.openedAt
                const closedAt = s.closed_at ?? s.closedAt
                const opening = Number(s.opening_cash ?? s.openingCash ?? 0)
                const expected = Number(s.expected_closing ?? s.expectedClosing ?? 0)
                const closing = Number(s.closing_cash ?? s.closingCash ?? 0)
                const variance = s.variance != null ? Number(s.variance) : (closing - expected)
                const status = s.status || 'Closed'
                return (
                  <tr key={sid}>
                    <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>#{sid}</td>
                    <td className="admin-table-cell">{openedAt ? new Date(openedAt).toLocaleString() : '—'}</td>
                    <td className="admin-table-cell">{closedAt ? new Date(closedAt).toLocaleString() : '—'}</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right' }}>₱{opening.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right' }}>₱{expected.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700 }}>₱{closing.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700, color: variance === 0 ? 'rgba(34,197,94,0.95)' : variance > 0 ? 'rgba(59,130,246,0.95)' : 'rgba(239,68,68,0.95)' }}>
                      {variance === 0 ? 'Exact' : variance > 0 ? `+₱${variance.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : `-₱${Math.abs(variance).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                    </td>
                    <td><CashierBadge status={status} /></td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
      <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
    </Card>
  )
}
