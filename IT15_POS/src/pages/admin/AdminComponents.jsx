/* ============================================================
   FILE: AdminComponents.jsx
   PURPOSE: Shared presentational components used across the
            admin area (cards, badges, buttons, headers, tabs).
   Button semantics: View=teal, Approve=green, Reject=red, Edit=blue,
   Archive=yellow, Refresh=slate, Export=indigo, Add=emerald.
   ============================================================ */

import React from 'react'
import {
  FileSearch,
  CheckCircle2,
  XCircle,
  Pencil,
  Archive,
  RefreshCcw,
  FileDown,
  Plus,
  Loader2,
} from 'lucide-react'

// Mapping between semantic status keys and CSS modifier classes
const BADGE_STYLES = {
  active: 'admin-badge--active',
  approved: 'admin-badge--approved',
  completed: 'admin-badge--completed',
  paid: 'admin-badge--paid',
  verified: 'admin-badge--verified',
  matched: 'admin-badge--matched',
  open: 'admin-badge--open',
  pending: 'admin-badge--pending',
  unpaid: 'admin-badge--unpaid',
  voided: 'admin-badge--voided',
  inactive: 'admin-badge--inactive',
  cancelled: 'admin-badge--cancelled',
  denied: 'admin-badge--denied',
  rejected: 'admin-badge--rejected',
  failed: 'admin-badge--failed',
  overdue: 'admin-badge--overdue',
  low: 'admin-badge--low',
  critical: 'admin-badge--critical',
  partial: 'admin-badge--partial',
  received: 'admin-badge--received',
  normal: 'admin-badge--normal',
  premium: 'admin-badge--premium',
  enterprise: 'admin-badge--enterprise',
  refund: 'admin-badge--refund',
  refunded: 'admin-badge--refunded',
  adjustment: 'admin-badge--adjustment',
  trial: 'admin-badge--trial',
  expiring: 'admin-badge--expiring',
  expired: 'admin-badge--expired',
  escalated: 'admin-badge--escalated',
  archived: 'admin-badge--archived',
  basic: 'admin-badge--basic',
  closed: 'admin-badge--closed',
  discrepancy: 'admin-badge--discrepancy',
}

/* ------------------------------------------------------------
   COMPONENT: Card
   PURPOSE: Simple container with admin card styling.
            Supports optional onClick to make the whole card
            behave like a button/link (used on dashboards).
   ------------------------------------------------------------ */
export function Card({ children, className = '', hover, onClick, role, tabIndex, style }) {
  const isInteractive = typeof onClick === 'function'
  const finalRole = isInteractive ? (role || 'button') : role
  const finalTabIndex = isInteractive ? (tabIndex ?? 0) : tabIndex
  return (
    <div
      className={`admin-card ${hover ? 'admin-card--hover' : ''} ${isInteractive ? 'admin-card--clickable' : ''} ${className}`.trim()}
      style={style}
      onClick={onClick}
      role={finalRole}
      tabIndex={finalTabIndex}
    >
      {children}
    </div>
  )
}

/* ------------------------------------------------------------
   COMPONENT: Badge
   PURPOSE: Status pill mapping a status string to themed CSS.
   ------------------------------------------------------------ */
export function Badge({ status }) {
  const key = (status || 'inactive').toLowerCase()
  const styleClass = BADGE_STYLES[key] || BADGE_STYLES.inactive
  return <span className={`admin-badge ${styleClass}`}>{status}</span>
}

/* ------------------------------------------------------------
   COMPONENT: IconButton
   PURPOSE: Icon-only button with consistent sizing.
   ------------------------------------------------------------ */
export function IconButton({ icon: Icon, onClick, className = '', title, disabled }) {
  if (!Icon) return null
  const iconContent = React.isValidElement(Icon) ? Icon : <Icon size={18} />
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`admin-icon-btn ${className}`.trim()}
      aria-label={title}
    >
      {iconContent}
    </button>
  )
}

/* ------------------------------------------------------------
   SEMANTIC ACTION BUTTONS
   ------------------------------------------------------------ */
const iconSize = 18

export function BtnView({ onClick, title = 'View', disabled }) {
  return (
    <button
      type="button"
      className="admin-icon-btn admin-btn-view"
      onClick={onClick}
      title={title}
      disabled={disabled}
      aria-label={title}
    >
      <FileSearch size={iconSize} />
    </button>
  )
}

