/* ----------------------------------------------------------
   FILE: BankReconciliationModule.jsx
   PURPOSE: Manual bank reconciliation. User enters:
            - Book balance (from system)
            - Bank statement balance
            - Outstanding deposits (in books, not yet in bank)
            - Outstanding checks/payments (in books, not yet in bank)
            - Bank charges/credits not yet in books
            Computes adjusted balances and verifies they match.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, Save } from 'lucide-react'
import { formatCurrency } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import { poseraApiService } from '../../../services/poseraApiService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

const STORAGE_KEY_PREFIX = 'posera_acct_bankrecon_'
function storageKey() {
  return `${STORAGE_KEY_PREFIX}${authService.getCompanyId() ?? 'default'}`
}
function apiSaveRecon(reconData) {
  const cid = authService.getCompanyId()
  if (!cid) return
  poseraApiService.put(`/api/accounting-data/${cid}/bankrecon`, { data: JSON.stringify(reconData) })
}

const BLANK_RECON = {
  statementDate: new Date().toISOString().slice(0, 10),
  bookBalance: '',
  bankBalance: '',
  outstandingDeposits: [],
  outstandingPayments: [],
  bankCharges: [],
  bankCredits: [],
  notes: '',
}

function newItem() {
  return { id: crypto.randomUUID(), date: new Date().toISOString().slice(0, 10), description: '', amount: '' }
}

function sumItems(items) {
  return items.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0)
}

/* ────────────────────────────────────────────────────────────
   AdjustmentTable — proper table UI for reconciliation items
   ──────────────────────────────────────────────────────────── */
