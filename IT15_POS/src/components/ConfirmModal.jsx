/**
 * Reusable confirmation modal for destructive or important actions.
 * Use for: delete, approve, reject, deactivate, logout, etc.
 */
import React from 'react'

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title = 'Confirm',
  message = 'Are you sure?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary', // 'primary' | 'danger'
  loading = false,
  icon: Icon,
}) {
  if (!open) return null

  const handleConfirm = () => {
    if (!loading && onConfirm) onConfirm()
  }

  return (
    <div className="admin-logout-confirm-overlay" onClick={() => !loading && onClose?.()}>
      <div className="admin-logout-confirm-dialog" onClick={(e) => e.stopPropagation()}>
        {Icon && (
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <Icon size={32} style={{ color: variant === 'danger' ? 'rgba(239,68,68,0.9)' : 'rgba(99,102,241,0.9)' }} />
          </div>
        )}
        <h3 className="admin-logout-confirm-title">{title}</h3>
        <p className="admin-logout-confirm-desc">{message}</p>
        <div className="admin-logout-confirm-actions">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={variant === 'danger' ? 'admin-btn admin-btn-danger' : 'admin-btn admin-btn-primary'}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
