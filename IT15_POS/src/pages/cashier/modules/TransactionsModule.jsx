/* ============================================================
   FILE: TransactionsModule.jsx
   PURPOSE: Transaction history module with filters, details
            modal, and per-transaction receipt printing.
   ============================================================ */
import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  X,
  RefreshCcw,
  FileDown,
  FileSearch,
  Printer,
  Loader2,
  RotateCcw,
} from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { tenantService } from '../../../services/tenantService'
import { activityLogger } from '../../../services/activityLogger'
import { validationService } from '../../../services/validationService'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { CashierBadge, getDefaultRange } from './_shared'
import { POS_SALE_COMPLETED_EVENT } from '../../../hooks/useDashboardRefresh'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

// --- Transaction Details Modal ---
// Shows a read-only summary of a single completed transaction in a small dialog
function TransactionDetailsModal({ isOpen, onClose, transaction }) {
  if (!isOpen || !transaction) return null

  return (
    <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h3 className="admin-modal-title">Transaction Details</h3>
          <button type="button" className="admin-modal-close" onClick={onClose} aria-label="Close">
            <X size={22} />
          </button>
        </div>
        <div className="admin-modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <div>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', margin: 0 }}>Transaction ID</p>
              <p style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.95)', margin: 4 }}>#{transaction.sale_id}</p>
            </div>
            <CashierBadge status="Completed" />
          </div>
          <div style={{ marginTop: 16 }}>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', fontWeight: 600, margin: '0 0 8px' }}>Items Purchased</p>
            <div style={{ background: 'rgba(255,255,255,0.04)', padding: 12, borderRadius: 8 }}>
              {(transaction.line_items && transaction.line_items.length > 0) ? transaction.line_items.map((item, i) => {
                const hasDiscount = item.original_price != null && item.original_price !== item.price
                return (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'rgba(255,255,255,0.8)', padding: '6px 0', borderBottom: i < transaction.line_items.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                    <span>
                      {item.qty}x {item.name}
                      {hasDiscount && (
                        <span style={{ display: 'block', fontSize: 11, color: 'rgba(255,255,255,0.5)', textDecoration: 'line-through' }}>
                          Was ₱{Number(item.original_price).toLocaleString()} → ₱{Number(item.price).toLocaleString()}
                        </span>
                      )}
                    </span>
                    <span style={{ fontWeight: 600 }}>₱{(item.qty * item.price).toLocaleString()}</span>
                  </div>
                )
              }) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'rgba(255,255,255,0.8)' }}>
                  <span>Transaction items</span>
                  <span>₱{transaction.total_amount}</span>
                </div>
              )}
            </div>
          </div>
          <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'rgba(255,255,255,0.6)', marginBottom: 8 }}>
              <span>Date</span>
              <span>{new Date(transaction.sale_date).toLocaleDateString()}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'rgba(255,255,255,0.6)', marginBottom: 8 }}>
              <span>Time</span>
              <span>{new Date(transaction.sale_date).toLocaleTimeString()}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'rgba(255,255,255,0.6)', marginBottom: 8 }}>
              <span>Payment Method</span>
              <CashierBadge status={transaction.payment_method} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.25rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', paddingTop: 12, marginTop: 12, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
              <span>Total</span>
              <span>₱{transaction.total_amount}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// --- Print single receipt (opens print dialog for one transaction) ---
/* Opens a centered browser window and renders a printable HTML
   representation of a single transaction using tenant-specific
   receipt configuration and sanitized content. */