function AdjustmentTable({ sign, label, items, onAdd, onRemove, onChange, accentColor }) {
  const subtotal = sumItems(items)
  const isPositive = sign === '+'

  return (
    <div style={{ marginBottom: 18 }}>
      {/* Section header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 14px', borderRadius: '8px 8px 0 0',
        background: isPositive ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
        border: `1px solid ${isPositive ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
        borderBottom: 'none',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 22, height: 22, borderRadius: 6, fontWeight: 800, fontSize: '0.9rem',
            background: isPositive ? 'rgba(34,197,94,0.18)' : 'rgba(239,68,68,0.18)',
            color: isPositive ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.9)',
          }}>{sign}</span>
          <span style={{ fontWeight: 600, fontSize: '0.84rem', color: 'rgba(255,255,255,0.8)' }}>{label}</span>
        </div>
        {items.length > 0 && (
          <span style={{ fontWeight: 800, fontSize: '0.88rem', color: accentColor }}>
            {formatCurrency(subtotal)}
          </span>
        )}
      </div>

      {/* Table body */}
      <div style={{
        border: `1px solid ${isPositive ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)'}`,
        borderTop: 'none', borderRadius: '0 0 8px 8px', overflow: 'hidden',
      }}>
        {items.length > 0 && (
          <div style={{
            display: 'grid', gridTemplateColumns: '148px 1fr 110px 38px',
            columnGap: 8, padding: '5px 10px', background: 'rgba(255,255,255,0.04)',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}>
            {['Date', 'Description', 'Amount', ''].map((h) => (
              <div key={h} style={{ fontSize: '0.71rem', fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: h === 'Amount' ? 'right' : 'left' }}>{h}</div>
            ))}
          </div>
        )}

        {items.length === 0 ? (
          <div style={{ padding: '12px 16px', textAlign: 'center', color: 'rgba(255,255,255,0.25)', fontSize: '0.81rem', fontStyle: 'italic' }}>
            No entries yet
          </div>
        ) : (
          items.map((item, idx) => (
            <div key={item.id} style={{
              display: 'grid', gridTemplateColumns: '148px 1fr 110px 38px',
              columnGap: 8, alignItems: 'center', padding: '5px 10px',
              background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)',
              borderBottom: idx < items.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
            }}>
              {/* Date — overflow:hidden clips the native calendar icon to its column */}
              <div style={{ overflow: 'hidden', minWidth: 0 }}>
                <input
                  type="date"
                  className="admin-input"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '5px 6px', fontSize: '0.81rem', minWidth: 0, height: 'auto' }}
                  value={item.date}
                  onChange={(e) => onChange(item.id, 'date', e.target.value)}
                />
              </div>
              {/* Description */}
              <div style={{ overflow: 'hidden', minWidth: 0 }}>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Description"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '5px 8px', fontSize: '0.81rem', minWidth: 0, height: 'auto' }}
                  value={item.description}
                  onChange={(e) => onChange(item.id, 'description', e.target.value)}
                />
              </div>
              {/* Amount */}
              <div style={{ overflow: 'hidden', minWidth: 0 }}>
                <input
                  type="number"
                  className="admin-input"
                  placeholder="0.00"
                  min={0}
                  step="0.01"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '5px 6px', fontSize: '0.81rem', textAlign: 'right', fontFamily: 'monospace', minWidth: 0, height: 'auto' }}
                  value={item.amount}
                  onChange={(e) => onChange(item.id, 'amount', e.target.value)}
                />
              </div>
              {/* Delete */}
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <button
                  type="button"
                  className="admin-icon-btn admin-icon-btn-danger"
                  onClick={() => onRemove(item.id)}
                  title="Remove"
                  style={{ width: 28, height: 28, flexShrink: 0 }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))
        )}

        {/* Add Row button */}
        <button
          type="button"
          onClick={onAdd}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            width: '100%', padding: '8px 0',
            background: 'rgba(255,255,255,0.025)',
            border: 'none',
            borderTop: `1px dashed ${isPositive ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
            color: isPositive ? 'rgba(34,197,94,0.75)' : 'rgba(239,68,68,0.75)',
            cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600,
            transition: 'background 0.15s, color 0.15s',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.color = isPositive ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.025)'; e.currentTarget.style.color = isPositive ? 'rgba(34,197,94,0.75)' : 'rgba(239,68,68,0.75)' }}
        >
          <Plus size={14} />
          Add Row
        </button>
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   FormulaRow — shows a single calculation line
   ──────────────────────────────────────────────────────────── */
function FormulaRow({ sign, label, value, color, last = false }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: last ? '10px 0 2px' : '7px 0',
      borderTop: last ? '2px solid rgba(255,255,255,0.12)' : '1px solid rgba(255,255,255,0.05)',
      marginTop: last ? 6 : 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {sign && (
          <span style={{ fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 700, color: sign === '+' ? 'rgba(34,197,94,0.7)' : 'rgba(239,68,68,0.7)', minWidth: 14 }}>{sign}</span>
        )}
        <span style={{ fontSize: last ? '0.88rem' : '0.83rem', fontWeight: last ? 700 : 400, color: last ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.6)', paddingLeft: sign ? 0 : 22 }}>
          {label}
        </span>
      </div>
      <span style={{ fontFamily: 'monospace', fontSize: last ? '0.95rem' : '0.85rem', fontWeight: last ? 800 : 500, color: color || (last ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.65)') }}>
        {formatCurrency(value)}
      </span>
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   Main component
   ──────────────────────────────────────────────────────────── */
export function BankReconciliationModule() {
  const [recon, setRecon] = useState(() => {
    try {
      const stored = localStorage.getItem(storageKey())
      if (stored) return JSON.parse(stored)
    } catch { /* ignore */ }
    return { ...BLANK_RECON }
  })
  const [pettyCash, setPettyCash] = useState({ balance: 0 })
  const [loadingPc, setLoadingPc] = useState(true)
  const [savedFlash, setSavedFlash] = useState(false)

  // Load from backend on mount; update local and state
  useEffect(() => {
    const cid = authService.getCompanyId()
    if (cid) {
      poseraApiService.get(`/api/accounting-data/${cid}/bankrecon`).then((res) => {
        if (res.ok && res.data?.data) {
          try {
            const parsed = JSON.parse(res.data.data)
            if (parsed && typeof parsed === 'object') {
              const merged = { ...BLANK_RECON, ...parsed }
              setRecon(merged)
              try { localStorage.setItem(storageKey(), JSON.stringify(merged)) } catch { /* ignore */ }
            }
          } catch { /* keep localStorage cache */ }
        }
      }).catch(() => {})
    }
    managerApi.getPettyCashBalance()
      .then((pc) => setPettyCash(pc || { balance: 0 }))
      .catch(() => {})
      .finally(() => setLoadingPc(false))
  }, [])

  // Always persist the latest state; use functional updater to avoid stale closure
  function update(patchOrFn) {
    setRecon((prev) => {
      const next = typeof patchOrFn === 'function' ? patchOrFn(prev) : { ...prev, ...patchOrFn }
      try { localStorage.setItem(storageKey(), JSON.stringify(next)) } catch { /* ignore */ }
      apiSaveRecon(next)
      return next
    })
  }

  function handleField(field, value) {
    update((prev) => ({ ...prev, [field]: value }))
  }
  function handleItemAdd(listKey) {
    update((prev) => ({ ...prev, [listKey]: [...prev[listKey], newItem()] }))
  }
  function handleItemRemove(listKey, id) {
    update((prev) => ({ ...prev, [listKey]: prev[listKey].filter((i) => i.id !== id) }))
  }
  function handleItemChange(listKey, id, field, value) {
    update((prev) => ({ ...prev, [listKey]: prev[listKey].map((i) => i.id === id ? { ...i, [field]: value } : i) }))
  }
  function handleSave() {
    try { localStorage.setItem(storageKey(), JSON.stringify(recon)) } catch { /* ignore */ }
    apiSaveRecon(recon)
    setSavedFlash(true)
    setTimeout(() => setSavedFlash(false), 2000)
  }

  function handleReset() {
    if (!window.confirm('Clear all reconciliation entries? This cannot be undone.')) return
    const blank = { ...BLANK_RECON }
    setRecon(blank)
    try { localStorage.removeItem(storageKey()) } catch { /* ignore */ }
    apiSaveRecon(blank)
  }

  // ── Reconciliation Math ──
  const bookBalance = parseFloat(recon.bookBalance) || 0
  const bankBalance = parseFloat(recon.bankBalance) || 0
  const totalOutDeposits = sumItems(recon.outstandingDeposits)
  const totalOutPayments = sumItems(recon.outstandingPayments)
  const totalBankCharges = sumItems(recon.bankCharges)
  const totalBankCredits = sumItems(recon.bankCredits)
  const adjustedBankBalance = bankBalance + totalOutDeposits - totalOutPayments
  const adjustedBookBalance = bookBalance - totalBankCharges + totalBankCredits
  const difference = Math.abs(adjustedBankBalance - adjustedBookBalance)
  const isReconciled = difference < 1

  async function handleExport() {
    const depositRows = recon.outstandingDeposits.map((i) => [`  ${i.date}  ${i.description || '—'}`, formatCurrency(parseFloat(i.amount) || 0)])
    const paymentRows = recon.outstandingPayments.map((i) => [`  ${i.date}  ${i.description || '—'}`, `(${formatCurrency(parseFloat(i.amount) || 0)})`])
    const chargeRows = recon.bankCharges.map((i) => [`  ${i.date}  ${i.description || '—'}`, `(${formatCurrency(parseFloat(i.amount) || 0)})`])
    const creditRows = recon.bankCredits.map((i) => [`  ${i.date}  ${i.description || '—'}`, formatCurrency(parseFloat(i.amount) || 0)])
    await exportTableToPdf({
      title: 'Bank Reconciliation Statement',
      subtitle: `Statement Date: ${recon.statementDate}`,
      columns: ['Item', 'Amount'],
      rows: [
        ['BANK SIDE', ''],
        ['Balance per Bank Statement', formatCurrency(bankBalance)],
        ...(depositRows.length ? [['Add: Outstanding Deposits', ''], ...depositRows] : [['Add: Outstanding Deposits', formatCurrency(0)]]),
        ...(paymentRows.length ? [['Less: Outstanding Payments', ''], ...paymentRows] : [['Less: Outstanding Payments', formatCurrency(0)]]),
        ['ADJUSTED BANK BALANCE', formatCurrency(adjustedBankBalance)],
        ['', ''],
        ['BOOK SIDE', ''],
        ['Balance per Books', formatCurrency(bookBalance)],
        ...(chargeRows.length ? [['Less: Bank Charges', ''], ...chargeRows] : [['Less: Bank Charges', formatCurrency(0)]]),
        ...(creditRows.length ? [['Add: Bank Credits', ''], ...creditRows] : [['Add: Bank Credits', formatCurrency(0)]]),
        ['ADJUSTED BOOK BALANCE', formatCurrency(adjustedBookBalance)],
        ['', ''],
        ['DIFFERENCE', formatCurrency(difference)],
        [isReconciled ? '✓ RECONCILED' : '✗ NOT RECONCILED', ''],
        ['Notes', recon.notes || '—'],
      ],
      filename: 'bank-reconciliation.pdf',
    })
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Bank Reconciliation"
        subtitle="Compare your book records against the bank statement. Adjust for timing differences to arrive at matching adjusted balances."
      />

      {/* ── Toolbar ── */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Statement Date</span>
          <input
            type="date"
            className="admin-input"
            style={{ width: 165, padding: '7px 10px', fontSize: '0.85rem' }}
            value={recon.statementDate}
            onChange={(e) => handleField('statementDate', e.target.value)}
          />
        </div>
        <button
          type="button"
          className="admin-btn"
          onClick={handleSave}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            background: savedFlash ? 'rgba(34,197,94,0.18)' : 'rgba(255,255,255,0.07)',
            border: `1.5px solid ${savedFlash ? 'rgba(34,197,94,0.5)' : 'rgba(255,255,255,0.14)'}`,
            color: savedFlash ? 'rgba(34,197,94,0.95)' : 'rgba(255,255,255,0.75)',
            transition: 'all 0.25s',
          }}
        >
          <Save size={14} />
          {savedFlash ? 'Saved ✓' : 'Save'}
        </button>
        <button type="button" className="admin-btn admin-btn-primary" onClick={handleExport}>Export PDF</button>
        <button type="button" className="admin-btn admin-btn-danger-outline" onClick={handleReset}>Reset All</button>
        {/* Status badge */}
        <div style={{
          marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8,
          padding: '7px 18px', borderRadius: 8, fontWeight: 700, fontSize: '0.84rem',
          background: isReconciled ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
          border: `1.5px solid ${isReconciled ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)'}`,
          color: isReconciled ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.9)',
        }}>
          <span style={{ fontSize: '1rem' }}>{isReconciled ? '✓' : '✗'}</span>
          {isReconciled ? 'Reconciled' : `Difference: ${formatCurrency(difference)}`}
        </div>
      </div>

      {/* ── Step 1: Starting balances ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
        {/* Book Balance */}
        <Card className="admin-card" style={{ padding: '18px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'rgba(59,130,246,0.9)', flexShrink: 0 }} />
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(59,130,246,0.9)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Balance per Books</span>
          </div>
          <input
            type="number"
            className="admin-input"
            placeholder="0.00"
            min={0}
            step="0.01"
            style={{ width: '100%', padding: '9px 12px', fontSize: '1.05rem', fontFamily: 'monospace', textAlign: 'right' }}
            value={recon.bookBalance}
            onChange={(e) => handleField('bookBalance', e.target.value)}
          />
          {!loadingPc && Number(pettyCash?.balance) > 0 && (
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              style={{ marginTop: 8, width: '100%', fontSize: '0.78rem', padding: '5px 10px' }}
              onClick={() => handleField('bookBalance', String(Number(pettyCash.balance) || 0))}
            >
              Use Petty Cash Balance — {formatCurrency(Number(pettyCash.balance))}
            </button>
          )}
          <div style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.35)', marginTop: 7, lineHeight: 1.5 }}>
            Ending balance in your general ledger or petty cash fund for this period.
          </div>
        </Card>

        {/* Bank Balance */}
        <Card className="admin-card" style={{ padding: '18px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'rgba(167,139,250,0.9)', flexShrink: 0 }} />
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(167,139,250,0.9)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Balance per Bank Statement</span>
          </div>
          <input
            type="number"
            className="admin-input"
            placeholder="0.00"
            min={0}
            step="0.01"
            style={{ width: '100%', padding: '9px 12px', fontSize: '1.05rem', fontFamily: 'monospace', textAlign: 'right' }}
            value={recon.bankBalance}
            onChange={(e) => handleField('bankBalance', e.target.value)}
          />
          <div style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.35)', marginTop: 7, lineHeight: 1.5 }}>
            Ending balance shown on the official bank statement for the statement date above.
          </div>
        </Card>
      </div>

      {/* ── Step 2: Adjustments (two columns) ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>

        {/* Bank-side */}
        <Card className="admin-card" style={{ padding: '18px 22px' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(167,139,250,0.8)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16, paddingBottom: 10, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            Bank-Side Adjustments
          </div>

          <AdjustmentTable
            sign="+"
            label="Outstanding Deposits (in books, not yet cleared)"
            items={recon.outstandingDeposits}
            accentColor="rgba(34,197,94,0.9)"
            onAdd={() => handleItemAdd('outstandingDeposits')}
            onRemove={(id) => handleItemRemove('outstandingDeposits', id)}
            onChange={(id, f, v) => handleItemChange('outstandingDeposits', id, f, v)}
          />

          <AdjustmentTable
            sign="−"
            label="Outstanding Payments / Uncleared Checks"
            items={recon.outstandingPayments}
            accentColor="rgba(239,68,68,0.85)"
            onAdd={() => handleItemAdd('outstandingPayments')}
            onRemove={(id) => handleItemRemove('outstandingPayments', id)}
            onChange={(id, f, v) => handleItemChange('outstandingPayments', id, f, v)}
          />

          {/* Formula */}
          <div style={{ marginTop: 4, padding: '12px 14px', borderRadius: 8, background: 'rgba(167,139,250,0.06)', border: '1px solid rgba(167,139,250,0.18)' }}>
            <FormulaRow label="Bank Statement Balance" value={bankBalance} />
            <FormulaRow sign="+" label={`Outstanding Deposits (${recon.outstandingDeposits.length})`} value={totalOutDeposits} color="rgba(34,197,94,0.8)" />
            <FormulaRow sign="−" label={`Outstanding Payments (${recon.outstandingPayments.length})`} value={totalOutPayments} color="rgba(239,68,68,0.75)" />
            <FormulaRow label="Adjusted Bank Balance" value={adjustedBankBalance} color="rgba(167,139,250,0.95)" last />
          </div>
        </Card>

        {/* Book-side */}
        <Card className="admin-card" style={{ padding: '18px 22px' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(59,130,246,0.8)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16, paddingBottom: 10, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            Book-Side Adjustments
          </div>

          <AdjustmentTable
            sign="−"
            label="Bank Charges not yet recorded in books"
            items={recon.bankCharges}
            accentColor="rgba(239,68,68,0.85)"
            onAdd={() => handleItemAdd('bankCharges')}
            onRemove={(id) => handleItemRemove('bankCharges', id)}
            onChange={(id, f, v) => handleItemChange('bankCharges', id, f, v)}
          />

          <AdjustmentTable
            sign="+"
            label="Bank Credits not yet recorded in books"
            items={recon.bankCredits}
            accentColor="rgba(34,197,94,0.9)"
            onAdd={() => handleItemAdd('bankCredits')}
            onRemove={(id) => handleItemRemove('bankCredits', id)}
            onChange={(id, f, v) => handleItemChange('bankCredits', id, f, v)}
          />

          {/* Formula */}
          <div style={{ marginTop: 4, padding: '12px 14px', borderRadius: 8, background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.18)' }}>
            <FormulaRow label="Balance per Books" value={bookBalance} />
            <FormulaRow sign="−" label={`Bank Charges (${recon.bankCharges.length})`} value={totalBankCharges} color="rgba(239,68,68,0.75)" />
            <FormulaRow sign="+" label={`Bank Credits (${recon.bankCredits.length})`} value={totalBankCredits} color="rgba(34,197,94,0.8)" />
            <FormulaRow label="Adjusted Book Balance" value={adjustedBookBalance} color="rgba(59,130,246,0.95)" last />
          </div>
        </Card>
      </div>

      {/* ── Step 3: Reconciliation check ── */}
      <Card className="admin-card" style={{ padding: '20px 24px', marginBottom: 16 }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16 }}>
          Reconciliation Check
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 16 }}>
          {[
            { label: 'Adj. Bank Balance', value: adjustedBankBalance, color: 'rgba(167,139,250,0.95)' },
            { label: 'Adj. Book Balance', value: adjustedBookBalance, color: 'rgba(59,130,246,0.95)' },
            { label: 'Difference', value: difference, color: isReconciled ? 'rgba(34,197,94,0.9)' : 'rgba(239,68,68,0.95)' },
            { label: 'Status', value: isReconciled ? '✓ Reconciled' : '✗ Not Reconciled', isText: true, color: isReconciled ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.9)' },
          ].map((c) => (
            <div key={c.label} style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.4)', marginBottom: 5, fontWeight: 600 }}>{c.label}</div>
              <div style={{ fontSize: c.isText ? '0.9rem' : '1.05rem', fontWeight: 800, color: c.color, fontFamily: c.isText ? undefined : 'monospace' }}>
                {c.isText ? c.value : formatCurrency(c.value)}
              </div>
            </div>
          ))}
        </div>

        <div style={{
          padding: '12px 18px', borderRadius: 8,
          background: isReconciled ? 'rgba(34,197,94,0.07)' : 'rgba(239,68,68,0.07)',
          border: `1.5px solid ${isReconciled ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
        }}>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: isReconciled ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.9)' }}>
            {isReconciled
              ? '✓ Reconciliation complete — Adjusted Bank Balance equals Adjusted Book Balance.'
              : `✗ Books not reconciled — remaining difference of ${formatCurrency(difference)}. Check for missing or incorrect entries in both sides.`}
          </div>
        </div>
      </Card>

      {/* ── Notes ── */}
      <Card className="admin-card" style={{ padding: '18px 22px' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 8 }}>Notes / Remarks</div>
        <textarea
          className="admin-input"
          rows={3}
          style={{ width: '100%', resize: 'vertical', padding: '8px 12px', fontSize: '0.88rem', boxSizing: 'border-box' }}
          placeholder="Optional notes about this reconciliation period…"
          value={recon.notes}
          onChange={(e) => handleField('notes', e.target.value)}
        />
        <div style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.28)', marginTop: 6 }}>
          Entries are saved to browser storage per company. Use the Save button in the toolbar to manually confirm.
        </div>
      </Card>
    </div>
  )
}
