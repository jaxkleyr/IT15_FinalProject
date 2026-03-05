/* ============================================================
   FILE: SubscriptionPlansModule.jsx
   PURPOSE: Manages subscription plans from API (ERD: plan_name, price,
            duration_days, enabled_modules, is_active). Create, edit, archive/restore.
   ============================================================ */

import React, { useState, useEffect } from 'react'
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  RefreshCcw,
  Save,
  X,
} from 'lucide-react'
import { Card, SectionHeader } from '../AdminComponents'
import { ExportPdfButton } from '../../../components/ExportPdfButton'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { poseraApiService } from '../../../services/poseraApiService'
import '../admin-ui.css'

/* ----------------------------------------------------------
   COMPONENT: SubscriptionPlansModule
   ---------------------------------------------------------- */
export function SubscriptionPlansModule() {
  const [plans, setPlans] = useState([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [modalMode, setModalMode] = useState(null)
  const [editingPlan, setEditingPlan] = useState(null)
  const [planToArchive, setPlanToArchive] = useState(null)
  const [showArchivedPlans, setShowArchivedPlans] = useState(false)
  const [confirmMessage, setConfirmMessage] = useState('')
  const [confirmToastExiting, setConfirmToastExiting] = useState(false)
  const [planCreateLoading, setPlanCreateLoading] = useState(false)
  const [planEditLoading, setPlanEditLoading] = useState(false)
  const [planArchiveLoading, setPlanArchiveLoading] = useState(false)
  const [formName, setFormName] = useState('')
  const [formPrice, setFormPrice] = useState('')
  const [formDurationDays, setFormDurationDays] = useState('30')
  const [formEnabledModules, setFormEnabledModules] = useState('')
  const [formIsActive, setFormIsActive] = useState(true)

  const showOverlay = modalMode !== null || planToArchive !== null
  const planModalLoading = planCreateLoading || planEditLoading || planArchiveLoading
  const visiblePlans = showArchivedPlans ? plans.filter(p => p.status === 'Archived') : plans.filter(p => p.status !== 'Archived')

  const fetchPlans = () => {
    setPlansLoading(true)
    poseraApiService.get('/api/subscriptionplans').then((res) => {
      setPlansLoading(false)
      if (res.ok && Array.isArray(res.data)) {
        setPlans(res.data.map((p) => ({
          id: p.planId,
          planId: p.planId,
          name: p.planName,
          price: p.price,
          durationDays: p.durationDays,
          enabledModules: p.enabledModules ?? '',
          status: p.isActive ? 'Active' : 'Archived',
          isActive: p.isActive,
        })))
      } else setPlans([])
    }).catch(() => { setPlansLoading(false); setPlans([]) })
  }

  useEffect(() => { fetchPlans() }, [])

  useEffect(() => {
    if (!confirmMessage) return
    const t1 = setTimeout(() => setConfirmToastExiting(true), 4500)
    const t2 = setTimeout(() => { setConfirmMessage(''); setConfirmToastExiting(false) }, 5000)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [confirmMessage])

  const openCreate = () => {
    setFormName('')
    setFormPrice('')
    setFormDurationDays('30')
    setFormEnabledModules('')
    setFormIsActive(true)
    setModalMode('create')
  }

  const openEdit = (plan) => {
    setEditingPlan(plan)
    setFormName(plan.name)
    setFormPrice(String(plan.price ?? 0))
    setFormDurationDays(String(plan.durationDays ?? 30))
    setFormEnabledModules(plan.enabledModules ?? '')
    setFormIsActive(plan.isActive !== false)
    setModalMode('edit')
  }

  const openArchive = (plan) => setPlanToArchive(plan)
  const closeModals = () => { setModalMode(null); setEditingPlan(null); setPlanToArchive(null) }
  const showSuccess = (msg) => setConfirmMessage(msg)

  const handleSaveCreate = async () => {
    const name = formName.trim()
    if (!name) { showSuccess('Plan name is required.'); return }
    setPlanCreateLoading(true)
    const res = await poseraApiService.post('/api/subscriptionplans', {
      planName: name,
      price: Math.max(0, Number(formPrice) || 0),
      durationDays: Math.max(1, parseInt(formDurationDays, 10) || 30),
      enabledModules: formEnabledModules.trim() || null,
      isActive: formIsActive,
    })
    setPlanCreateLoading(false)
    if (res.ok) { fetchPlans(); closeModals(); showSuccess('Plan created successfully.') }
    else showSuccess(res.message || 'Failed to create plan.')
  }

  const handleSaveEdit = async () => {
    if (!editingPlan) return
    const name = formName.trim()
    if (!name) { showSuccess('Plan name is required.'); return }
    setPlanEditLoading(true)
    const res = await poseraApiService.put(`/api/subscriptionplans/${editingPlan.planId ?? editingPlan.id}`, {
      planName: name,
      price: Math.max(0, Number(formPrice) || 0),
      durationDays: Math.max(1, parseInt(formDurationDays, 10) || 30),
      enabledModules: formEnabledModules.trim() || null,
      isActive: formIsActive,
    })
    setPlanEditLoading(false)
    if (res.ok) { fetchPlans(); closeModals(); showSuccess('Plan updated successfully.') }
    else showSuccess(res.message || 'Failed to update plan.')
  }

  const handleConfirmArchive = async () => {
    if (!planToArchive) return
    setPlanArchiveLoading(true)
    const res = await poseraApiService.patch(`/api/subscriptionplans/${planToArchive.planId ?? planToArchive.id}/status`, { isActive: showArchivedPlans })
    setPlanArchiveLoading(false)
    if (res.ok) { fetchPlans(); setPlanToArchive(null); showSuccess(showArchivedPlans ? 'Plan restored.' : 'Plan archived.') }
    else showSuccess(res.message || 'Failed to update status.')
  }

  return (
    <div className="admin-module admin-module-with-overlay admin-animate-fade-in">
      <div className={showOverlay ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
      {/* Header with View Archived / Create Plan */}
      <SectionHeader
        title={showArchivedPlans ? 'Archived Plans' : 'Plans & Pricing'}
        subtitle={showArchivedPlans ? 'View and restore archived subscription plans.' : 'Manage subscription tiers and pricing.'}
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" onClick={() => setShowArchivedPlans(!showArchivedPlans)} className={`admin-btn ${showArchivedPlans ? 'admin-btn-back' : 'admin-btn-archived-view'}`}>
              {showArchivedPlans ? <ArrowLeft size={16} /> : <Archive size={16} />}
              {showArchivedPlans ? 'Back' : 'View Archived'}
            </button>
            {!showArchivedPlans && (
              <button type="button" className="admin-btn admin-btn-primary" onClick={openCreate}>
                <Plus size={16} /> Create Plan
              </button>
            )}
            <ExportPdfButton
              onClick={async () => {
                const columns = ['Plan', 'Price', 'Period', 'Modules', 'Status']
                const rows = visiblePlans.map((p) => [
                  String(p.name ?? '').slice(0, 40),
                  `₱${Number(p.price ?? 0).toLocaleString()}`,
                  p.durationDays != null ? `${p.durationDays} days` : '—',
                  String(p.enabledModules ?? '—').slice(0, 60),
                  showArchivedPlans ? 'Archived' : 'Active',
                ])
                await exportTableToPdf({
                  title: showArchivedPlans ? 'Archived Plans' : 'Plans & Pricing',
                  subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} plan(s)`,
                  columns,
                  rows,
                  filename: showArchivedPlans ? 'admin-plans-archived.pdf' : 'admin-plans.pdf',
                })
              }}
            />
          </div>
        }
      />
      {/* Plans grid */}
      <div className="admin-plans-grid">
        {plansLoading ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 48, color: 'rgba(255,255,255,0.5)' }}>
            <Loader2 size={24} className="admin-loading-spinner" style={{ margin: '0 auto' }} />
            <span>Loading plans…</span>
          </div>
        ) : visiblePlans.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 48, color: 'rgba(255,255,255,0.5)' }}>
            {showArchivedPlans ? 'No archived plans.' : 'No active plans.'}
          </div>
        ) : visiblePlans.map((plan) => (
          <Card key={plan.id ?? plan.name} className="admin-plan-card admin-plan-card--top" hover style={showArchivedPlans ? { opacity: 0.7 } : undefined}>
            <div className="admin-plan-header">
              <h3 className="admin-plan-name">{plan.name}</h3>
              <p className="admin-plan-desc">{plan.durationDays != null ? `${plan.durationDays} days` : '—'}</p>
            </div>
            <div className="admin-plan-price">
              ₱{plan.price != null ? Number(plan.price).toLocaleString() : '0'}
              <span className="admin-plan-period">/period</span>
            </div>
            <ul className="admin-plan-features">
              {plan.enabledModules ? plan.enabledModules.split(',').map((m, j) => (
                <li key={j}><CheckCircle2 size={16} className="admin-plan-check" />{m.trim()}</li>
              )) : (
                <li><CheckCircle2 size={16} className="admin-plan-check" />Modules configurable in Edit</li>
              )}
            </ul>
            <div className="admin-plan-actions">
              {showArchivedPlans ? (
                <button type="button" className="admin-btn admin-btn-primary admin-btn--flex" title="Restore Plan" onClick={() => openArchive(plan)}>
                  <RefreshCcw size={14} />
                </button>
              ) : (
                <>
                  <button type="button" className="admin-btn admin-btn-edit admin-btn--flex" onClick={() => openEdit(plan)} title="Edit">
                    <Edit3 size={14} />
                  </button>
                  <button type="button" className="admin-btn admin-btn-archive" title="Archive Plan" onClick={() => openArchive(plan)}>
                    <Archive size={16} />
                  </button>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>
      </div>

      {/* Toast for create/edit/archive success */}
      {confirmMessage && (
        <div className={`admin-toast ${confirmToastExiting ? 'admin-toast--exiting' : ''}`} role="status" aria-live="polite">
          <div className="admin-toast__content">
            <CheckCircle2 size={20} />
            {confirmMessage}
          </div>
        </div>
      )}
      {/* Modals: Create Plan, Edit Plan, Archive/Restore confirmation */}
      {showOverlay && (
        <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && !planModalLoading && (closeModals(), planToArchive && setPlanToArchive(null))}>
          {modalMode === 'create' && (
            <div className="admin-modal-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                <h3 className="admin-modal-title">Create Plan</h3>
                <button type="button" className="admin-modal-close" onClick={closeModals} aria-label="Close" disabled={planCreateLoading}>
                  <X size={20} />
                </button>
              </div>
              <div className="admin-modal-body">
                <div className="admin-modal-field">
                  <label>Plan name</label>
                  <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Basic" disabled={planCreateLoading} />
                </div>
                <div className="admin-modal-field">
                  <label>Price (₱)</label>
                  <input type="number" min={0} step="0.01" value={formPrice} onChange={(e) => setFormPrice(e.target.value)} placeholder="0" disabled={planCreateLoading} />
                </div>
                <div className="admin-modal-field">
                  <label>Duration (days)</label>
                  <input type="number" min={1} value={formDurationDays} onChange={(e) => setFormDurationDays(e.target.value)} placeholder="30" disabled={planCreateLoading} />
                </div>
                <div className="admin-modal-field">
                  <label>Enabled modules (comma-separated)</label>
                  <textarea value={formEnabledModules} onChange={(e) => setFormEnabledModules(e.target.value)} placeholder="Reports, Inventory, ..." disabled={planCreateLoading} rows={2} />
                </div>
                <div className="admin-modal-field admin-modal-field--checkbox">
                  <label>
                    <input
                      type="checkbox"
                      checked={formIsActive}
                      onChange={(e) => setFormIsActive(e.target.checked)}
                      disabled={planCreateLoading}
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>
              <div className="admin-modal-actions">
                <button type="button" className="admin-btn admin-btn-secondary" onClick={closeModals} disabled={planCreateLoading}>Cancel</button>
                <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleSaveCreate} disabled={planCreateLoading}>
                  {planCreateLoading ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> Creating...</>) : (<><Save size={16} /> Create</>)}
                </button>
              </div>
            </div>
          )}
          {modalMode === 'edit' && editingPlan && (
            <div className="admin-modal-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                <h3 className="admin-modal-title">Edit Plan</h3>
                <button type="button" className="admin-modal-close" onClick={closeModals} aria-label="Close" disabled={planEditLoading}>
                  <X size={20} />
                </button>
              </div>
              <div className="admin-modal-body">
                <div className="admin-modal-field">
                  <label>Plan name</label>
                  <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Basic" disabled={planEditLoading} />
                </div>
                <div className="admin-modal-field">
                  <label>Price (₱)</label>
                  <input type="number" min={0} step="0.01" value={formPrice} onChange={(e) => setFormPrice(e.target.value)} placeholder="0" disabled={planEditLoading} />
                </div>
                <div className="admin-modal-field">
                  <label>Duration (days)</label>
                  <input type="number" min={1} value={formDurationDays} onChange={(e) => setFormDurationDays(e.target.value)} placeholder="30" disabled={planEditLoading} />
                </div>
                <div className="admin-modal-field">
                  <label>Enabled modules (comma-separated)</label>
                  <textarea value={formEnabledModules} onChange={(e) => setFormEnabledModules(e.target.value)} placeholder="Reports, Inventory, ..." disabled={planEditLoading} rows={2} />
                </div>
                <div className="admin-modal-field admin-modal-field--checkbox">
                  <label>
                    <input
                      type="checkbox"
                      checked={formIsActive}
                      onChange={(e) => setFormIsActive(e.target.checked)}
                      disabled={planEditLoading}
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>
              <div className="admin-modal-actions">
                <button type="button" className="admin-btn admin-btn-secondary" onClick={closeModals} disabled={planEditLoading}>Cancel</button>
                <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleSaveEdit} disabled={planEditLoading}>
                  {planEditLoading ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> Saving...</>) : (<><Save size={16} /> Save</>)}
                </button>
              </div>
            </div>
          )}
          {planToArchive && (
            <div className="admin-modal-dialog admin-modal-dialog--admin-page admin-confirm-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                <h3 className="admin-modal-title">{showArchivedPlans ? 'Restore Plan' : 'Archive Plan'}</h3>
                <button type="button" className="admin-modal-close" onClick={() => setPlanToArchive(null)} aria-label="Close" disabled={planArchiveLoading}>
                  <X size={20} />
                </button>
              </div>
              <p>{showArchivedPlans
                ? <>Are you sure you want to restore the plan &quot;{planToArchive.name}&quot;? It will be visible to subscribers again.</>
                : <>Are you sure you want to archive the plan &quot;{planToArchive.name}&quot;? It will be hidden from active plans.</>}</p>
              <div className="admin-confirm-actions">
                <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPlanToArchive(null)} disabled={planArchiveLoading}>Cancel</button>
                <button type="button" className={`admin-btn ${showArchivedPlans ? 'admin-btn-primary' : 'admin-btn-danger'} admin-btn--loading-wrap`} onClick={handleConfirmArchive} disabled={planArchiveLoading}>
                  {planArchiveLoading
                    ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> {showArchivedPlans ? 'Restoring...' : 'Archiving...'}</>)
                    : (showArchivedPlans ? <><RefreshCcw size={16} /> Restore</> : <><Archive size={16} /> Archive</>)}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
