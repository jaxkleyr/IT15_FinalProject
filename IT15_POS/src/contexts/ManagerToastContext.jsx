/**
 * Manager-level toast and server-unavailable banner.
 * Provides showError(msg), showSuccess(msg), and serverUnavailable state for health check.
 */
import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'

const ManagerToastContext = createContext(null)

export function useManagerToast() {
  const ctx = useContext(ManagerToastContext)
  return ctx || {
    showError: (msg) => console.warn('[ManagerToast]', msg),
    showSuccess: (msg) => console.log('[ManagerToast]', msg),
    serverUnavailable: false,
    retryHealth: () => {},
  }
}

export function ManagerToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const [toastExiting, setToastExiting] = useState(false)
  const [serverUnavailable, setServerUnavailable] = useState(false)

  const showError = useCallback((message) => {
    setToastExiting(false)
    setToast({ type: 'error', message: message || 'Something went wrong.' })
    setTimeout(() => setToastExiting(true), 4000)
    setTimeout(() => setToast(null), 4500)
  }, [])

  const showSuccess = useCallback((message) => {
    setToastExiting(false)
    setToast({ type: 'success', message: message || 'Done.' })
    setTimeout(() => setToastExiting(true), 3000)
    setTimeout(() => setToast(null), 3500)
  }, [])

  const checkHealth = useCallback(async () => {
    const { checkBackendHealth } = await import('../services/apiConfig')
    const ok = await checkBackendHealth()
    setServerUnavailable(!ok)
    return ok
  }, [])

  useEffect(() => {
    checkHealth()
  }, [checkHealth])

  const value = { showError, showSuccess, serverUnavailable, retryHealth: checkHealth }

  return (
    <ManagerToastContext.Provider value={value}>
      {children}
      {toast && (
        <div
          className={`admin-toast ${toastExiting ? 'admin-toast--exiting' : ''} ${toast.type === 'error' ? 'admin-toast--error' : 'admin-toast--success'}`}
          role="alert"
        >
          <div className="admin-toast__content">
            {toast.type === 'error' ? (
              <AlertCircle size={20} />
            ) : (
              <CheckCircle2 size={20} />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              style={{ marginLeft: 8, padding: 4, background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.8 }}
              aria-label="Dismiss"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </ManagerToastContext.Provider>
  )
}
