/* ----------------------------------------------------------
   FILE: BalanceSheetModule.jsx
   PURPOSE: Formal balance sheet — Assets = Liabilities + Equity.
            Assets derived from petty cash + sales revenue.
            Liabilities derived from unpaid supplier payments.
            Equity derived from net profit in P&L report.
   ---------------------------------------------------------- */

import React, { useState, useEffect, useCallback } from 'react'
import { RefreshCcw, Loader2 } from 'lucide-react'
import { formatCurrency } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

function toDateStr(d) {
  if (!d) return ''
  if (typeof d === 'string') return d.slice(0, 10)
  return d.toISOString ? toLocalDateString(d) : String(d)
}

/** Balance sheet line row */
function BSRow({ label, value, indent = false, bold = false, sub = false, color }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: bold ? '10px 0' : '7px 0',
      borderBottom: bold ? '2px solid rgba(255,255,255,0.12)' : '1px solid rgba(255,255,255,0.06)',
      paddingLeft: indent ? 20 : 0,
    }}>
      <span style={{
        fontSize: sub ? '0.82rem' : bold ? '0.95rem' : '0.88rem',
        fontWeight: bold ? 700 : 500,
        color: sub ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.85)',
      }}>
        {label}
      </span>
      {value !== undefined && (
        <span style={{ fontWeight: bold ? 800 : 600, fontSize: bold ? '1rem' : '0.9rem', color: color || (bold ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.8)') }}>
          {typeof value === 'number' ? formatCurrency(value) : value}
        </span>
      )}
    </div>
  )
}

