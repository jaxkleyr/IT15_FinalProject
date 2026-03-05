/* ============================================================
 * FILE: DashboardPage.jsx
 * PURPOSE: Minimal post-login landing page used mainly during
 *          development to confirm session info and allow logout.
 * ============================================================ */

// ── React + navigation helpers ──
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

// ── Auth + theming integration ──
import { authService } from '../services/authService'
import { themeService } from '../services/themeService'

// ── Simple dashboard styles ──
import './DashboardPage.css'

/**
 * DashboardPage component.
 * Reads the current authenticated user and offers a single logout
 * CTA that clears auth state and resets theme/font preferences.
 */
export function DashboardPage() {
  const navigate = useNavigate()
  const user = useMemo(() => authService.getUser(), [])

  function onLogout() {
    authService.logout()
    themeService.clearUser()
    document.documentElement.style.fontSize = '16px'
    navigate('/login', { replace: true })
  }

  return (
    <div className="dash">
      <div className="dash-card">
        <h1 className="dash-title">Dashboard</h1>
        <p className="dash-sub">
          Logged in as <strong>{user?.email ?? 'Unknown'}</strong>
        </p>
        <button className="dash-btn" onClick={onLogout}>
          Logout
        </button>
      </div>
    </div>
  )
}

