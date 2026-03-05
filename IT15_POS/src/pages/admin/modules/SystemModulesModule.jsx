/* ============================================================
   FILE: SystemModulesModule.jsx
   PURPOSE: Configure which modules are enabled per subscription plan.
            Plans loaded from API (Subscription_Plans); toggles update enabled_modules.
   ============================================================ */

import React, { useState, useEffect, useRef } from 'react'
import { CheckCircle2, ChevronDown, Layers, Loader2 } from 'lucide-react'
import { Card, SectionHeader } from '../AdminComponents'
import { ExportPdfButton } from '../../../components/ExportPdfButton'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { poseraApiService } from '../../../services/poseraApiService'
import '../admin-ui.css'

// Module definitions: short keys are stored in DB; labels are for display.
// When loading from API, the DB may contain either keys or old full labels — we normalize to keys.
const MODULE_LIST = [
  { key: 'dashboard', label: 'Dashboard & KPIs', desc: 'Overview of sales, trends, and key performance metrics.' },
  { key: 'user_mgmt', label: 'User Management & Permissions', desc: 'Manage Super Admin, Store Admin, and staff roles and access.' },
  { key: 'store_mgmt', label: 'Store Management (Categories, Brands, Suppliers)', desc: 'Configure store master data like categories, brands, and suppliers.' },
  { key: 'inventory', label: 'Inventory & Products', desc: 'Maintain products, stock levels, expiries, and stock adjustments.' },
  { key: 'sales', label: 'Sales & POS Terminal', desc: 'Process sales, receipts, and daily cash sessions in the POS.' },
  { key: 'purchases', label: 'Purchases & Stock-In', desc: 'Create purchase orders, record deliveries, and track supplier orders.' },
  { key: 'reports', label: 'Reports & Analytics', desc: 'Access financial, inventory, and sales reports for decision-making.' },
  { key: 'audit', label: 'Audit Logs & Approvals', desc: 'Review activity logs and handle permission/approval requests.' },
]

/** Map from normalized label (lowercase) to canonical key, so we can recognize old DB values. */
const LABEL_TO_KEY = Object.fromEntries(MODULE_LIST.map((m) => [m.label.trim().toLowerCase(), m.key]))

const MODULE_KEYS = new Set(MODULE_LIST.map((m) => m.key))

/**
 * Parse enabledModules string (may contain keys like "dashboard" or old labels like "Dashboard & KPIs")
 * and return a Set of canonical module keys that exist in MODULE_LIST only (so count never exceeds 8).
 */
function parseEnabledModulesToSet(str) {
  if (!str || typeof str !== 'string') return new Set()
  const tokens = str.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  const keys = tokens.map((t) => LABEL_TO_KEY[t] ?? t).filter((k) => MODULE_KEYS.has(k))
  return new Set(keys)
}

function formatEnabledModules(arr) {
  return arr.filter(Boolean).join(', ')
}