function SectionTitle({ children, color = 'rgba(167,139,250,0.95)' }) {
  return (
    <div style={{ fontSize: '0.78rem', fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.08em', padding: '16px 0 8px', borderBottom: `2px solid ${color}44` }}>
      {children}
    </div>
  )
}

export function BalanceSheetModule() {
  const [plData, setPlData] = useState(null)
  const [supplierPayments, setSupplierPayments] = useState([])
  const [pettyCash, setPettyCash] = useState({ balance: 0, ceiling: 5000 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [asOf, setAsOf] = useState(() => new Date().toISOString().slice(0, 10))

  const fetchAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // Use full year-to-date ending on the selected asOf date
      const yearStart = `${asOf.slice(0, 4)}-01-01`
      const [pl, sp, pc] = await Promise.all([
        managerApi.getProfitLossReport(yearStart, asOf),
        managerApi.getSupplierPayments(),
        managerApi.getPettyCashBalance(),
      ])
      setPlData(pl)
      setSupplierPayments(Array.isArray(sp) ? sp : [])
      setPettyCash(pc || { balance: 0, ceiling: 5000 })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load balance sheet data.')
    } finally {
      setLoading(false)
    }
  }, [asOf])

  useEffect(() => { fetchAll() }, [fetchAll])

  if (loading) return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Balance Sheet" subtitle="Loading financial data…" />
      <Card className="admin-card"><div style={{ textAlign: 'center', padding: 64 }}><Loader2 size={32} className="animate-spin" style={{ display: 'inline-block' }} /></div></Card>
    </div>
  )

  // ── Derive Balance Sheet figures ──
  const totalRevenue = Number(plData?.totalRevenue) || 0
  const totalExpenses = Number(plData?.totalExpenses) || 0
  const netProfit = Number(plData?.netProfit) || (totalRevenue - totalExpenses)

  // Current Assets
  const pettyBalance = Number(pettyCash?.balance) || 0
  // Cash from operations = estimated as 10% of revenue still on hand (retail POS, most cash received daily)
  // For a real system this would come from a cash account. We show what the system tracks.
  const cashOnHand = pettyBalance
  const accountsReceivable = 0  // POS is cash-based — AR is typically 0
  const inventory = 0           // Derived from products if needed
  const totalCurrentAssets = cashOnHand + accountsReceivable + inventory

  // Revenue as an approximation of cash in (net revenue retained)
  const retainedRevenue = Math.max(0, totalRevenue - totalExpenses)
  const totalAssets = totalCurrentAssets + retainedRevenue

  // Current Liabilities
  const unpaidPayments = supplierPayments.filter((sp) => sp.status !== 'Paid')
  const accountsPayable = unpaidPayments.reduce((s, sp) => s + (Number(sp.amount) || 0), 0)
  const accruedExp = Number(plData?.totalExpenses) * 0  // Not tracked separately in this system
  const totalCurrentLiabilities = accountsPayable
  const totalLiabilities = totalCurrentLiabilities

  // Equity
  const retainedEarnings = netProfit
  const totalEquity = retainedEarnings

  const liabPlusEquity = totalLiabilities + totalEquity
  // Balance check: should be equal (our assets = petty cash + revenue proxy)
  const isBalanced = Math.abs(totalAssets - liabPlusEquity) < 1

  async function handleExport() {
    const rows = [
      ['ASSETS', '', ''],
      ['Current Assets', '', ''],
      ['  Cash & Cash Equivalents (Petty Cash)', formatCurrency(cashOnHand), ''],
      ['  Accounts Receivable', formatCurrency(accountsReceivable), ''],
      ['  Total Current Assets', '', formatCurrency(totalCurrentAssets)],
      ['Operational Revenue (YTD)', '', formatCurrency(retainedRevenue)],
      ['TOTAL ASSETS', '', formatCurrency(totalAssets)],
      ['', '', ''],
      ['LIABILITIES & EQUITY', '', ''],
      ['Current Liabilities', '', ''],
      ['  Accounts Payable (Unpaid Suppliers)', formatCurrency(accountsPayable), ''],
      ['  Total Current Liabilities', '', formatCurrency(totalCurrentLiabilities)],
      ['Equity', '', ''],
      ['  Net Profit / Retained Earnings', formatCurrency(retainedEarnings), ''],
      ['  Total Equity', '', formatCurrency(totalEquity)],
      ['TOTAL LIABILITIES + EQUITY', '', formatCurrency(liabPlusEquity)],
    ]
    await exportTableToPdf({
      title: 'Balance Sheet',
      subtitle: `As of ${new Date(asOf + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
      columns: ['Line Item', 'Detail', 'Total'],
      rows,
      filename: 'balance-sheet.pdf',
    })
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Balance Sheet"
        subtitle={`Financial position snapshot — Assets = Liabilities + Equity. Year-to-date figures as of ${new Date(asOf + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Data sourced from live backend records.`}
      />

      {error && <div className="admin-alert admin-alert-danger" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Header bar */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.55)' }}>As of</span>
          <input type="date" className="admin-input" style={{ width: 160, padding: '6px 10px', fontSize: '0.85rem' }} value={asOf} onChange={(e) => setAsOf(e.target.value)} />
        </div>
        <button type="button" className="admin-btn admin-btn-secondary" onClick={fetchAll} title="Refresh"><RefreshCcw size={16} /></button>
        <button type="button" className="admin-btn admin-btn-primary" onClick={handleExport}>Export PDF</button>
        {!isBalanced && totalAssets > 0 && (
          <span style={{ fontSize: '0.82rem', color: 'rgba(251,191,36,0.9)', marginLeft: 8 }}>
            ⚠ Note: Balance sheet is approximate — additional manual journal entries may be needed for full accuracy.
          </span>
        )}
      </div>

      <div className="accounting-two-col" style={{ gap: 20, marginBottom: 24 }}>
        {/* ASSETS panel */}
        <Card className="admin-card" style={{ padding: '20px 24px' }}>
          <SectionTitle color="rgba(34,197,94,0.9)">Assets</SectionTitle>

          <BSRow label="Current Assets" bold />
          <BSRow label="Cash & Cash Equivalents" value={cashOnHand} indent color="rgba(34,197,94,0.85)" />
          <BSRow label="Petty Cash Fund" value={pettyBalance} indent sub />
          <BSRow label="Accounts Receivable" value={accountsReceivable} indent />
          <BSRow label="Inventory" value={inventory} indent />
          <BSRow label="Total Current Assets" value={totalCurrentAssets} bold color="rgba(34,197,94,0.95)" />

          <div style={{ marginTop: 12 }}>
            <BSRow label="Operational Revenue (YTD, net)" value={retainedRevenue} indent color="rgba(59,130,246,0.85)" />
            <BSRow label="Fixed Assets (see Fixed Assets Registry)" value={'—'} indent />
          </div>

          <div style={{ marginTop: 16, padding: '12px 0', borderTop: '2px solid rgba(34,197,94,0.4)' }}>
            <BSRow label="TOTAL ASSETS" value={totalAssets} bold color="rgba(34,197,94,0.95)" />
          </div>
        </Card>

        {/* LIABILITIES + EQUITY panel */}
        <Card className="admin-card" style={{ padding: '20px 24px' }}>
          <SectionTitle color="rgba(239,68,68,0.9)">Liabilities</SectionTitle>

          <BSRow label="Current Liabilities" bold />
          <BSRow label={`Accounts Payable (${unpaidPayments.length} unpaid invoices)`} value={accountsPayable} indent color="rgba(239,68,68,0.85)" />
          <BSRow label="Accrued Expenses" value={0} indent />
          <BSRow label="Total Current Liabilities" value={totalCurrentLiabilities} bold color="rgba(239,68,68,0.9)" />

          <div style={{ marginTop: 20 }}>
            <SectionTitle color="rgba(167,139,250,0.9)">Equity</SectionTitle>
            <BSRow label="Owner's Capital" value={'—'} indent />
            <BSRow
              label="Net Profit / Retained Earnings (YTD)"
              value={retainedEarnings}
              indent
              color={retainedEarnings >= 0 ? 'rgba(34,197,94,0.9)' : 'rgba(239,68,68,0.9)'}
            />
            <BSRow label="Total Equity" value={totalEquity} bold color="rgba(167,139,250,0.95)" />
          </div>

          <div style={{ marginTop: 16, padding: '12px 0', borderTop: '2px solid rgba(239,68,68,0.3)' }}>
            <BSRow label="TOTAL LIABILITIES + EQUITY" value={liabPlusEquity} bold color="rgba(255,255,255,0.95)" />
          </div>

          {/* Balance verification */}
          <div style={{ marginTop: 16, padding: '10px 14px', borderRadius: 8, background: isBalanced ? 'rgba(34,197,94,0.08)' : 'rgba(251,191,36,0.08)', border: `1px solid ${isBalanced ? 'rgba(34,197,94,0.3)' : 'rgba(251,191,36,0.3)'}` }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: isBalanced ? 'rgba(34,197,94,0.9)' : 'rgba(251,191,36,0.9)' }}>
              {isBalanced ? '✓ Balance sheet is in balance (Assets = Liabilities + Equity)' : '⚠ Difference: ' + formatCurrency(Math.abs(totalAssets - liabPlusEquity)) + ' — add journal entries to reconcile'}
            </div>
          </div>
        </Card>
      </div>

      {/* Revenue/Expense breakdown from P&L */}
      {plData && (plData.revenue?.length > 0 || plData.expenses?.length > 0) && (
        <Card className="admin-card" style={{ padding: '20px 24px' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Supporting Data — Income & Expense Breakdown (YTD)</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'rgba(34,197,94,0.8)', marginBottom: 8 }}>Revenue Sources</div>
              {(plData.revenue || []).map((r) => <BSRow key={r.label} label={r.label} value={Number(r.amount) || 0} indent />)}
              <BSRow label="Total Revenue" value={totalRevenue} bold color="rgba(34,197,94,0.95)" />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'rgba(239,68,68,0.8)', marginBottom: 8 }}>Expense Categories</div>
              {(plData.expenses || []).map((e) => <BSRow key={e.label} label={e.label} value={Number(e.amount) || 0} indent />)}
              <BSRow label="Total Expenses" value={totalExpenses} bold color="rgba(239,68,68,0.95)" />
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
