/* ----------------------------------------------------------
   FILE: TrialBalanceModule.jsx
   PURPOSE: Trial balance — all debit and credit account balances
            for a selected period. Derived from P&L report data.
            Revenues → Credit column, Expenses → Debit column.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { RefreshCcw, Loader2 } from 'lucide-react'
import { formatCurrency } from './_shared'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'

const DEFAULT_FROM = new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10)
const DEFAULT_TO = new Date().toISOString().slice(0, 10)

function dateToStr(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function fmtDateDisplay(isoStr) {
  return new Date(isoStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/** Maps a P&L line label to an approximate account code */
function guessAccountCode(label, type) {
  const normalized = label.toLowerCase()
  if (type === 'revenue') {
    if (normalized.includes('sales')) return '4100'
    if (normalized.includes('service')) return '4200'
    if (normalized.includes('other')) return '4900'
    return '4000'
  }
  // expenses
  if (normalized.includes('cogs') || normalized.includes('cost of')) return '5100'
  if (normalized.includes('salary') || normalized.includes('wage') || normalized.includes('payroll')) return '5200'
  if (normalized.includes('rent')) return '5300'
  if (normalized.includes('utility') || normalized.includes('electric')) return '5400'
  if (normalized.includes('internet') || normalized.includes('commun')) return '5500'
  if (normalized.includes('market') || normalized.includes('advertis')) return '5600'
  if (normalized.includes('tax')) return '5700'
  if (normalized.includes('depreciation')) return '5800'
  if (normalized.includes('petty') || normalized.includes('misc')) return '5900'
  return '5000'
}

