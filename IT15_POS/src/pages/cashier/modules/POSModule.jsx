/* ============================================================
   FILE: POSModule.jsx
   PURPOSE: Cashier-facing POS experience with product browsing,
            cart management, and payment processing.
   ============================================================ */
import React, { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Plus,
  Minus,
  X,
  Banknote,
  Globe,
  RefreshCcw,
  Loader2,
  CheckCircle2,
  Lock,
  ShoppingCart,
  Trash2,
  CreditCard,
  Printer,
  Receipt,
} from 'lucide-react'
import { Card } from '../../admin/AdminComponents'
import { activityLogger } from '../../../services/activityLogger'
import { authService } from '../../../services/authService'
import { managerApi } from '../../../services/managerApi'
import { paymongoService } from '../../../services/paymongoService'
import { notifySaleCompleted } from '../../../hooks/useDashboardRefresh'
import { useNavigate } from 'react-router-dom'
import { formatPhoneInput, getPhoneError } from '../../../utils/phoneUtils'
import '../../admin/admin-ui.css'

// --- Receipt Modal: shown after every successful payment ---
function ReceiptModal({ receipt, onClose }) {
  if (!receipt) return null
  const { items, subtotal, tax, total, method, amountReceived, change, cashierName, txnId, timestamp } = receipt

  const handlePrint = () => {
    const w = window.open('', '_blank', 'width=400,height=650')
    if (!w) return
    const rows = items.map((i) => `
      <tr>
        <td style="padding:3px 0">${i.product_name}</td>
        <td style="text-align:right;padding:3px 0">${i.qty}</td>
        <td style="text-align:right;padding:3px 0">₱${Number(i.price).toLocaleString(undefined,{minimumFractionDigits:2})}</td>
        <td style="text-align:right;padding:3px 0">₱${(i.qty*i.price).toLocaleString(undefined,{minimumFractionDigits:2})}</td>
      </tr>`).join('')
    w.document.write(`<!DOCTYPE html><html><head><title>Receipt</title>
      <style>body{font-family:'Courier New',monospace;font-size:13px;width:320px;margin:0 auto;padding:16px}
      h2{text-align:center;margin:0 0 4px}p{margin:2px 0;text-align:center}
      table{width:100%;border-collapse:collapse;margin:8px 0}
      th{text-align:left;border-bottom:1px solid #000;padding:3px 0}
      th:not(:first-child){text-align:right}
      .total-row td{font-weight:bold;border-top:1px solid #000;padding-top:4px}
      .section{border-top:1px dashed #000;padding-top:6px;margin-top:6px}
      </style></head><body>
      <h2>POSERA</h2>
      <p>Official Receipt</p>
      <p style="font-size:11px">${timestamp}</p>
      <p style="font-size:11px">Ref: ${txnId}</p>
      <p style="font-size:11px">Cashier: ${cashierName}</p>
      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="section">
        <table><tbody>
          <tr><td>Subtotal</td><td style="text-align:right">₱${Number(subtotal).toLocaleString(undefined,{minimumFractionDigits:2})}</td></tr>
          <tr><td>VAT (12% incl.)</td><td style="text-align:right">₱${Number(tax).toLocaleString(undefined,{minimumFractionDigits:2})}</td></tr>
          <tr class="total-row"><td>TOTAL</td><td style="text-align:right">₱${Number(total).toLocaleString(undefined,{minimumFractionDigits:2})}</td></tr>
          <tr><td>Payment (${method})</td><td style="text-align:right">${method==='CASH'?'₱'+Number(amountReceived).toLocaleString(undefined,{minimumFractionDigits:2}):method}</td></tr>
          ${method==='CASH'?`<tr><td>Change</td><td style="text-align:right">₱${Number(change).toLocaleString(undefined,{minimumFractionDigits:2})}</td></tr>`:''}
        </tbody></table>
      </div>
      <p style="margin-top:12px;font-size:11px">Thank you for your purchase!</p>
      </body></html>`)
    w.document.close()
    w.focus()
    w.print()
  }

  return (
    <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h3 className="admin-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Receipt size={18} /> Receipt
          </h3>
          <button type="button" className="admin-modal-close" onClick={onClose}><X size={22} /></button>
        </div>
        <div className="admin-modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: 16, paddingBottom: 12, borderBottom: '1px dashed rgba(255,255,255,0.15)' }}>
            <div style={{ display: 'inline-flex', width: 48, height: 48, borderRadius: '50%', background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
              <CheckCircle2 size={26} style={{ color: 'rgba(34,197,94,0.95)' }} />
            </div>
            <p style={{ fontWeight: 700, fontSize: '1rem', color: 'rgba(34,197,94,0.9)', margin: '0 0 4px' }}>Payment Successful</p>
            <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', margin: 0 }}>{timestamp}</p>
            <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.3)', margin: '2px 0 0', fontFamily: 'monospace' }}>Ref: {txnId}</p>
            <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', margin: '2px 0 0' }}>Cashier: {cashierName}</p>
          </div>

          {/* Items table */}
          <div style={{ marginBottom: 12 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <th style={{ textAlign: 'left', padding: '4px 0', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Item</th>
                  <th style={{ textAlign: 'center', padding: '4px 4px', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Qty</th>
                  <th style={{ textAlign: 'right', padding: '4px 0', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Price</th>
                  <th style={{ textAlign: 'right', padding: '4px 0', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <td style={{ padding: '6px 0', color: 'rgba(255,255,255,0.85)' }}>
                      {item.product_name}
                      {item.override_price != null && item.override_price !== item.selling_price && (
                        <span style={{ fontSize: '0.7rem', color: 'rgba(34,197,94,0.8)', marginLeft: 4 }}>(disc.)</span>
                      )}
                    </td>
                    <td style={{ padding: '6px 4px', textAlign: 'center', color: 'rgba(255,255,255,0.7)' }}>{item.qty}</td>
                    <td style={{ padding: '6px 0', textAlign: 'right', color: 'rgba(255,255,255,0.7)', fontFamily: 'monospace' }}>₱{Number(item.price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td style={{ padding: '6px 0', textAlign: 'right', color: 'rgba(167,139,250,0.9)', fontFamily: 'monospace', fontWeight: 600 }}>₱{(item.qty * item.price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div style={{ borderTop: '1px dashed rgba(255,255,255,0.15)', paddingTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'rgba(255,255,255,0.55)', marginBottom: 4 }}>
              <span>Subtotal</span><span style={{ fontFamily: 'monospace' }}>₱{Number(subtotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'rgba(255,255,255,0.55)', marginBottom: 8 }}>
              <span>VAT (12% incl.)</span><span style={{ fontFamily: 'monospace' }}>₱{Number(tax).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem', fontWeight: 800, color: 'rgba(255,255,255,0.95)', borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: 8, marginBottom: 10 }}>
              <span>Total</span><span style={{ fontFamily: 'monospace' }}>₱{Number(total).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <div style={{ padding: '10px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: method === 'CASH' ? 4 : 0 }}>
                <span style={{ color: 'rgba(255,255,255,0.5)' }}>Payment Method</span>
                <span style={{ color: 'rgba(255,255,255,0.9)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  {method === 'CASH' && <Banknote size={14} />}
                  {method === 'GCASH' && <Globe size={14} />}
                  {method === 'CARD' && <CreditCard size={14} />}
                  {method}
                </span>
              </div>
              {method === 'CASH' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ color: 'rgba(255,255,255,0.5)' }}>Amount Received</span>
                    <span style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.85)' }}>₱{Number(amountReceived).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'rgba(255,255,255,0.5)' }}>Change</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'rgba(34,197,94,0.9)' }}>₱{Number(change).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                </>
              )}
            </div>
          </div>
          <p style={{ textAlign: 'center', fontSize: '0.72rem', color: 'rgba(255,255,255,0.25)', marginTop: 12 }}>Thank you for your purchase!</p>
        </div>
        <div className="admin-modal-actions">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={handlePrint} style={{ gap: 6 }}>
            <Printer size={16} /> Print Receipt
          </button>
          <button type="button" className="admin-btn admin-btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

// --- Payment Modal with Cash + PayMongo GCash + Card metadata ---
/* Modal responsible for capturing payment details for a sale.
   Supports:
   - CASH payments with amount received + change calculation
   - GCASH via PayMongo sandbox redirect (GCash test page, customer number captured)
   - CARD as an in-store card payment (cardholder + last 4 digits captured for receipts) */
function PaymentModal({ isOpen, onClose, total, onConfirm, isSubmitting = false, submitError = null }) {
  /* Payment method state:
     - method: currently selected payment method (CASH, GCASH, CARD)
     - amountReceived: numeric input for cash payments */
  const [method, setMethod] = useState('CASH')
  const [amountReceived, setAmountReceived] = useState('')
  /* PayMongo GCash e-wallet state:
     - ewalletStarted: set to true after redirect URL is opened
     - ewalletProcessing: disables controls while backend is creating intent/method
     - ewalletError: shows any errors from PayMongo start
     - gcashNumber: customer mobile number for GCash */
  const [ewalletStarted, setEwalletStarted] = useState(false)
  const [ewalletProcessing, setEwalletProcessing] = useState(false)
  const [ewalletError, setEwalletError] = useState(null)
  const [gcashNumber, setGcashNumber] = useState('')
  /* Card payment state (no external gateway, just records card metadata):
     - cardName: cardholder name
     - cardLast4: last 4 digits of card number */
  const [cardName, setCardName] = useState('')
  const [cardLast4, setCardLast4] = useState('')

  if (!isOpen) return null

  // Derived values for validation and display of payment results
  const change = amountReceived ? (parseFloat(amountReceived) - total).toFixed(2) : 0
  const isCashSufficient = parseFloat(amountReceived) >= total
  const isEwallet = method === 'GCASH'
  const isCard = method === 'CARD'
  const isCardValid = cardName.trim().length > 0 && cardLast4.trim().length === 4 && /^\d{4}$/.test(cardLast4.trim())
  const isSufficient =
    method === 'CASH'
      ? isCashSufficient
      : isEwallet
        ? ewalletStarted
        : isCard
          ? isCardValid
          : false

  // Handles starting the PayMongo e-wallet checkout (GCash/PayMaya).
  const handleEwalletCheckout = async () => {
    if (!isEwallet || ewalletProcessing) return
    if (!gcashNumber || gcashNumber.trim().length < 10) {
      setEwalletError('Please enter a valid GCash mobile number before starting the payment.')
      return
    }
    setEwalletError(null)
    setEwalletProcessing(true)
    try {
      activityLogger.logFinancial('PAYMONGO_CHECKOUT_INITIATED', 'Payment', total, `GCASH checkout for ₱${total.toLocaleString()} | Mobile: ${gcashNumber}`)
      const res = await paymongoService.startPosCheckout(total, method, { phone: gcashNumber })
      if (!res || !res.redirectUrl) {
        throw new Error('No redirect URL returned from PayMongo.')
      }
      // Open the PayMongo-hosted GCash/PayMaya page in a new tab / window
      window.open(res.redirectUrl, '_blank', 'noopener,noreferrer')
      setEwalletStarted(true)
    } catch (err) {
      const msg = err?.message || 'Failed to start PayMongo checkout.'
      setEwalletError(msg)
      activityLogger.log({
        action: 'PAYMONGO_CHECKOUT_FAILED',
        entity: 'Payment',
        details: msg,
      })
    } finally {
      setEwalletProcessing(false)
    }
  }

  // Reset e-wallet state when switching back to CASH or closing the modal
  const resetEwallet = () => {
    setEwalletStarted(false)
    setEwalletProcessing(false)
    setEwalletError(null)
    setGcashNumber('')
  }

  return (
    <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h3 className="admin-modal-title">Process Payment</h3>
          <button type="button" className="admin-modal-close" onClick={onClose} aria-label="Close">
            <X size={22} />
          </button>
        </div>
        <div className="admin-modal-body">
          {/* Payment summary + method selection (CASH vs PAYPAL) */}
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <p className="admin-stat-label">Total Amount Due</p>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'rgba(255,255,255,0.95)', margin: '8px 0 0' }}>
              ₱{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginBottom: 20 }}>
            {['CASH', 'GCASH', 'CARD'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMethod(m)
                  if (m === 'CASH') resetEwallet()
                }}
                className={`admin-btn ${method === m ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                style={{ flexDirection: 'column', gap: 8, padding: 16 }}
                disabled={ewalletProcessing}
              >
                {m === 'CASH' && <Banknote size={24} />}
                {m === 'GCASH' && <Globe size={24} />}
                {m === 'CARD' && <CreditCard size={24} />}
                {m}
              </button>
            ))}
          </div>
          {/* CASH flow: capture amount tendered and compute change */}
          {method === 'CASH' && (
            <>
              <div className="admin-modal-field">
                <label>Amount Received</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.5)' }}>₱</span>
                  <input
                    type="number"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    className="admin-input"
                    style={{ paddingLeft: 32 }}
                    placeholder="0.00"
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 16, background: 'rgba(255,255,255,0.04)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', marginTop: 12 }}>
                <span style={{ color: 'rgba(255,255,255,0.6)' }}>Change</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 700, color: change >= 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>
                  ₱{change > 0 ? parseFloat(change).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '0.00'}
                </span>
              </div>
            </>
          )}
          {/* GCash e-wallet flow: capture mobile number then start PayMongo redirect */}
          {isEwallet && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ padding: 16, background: 'rgba(0,112,243,0.08)', border: '1px solid rgba(0,112,243,0.2)', borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <Globe size={22} style={{ color: 'rgba(0,112,243,0.9)' }} />
                  <div>
                    <p style={{ fontWeight: 700, margin: 0, color: 'rgba(255,255,255,0.95)', fontSize: '0.95rem' }}>
                      GCash Payment (PayMongo Sandbox)
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', margin: '2px 0 0' }}>
                      A secure PayMongo window will open for the customer to complete the e-wallet payment.
                    </p>
                  </div>
                </div>
                <div className="admin-modal-field" style={{ marginTop: 12 }}>
                  <label style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)' }}>GCash Mobile Number</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={gcashNumber}
                    onChange={(e) => {
                      const formatted = formatPhoneInput(e.target.value)
                      setGcashNumber(formatted)
                    }}
                    className="admin-input"
                    placeholder="09171234567 (11 digits)"
                    style={{ marginTop: 6 }}
                  />
                  {gcashNumber && gcashNumber.length < 11 && (
                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,200,100,0.8)', marginTop: 4 }}>
                      {11 - gcashNumber.length} more digit{11 - gcashNumber.length !== 1 ? 's' : ''} needed
                    </div>
                  )}
                  {gcashNumber && gcashNumber.length === 11 && !gcashNumber.startsWith('09') && (
                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,100,100,0.8)', marginTop: 4 }}>
                      Must start with 09
                    </div>
                  )}
                </div>
                <ul style={{ margin: '0 0 0 18px', padding: 0, fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)' }}>
                  <li>When the new window opens, use the PayMongo sandbox controls to authorize the test payment.</li>
                  <li>After the sandbox shows success, return here and click <strong>Confirm Payment</strong> to record the sale.</li>
                </ul>
              </div>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: 14, background: 'rgba(0,112,243,0.9)' }}
                disabled={ewalletProcessing}
                onClick={handleEwalletCheckout}
              >
                {ewalletProcessing ? (
                  <>
                    <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', marginRight: 8 }} />
                    Starting {method} payment...
                  </>
                ) : (
                  <>
                    <Globe size={18} /> Pay with {method} — ₱{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </>
                )}
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
                <Lock size={12} style={{ color: 'rgba(255,255,255,0.3)' }} />
                <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.35)' }}>
                  Powered by PayMongo sandbox. No real money is moved.
                </span>
              </div>
              {ewalletStarted && !ewalletProcessing && (
                <div style={{ padding: '8px 10px', borderRadius: 8, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.4)', fontSize: '0.8rem', color: 'rgba(34,197,94,0.95)' }}>
                  <CheckCircle2 size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                  PayMongo checkout started. After finishing in the other window, click <strong>Confirm Payment</strong> below.
                </div>
              )}
            </div>
          )}
          {/* CARD flow: capture basic card details (no external gateway) */}
          {isCard && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ padding: 16, background: 'rgba(15,23,42,0.8)', border: '1px solid rgba(148,163,184,0.4)', borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <CreditCard size={22} style={{ color: 'rgba(56,189,248,0.9)' }} />
                  <div>
                    <p style={{ fontWeight: 700, margin: 0, color: 'rgba(255,255,255,0.95)', fontSize: '0.95rem' }}>Card Payment (In-store)</p>
                    <p style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.9)', margin: '2px 0 0' }}>
                      Record card details after processing payment on the physical card terminal.
                    </p>
                  </div>
                </div>
                <div className="admin-modal-field">
                  <label>Cardholder Name</label>
                  <input
                    type="text"
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    className="admin-input"
                    placeholder="Customer name on card"
                  />
                </div>
                <div className="admin-modal-field">
                  <label>Card Last 4 Digits</label>
                  <input
                    type="text"
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="admin-input"
                    placeholder="1234"
                  />
                </div>
                <p style={{ fontSize: '0.7rem', color: 'rgba(148,163,184,0.9)', marginTop: 8 }}>
                  Full card numbers are never stored. Only the last 4 digits are kept for reference.
                </p>
              </div>
            </div>
          )}
          <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
        </div>
        {(submitError || ewalletError) && (
          <div style={{ padding: '12px 16px', marginTop: 12, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, fontSize: 13, color: 'rgba(239,68,68,0.95)' }}>
            {submitError || ewalletError}
          </div>
        )}
        <div className="admin-modal-actions">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { resetEwallet(); onClose() }} disabled={isSubmitting}>Cancel</button>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            disabled={!isSufficient || isSubmitting}
            onClick={() => {
              const detailsExtras =
                method === 'GCASH'
                  ? ` | GCash: ${gcashNumber || 'N/A'}`
                  : method === 'CARD'
                    ? ` | Card: ****${cardLast4 || '0000'}`
                    : ''
              activityLogger.logFinancial('PAYMENT_CONFIRMED', 'Sale', total, `${method} payment for ₱${total.toLocaleString()}${detailsExtras}`)
              onConfirm({
                method,
                total,
                change: method === 'CASH' ? change : 0,
                cardLast4: method === 'CARD' ? cardLast4 || null : null,
                gcashNumber: method === 'GCASH' ? gcashNumber || null : null,
              })
              resetEwallet()
            }}
          >
            {isSubmitting ? (<><Loader2 size={18} style={{ animation: 'spin 1s linear infinite', marginRight: 8 }} /> Completing sale...</>) : 'Confirm Payment'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------
   COMPONENT: POSModule
   PURPOSE: Provides the cashier-facing POS experience:
            product search/filtering, cart management, and
            payment processing via the shared PaymentModal.
   ---------------------------------------------------------- */
export function POSModule() {
  const navigate = useNavigate()

  // Session guard — POS must not be accessible without an open cash session
  const [sessionChecked, setSessionChecked] = useState(false)
  const [hasOpenSession, setHasOpenSession] = useState(false)

  const checkSession = useCallback(() => {
    const userId = authService.getUserId()
    if (!userId) { setSessionChecked(true); setHasOpenSession(false); return }
    managerApi.getCurrentCashSession(userId)
      .then((s) => setHasOpenSession(s != null && (s.session_id != null || s.sessionId != null)))
      .catch(() => setHasOpenSession(false))
      .finally(() => setSessionChecked(true))
  }, [])

  useEffect(() => { checkSession() }, [checkSession])

  /* Cart and filter state — ALL hooks must be declared unconditionally before any early returns */
  const [cart, setCart] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [category, setCategory] = useState('All')
  const [brand, setBrand] = useState('All')
  const [isPaymentModalOpen, setPaymentModalOpen] = useState(false)
  const [paymentSubmitting, setPaymentSubmitting] = useState(false)
  const [paymentError, setPaymentError] = useState(null)

  // Products from backend only – no fake/fallback data
  const [productsList, setProductsList] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState(null)

  // Tracks whether the "Clear cart" confirmation modal is visible
  const [clearCartConfirm, setClearCartConfirm] = useState(false)
  // Short-lived success toast after each completed sale
  const [saleSuccess, setSaleSuccess] = useState(null)
  // Receipt data shown after successful payment
  const [receiptData, setReceiptData] = useState(null)

  const fetchProducts = () => {
    const companyId = authService.getCompanyId()
    if (companyId == null) {
      setProductsLoading(false)
      setProductsError('Please log in with a store account.')
      return
    }
    setProductsLoading(true)
    setProductsError(null)
    managerApi.getProducts()
      .then((list) => {
        const mapped = Array.isArray(list)
          ? list
              .filter((r) => r.status !== 'Archived' && r.status !== 'inactive')
              .map((r) => ({
                product_id: r.product_id,
                product_name: r.product_name,
                selling_price: Number(r.selling_price) || 0,
                category: r.category_name || '',
                brand: r.brand_name || '',
                stock: Number(r.current_stock) || 0,
                image_url: r.image_url || null,
              }))
          : []
        setProductsList(mapped)
      })
      .catch((err) => {
        setProductsList([])
        setProductsError(err?.message || 'Unable to load products. Check your connection and try again.')
      })
      .finally(() => setProductsLoading(false))
  }

  useEffect(() => { fetchProducts() }, [])

  // --- Early returns AFTER all hooks ---

  if (!sessionChecked) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
        <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', color: 'rgba(255,255,255,0.5)' }} />
      </div>
    )
  }

  if (!hasOpenSession) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 20, textAlign: 'center' }}>
        <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Lock size={32} style={{ color: 'rgba(239,68,68,0.85)' }} />
        </div>
        <div>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.25rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>POS is Locked</h2>
          <p style={{ margin: 0, fontSize: 14, color: 'rgba(255,255,255,0.5)', maxWidth: 340 }}>You must open a cash session before using the Point of Sale. Go to Cash Session to start your shift.</p>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          style={{ padding: '10px 28px', fontSize: 15 }}
          onClick={() => navigate('/cashier/session')}
        >
          Open Cash Session
        </button>
      </div>
    )
  }

  /* Cart and filter logic (hooks already declared above) */

  const categories = ['All', ...[...new Set(productsList.map((p) => p.category).filter(Boolean))].sort()]
  const brands = ['All', ...[...new Set(productsList.map((p) => p.brand).filter(Boolean))].sort()]

  // Derived dataset of products matching current search and filter criteria
  const filteredProducts = productsList.filter(
    (p) =>
      (category === 'All' || p.category === category) &&
      (brand === 'All' || p.brand === brand) &&
      p.product_name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Adds a product to the cart, or increments its quantity if already present.
  // Cart items may have override_price (custom/discounted price); when set, we show "Was ₱X → ₱Y".
  const addToCart = (product) => {
    if (product.stock === 0) return
    setCart((prev) => {
      const existing = prev.find((item) => item.product_id === product.product_id)
      if (existing) {
        return prev.map((item) => (item.product_id === product.product_id ? { ...item, qty: item.qty + 1 } : item))
      }
      return [...prev, { ...product, qty: 1, override_price: null }]
    })
  }

  // Set a custom/discounted price for a cart line (shows previous price to cashier)
  const setLinePrice = (productId, customPrice) => {
    const num = customPrice === '' || customPrice == null ? null : parseFloat(customPrice)
    if (num !== null && (Number.isNaN(num) || num < 0)) return
    setCart((prev) =>
      prev.map((item) =>
        item.product_id === productId ? { ...item, override_price: num } : item
      )
    )
  }

  // Adjusts the quantity of a cart item and prunes items that reach zero
  const updateQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product_id === id) {
            const newQty = Math.max(0, item.qty + delta)
            return { ...item, qty: newQty }
          }
          return item
        })
        .filter((item) => item.qty > 0)
    )
  }

  // Effective price per line: override (discount/price change) or regular selling price
  const effectivePrice = (item) => (item.override_price != null && item.override_price !== '' ? Number(item.override_price) : item.selling_price)

  // Selling prices in Philippines retail are VAT-inclusive (12% VAT already embedded).
  // grandTotal = sum of selling prices (what the customer pays — no extra tax added on top).
  // For receipt breakdown, VAT is back-calculated: taxable = grandTotal / 1.12, vat = grandTotal - taxable.
  const grandTotal = cart.reduce((sum, item) => sum + effectivePrice(item) * item.qty, 0)
  const tax = grandTotal - grandTotal / 1.12          // implied VAT extracted from VAT-inclusive prices
  const cartTotal = grandTotal / 1.12                  // VAT-exclusive subtotal shown on receipt breakdown

  // Clears all search and filter controls back to defaults
  const resetFilters = () => {
    setSearchTerm('')
    setBrand('All')
    setCategory('All')
  }

  return (
    <div className="cashier-pos-wrap admin-animate-fade-in">
      {/* Receipt modal — appears immediately after every successful payment */}
      <ReceiptModal receipt={receiptData} onClose={() => setReceiptData(null)} />

      {/* Sale success toast */}
      {saleSuccess && (
        <div className="admin-toast" style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 40 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} style={{ color: 'rgba(34,197,94,0.95)' }} />
            <span>
              Sale completed — ₱{Number(saleSuccess.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} ({saleSuccess.method})
            </span>
          </span>
        </div>
      )}

      {/* Modal used to process final payment for the current cart */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => { setPaymentModalOpen(false); setPaymentError(null) }}
        total={grandTotal}
        onConfirm={async (paymentResult) => {
          const cashierId = authService.getUserId()
          if (!cashierId) {
            setPaymentError('Session expired. Please log in again.')
            return
          }
          setPaymentSubmitting(true)
          setPaymentError(null)
          try {
            // Capture cart snapshot before clearing it for the receipt
            const cartSnapshot = [...cart]
            const subtotalSnapshot = cartTotal
            const taxSnapshot = tax
            const grandTotalSnapshot = grandTotal

            await managerApi.createSale({
              cashierId,
              paymentMethod: paymentResult.method,
              paypalTransactionId: paymentResult.paypalTxnId || null,
              items: cart.map((i) => {
                const price = effectivePrice(i)
                const originalPrice = i.override_price != null ? i.selling_price : null
                return {
                  productId: i.product_id,
                  quantity: i.qty,
                  price,
                  ...(originalPrice != null ? { originalPrice } : {}),
                }
              }),
            })
            // Notify dashboards to refresh (cashier dashboard, manager, etc.)
            notifySaleCompleted()
            // Refresh products so stock levels update immediately in the grid
            fetchProducts()
            setCart([])
            setPaymentModalOpen(false)

            // Build receipt data from snapshot and show receipt modal
            const now = new Date()
            const txnId = 'TXN-' + now.getFullYear()
              + String(now.getMonth() + 1).padStart(2, '0')
              + String(now.getDate()).padStart(2, '0')
              + '-' + String(now.getHours()).padStart(2, '0')
              + String(now.getMinutes()).padStart(2, '0')
              + String(now.getSeconds()).padStart(2, '0')
            const cashierUser = authService.getUserName?.() || authService.getUser?.()?.name || ('ID:' + cashierId)
            setReceiptData({
              items: cartSnapshot.map((i) => ({
                product_name: i.product_name,
                qty: i.qty,
                price: effectivePrice(i),
                selling_price: i.selling_price,
                override_price: i.override_price,
              })),
              subtotal: subtotalSnapshot,
              tax: taxSnapshot,
              total: grandTotalSnapshot,
              method: paymentResult.method,
              amountReceived: paymentResult.method === 'CASH'
                ? grandTotalSnapshot + Math.max(0, parseFloat(paymentResult.change ?? 0))
                : grandTotalSnapshot,
              change: paymentResult.method === 'CASH' ? Math.max(0, parseFloat(paymentResult.change ?? 0)) : 0,
              cashierName: cashierUser,
              txnId,
              timestamp: now.toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            })

            // Show a brief success toast for the cashier
            setSaleSuccess({
              method: paymentResult.method,
              amount: paymentResult.total,
            })
            setTimeout(() => setSaleSuccess(null), 4000)
          } catch (err) {
            setPaymentError(err?.message || 'Failed to complete sale. Please try again.')
          } finally {
            setPaymentSubmitting(false)
          }
        }}
        isSubmitting={paymentSubmitting}
        submitError={paymentError}
      />

      {/* Clear Cart Confirmation: lightweight dialog to avoid accidental cart wipes */}
      {clearCartConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setClearCartConfirm(false)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Clear Cart</h3>
              <button type="button" className="admin-modal-close" onClick={() => setClearCartConfirm(false)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to clear all {cart.length} item{cart.length !== 1 ? 's' : ''} from the current order?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setClearCartConfirm(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-danger" onClick={() => { setCart([]); setClearCartConfirm(false) }}><Trash2 size={16} /> Clear Cart</button>
            </div>
          </div>
        </div>
      )}

      {/* Main product search + filter area with product grid */}
      <div className="cashier-pos-main">
        <div className="cashier-pos-toolbar">
          <div className="cashier-pos-search-row">
            <div className="cashier-pos-search-and-reset">
              <div className={`admin-search-wrap cashier-pos-search-wrap ${searchTerm ? 'has-clear' : ''}`}>
                <Search size={16} className="admin-search-icon" />
                <input
                  type="text"
                  placeholder="Search products..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="admin-input admin-search-input"
                  aria-label="Search products"
                />
                {searchTerm && (
                  <button
                    type="button"
                    className="admin-search-clear"
                    onClick={() => setSearchTerm('')}
                    title="Clear search"
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon cashier-pos-reset-btn" onClick={resetFilters} title="Reset search and filters" aria-label="Reset filters">
                <RefreshCcw size={18} />
              </button>
            </div>
          </div>
          <div className="cashier-pos-toolbar-row cashier-pos-toolbar-row--filters">
            <div className="cashier-pos-filter-group">
              <span className="cashier-pos-filter-label">Brand</span>
              <select value={brand} onChange={(e) => setBrand(e.target.value)} className="admin-select cashier-pos-select" aria-label="Filter by brand">
                <option value="All">All Brands</option>
                {brands.filter((b) => b !== 'All').map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div className="cashier-pos-filter-group">
              <span className="cashier-pos-filter-label">Category</span>
              <select value={category} onChange={(e) => { setCategory(e.target.value); }} className="admin-select cashier-pos-select" aria-label="Filter by category">
                <option value="All">All Categories</option>
                {categories.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Product grid: backend data only – loading, error, empty, or list */}
        <div className="cashier-pos-grid">
          {productsLoading ? (
            <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 48, color: 'rgba(255,255,255,0.6)' }}>
              <Loader2 size={32} style={{ animation: 'spin 1s linear infinite' }} />
              <span style={{ marginLeft: 12 }}>Loading products…</span>
            </div>
          ) : productsError ? (
            <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 48, color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>
              <p style={{ margin: '0 0 16px' }}>{productsError}</p>
              <button type="button" className="admin-btn admin-btn-primary" onClick={fetchProducts}>
                <RefreshCcw size={18} style={{ marginRight: 8 }} /> Retry
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 48, color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>
              <ShoppingCart size={48} style={{ opacity: 0.4, marginBottom: 12 }} />
              <p style={{ margin: 0 }}>{productsList.length === 0 ? 'No products in catalog. Add products in Manager or wait for sync.' : 'No products match the current filters.'}</p>
              {productsList.length > 0 && (
                <button type="button" className="admin-btn admin-btn-secondary" style={{ marginTop: 16 }} onClick={resetFilters}>Clear filters</button>
              )}
            </div>
          ) : (
            filteredProducts.map((product) => (
              <Card
                key={product.product_id}
                className={`cashier-pos-product-card ${product.stock === 0 ? 'out-of-stock' : ''}`}
                hover
              >
                <div
                  onClick={() => addToCart(product)}
                  style={{ cursor: product.stock === 0 ? 'not-allowed' : 'pointer' }}
                >
                  {product.image_url && (
                    <div className="cashier-pos-product-image-wrap">
                      <img
                        src={product.image_url}
                        alt={product.product_name}
                        className="cashier-pos-product-image"
                      />
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: 8,
                    }}
                  >
                    <span className="admin-badge admin-badge--basic" style={{ fontSize: 10 }}>
                      {product.brand}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color:
                          product.stock > 0
                            ? 'rgba(34,197,94,0.95)'
                            : 'rgba(239,68,68,0.95)',
                      }}
                    >
                      {product.stock}
                    </span>
                  </div>
                  <h3
                    style={{
                      fontWeight: 700,
                      color: 'rgba(255,255,255,0.95)',
                      margin: '0 0 8px',
                      fontSize: 14,
                    }}
                  >
                    {product.product_name}
                  </h3>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-end',
                      marginTop: 8,
                    }}
                  >
                    <div>
                      <p
                        style={{
                          color: 'rgba(167,139,250,0.95)',
                          fontWeight: 700,
                          margin: 0,
                        }}
                      >
                        ₱{product.selling_price.toLocaleString()}
                      </p>
                      <span
                        style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)' }}
                      >
                        {product.category}
                      </span>
                    </div>
                    <div
                      className="admin-icon-btn admin-btn-activate"
                      style={{ width: 32, height: 32 }}
                    >
                      <Plus size={16} />
                    </div>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* Cart sidebar: current order summary, totals, and charge button */}
      <div className="cashier-pos-cart">
        <div style={{ padding: 16, borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontWeight: 700, color: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShoppingCart size={18} /> Current Order
          </h3>
          <button type="button" className="admin-btn admin-btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setClearCartConfirm(true)} disabled={cart.length === 0} aria-label="Clear cart">Clear cart</button>
        </div>
        <div className="cashier-pos-cart-list">
          {cart.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'rgba(255,255,255,0.5)' }}>
              <ShoppingCart size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
              <p style={{ margin: 0 }}>Cart is empty</p>
            </div>
          ) : (
            cart.map((item) => {
              const price = effectivePrice(item)
              const isDiscounted = item.override_price != null && item.override_price !== item.selling_price
              return (
                <div key={item.product_id} style={{ display: 'flex', flexDirection: 'column', padding: 12, background: 'rgba(255,255,255,0.04)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
                      <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.95)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.product_name}</h4>
                      {isDiscounted ? (
                        <p style={{ margin: 4, fontSize: 12 }}>
                          <span style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'line-through' }}>₱{item.selling_price.toLocaleString()}</span>
                          <span style={{ color: 'rgba(34,197,94,0.95)', fontWeight: 600, marginLeft: 6 }}>→ ₱{price.toLocaleString()}</span>
                        </p>
                      ) : (
                        <p style={{ margin: 4, fontSize: 12, color: 'rgba(167,139,250,0.95)' }}>₱{price.toLocaleString()}</p>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button type="button" className="admin-icon-btn" onClick={() => updateQty(item.product_id, -1)} aria-label="Decrease quantity"><Minus size={14} /></button>
                      <span style={{ fontSize: 14, fontWeight: 700, minWidth: 20, textAlign: 'center' }}>{item.qty}</span>
                      <button type="button" className="admin-icon-btn" onClick={() => updateQty(item.product_id, 1)} aria-label="Increase quantity"><Plus size={14} /></button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Override"
                      value={item.override_price != null && item.override_price !== '' ? item.override_price : ''}
                      onChange={(e) => setLinePrice(item.product_id, e.target.value)}
                      className="admin-input"
                      style={{ width: 90, padding: '4px 8px', fontSize: 12 }}
                      title="Discount or price change: enter amount to show prev price"
                    />
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>Override price</span>
                  </div>
                </div>
              )
            })
          )}
        </div>
        <div style={{ padding: 20, borderTop: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'rgba(255,255,255,0.6)', marginBottom: 8 }}>
            <span>Subtotal</span>
            <span>₱{cartTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'rgba(255,255,255,0.6)', marginBottom: 8 }}>
            <span>VAT (12% incl.)</span>
            <span>₱{tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.25rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)', paddingTop: 12, marginTop: 8, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
            <span>Total</span>
            <span>₱{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            disabled={cart.length === 0}
            onClick={() => setPaymentModalOpen(true)}
            style={{ width: '100%', marginTop: 16, padding: 14, justifyContent: 'center' }}
            aria-label="Process payment"
          >
            Charge — ₱{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </button>
        </div>
      </div>
    </div>
  )
}

