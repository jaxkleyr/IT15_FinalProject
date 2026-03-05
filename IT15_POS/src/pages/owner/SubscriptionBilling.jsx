/* ============================================================
   FILE: SubscriptionBilling.jsx
   PURPOSE: Owner subscription and billing module, showing current
            plan details, upgrade options (with PayPal flow), and
            full payment history with filters and drill‑downs.
   ============================================================ */

// Core hooks for local state, side‑effects, and DOM refs
import { useState, useEffect, useRef } from 'react'
// Router hook to distinguish between current plan vs history routes
import { useLocation } from 'react-router-dom'
// Icons used in subscription cards, history tables, and PayPal modal
import {
  Search, Filter, RefreshCcw, FileDown, X, FileSearch, CreditCard, CheckCircle2, Clock, AlertTriangle,
  Globe, Loader2, Shield, Lock,
} from 'lucide-react'
// Shared admin UI components
import { Card, Badge, IconButton, SectionHeader } from '../admin/AdminComponents'
// Shared date range picker for filtering payment history
import { DateRangePicker } from '../admin/DateRangePicker'
// Pagination hook and footer bar
import { usePagination, PaginationBar } from '../admin/Pagination'
// Activity logger used to create audit events for subscription actions
import { activityLogger } from '../../services/activityLogger'
// Owner API for subscription and billing
import { ownerApiService } from '../../services/ownerApiService'
import { exportTableToPdf } from '../../utils/exportPdf'
// Base admin/owner styles
import '../admin/admin-ui.css'

// Constant: rows per page in the payment history table
const TABLE_PAGE_SIZE = 10