export function TrialBalanceModule() {
  const [plData, setPlData] = useState(null)
  const [pettyCash, setPettyCash] = useState({ balance: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [from, setFrom] = useState(DEFAULT_FROM)
  const [to, setTo] = useState(DEFAULT_TO)
  const [datePickerRange, setDatePickerRange] = useState(() => ({
    start: new Date(DEFAULT_FROM + 'T00:00:00'),
    end: new Date(DEFAULT_TO + 'T00:00:00'),
  }))

  const fetchData = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const [pl, pc] = await Promise.all([
        managerApi.getProfitLossReport(from, to),
        managerApi.getPettyCashBalance(),
      ])
      setPlData(pl)
      setPettyCash(pc || { balance: 0 })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data.')
    } finally {
      setLoading(false)
    }
  }, [from, to])

  useEffect(() => { fetchData() }, [fetchData])

  // Build trial balance rows
  const rows = []
  let totalDebits = 0
  let totalCredits = 0

  if (plData) {
    // Cash & Cash Equivalents (Petty Cash) — Asset, goes as Debit
    const cashBalance = Number(pettyCash?.balance) || 0
    if (cashBalance > 0) {
      rows.push({ code: '1100', account: 'Cash & Cash Equivalents (Petty Cash)', debit: cashBalance, credit: 0 })
      totalDebits += cashBalance
    }

    // Revenue lines → Credit
    for (const r of (plData.revenue || [])) {
      const amt = Number(r.amount) || 0
      if (amt === 0) continue
      const code = guessAccountCode(r.label, 'revenue')
      rows.push({ code, account: r.label, debit: 0, credit: amt })
      totalCredits += amt
    }

    // Expense lines → Debit
    for (const e of (plData.expenses || [])) {
      const amt = Number(e.amount) || 0
      if (amt === 0) continue
      const code = guessAccountCode(e.label, 'expense')
      rows.push({ code, account: e.label, debit: amt, credit: 0 })
      totalDebits += amt
    }

    // If revenues > expenses, the balance goes to Retained Earnings (credit)
    // If expenses > revenues, it's a loss (debit to Retained Earnings)
    const netProfit = Number(plData.netProfit) || (Number(plData.totalRevenue) - Number(plData.totalExpenses))
    if (netProfit !== 0) {
      if (netProfit > 0) {
        rows.push({ code: '3200', account: 'Retained Earnings / Net Income', debit: 0, credit: netProfit })
        totalCredits += netProfit
      } else {
        rows.push({ code: '3200', account: 'Retained Earnings / Net Loss', debit: Math.abs(netProfit), credit: 0 })
        totalDebits += Math.abs(netProfit)
      }
    }
  }

  const isBalanced = Math.abs(totalDebits - totalCredits) < 1

  async function handleExport() {
    await exportTableToPdf({
      title: 'Trial Balance',
      subtitle: `Period: ${fmtDateDisplay(from)} to ${fmtDateDisplay(to)}`,
      columns: ['Account Code', 'Account Name', 'Debit', 'Credit'],
      rows: [
        ...rows.map((r) => [r.code, r.account, r.debit > 0 ? formatCurrency(r.debit) : '', r.credit > 0 ? formatCurrency(r.credit) : '']),
        ['', 'TOTALS', formatCurrency(totalDebits), formatCurrency(totalCredits)],
        ['', isBalanced ? '✓ BALANCED' : '✗ NOT BALANCED', '', ''],
      ],
      filename: 'trial-balance.pdf',
    })
  }

  if (loading) return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Trial Balance" subtitle="Loading…" />
      <Card className="admin-card"><div style={{ textAlign: 'center', padding: 64 }}><Loader2 size={32} className="animate-spin" style={{ display: 'inline-block' }} /></div></Card>
    </div>
  )

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Trial Balance"
        subtitle={`Account balances for the selected period. Total Debits must equal Total Credits for the books to be in balance.`}
      />

      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.5)' }}>Period</span>
          <DateRangePicker
            value={datePickerRange}
            onChange={setDatePickerRange}
            onApply={(range) => {
              if (range?.start) setFrom(dateToStr(range.start))
              if (range?.end) setTo(dateToStr(range.end))
            }}
            placeholder="Select date range"
          />
        </div>
        <button type="button" className="admin-btn admin-btn-secondary" onClick={fetchData}><RefreshCcw size={16} /></button>
        <button type="button" className="admin-btn admin-btn-primary" onClick={handleExport}>Export PDF</button>

        {/* Balance badge */}
        <div style={{
          marginLeft: 'auto', padding: '6px 14px', borderRadius: 8, fontWeight: 700, fontSize: '0.82rem',
          background: isBalanced ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
          border: `1px solid ${isBalanced ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)'}`,
          color: isBalanced ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)',
        }}>
          {isBalanced ? '✓ BALANCED' : `✗ Difference: ${formatCurrency(Math.abs(totalDebits - totalCredits))}`}
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 24 }}>
        {[
          { label: 'Total Debits', value: totalDebits, color: 'rgba(239,68,68,0.85)' },
          { label: 'Total Credits', value: totalCredits, color: 'rgba(34,197,94,0.85)' },
          { label: 'Net Balance', value: totalDebits - totalCredits, color: 'rgba(167,139,250,0.9)' },
          { label: 'Account Lines', value: rows.length, isCount: true, color: 'rgba(59,130,246,0.85)' },
        ].map((c) => (
          <Card key={c.label} className="admin-card" style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{c.label}</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 800, color: c.color, marginTop: 6 }}>
              {c.isCount ? rows.length : formatCurrency(c.value)}
            </div>
          </Card>
        ))}
      </div>

      {/* Trial Balance table */}
      <div className="admin-table-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Account Code</th>
                <th>Account Name</th>
                <th style={{ textAlign: 'right' }}>Debit</th>
                <th style={{ textAlign: 'right' }}>Credit</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && !loading && (
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.35)' }}>No data for selected period.</td></tr>
              )}
              {rows.map((row, i) => (
                <tr key={i}>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)' }}>{row.code}</td>
                  <td>{row.account}</td>
                  <td style={{ textAlign: 'right', color: row.debit > 0 ? 'rgba(239,68,68,0.85)' : 'rgba(255,255,255,0.25)', fontFamily: 'monospace' }}>
                    {row.debit > 0 ? formatCurrency(row.debit) : '—'}
                  </td>
                  <td style={{ textAlign: 'right', color: row.credit > 0 ? 'rgba(34,197,94,0.85)' : 'rgba(255,255,255,0.25)', fontFamily: 'monospace' }}>
                    {row.credit > 0 ? formatCurrency(row.credit) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '2px solid rgba(255,255,255,0.15)', fontWeight: 800 }}>
                <td colSpan={2} style={{ fontWeight: 800, fontSize: '0.9rem' }}>TOTALS</td>
                <td style={{ textAlign: 'right', color: 'rgba(239,68,68,0.95)', fontFamily: 'monospace', fontWeight: 800 }}>{formatCurrency(totalDebits)}</td>
                <td style={{ textAlign: 'right', color: 'rgba(34,197,94,0.95)', fontFamily: 'monospace', fontWeight: 800 }}>{formatCurrency(totalCredits)}</td>
              </tr>
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', fontSize: '0.8rem', fontWeight: 700, padding: 10, color: isBalanced ? 'rgba(34,197,94,0.9)' : 'rgba(239,68,68,0.9)' }}>
                  {isBalanced
                    ? '✓ The books are in balance — Total Debits equal Total Credits.'
                    : `✗ Books out of balance by ${formatCurrency(Math.abs(totalDebits - totalCredits))}. Add journal entries to reconcile.`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div style={{ marginTop: 14, fontSize: '0.78rem', color: 'rgba(255,255,255,0.35)', lineHeight: 1.6 }}>
        <strong>Note:</strong> Trial balance is derived from the Profit & Loss report and petty cash balance.
        Revenue accounts appear as Credits; Expense accounts as Debits.
        For full accuracy, post manual journal entries in the Journal Entries module to record all asset and liability movements.
      </div>
    </div>
  )
}
