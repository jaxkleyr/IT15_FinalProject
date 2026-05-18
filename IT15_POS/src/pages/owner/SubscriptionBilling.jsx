/* ============================================================
   FILE: SubscriptionBilling.jsx
   PURPOSE: Owner subscription and billing module, showing current
            plan details, upgrade options (PayMongo GCash + Card, same as cashier),
            and full payment history with filters and drill‑downs.
   ============================================================ */

// Core hooks for local state, side‑effects, and DOM refs
import { useState, useEffect, useRef } from 'react'
// Router hook to distinguish between current plan vs history routes
import { useLocation } from 'react-router-dom'
// Icons used in subscription cards, history tables, and upgrade modal
import {
  Search, Filter, RefreshCcw, FileDown, X, FileSearch, CreditCard, CheckCircle2,
  Globe, Loader2, Shield, Lock, ArrowDown, ArrowUp, Info, AlertTriangle,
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
import { paymongoService } from '../../services/paymongoService'
import { authService } from '../../services/authService'
import { exportTableToPdf } from '../../utils/exportPdf'
// Base admin/owner styles
import '../admin/admin-ui.css'
import { toLocalDateString } from '../../utils/dateUtils'
import { formatPhoneInput, getPhoneError } from '../../utils/phoneUtils'

// Constant: rows per page in the payment history table
const TABLE_PAGE_SIZE = 10

function mapSubscriptionToPaymentRow(s) {
  const date = s.startDate ? new Date(s.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
  return {
    id: `PAY-${s.subscriptionId}`,
    description: `${s.planName} - Monthly`,
    amount: `₱${Number(s.planPrice).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
    status: (() => { const raw = (s.status || '').toLowerCase(); return raw === 'active' ? 'Active' : raw === 'scheduled' ? 'Scheduled' : raw === 'cancelled' ? 'Cancelled' : 'Paid' })(),
    date,
    method: 'Credit Card ****4521',
  }
}

// Main component: handles "Current Plan" and "Payment History" views,
// upgrade via PayMongo GCash or Card (same as cashier).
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
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), 0, 1), end: now } }
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultRange())
  const [viewingPayment, setViewingPayment] = useState(null)

  // Toast for successful subscription upgrades
  const [upgradeToast, setUpgradeToast] = useState('')
  const [upgradeToastExiting, setUpgradeToastExiting] = useState(false)

  // Upgrade modal: GCash (PayMongo) + Card, same as cashier
  const [upgradeModalPlan, setUpgradeModalPlan] = useState(null) // plan object or null
  const [upgradeStep, setUpgradeStep] = useState('confirm') // confirm | started | success
  const [upgradePaymentMethod, setUpgradePaymentMethod] = useState(null) // null | 'gcash' | 'card' (selected in confirm)
  const [paymongoPaymentIntentId, setPaymongoPaymentIntentId] = useState('')
  const [paymongoGcashNumber, setPaymongoGcashNumber] = useState('')
  const [cardName, setCardName] = useState('')
  const [cardLast4, setCardLast4] = useState('')
  const [upgradeProcessing, setUpgradeProcessing] = useState(false)
  const [upgradeError, setUpgradeError] = useState(null)

  // Helper: show a short‑lived toast after a successful upgrade
  const showUpgradeToast = (msg) => {
    setUpgradeToast(msg); setUpgradeToastExiting(false)
    setTimeout(() => setUpgradeToastExiting(true), 4500)
    setTimeout(() => { setUpgradeToast(''); setUpgradeToastExiting(false) }, 5000)
  }

  // Refresh current plan and plans list after successful upgrade/downgrade
  const refreshPlanAfterUpgrade = (_planName) => {
    ownerApiService.getCurrentPlan().then((curRes) => {
      if (curRes.ok && curRes.data) {
        const d = curRes.data
        setCurrentPlan({
          name: d.planName,
          rawPrice: Number(d.price) || 0,
          price: d.priceDisplay || `₱${Number(d.price).toLocaleString('en-PH', { minimumFractionDigits: 0 })}/mo`,
          renewalDate: d.renewalDate ? new Date(d.renewalDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
          status: (d.status || 'Active').charAt(0).toUpperCase() + (d.status || '').slice(1).toLowerCase(),
          features: Array.isArray(d.features) ? d.features : [],
          limits: d.limits || { products: 'Unlimited', employees: '10', storage: '50 GB' },
          pendingPlanName: d.pendingPlanName || null,
          pendingPlanPrice: d.pendingPlanPrice != null ? Number(d.pendingPlanPrice) : null,
          pendingPlanStartDate: d.pendingPlanStartDate || null,
          pendingSubscriptionId: d.pendingSubscriptionId || null,
        })
        // Mark "current" based on what the API says is ACTIVE — not what was just subscribed to.
        // For a downgrade, the old plan is still active so this correctly leaves it as current.
        setPlans((prev) => prev.map((p) => ({ ...p, current: p.name === d.planName })))
      }
    })
  }

  // PayMongo GCash: start checkout (open PayMongo window), same as cashier
  const handleGcashStartCheckout = async () => {
    if (!upgradeModalPlan || upgradeProcessing) return
    if (!paymongoGcashNumber || String(paymongoGcashNumber).trim().length < 10) {
      setUpgradeError('Please enter a valid GCash mobile number (e.g. 09XXXXXXXXX).')
      return
    }
    setUpgradeError(null)
    setUpgradeProcessing(true)
    try {
      activityLogger.log({ action: 'SUBSCRIPTION_PAYMONGO_CHECKOUT_INITIATED', entity: 'Subscription', details: `GCash checkout for ${upgradeModalPlan.name} plan`, category: 'Financial Transaction', level: 'audit' })
      const res = await paymongoService.startSubscriptionCheckout(
        upgradeModalPlan.planId,
        upgradeModalPlan.planPrice,
        'gcash',
        { phone: paymongoGcashNumber.trim() }
      )
      if (!res || !res.redirectUrl) throw new Error('No redirect URL returned from PayMongo.')
      window.open(res.redirectUrl, '_blank', 'noopener,noreferrer')
      setPaymongoPaymentIntentId(res.paymentIntentId || '')
      setUpgradeStep('started')
    } catch (err) {
      setUpgradeError(err?.message || 'Failed to start PayMongo checkout.')
    } finally {
      setUpgradeProcessing(false)
    }
  }

  // Confirm payment and create subscription (GCash after return from PayMongo, or Card directly)
  const handleConfirmPayment = async () => {
    if (!upgradeModalPlan) return
    if (upgradePaymentMethod === 'gcash' && !paymongoPaymentIntentId) return
    if (upgradePaymentMethod === 'card') {
      if (!cardName.trim() || !/^\d{4}$/.test(String(cardLast4).trim())) {
        setUpgradeError('Enter cardholder name and last 4 digits of the card.')
        return
      }
    }
    setUpgradeError(null)
    setUpgradeProcessing(true)
    try {
      const method = upgradePaymentMethod === 'card' ? 'card' : 'gcash'
      const body = {
        planId: upgradeModalPlan.planId,
        paymentMethod: method,
      }
      if (method === 'gcash') body.paymongoPaymentIntentId = paymongoPaymentIntentId
      const res = await ownerApiService.createSubscription(body)
      if (res.ok) {
        setUpgradeStep('success')
        const isDowngradeAction = (currentPlan?.rawPrice ?? 0) > 0 && upgradeModalPlan.planPrice < (currentPlan?.rawPrice ?? 0)
        activityLogger.log({ action: isDowngradeAction ? 'SUBSCRIPTION_DOWNGRADED' : 'SUBSCRIPTION_UPGRADED', entity: 'Subscription', details: isDowngradeAction ? `Downgrade scheduled to ${upgradeModalPlan.name} via ${method === 'gcash' ? 'GCash (PayMongo)' : 'Card'}` : `Upgraded to ${upgradeModalPlan.name} via ${method === 'gcash' ? 'GCash (PayMongo)' : 'Card'}`, category: 'Financial Transaction', level: 'audit' })
        refreshPlanAfterUpgrade(upgradeModalPlan.name)
      } else {
        setUpgradeError(res.message || 'Failed to activate subscription.')
      }
    } finally {
      setUpgradeProcessing(false)
    }
  }

  const closeUpgradeModal = () => {
    if (upgradeStep === 'success' && upgradeModalPlan) {
      const methodLabel = upgradePaymentMethod === 'card' ? 'Card' : 'GCash'
      const isDowngradeAction = (currentPlan?.rawPrice ?? 0) > 0 && upgradeModalPlan.planPrice < (currentPlan?.rawPrice ?? 0)
      showUpgradeToast(isDowngradeAction
        ? `Downgrade to ${upgradeModalPlan.name} plan scheduled via ${methodLabel}. Your current plan stays active until ${currentPlan?.renewalDate ?? 'its end date'}.`
        : `Successfully upgraded to ${upgradeModalPlan.name} plan via ${methodLabel}!`)
      // Permanently suppress the free-plan modal for this account
      try {
        const companyId = authService.getCompanyId()
        window.localStorage.setItem(`posera_free_modal_seen_${companyId}`, '1')
      } catch { /* ignore */ }
    }
    setUpgradeModalPlan(null)
    setUpgradeStep('confirm')
    setUpgradePaymentMethod(null)
    setPaymongoPaymentIntentId('')
    setPaymongoGcashNumber('')
    setCardName('')
    setCardLast4('')
    setUpgradeError(null)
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
              rawPrice: Number(d.price) || 0,
              price: d.priceDisplay || `₱${Number(d.price).toLocaleString('en-PH', { minimumFractionDigits: 0 })}/mo`,
              renewalDate: d.renewalDate ? new Date(d.renewalDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
              status: (d.status || 'Active').charAt(0).toUpperCase() + (d.status || '').slice(1).toLowerCase(),
              features: Array.isArray(d.features) ? d.features : [],
              limits: d.limits || { products: 'Unlimited', employees: '10', storage: '50 GB' },
              pendingPlanName: d.pendingPlanName || null,
              pendingPlanPrice: d.pendingPlanPrice != null ? Number(d.pendingPlanPrice) : null,
              pendingPlanStartDate: d.pendingPlanStartDate || null,
              pendingSubscriptionId: d.pendingSubscriptionId || null,
            })
          } else setCurrentPlan(null)
          if (plansRes.ok && Array.isArray(plansRes.data)) {
            const currentName = (curRes.ok && curRes.data ? curRes.data.planName : null)
            setPlans(plansRes.data.map((p) => ({
              name: p.planName,
              price: `₱${Number(p.price).toLocaleString('en-PH', { minimumFractionDigits: 0 })}/mo`,
              planPrice: Number(p.price) || 0,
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
        const ds = toLocalDateString(itemDate)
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
                Date of renewal: <strong style={{ color: 'rgba(255,255,255,0.85)' }}>{plan.renewalDate || '—'}</strong>
              </p>
              {plan.pendingPlanName && (
                <p style={{ margin: '8px 0 0', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'rgba(251,191,36,0.95)', background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 6, padding: '5px 10px' }}>
                  <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                  Downgrade scheduled: switching to <strong style={{ marginLeft: 3 }}>{plan.pendingPlanName}</strong> on {plan.pendingPlanStartDate ? new Date(plan.pendingPlanStartDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}.
                </p>
              )}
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

        {/* Plan comparison grid: upgrade via GCash or Card (same as cashier) */}
        <SectionHeader title="Available Plans" subtitle="Compare and upgrade your subscription." />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', alignItems: 'stretch' }}>
          {(plans.length ? plans : [{ name: '—', price: '—', planPrice: 0, features: [], current: false, planId: 0 }]).map((plan) => (
            <Card key={plan.name} className="admin-card" hover style={{ padding: '24px', border: plan.current ? '2px solid rgba(167, 139, 250, 0.5)' : undefined, display: 'flex', flexDirection: 'column' }}>
              <h3 style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{plan.name}</h3>
              <p style={{ margin: '0 0 16px', fontSize: '1.5rem', fontWeight: 800, color: 'rgba(167, 139, 250, 0.9)' }}>{plan.price}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px', flex: 1 }}>
                {plan.features.map((f) => (
                  <div key={f} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'rgba(255,255,255,0.8)', fontSize: '0.85rem' }}>
                    <CheckCircle2 size={14} style={{ color: 'rgba(34, 197, 94, 0.8)', flexShrink: 0 }} /> {f}
                  </div>
                ))}
              </div>
              {(() => {
                const isPendingPlan = currentPlan?.pendingPlanName === plan.name
                const isDowngradeOption = (currentPlan?.rawPrice ?? 0) > 0 && plan.planPrice < (currentPlan?.rawPrice ?? 0)
                if (plan.current) {
                  return <button type="button" className="admin-btn admin-btn-secondary" style={{ width: '100%', justifyContent: 'center' }} disabled>Current Plan</button>
                }
                if (isPendingPlan) {
                  return <button type="button" className="admin-btn admin-btn-secondary" style={{ width: '100%', justifyContent: 'center', opacity: 0.7 }} disabled><AlertTriangle size={15} /> Downgrade Scheduled</button>
                }
                return (
                  <button type="button" className={`admin-btn ${isDowngradeOption ? 'admin-btn-secondary' : 'admin-btn-primary'}`} style={{ width: '100%', justifyContent: 'center' }} disabled={!plan.planId} onClick={() => plan.planId && (setUpgradeModalPlan(plan), setUpgradePaymentMethod(null), setUpgradeError(null))}>
                    {isDowngradeOption ? <><ArrowDown size={15} /> Downgrade</> : <><ArrowUp size={15} /> Upgrade</>}
                  </button>
                )
              })()}
            </Card>
          ))}
        </div>
        {upgradeToast && (
          <div className={`admin-toast admin-toast--success ${upgradeToastExiting ? 'admin-toast--exiting' : ''}`}>
            <div className="admin-toast__content">
              <CheckCircle2 size={18} />
              <span>{upgradeToast}</span>
            </div>
          </div>
        )}

        {/* Upgrade Modal: GCash (PayMongo) + Card — same as cashier */}
        {upgradeModalPlan && (
          <div className="admin-modal-backdrop" onClick={() => !upgradeProcessing && upgradeStep !== 'started' && closeUpgradeModal()}>
            <div className="admin-modal-dialog" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                <h3 className="admin-modal-title">
                  {upgradeStep === 'success'
                    ? ((currentPlan?.rawPrice ?? 0) > 0 && upgradeModalPlan.planPrice < (currentPlan?.rawPrice ?? 0) ? 'Downgrade Scheduled' : 'Upgrade Complete')
                    : 'Change Subscription'}
                </h3>
                {upgradeStep !== 'started' && !upgradeProcessing && (
                  <button type="button" className="admin-modal-close" onClick={closeUpgradeModal}><X size={20} /></button>
                )}
              </div>
              <div className="admin-modal-body">
                {upgradeStep === 'confirm' && (
                  <>
                    {(() => {
                      const isDowngradeAction = (currentPlan?.rawPrice ?? 0) > 0 && upgradeModalPlan.planPrice < (currentPlan?.rawPrice ?? 0)
                      return (
                        <div style={{ textAlign: 'center', marginBottom: 16 }}>
                          <h3 style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>
                            {isDowngradeAction ? <><ArrowDown size={18} style={{ verticalAlign: 'middle', marginRight: 4, color: 'rgba(251,191,36,0.9)' }} />Downgrade to {upgradeModalPlan.name}</> : <><ArrowUp size={18} style={{ verticalAlign: 'middle', marginRight: 4, color: 'rgba(34,197,94,0.9)' }} />Upgrade to {upgradeModalPlan.name}</>}
                          </h3>
                          <p style={{ margin: '2px 0 0', fontSize: '1.5rem', fontWeight: 800, color: 'rgba(167,139,250,0.95)' }}>{upgradeModalPlan.price}</p>
                          {isDowngradeAction ? (
                            <div style={{ marginTop: 10, padding: '10px 14px', background: 'rgba(251,191,36,0.07)', border: '1px solid rgba(251,191,36,0.25)', borderRadius: 8, fontSize: '0.82rem', color: 'rgba(251,191,36,0.95)', textAlign: 'left', display: 'flex', gap: 8 }}>
                              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                              <span><strong>Downgrade notice:</strong> Your current <strong>{currentPlan?.name}</strong> plan stays active until <strong>{currentPlan?.renewalDate ?? 'its end date'}</strong>. The <strong>{upgradeModalPlan.name}</strong> plan will activate automatically on <strong>{currentPlan?.renewalDate ?? 'that date'}</strong>. No service interruption.</span>
                            </div>
                          ) : (
                            <div style={{ marginTop: 10, padding: '10px 14px', background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 8, fontSize: '0.82rem', color: 'rgba(34,197,94,0.9)', textAlign: 'left', display: 'flex', gap: 8 }}>
                              <Info size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                              <span><strong>Upgrade notice:</strong> Your new <strong>{upgradeModalPlan.name}</strong> plan activates <strong>immediately</strong> upon payment. Your current plan will be replaced at once.</span>
                            </div>
                          )}
                        </div>
                      )
                    })()}
                    <div style={{ padding: 16, background: 'rgba(255,255,255,0.03)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 16 }}>
                      <p style={{ margin: '0 0 10px', fontSize: '0.82rem', fontWeight: 600, color: 'rgba(255,255,255,0.6)' }}>Plan Includes:</p>
                      {upgradeModalPlan.features.map((f) => (
                        <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: '0.85rem', color: 'rgba(255,255,255,0.8)' }}>
                          <CheckCircle2 size={14} style={{ color: 'rgba(34,197,94,0.8)', flexShrink: 0 }} /> {f}
                        </div>
                      ))}
                    </div>
                    {upgradePaymentMethod === null && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
                        <button type="button" className="admin-btn admin-btn-primary" style={{ justifyContent: 'center' }} onClick={() => setUpgradePaymentMethod('gcash')}>
                          <Globe size={16} /> Pay with GCash (PayMongo)
                        </button>
                        <button type="button" className="admin-btn admin-btn-secondary" style={{ justifyContent: 'center' }} onClick={() => setUpgradePaymentMethod('card')}>
                          <CreditCard size={16} /> Pay with Card
                        </button>
                      </div>
                    )}
                    {upgradePaymentMethod === 'gcash' && (
                      <>
                        <div style={{ padding: 12, background: 'rgba(0,112,243,0.06)', border: '1px solid rgba(0,112,243,0.15)', borderRadius: 10, marginBottom: 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                            <Shield size={18} style={{ color: 'rgba(0,112,243,0.8)', flexShrink: 0 }} />
                            <div>
                              <p style={{ fontWeight: 600, margin: 0, fontSize: '0.82rem', color: 'rgba(255,255,255,0.9)' }}>GCash (PayMongo)</p>
                              <p style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)', margin: '2px 0 0' }}>Same flow as the cashier. A PayMongo window will open to complete payment.</p>
                            </div>
                          </div>
                          <div className="admin-modal-field">
                            <label style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)' }}>GCash Mobile Number</label>
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={11}
                              value={paymongoGcashNumber}
                              onChange={(e) => {
                                const formatted = formatPhoneInput(e.target.value)
                                setPaymongoGcashNumber(formatted)
                              }}
                              className="admin-input"
                              placeholder="09171234567 (11 digits)"
                              style={{ marginTop: 6 }}
                            />
                            {paymongoGcashNumber && paymongoGcashNumber.length < 11 && (
                              <div style={{ fontSize: '0.7rem', color: 'rgba(255,200,100,0.8)', marginTop: 4 }}>
                                {11 - paymongoGcashNumber.length} more digit{11 - paymongoGcashNumber.length !== 1 ? 's' : ''} needed
                              </div>
                            )}
                            {paymongoGcashNumber && paymongoGcashNumber.length === 11 && !paymongoGcashNumber.startsWith('09') && (
                              <div style={{ fontSize: '0.7rem', color: 'rgba(255,100,100,0.8)', marginTop: 4 }}>
                                Must start with 09
                              </div>
                            )}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center', marginBottom: 8 }}>
                          <Lock size={12} style={{ color: 'rgba(255,255,255,0.3)' }} />
                          <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.35)' }}>Powered by PayMongo. Secure payment.</span>
                        </div>
                      </>
                    )}
                    {upgradePaymentMethod === 'card' && (
                      <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, marginBottom: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                          <CreditCard size={18} style={{ color: 'rgba(167,139,250,0.8)', flexShrink: 0 }} />
                          <p style={{ fontWeight: 600, margin: 0, fontSize: '0.82rem', color: 'rgba(255,255,255,0.9)' }}>Card payment</p>
                        </div>
                        <div className="admin-modal-field" style={{ marginBottom: 10 }}>
                          <label style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)' }}>Cardholder name</label>
                          <input type="text" value={cardName} onChange={(e) => setCardName(e.target.value)} className="admin-input" placeholder="Name on card" style={{ marginTop: 6 }} />
                        </div>
                        <div className="admin-modal-field">
                          <label style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)' }}>Last 4 digits</label>
                          <input type="text" value={cardLast4} onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} className="admin-input" placeholder="1234" maxLength={4} style={{ marginTop: 6, width: 80 }} />
                        </div>
                      </div>
                    )}
                    {(upgradePaymentMethod === 'gcash' || upgradePaymentMethod === 'card') && (
                      <button type="button" className="admin-btn admin-btn-secondary" style={{ marginBottom: 8, fontSize: '0.8rem' }} onClick={() => { setUpgradePaymentMethod(null); setUpgradeError(null); }}>Change method</button>
                    )}
                    {upgradeError && (
                      <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', fontSize: '0.82rem', color: 'rgba(239,68,68,0.95)', marginBottom: 12 }}>{upgradeError}</div>
                    )}
                  </>
                )}
                {upgradeStep === 'started' && (
                  <>
                    <div style={{ padding: '12px 14px', borderRadius: 8, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.4)', fontSize: '0.85rem', color: 'rgba(34,197,94,0.95)', marginBottom: 16 }}>
                      <CheckCircle2 size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                      PayMongo checkout started. After finishing payment in the other window, click <strong>Confirm Payment</strong> below to activate your plan.
                    </div>
                    {upgradeError && (
                      <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', fontSize: '0.82rem', color: 'rgba(239,68,68,0.95)', marginBottom: 12 }}>{upgradeError}</div>
                    )}
                  </>
                )}
                {upgradeStep === 'success' && (() => {
                  const isDowngradeAction = (currentPlan?.rawPrice ?? 0) > 0 && upgradeModalPlan.planPrice < (currentPlan?.rawPrice ?? 0)
                  return (
                    <div style={{ textAlign: 'center', padding: '20px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 60, height: 60, borderRadius: '50%', background: isDowngradeAction ? 'rgba(251,191,36,0.12)' : 'rgba(34,197,94,0.12)', marginBottom: 16 }}>
                        {isDowngradeAction ? <AlertTriangle size={34} style={{ color: 'rgba(251,191,36,0.95)' }} /> : <CheckCircle2 size={34} style={{ color: 'rgba(34,197,94,0.95)' }} />}
                      </div>
                      <p style={{ fontWeight: 700, fontSize: '1.1rem', color: isDowngradeAction ? 'rgba(251,191,36,0.95)' : 'rgba(34,197,94,0.95)', margin: '0 0 8px' }}>
                        {isDowngradeAction ? 'Downgrade Scheduled!' : 'Subscription Upgraded!'}
                      </p>
                      <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)', margin: '0 0 16px' }}>
                        {isDowngradeAction
                          ? `Your current ${currentPlan?.name ?? ''} plan stays active until ${currentPlan?.renewalDate ?? 'its end date'}. ${upgradeModalPlan.name} activates automatically after that.`
                          : `Your ${upgradeModalPlan.name} plan is now active.`}
                      </p>
                      <div style={{ padding: 14, background: 'rgba(255,255,255,0.03)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', textAlign: 'left' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                          <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)' }}>Payment</span>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>{upgradePaymentMethod === 'card' ? 'Card' : 'GCash (PayMongo)'}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                          <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)' }}>{isDowngradeAction ? 'Scheduled Plan' : 'Plan'}</span>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(167,139,250,0.95)' }}>{upgradeModalPlan.name}</span>
                        </div>
                        {isDowngradeAction && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                            <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)' }}>Effective Date</span>
                            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(251,191,36,0.95)' }}>{currentPlan?.renewalDate ?? '—'}</span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)' }}>Billing Cycle</span>
                          <span style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.9)' }}>{upgradeModalPlan.price} / month</span>
                        </div>
                      </div>
                    </div>
                  )
                })()}
              </div>
              <div className="admin-modal-actions">
                {upgradeStep === 'confirm' && (
                  <>
                    <button type="button" className="admin-btn admin-btn-secondary" onClick={closeUpgradeModal}>Cancel</button>
                    {upgradePaymentMethod === 'gcash' && (
                      <button type="button" className="admin-btn admin-btn-primary" style={{ background: 'rgba(0,112,243,0.9)' }} onClick={handleGcashStartCheckout} disabled={upgradeProcessing}>
                        {upgradeProcessing ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Starting...</>) : (<><Globe size={16} /> Pay with GCash</>)}
                      </button>
                    )}
                    {upgradePaymentMethod === 'card' && (
                      <button type="button" className="admin-btn admin-btn-primary" onClick={handleConfirmPayment} disabled={upgradeProcessing}>
                        {upgradeProcessing ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Processing...</>) : (<><CreditCard size={16} /> Confirm Payment</>)}
                      </button>
                    )}
                  </>
                )}
                {upgradeStep === 'started' && (
                  <>
                    <button type="button" className="admin-btn admin-btn-secondary" onClick={closeUpgradeModal}>Cancel</button>
                    <button type="button" className="admin-btn admin-btn-primary" onClick={handleConfirmPayment} disabled={upgradeProcessing}>
                      {upgradeProcessing ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Activating...</>) : (<><CheckCircle2 size={16} /> Confirm Payment</>)}
                    </button>
                  </>
                )}
                {upgradeStep === 'success' && (
                  <button type="button" className="admin-btn admin-btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={closeUpgradeModal}>Done</button>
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
                    <DateRangePicker value={tableDateRange} onChange={(range) => { setTableDateRange(range); setAppliedDateFrom(range.start ? toLocalDateString(range.start) : ''); setAppliedDateTo(range.end ? toLocalDateString(range.end) : '') }} onApply={() => {}} placeholder="Select date range" />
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
              <thead><tr><th>Transaction</th><th>Description</th><th>Status</th><th>Amount</th><th>Action</th></tr></thead>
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
                    <td><Badge status={item.status} /></td>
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