function mapSubscriptionToPaymentRow(s) {
  const date = s.startDate ? new Date(s.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
  return {
    id: `PAY-${s.subscriptionId}`,
    description: `${s.planName} - Monthly`,
    amount: `₱${Number(s.planPrice).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
    status: (s.status || 'paid').toLowerCase() === 'active' ? 'Paid' : (s.status || 'Paid'),
    date,
    method: 'Credit Card ****4521',
  }
}

// Main component: handles "Current Plan" and "Payment History" views,
// including a mock PayPal upgrade flow with activity logging.
export function SubscriptionBilling() {
  const { pathname } = useLocation()
  const path = pathname.replace(/^\/owner\/billing\/?/, '').replace(/\/$/, '') || 'current-plan'
  const isCurrentPlan = path === 'current-plan'

  // Current plan and available plans from API
  const [currentPlan, setCurrentPlan] = useState(null)
  const [plans, setPlans] = useState([])
  const [paymentHistory, setPaymentHistory] = useState([])
  const [loadingPlan, setLoadingPlan] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Table-level filter and query state used in payment history view
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: now } }
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultRange())
  const [viewingPayment, setViewingPayment] = useState(null)

  // Toast for successful subscription upgrades
  const [upgradeToast, setUpgradeToast] = useState('')
  const [upgradeToastExiting, setUpgradeToastExiting] = useState(false)

  // PayPal subscription upgrade modal state
  const [paypalUpgradeModal, setPaypalUpgradeModal] = useState(null) // plan object or null
  const [paypalUpgradeStep, setPaypalUpgradeStep] = useState('confirm') // confirm | processing | success
  const [paypalUpgradeTxn, setPaypalUpgradeTxn] = useState('')

  // Helper: show a short‑lived toast after a successful upgrade
  const showUpgradeToast = (msg) => {
    setUpgradeToast(msg); setUpgradeToastExiting(false)
    setTimeout(() => setUpgradeToastExiting(true), 4500)
    setTimeout(() => { setUpgradeToast(''); setUpgradeToastExiting(false) }, 5000)
  }

  // PayPal upgrade flow: create subscription via API (backend records the plan).
  const handlePaypalUpgrade = async () => {
    if (!paypalUpgradeModal || !paypalUpgradeModal.planId) return
    setPaypalUpgradeStep('processing')
    activityLogger.log({ action: 'SUBSCRIPTION_UPGRADE_INITIATED', entity: 'Subscription', details: `Upgrading to ${paypalUpgradeModal.name} plan via PayPal`, category: 'Financial Transaction', level: 'audit' })
    await new Promise(r => setTimeout(r, 2500 + Math.random() * 1000))
    const txnId = `PP-SUB-${Date.now().toString(36).toUpperCase()}`
    const res = await ownerApiService.createSubscription({
      planId: paypalUpgradeModal.planId,
      paymentMethod: 'paypal',
      paypalSubscriptionId: txnId,
    })
    if (res.ok) {
      setPaypalUpgradeTxn(txnId)
      setPaypalUpgradeStep('success')
      activityLogger.log({ action: 'SUBSCRIPTION_UPGRADED', entity: 'Subscription', details: `Upgraded to ${paypalUpgradeModal.name} via PayPal. TXN: ${txnId}`, category: 'Financial Transaction', level: 'audit' })
      // Refresh current plan
      const curRes = await ownerApiService.getCurrentPlan()
      if (curRes.ok && curRes.data) {
        const d = curRes.data
        setCurrentPlan({
          name: d.planName,
          price: d.priceDisplay || `₱${Number(d.price).toLocaleString('en-PH', { minimumFractionDigits: 0 })}/mo`,
          renewalDate: d.renewalDate ? new Date(d.renewalDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
          status: (d.status || 'Active').charAt(0).toUpperCase() + (d.status || '').slice(1).toLowerCase(),
          features: Array.isArray(d.features) ? d.features : [],
          limits: d.limits || { products: 'Unlimited', employees: '10', storage: '50 GB' },
        })
      }
      setPlans((prev) => prev.map((p) => ({ ...p, current: p.name === paypalUpgradeModal.name })))
    } else {
      setPaypalUpgradeStep('confirm')
    }
  }

  // Handler to close the PayPal modal and, on success, trigger a toast
  const closePaypalUpgrade = () => {
    if (paypalUpgradeStep === 'success' && paypalUpgradeModal) {
      showUpgradeToast(`Successfully upgraded to ${paypalUpgradeModal.name} plan via PayPal!`)
    }
    setPaypalUpgradeModal(null)
    setPaypalUpgradeStep('confirm')
    setPaypalUpgradeTxn('')
  }

  // Fetch current plan and available plans
  useEffect(() => {
    let cancelled = false
    setLoadingPlan(true)
    const doFetch = async () => {
      try {
        const [curRes, plansRes] = await Promise.all([
          ownerApiService.getCurrentPlan(),
          ownerApiService.getSubscriptionPlans(),
        ])
        if (!cancelled) {
          if (curRes.ok && curRes.data) {
            const d = curRes.data
            setCurrentPlan({
              name: d.planName,
              price: d.priceDisplay || `₱${Number(d.price).toLocaleString('en-PH', { minimumFractionDigits: 0 })}/mo`,
              renewalDate: d.renewalDate ? new Date(d.renewalDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
              status: (d.status || 'Active').charAt(0).toUpperCase() + (d.status || '').slice(1).toLowerCase(),
              features: Array.isArray(d.features) ? d.features : [],
              limits: d.limits || { products: 'Unlimited', employees: '10', storage: '50 GB' },
            })
          } else setCurrentPlan(null)
          if (plansRes.ok && Array.isArray(plansRes.data)) {
            const currentName = (curRes.ok && curRes.data ? curRes.data.planName : null)
            setPlans(plansRes.data.map((p) => ({
              name: p.planName,
              price: `₱${Number(p.price).toLocaleString('en-PH', { minimumFractionDigits: 0 })}/mo`,
              features: (p.enabledModules || '').split(',').map((s) => s.trim()).filter(Boolean),
              current: p.planName === currentName,
              planId: p.planId,
            })))
          } else setPlans([])
        }
      } finally {
        if (!cancelled) setLoadingPlan(false)
      }
    }
    doFetch()
    return () => { cancelled = true }
  }, []) // re-run after upgrade to refresh current plan - we'll refetch in closePaypalUpgrade

  // Fetch payment history when viewing history tab
  useEffect(() => {
    if (isCurrentPlan) return
    let cancelled = false
    setLoadingHistory(true)
    ownerApiService.getSubscriptionHistory().then((res) => {
      if (!cancelled && res.ok && Array.isArray(res.data)) setPaymentHistory(res.data.map(mapSubscriptionToPaymentRow))
      else if (!cancelled) setPaymentHistory([])
      if (!cancelled) setLoadingHistory(false)
    })
    return () => { cancelled = true }
  }, [isCurrentPlan])

  // Reset table filters when changing between current plan and billing history
  useEffect(() => { setSearchQuery(''); setStatusFilter('All'); setAppliedDateFrom(''); setAppliedDateTo('') }, [isCurrentPlan])
  // Close history status filter dropdown when clicking outside
  useEffect(() => { if (!filterOpen) return; const h = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false) }; document.addEventListener('click', h); return () => document.removeEventListener('click', h) }, [filterOpen])

  // Reset date range and status/search filters to default state
  const resetTableDate = () => { const def = getDefaultRange(); setTableDateRange(def); setAppliedDateFrom(''); setAppliedDateTo(''); setStatusFilter('All'); setSearchQuery('') }

  // Payment History filtering — hooks must be called unconditionally (before any early return)
  const filteredPayments = (() => {
    let d = [...paymentHistory]
    if (statusFilter !== 'All') d = d.filter((i) => i.status === statusFilter)
    if (searchQuery.trim()) { const q = searchQuery.toLowerCase(); d = d.filter((i) => Object.values(i).some((v) => typeof v === 'string' && v.toLowerCase().includes(q))) }
    if (appliedDateFrom || appliedDateTo) {
      d = d.filter((i) => {
        const itemDate = new Date(i.date)
        if (isNaN(itemDate.getTime())) return true
        const ds = itemDate.toISOString().slice(0, 10)
        if (appliedDateFrom && ds < appliedDateFrom) return false
        if (appliedDateTo && ds > appliedDateTo) return false
        return true
      })
    }
    return d
  })()

  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(filteredPayments.length)
  const pageData = filteredPayments.length <= TABLE_PAGE_SIZE ? filteredPayments : slice(filteredPayments)

  // Current plan view: show active subscription and upgrade options
  if (isCurrentPlan) {
    const plan = currentPlan || {}
    return (
      <div className="admin-module admin-animate-fade-in">
        {/* Current subscription plan overview card */}
        <SectionHeader title="Current Plan" subtitle="Your active subscription tier, limits, and renewal date." />
        {loadingPlan ? (
          <Card className="admin-card" style={{ marginBottom: '24px', padding: '28px', textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>Loading plan...</Card>
        ) : (
        <Card className="admin-card" style={{ marginBottom: '24px', padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <CreditCard size={24} style={{ color: 'rgba(167, 139, 250, 0.9)' }} />
                <h3 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'rgba(255,255,255,0.95)' }}>{plan.name || '—'} Plan</h3>
                <Badge status={plan.status || 'Active'} />
              </div>
              <p style={{ margin: 0, color: 'rgba(255,255,255,0.6)', fontSize: '0.9rem' }}>
                Renews on <strong style={{ color: 'rgba(255,255,255,0.85)' }}>{plan.renewalDate || '—'}</strong>
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: 'rgba(167, 139, 250, 0.95)' }}>{plan.price || '—'}</p>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '20px' }}>
            {Object.entries(plan.limits || {}).map(([key, val]) => (
              <div key={key} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '10px', padding: '14px 16px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{key}</p>
                <p style={{ margin: '4px 0 0', fontSize: '1.1rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{val}</p>
              </div>
            ))}
          </div>
          <div>
            <p style={{ margin: '0 0 10px', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Included Features</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
              {(plan.features || []).map((f) => (
                <div key={f} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'rgba(255,255,255,0.85)', fontSize: '0.9rem' }}>
                  <CheckCircle2 size={16} style={{ color: 'rgba(34, 197, 94, 0.9)', flexShrink: 0 }} /> {f}
                </div>
              ))}
            </div>
          </div>
        </Card>
        )}

        {/* Plan comparison grid with PayPal upgrade actions */}
        <SectionHeader title="Available Plans" subtitle="Compare and upgrade your subscription." />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          {(plans.length ? plans : [{ name: '—', price: '—', features: [], current: false, planId: 0 }]).map((plan) => (
            <Card key={plan.name} className="admin-card" hover style={{ padding: '24px', border: plan.current ? '2px solid rgba(167, 139, 250, 0.5)' : undefined }}>
              <h3 style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{plan.name}</h3>
              <p style={{ margin: '0 0 16px', fontSize: '1.5rem', fontWeight: 800, color: 'rgba(167, 139, 250, 0.9)' }}>{plan.price}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                {plan.features.map((f) => (
                  <div key={f} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'rgba(255,255,255,0.8)', fontSize: '0.85rem' }}>
                    <CheckCircle2 size={14} style={{ color: 'rgba(34, 197, 94, 0.8)', flexShrink: 0 }} /> {f}
                  </div>
                ))}
              </div>
              <button type="button" className={`admin-btn ${plan.current ? 'admin-btn-secondary' : 'admin-btn-primary'}`} style={{ width: '100%', justifyContent: 'center' }} disabled={plan.current || !plan.planId} onClick={() => !plan.current && plan.planId && setPaypalUpgradeModal(plan)}>
                {plan.current ? 'Current Plan' : 'Upgrade via PayPal'}
              </button>
            </Card>
          ))}
        </div>
        {/* Upgrade success toast */}
        {upgradeToast && (<div className={`admin-toast ${upgradeToastExiting ? 'admin-toast--exiting' : ''}`}><span><CheckCircle2 size={16} style={{ marginRight: 8 }} />{upgradeToast}</span></div>)}

        {/* PayPal Subscription Upgrade Modal */}
        {paypalUpgradeModal && (
          <div className="admin-modal-backdrop" onClick={() => paypalUpgradeStep !== 'processing' && closePaypalUpgrade()}>
            <div className="admin-modal-dialog" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                <h3 className="admin-modal-title">
                  {paypalUpgradeStep === 'success' ? 'Upgrade Complete' : 'Upgrade Subscription via PayPal'}
                </h3>
                {paypalUpgradeStep !== 'processing' && (
                  <button type="button" className="admin-modal-close" onClick={closePaypalUpgrade}><X size={20} /></button>
                )}
              </div>
              <div className="admin-modal-body">
                {paypalUpgradeStep === 'confirm' && (
                  <>
                    <div style={{ textAlign: 'center', marginBottom: 20 }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 60, height: 60, borderRadius: '50%', background: 'rgba(0,112,243,0.1)', marginBottom: 12 }}>
                        <Globe size={30} style={{ color: 'rgba(0,112,243,0.9)' }} />
                      </div>
                      <h3 style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>Upgrade to {paypalUpgradeModal.name}</h3>
                      <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'rgba(167,139,250,0.95)' }}>{paypalUpgradeModal.price}</p>
                    </div>
                    <div style={{ padding: 16, background: 'rgba(255,255,255,0.03)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 16 }}>
                      <p style={{ margin: '0 0 10px', fontSize: '0.82rem', fontWeight: 600, color: 'rgba(255,255,255,0.6)' }}>Plan Includes:</p>
                      {paypalUpgradeModal.features.map((f) => (
                        <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: '0.85rem', color: 'rgba(255,255,255,0.8)' }}>
                          <CheckCircle2 size={14} style={{ color: 'rgba(34,197,94,0.8)', flexShrink: 0 }} /> {f}
                        </div>
                      ))}
                    </div>
                    <div style={{ padding: 12, background: 'rgba(0,112,243,0.06)', border: '1px solid rgba(0,112,243,0.15)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                      <Shield size={18} style={{ color: 'rgba(0,112,243,0.8)', flexShrink: 0 }} />
                      <div>
                        <p style={{ fontWeight: 600, margin: 0, fontSize: '0.82rem', color: 'rgba(255,255,255,0.9)' }}>Secure PayPal Payment</p>
                        <p style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)', margin: '2px 0 0' }}>Your payment is processed securely through PayPal. You can cancel anytime.</p>
                      </div>
                    </div>
                  </>
                )}
                {paypalUpgradeStep === 'processing' && (
                  <div style={{ textAlign: 'center', padding: '30px 20px' }}>
                    <Loader2 size={40} style={{ color: 'rgba(0,112,243,0.9)', animation: 'spin 1s linear infinite', marginBottom: 16 }} />
                    <p style={{ fontWeight: 700, fontSize: '1rem', color: 'rgba(255,255,255,0.95)', margin: '0 0 6px' }}>Processing PayPal Subscription...</p>
                    <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.5)', margin: 0 }}>Setting up recurring billing via PayPal API. Please wait.</p>
                    <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
                  </div>
                )}
                {paypalUpgradeStep === 'success' && (
                  <div style={{ textAlign: 'center', padding: '20px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 60, height: 60, borderRadius: '50%', background: 'rgba(34,197,94,0.12)', marginBottom: 16 }}>
                      <CheckCircle2 size={34} style={{ color: 'rgba(34,197,94,0.95)' }} />
                    </div>
                    <p style={{ fontWeight: 700, fontSize: '1.1rem', color: 'rgba(34,197,94,0.95)', margin: '0 0 8px' }}>Subscription Upgraded!</p>
                    <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)', margin: '0 0 16px' }}>Your {paypalUpgradeModal.name} plan is now active.</p>
                    <div style={{ padding: 14, background: 'rgba(255,255,255,0.03)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', textAlign: 'left' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)' }}>PayPal Subscription ID</span>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(255,255,255,0.9)', fontFamily: 'monospace' }}>{paypalUpgradeTxn}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)' }}>Plan</span>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(167,139,250,0.95)' }}>{paypalUpgradeModal.name}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)' }}>Billing Cycle</span>
                        <span style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.9)' }}>{paypalUpgradeModal.price} / month</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="admin-modal-actions">
                {paypalUpgradeStep === 'confirm' && (
                  <>
                    <button type="button" className="admin-btn admin-btn-secondary" onClick={closePaypalUpgrade}>Cancel</button>
                    <button type="button" className="admin-btn admin-btn-primary" style={{ background: 'rgba(0,112,243,0.9)' }} onClick={handlePaypalUpgrade}>
                      <Globe size={16} /> Subscribe with PayPal
                    </button>
                  </>
                )}
                {paypalUpgradeStep === 'success' && (
                  <button type="button" className="admin-btn admin-btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={closePaypalUpgrade}>Done</button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Payment History view
  return (
    <div className="admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay">
      <div className={viewingPayment ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        {/* Header and main billing history table */}
        <SectionHeader title="Payment History" subtitle="All billing transactions and invoices." />
        <Card className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="admin-search-row">
              <div className="admin-toolbar-left">
                {/* Free‑text search across payment history fields */}
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input type="text" placeholder="Search..." className="admin-input admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                  {searchQuery.trim() !== '' && (<button type="button" className="admin-search-clear" onClick={() => setSearchQuery('')}><X size={16} /></button>)}
                </div>
                {/* Date range filter and status dropdown for history */}
                <div className="admin-date-filters admin-date-filters--drp">
                  <label className="admin-toolbar-status-label">Date range</label>
                  <div className="admin-drp-and-reset">
                    <DateRangePicker value={tableDateRange} onChange={(range) => { setTableDateRange(range); setAppliedDateFrom(range.start ? range.start.toISOString().slice(0, 10) : ''); setAppliedDateTo(range.end ? range.end.toISOString().slice(0, 10) : '') }} onApply={() => {}} placeholder="Select date range" />
                    <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetTableDate}><RefreshCcw size={18} /></button>
                    <div className="admin-toolbar-filter-dropdown-wrap" ref={filterRef}>
                      <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only" onClick={() => setFilterOpen((o) => !o)}><Filter size={18} /></button>
                      {filterOpen && (
                        <div className="admin-toolbar-filter-dropdown">
                          <div className="admin-toolbar-filter-dropdown-label">Status</div>
                          {['All', 'Paid', 'Failed'].map((opt) => (<button key={opt} type="button" className={statusFilter === opt ? 'active' : ''} onClick={() => { setStatusFilter(opt); setFilterOpen(false) }}>{opt}</button>))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="admin-toolbar-right">
                <div className="admin-toolbar-actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
                    onClick={async () => {
                      const columns = ['Transaction', 'Date', 'Description', 'Status', 'Amount']
                      const rows = filteredPayments.map((item) => [item.id, item.date || '—', (item.description || '—').slice(0, 50), item.status, item.amount || '—'])
                      await exportTableToPdf({ title: 'Subscription & Billing', subtitle: `Exported ${new Date().toLocaleString()} • ${filteredPayments.length} payment(s)`, columns, rows, filename: 'owner-subscription-billing.pdf' })
                    }}
                  >
                    <FileDown size={18} /> Export to PDF
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Transaction</th><th>Description</th><th>Status</th><th>Amount</th><th>Actions</th></tr></thead>
              <tbody>
                {pageData.length > 0 ? pageData.map((item, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className="admin-table-user">
                        <div className="admin-table-avatar">{item.id.charAt(0)}</div>
                        <div><div className="admin-table-name">{item.id}</div><div className="admin-table-muted">{item.date}</div></div>
                      </div>
                    </td>
                    <td><span className="admin-table-cell">{item.description}</span></td>
                    <td><Badge status={item.status === 'Paid' ? 'Active' : 'Inactive'} /></td>
                    <td><span className="admin-table-cell">{item.amount}</span></td>
                    <td>
                      <div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => setViewingPayment(item)} className="admin-btn-view" /></div>
                    </td>
                  </tr>
                )) : (<tr><td colSpan={5} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>)}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        </Card>
      </div>

      {/* Per‑payment drill‑down modal */}
      {viewingPayment && (
        <div className="admin-modal-backdrop" onClick={() => setViewingPayment(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header"><h3 className="admin-modal-title">Payment Details</h3><button type="button" className="admin-modal-close" onClick={() => setViewingPayment(null)}><X size={20} /></button></div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Transaction ID</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingPayment.id}</p></div>
                <div className="admin-modal-field"><label>Date</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingPayment.date}</p></div>
              </div>
              <div className="admin-modal-field"><label>Description</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingPayment.description}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Amount</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingPayment.amount}</p></div>
                <div className="admin-modal-field"><label>Status</label><div style={{ marginTop: '4px' }}><Badge status={viewingPayment.status === 'Paid' ? 'Active' : 'Inactive'} /></div></div>
              </div>
              <div className="admin-modal-field"><label>Payment Method</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingPayment.method}</p></div>
            </div>
            <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewingPayment(null)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