export function BtnApprove({ onClick, title = 'Approve', disabled }) {
  return (
    <button
      type="button"
      className="admin-icon-btn admin-btn-approve"
      onClick={onClick}
      title={title}
      disabled={disabled}
      aria-label={title}
    >
      <CheckCircle2 size={iconSize} />
    </button>
  )
}

export function BtnReject({ onClick, title = 'Reject', disabled }) {
  return (
    <button
      type="button"
      className="admin-icon-btn admin-btn-reject"
      onClick={onClick}
      title={title}
      disabled={disabled}
      aria-label={title}
    >
      <XCircle size={iconSize} />
    </button>
  )
}

export function BtnEdit({ onClick, title = 'Edit', disabled }) {
  return (
    <button
      type="button"
      className="admin-icon-btn admin-btn-edit"
      onClick={onClick}
      title={title}
      disabled={disabled}
      aria-label={title}
    >
      <Pencil size={iconSize} />
    </button>
  )
}

export function BtnArchive({ onClick, title = 'Archive', disabled }) {
  return (
    <button
      type="button"
      className="admin-icon-btn admin-btn-archive"
      onClick={onClick}
      title={title}
      disabled={disabled}
      aria-label={title}
    >
      <Archive size={iconSize} />
    </button>
  )
}

/** Text button: Refresh (slate) + RefreshCcw icon */
export function BtnRefresh({ onClick, loading, disabled, children = 'Refresh' }) {
  return (
    <button
      type="button"
      className="admin-btn admin-btn-refresh"
      onClick={onClick}
      disabled={disabled ?? loading}
      aria-label="Refresh"
    >
      {loading ? <Loader2 size={iconSize} className="animate-spin" /> : <RefreshCcw size={iconSize} />}
      <span>{children}</span>
    </button>
  )
}

/** Text button: Export to PDF (indigo) + FileDown icon */
export function BtnExport({ onClick, children = 'Export to PDF' }) {
  return (
    <button
      type="button"
      className="admin-btn admin-btn-export admin-toolbar-export-pdf"
      onClick={onClick}
      aria-label="Export to PDF"
    >
      <FileDown size={iconSize} />
      <span>{children}</span>
    </button>
  )
}

/** Text button: Add / Create (emerald) + Plus icon */
export function BtnAdd({ onClick, disabled, children = 'Add' }) {
  const label = typeof children === 'string' ? children : 'Add'
  return (
    <button
      type="button"
      className="admin-btn admin-btn-add"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      <Plus size={iconSize} />
      <span>{children}</span>
    </button>
  )
}

/** Modal/page: Cancel (secondary) */
export function BtnCancel({ onClick, disabled, children = 'Cancel' }) {
  return (
    <button
      type="button"
      className="admin-btn admin-btn-secondary"
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}

/** Modal: Confirm / Submit (primary purple or green for approve) */
export function BtnConfirm({ onClick, disabled, loading, children, variant = 'primary' }) {
  const cls = variant === 'approve' ? 'admin-btn admin-btn-activate' : 'admin-btn admin-btn-primary'
  return (
    <button
      type="button"
      className={cls}
      onClick={onClick}
      disabled={disabled ?? loading}
    >
      {loading ? (
        <>
          <Loader2 size={16} className="animate-spin" /> Processing…
        </>
      ) : (
        children
      )}
    </button>
  )
}

/** Modal: Destructive action (red) */
export function BtnDanger({ onClick, disabled, loading, children }) {
  return (
    <button
      type="button"
      className="admin-btn admin-btn-danger"
      onClick={onClick}
      disabled={disabled ?? loading}
    >
      {loading ? (
        <>
          <Loader2 size={16} className="animate-spin" /> Processing…
        </>
      ) : (
        children
      )}
    </button>
  )
}

/* ------------------------------------------------------------
   COMPONENT: SectionHeader
   PURPOSE: Title + optional subtitle and actions.
   ------------------------------------------------------------ */
export function SectionHeader({ title, subtitle, actions }) {
  return (
    <div className="admin-section-header admin-animate-fade-in">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  )
}

/* ------------------------------------------------------------
   COMPONENT: TabButton
   PURPOSE: Simple tab trigger button with active state.
   ------------------------------------------------------------ */
export function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`admin-tab-btn ${active ? 'active' : ''}`}
    >
      {children}
    </button>
  )
}