export function SystemModulesModule() {
  const [plans, setPlans] = useState([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [activePlanId, setActivePlanId] = useState(null)
  const [enabledSet, setEnabledSet] = useState(new Set())
  const [saving, setSaving] = useState(false)
  const [planDropdownOpen, setPlanDropdownOpen] = useState(false)
  const planDropdownRef = useRef(null)

  const modules = MODULE_LIST
  const activePlan = plans.find((p) => p.planId === activePlanId) || plans[0]

  // Close plan dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (planDropdownRef.current && !planDropdownRef.current.contains(e.target))
        setPlanDropdownOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    setPlansLoading(true)
    // Only load active plans so archived plans are removed from System Modules
    poseraApiService.get('/api/subscriptionplans?activeOnly=true').then((res) => {
      setPlansLoading(false)
      if (res.ok && Array.isArray(res.data)) {
        const list = res.data.map((p) => ({
          planId: p.planId ?? p.PlanId,
          planName: p.planName ?? p.PlanName,
          price: p.price ?? p.Price,
          durationDays: p.durationDays ?? p.DurationDays,
          isActive: p.isActive ?? p.IsActive,
          // Support both camelCase and PascalCase from API so toggles restore correctly on refresh
          enabledModules: (p.enabledModules ?? p.EnabledModules ?? '') || '',
        }))
        setPlans(list)
        if (list.length > 0 && !activePlanId) setActivePlanId(list[0].planId)
        else if (list.length > 0 && !list.some((p) => p.planId === activePlanId)) setActivePlanId(list[0].planId)
      } else setPlans([])
    }).catch(() => { setPlansLoading(false); setPlans([]) })
  }, [])

  useEffect(() => {
    const p = plans.find((pl) => pl.planId === activePlanId)
    if (p) {
      const raw = p.enabledModules ?? p.EnabledModules ?? ''
      setEnabledSet(parseEnabledModulesToSet(typeof raw === 'string' ? raw : ''))
    }
  }, [plans, activePlanId])

  const toggleModule = async (key) => {
    if (!activePlan || saving) return
    const next = new Set(enabledSet)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setEnabledSet(next)
    const enabledModules = formatEnabledModules([...next])
    setSaving(true)
    const res = await poseraApiService.put(`/api/subscriptionplans/${activePlan.planId}`, {
      planName: activePlan.planName,
      price: activePlan.price ?? 0,
      durationDays: activePlan.durationDays ?? 30,
      enabledModules: enabledModules || null,
      isActive: activePlan.isActive !== false,
    })
    setSaving(false)
    if (res.ok) {
      setPlans((prev) => prev.map((p) => (p.planId === activePlan.planId ? { ...p, enabledModules } : p)))
    } else {
      setEnabledSet(parseEnabledModulesToSet(activePlan.enabledModules ?? activePlan.EnabledModules ?? ''))
    }
  }

  if (plansLoading) {
    return (
      <div className="admin-module admin-modules-page admin-animate-fade-in">
        <SectionHeader title="System Modules" subtitle="Configure module availability per subscription tier." />
        <div style={{ textAlign: 'center', padding: 48, color: 'rgba(255,255,255,0.6)' }}>
          <Loader2 size={28} className="admin-loading-spinner" style={{ margin: '0 auto' }} />
          <p>Loading plans…</p>
        </div>
      </div>
    )
  }

  if (plans.length === 0) {
    return (
      <div className="admin-module admin-modules-page admin-animate-fade-in">
        <SectionHeader title="System Modules" subtitle="Configure module availability per subscription tier." />
        <div style={{ textAlign: 'center', padding: 48, color: 'rgba(255,255,255,0.6)' }}>
          No subscription plans found. Create plans in Plans &amp; Pricing first.
        </div>
      </div>
    )
  }

  return (
    <div className="admin-module admin-modules-page admin-animate-fade-in">
      <SectionHeader
        title="System Modules"
        subtitle="Configure module availability per subscription tier."
        actions={
          <ExportPdfButton
            onClick={async () => {
              const columns = ['Plan', 'Enabled Modules']
              const rows = plans.map((p) => [
                String(p.planName ?? '').slice(0, 40),
                String((p.enabledModules ?? '').split(',').map((s) => s.trim()).filter(Boolean).join(', ') || '—').slice(0, 80),
              ])
              await exportTableToPdf({
                title: 'System Modules',
                subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} plan(s)`,
                columns,
                rows,
                filename: 'admin-system-modules.pdf',
              })
            }}
          />
        }
      />
      <div className="admin-modules-plan-dropdown-wrap" ref={planDropdownRef}>
        <button
          type="button"
          className="admin-btn admin-modules-plan-dropdown-btn"
          onClick={() => setPlanDropdownOpen((o) => !o)}
          aria-expanded={planDropdownOpen}
          aria-haspopup="listbox"
          aria-label="Select subscription plan"
        >
          <span>{activePlan?.planName ?? 'Select plan'}</span>
          <ChevronDown size={16} className={`admin-modules-plan-chevron ${planDropdownOpen ? 'open' : ''}`} />
        </button>
        {planDropdownOpen && (
          <div className="admin-modules-plan-dropdown" role="listbox">
            {plans.map((p) => (
              <button
                key={p.planId}
                type="button"
                role="option"
                aria-selected={activePlanId === p.planId}
                className={activePlanId === p.planId ? 'active' : ''}
                onClick={() => { setActivePlanId(p.planId); setPlanDropdownOpen(false); }}
              >
                {p.planName}
              </button>
            ))}
          </div>
        )}
      </div>
      <Card className="admin-modules-card admin-modules-card--full">
        <div className="admin-modules-card-header">
          <div>
            <h3>{activePlan?.planName} Plan Configuration</h3>
            <p className="admin-modules-card-desc">Select which modules are accessible for {activePlan?.planName} subscribers.</p>
          </div>
          <span className="admin-modules-badge">{modules.filter((m) => enabledSet.has(m.key)).length} Enabled</span>
        </div>
        <div className="admin-modules-grid">
          {modules.map((mod) => {
            const isEnabled = enabledSet.has(mod.key)
            return (
              <div
                key={mod.key}
                role="button"
                tabIndex={0}
                onClick={() => toggleModule(mod.key)}
                onKeyDown={(e) => e.key === 'Enter' && toggleModule(mod.key)}
                className={`admin-modules-card-item ${isEnabled ? 'enabled' : ''}`}
              >
                {isEnabled && <div className="admin-modules-card-check"><CheckCircle2 size={16} /></div>}
                <div className="admin-modules-card-item-inner">
                  <div className={`admin-modules-icon ${isEnabled ? 'enabled' : ''}`}>
                    <Layers size={20} />
                  </div>
                  <div>
                    <h4 className={isEnabled ? 'admin-modules-name' : 'admin-modules-name muted'}>{mod.label || mod.key}</h4>
                    <p className="admin-modules-desc">{mod.desc}</p>
                  </div>
                </div>
                <div className={`admin-toggle ${isEnabled ? 'on' : ''}`}>
                  <span className="admin-toggle-thumb" />
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