function printReceipt(transaction) {
  if (!transaction) return
  // Configure a small, receipt-like popup window
  const w = 420, h = 700
  const left = (screen.width - w) / 2
  const top = (screen.height - h) / 2
  const win = window.open('', '_blank', `width=${w},height=${h},left=${left},top=${top}`)
  if (!win) return
  const date = new Date(transaction.sale_date)
  const receiptConfig = tenantService.getReceiptConfig()
  // Prefer explicit line_items; fall back to generic items if present
  const lineItems = transaction.line_items || transaction.items || []
  // Normalize total_amount to a number even if stored as a localized string
  const totalAmount = typeof transaction.total_amount === 'string'
    ? parseFloat(transaction.total_amount.replace(/,/g, ''))
    : Number(transaction.total_amount)
  const taxRate = receiptConfig.taxRate || 0.12
  const taxableAmount = totalAmount / (1 + taxRate)
  const taxAmount = totalAmount - taxableAmount
  // Generated receipt number used for human-readable "barcode"
  const receiptNo = `RCP-${transaction.sale_id}-${Date.now().toString(36).slice(-4).toUpperCase()}`

  activityLogger.logFinancial('PRINT_RECEIPT', 'Transaction', totalAmount, `Receipt for TXN #${transaction.sale_id}`)

  win.document.write(`
<!DOCTYPE html><html><head><title>Receipt #${transaction.sale_id}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',system-ui,sans-serif;padding:20px;max-width:320px;margin:0 auto;color:#1a1a1a;font-size:12px}
  .receipt-header{text-align:center;border-bottom:2px dashed #ccc;padding-bottom:16px;margin-bottom:14px}
  .store-name{font-size:18px;font-weight:800;letter-spacing:1px;margin-bottom:4px}
  .store-info{font-size:10px;color:#666;line-height:1.5}
  .receipt-meta{margin-bottom:14px;border-bottom:1px dashed #ddd;padding-bottom:10px}
  .meta-row{display:flex;justify-content:space-between;margin:4px 0;font-size:11px}
  .meta-label{color:#888}
  .meta-value{font-weight:600}
  .items-header{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #ddd;font-weight:700;font-size:11px;color:#444}
  .item-row{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px dotted #eee;font-size:11px}
  .item-name{flex:1;padding-right:8px}
  .item-qty{width:50px;text-align:center;color:#666}
  .item-price{width:80px;text-align:right;font-weight:600}
  .totals{margin-top:12px;border-top:2px dashed #ccc;padding-top:12px}
  .total-row{display:flex;justify-content:space-between;margin:4px 0;font-size:12px}
  .total-row.grand{font-size:16px;font-weight:800;margin-top:8px;padding-top:8px;border-top:2px solid #1a1a1a}
  .footer{text-align:center;margin-top:16px;padding-top:14px;border-top:2px dashed #ccc;font-size:10px;color:#888;line-height:1.6}
  .footer .thank-you{font-size:13px;font-weight:700;color:#1a1a1a;margin-bottom:6px}
  .barcode{text-align:center;margin:12px 0;font-family:monospace;font-size:9px;letter-spacing:3px;color:#666}
  @media print{body{padding:8px}button{display:none!important}}
</style></head><body>
<div class="receipt-header">
  <div class="store-name">${validationService.sanitizeHTML(receiptConfig.storeName)}</div>
  <div class="store-info">
    ${receiptConfig.location ? `${validationService.sanitizeHTML(receiptConfig.location)}<br>` : ''}
    Store Code: ${validationService.sanitizeHTML(receiptConfig.storeCode)}<br>
    VAT Reg TIN: 000-123-456-789
  </div>
</div>

<div class="receipt-meta">
  <div class="meta-row"><span class="meta-label">Receipt No</span><span class="meta-value">${receiptNo}</span></div>
  <div class="meta-row"><span class="meta-label">Transaction</span><span class="meta-value">#${transaction.sale_id}</span></div>
  <div class="meta-row"><span class="meta-label">Date</span><span class="meta-value">${date.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}</span></div>
  <div class="meta-row"><span class="meta-label">Time</span><span class="meta-value">${date.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span></div>
  <div class="meta-row"><span class="meta-label">Cashier</span><span class="meta-value">${validationService.sanitizeHTML(transaction.cashier || 'Jane Cooper')}</span></div>
  <div class="meta-row"><span class="meta-label">Payment</span><span class="meta-value">${validationService.sanitizeHTML(transaction.payment_method)}</span></div>
</div>

${lineItems.length > 0 ? `
<div class="items-header">
  <span class="item-name">Item</span>
  <span class="item-qty">Qty</span>
  <span class="item-price">Amount</span>
</div>
${lineItems.map(item => {
  const qty = item.qty || 1
  const price = Number(item.price)
  const orig = item.original_price != null ? Number(item.original_price) : null
  const hasDiscount = orig != null && orig !== price
  return `
<div class="item-row">
  <span class="item-name">${validationService.sanitizeHTML(item.name)}${hasDiscount ? ` <span style="font-size:10px;color:#888;text-decoration:line-through">Was ₱${orig.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>` : ''}</span>
  <span class="item-qty">${qty}</span>
  <span class="item-price">₱${(price * qty).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
</div>`
}).join('')}
` : '<div style="padding:8px 0;color:#888;font-size:11px;text-align:center">— Items not available —</div>'}

<div class="totals">
  <div class="total-row"><span>Subtotal</span><span>₱${taxableAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>
  <div class="total-row"><span>VAT (${(taxRate * 100).toFixed(0)}%)</span><span>₱${taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>
  ${transaction.discount ? `<div class="total-row"><span>Discount</span><span>-₱${Number(transaction.discount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>` : ''}
  <div class="total-row grand"><span>TOTAL</span><span>₱${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>
</div>

<div class="barcode">||||| ${receiptNo} |||||</div>

<div class="footer">
  <div class="thank-you">${validationService.sanitizeHTML(receiptConfig.footer)}</div>
  This serves as your official receipt.<br>
  For returns, present this within 7 days.<br>
  Powered by POSÉRA POS &amp; ERP
</div>
</body></html>`)
  win.document.close()
  win.focus()
  win.onload = () => {
    win.print()
    win.onafterprint = () => win.close()
  }
  setTimeout(() => {
    try {
      win.print()
    } catch {
      // Best-effort print fallback; some browsers block duplicate print calls.
    }
  }, 300)
}

// Map backend transaction-oversight row to UI shape (sale_id, sale_date, total_amount, payment_method, line_items with original_price when discounted)
function mapApiTransactionToRow(r) {
  const total = r.total_amount != null ? Number(r.total_amount) : 0
  return {
    sale_id: r.sale_id,
    sale_date: r.sale_date,
    total_amount: typeof total === 'number' ? total.toLocaleString(undefined, { minimumFractionDigits: 2 }) : String(total),
    payment_method: r.payment_method || 'CASH',
    cashier: r.cashier,
    status: r.status || 'Completed',
    line_items: Array.isArray(r.items)
      ? r.items.map((i) => ({
          name: i.name,
          qty: i.qty ?? i.quantity,
          price: i.price,
          original_price: i.original_price != null ? i.original_price : undefined,
        }))
      : [],
  }
}

/* ----------------------------------------------------------
   COMPONENT: TransactionsModule
   PURPOSE: Shows a filterable, paginated list of completed
            transactions with options to view details and
            print individual receipts.
   ---------------------------------------------------------- */
export function TransactionsModule() {
  /* State:
     - transactionsData: list from backend (transaction-oversight)
     - transactionsLoading: loading state for fetch
     - selectedTransaction: transaction currently shown in the details modal
     - searchTerm: text filter over transaction id/amount/payment
     - dateRange: live value from the date range picker
     - appliedRange: persisted ISO string dates used for API fetch and filtering
     - trxPage: current page index for the paginated table */
  const [transactionsData, setTransactionsData] = useState([])
  const [transactionsLoading, setTransactionsLoading] = useState(true)
  const [selectedTransaction, setSelectedTransaction] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [dateRange, setDateRange] = useState(getDefaultRange)
  const [appliedRange, setAppliedRange] = useState(() => {
    const r = getDefaultRange()
    return { from: r.start ? toLocalDateString(r.start) : '', to: r.end ? toLocalDateString(r.end) : '' }
  })
  const [trxPage, setTrxPage] = useState(1)
  const navigate = useNavigate()

  // Fetch transactions from backend (reports/owner/transaction-oversight)
  const fetchTransactions = useCallback(() => {
    if (authService.getCompanyId() == null) {
      setTransactionsLoading(false)
      return
    }
    setTransactionsLoading(true)
    const from = appliedRange.from || getDefaultRange().start?.toISOString().slice(0, 10)
    const to = appliedRange.to || getDefaultRange().end?.toISOString().slice(0, 10)
    const userId = authService.getUserId()
    managerApi.getTransactions(from, to, userId)
      .then((list) => setTransactionsData(Array.isArray(list) ? list.map(mapApiTransactionToRow) : []))
      .catch(() => setTransactionsData([]))
      .finally(() => setTransactionsLoading(false))
  }, [appliedRange.from, appliedRange.to])

  useEffect(() => { fetchTransactions() }, [fetchTransactions])
  // 30-second polling to keep transaction list current
  useEffect(() => {
    const id = setInterval(fetchTransactions, 30000)
    return () => clearInterval(id)
  }, [fetchTransactions])
  // Immediately refresh when a POS sale is completed
  useEffect(() => {
    const handler = () => fetchTransactions()
    window.addEventListener(POS_SALE_COMPLETED_EVENT, handler)
    return () => window.removeEventListener(POS_SALE_COMPLETED_EVENT, handler)
  }, [fetchTransactions])

  // Commit the currently selected date range into simple string bounds and refetch
  const applyFilters = (range) => {
    const r = range || dateRange
    const from = r.start ? toLocalDateString(r.start) : ''
    const to = r.end ? toLocalDateString(r.end) : ''
    setAppliedRange({ from, to })
  }

  // Clear all filters back to their default values and range
  const resetFilters = () => {
    setSearchTerm('')
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedRange({
      from: def.start ? toLocalDateString(def.start) : '',
      to: def.end ? toLocalDateString(def.end) : '',
    })
  }

  // Client-side search filter (date range already applied via API)
  const filtered = transactionsData.filter((trx) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const matchId = String(trx.sale_id).includes(term)
      const matchAmount = (trx.total_amount || '').toString().toLowerCase().includes(term)
      const matchPayment = (trx.payment_method || '').toLowerCase().includes(term)
      const matchCashier = (trx.cashier || '').toLowerCase().includes(term)
      if (!matchId && !matchAmount && !matchPayment && !matchCashier) return false
    }
    return true
  })

  // Client-side pagination helper
  const trxPg = usePagination(filtered.length, trxPage)
  const pagedTrx = trxPg.slice(filtered)

  // Reset page when filters change so results start from the first page
  useEffect(() => { setTrxPage(1) }, [searchTerm, appliedRange.from, appliedRange.to])
  // Keep the pagination hook in sync with external page state
  useEffect(() => { trxPg.setPage(trxPage) }, [trxPage])

  return (
    <div className="admin-module admin-animate-fade-in">
      {/* Transaction detail modal rendered when a row is selected */}
      <TransactionDetailsModal isOpen={!!selectedTransaction} onClose={() => setSelectedTransaction(null)} transaction={selectedTransaction} />
      <SectionHeader title="Transaction History" subtitle="View all completed sales for your shift." />
      <Card className="admin-table-card">
        {/* Toolbar: search + date range filter + export button */}
        <div className="admin-table-toolbar">
          <div className="admin-search-row">
            <div className="admin-toolbar-left">
              <div className="admin-search-wrap">
                <Search size={16} className="admin-search-icon" />
                <input
                  type="text"
                  className="admin-input admin-search-input"
                  placeholder="Search transactions..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  aria-label="Search transactions"
                />
                {searchTerm && (
                  <button type="button" className="admin-search-clear" onClick={() => setSearchTerm('')} title="Clear search" aria-label="Clear search">
                    <X size={16} />
                  </button>
                )}
              </div>
              <div className="admin-date-filters admin-date-filters--drp">
                <div className="admin-drp-and-reset">
                  <DateRangePicker
                    value={dateRange}
                    onChange={(range) => {
                      setDateRange(range)
                      setAppliedRange({
                        from: range.start ? toLocalDateString(range.start) : '',
                        to: range.end ? toLocalDateString(range.end) : '',
                      })
                    }}
                    onApply={applyFilters}
                    placeholder="Select date range"
                  />
                  <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters} title="Reset" aria-label="Reset">
                    <RefreshCcw size={18} />
                  </button>
                </div>
              </div>
            </div>
            <div className="admin-toolbar-right">
              <div className="admin-toolbar-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
                  onClick={async () => {
                    const columns = ['Transaction ID', 'Date', 'Time', 'Amount', 'Payment', 'Status']
                    const rows = filtered.map((trx) => [
                      `#${trx.sale_id}`,
                      new Date(trx.sale_date).toLocaleDateString(),
                      new Date(trx.sale_date).toLocaleTimeString(),
                      `₱${trx.total_amount}`,
                      trx.payment_method || 'CASH',
                      'Completed',
                    ])
                    await exportTableToPdf({
                      title: 'Transaction History',
                      subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} transaction(s)`,
                      columns,
                      rows,
                      filename: 'transaction-history.pdf',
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
        </div>
        {/* Transactions table with status badges and per-row actions */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>Date & Time</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {transactionsLoading && transactionsData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="admin-table-cell" style={{ textAlign: 'center', padding: 32 }}>
                    <Loader2 size={24} style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }} /> Loading transactions...
                  </td>
                </tr>
              ) : pagedTrx.length === 0 ? (
                <tr>
                  <td colSpan={6} className="admin-table-cell" style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>
                    No transactions found for the selected date range.
                  </td>
                </tr>
              ) : pagedTrx.map((trx) => (
                <tr key={trx.sale_id}>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>#{trx.sale_id}</td>
                  <td>
                    <div className="admin-table-name">{new Date(trx.sale_date).toLocaleDateString()}</div>
                    <div className="admin-table-muted">{new Date(trx.sale_date).toLocaleTimeString()}</div>
                  </td>
                  <td className="admin-table-cell" style={{ fontWeight: 700 }}>₱{trx.total_amount}</td>
                  <td><CashierBadge status={trx.payment_method} /></td>
                  <td><CashierBadge status="Completed" /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setSelectedTransaction(trx)}>
                        <FileSearch size={18} />
                      </button>
                      <button type="button" className="admin-icon-btn admin-btn-print" title="Print receipt" onClick={() => printReceipt(trx)} aria-label="Print receipt">
                        <Printer size={18} />
                      </button>
                      <button type="button" className="admin-icon-btn" title="Request refund for this sale" onClick={() => navigate('/cashier/transactions/refunds', { state: { prefillSaleId: trx.sale_id } })} aria-label="Request refund">
                        <RotateCcw size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination controls for the transaction list */}
        <PaginationBar page={trxPg.page} totalPages={trxPg.totalPages} setPage={(p) => setTrxPage(p)} onPrev={trxPg.goPrev} onNext={trxPg.goNext} />
      </Card>
    </div>
  )
}

