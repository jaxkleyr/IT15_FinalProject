/* ============================================================
 * FILE: App.jsx
 * PURPOSE: Top-level React application shell that wires up
 *          theming, persisted user preferences, and the main
 *          route configuration for the POS experience.
 * ============================================================ */

// ── React runtime + routing shell ──
import { useEffect } from 'react'
import { AppRouter } from './routes/AppRouter'
import ErrorBoundary from './components/ErrorBoundary'

// ── Client-side services used at app bootstrap ──
import { themeService } from './services/themeService'
import { authService } from './services/authService'

/* ── Font-size helpers (mirrors UserPreferences logic) ── */
function applyStoredFontSize() {
  try {
    const user = JSON.parse(localStorage.getItem('it15_user') || '{}')
    const key = 'it15pos_fontsize_' + (user?.email || 'default').toLowerCase().trim()
    const size = localStorage.getItem(key) || 'default'
    const map = { small: '14px', default: '16px', large: '18px' }
    document.documentElement.style.fontSize = map[size] || map.default
  } catch { /* ignore */ }
}

/**
 * Main application component.
 * On mount, this checks whether a user is already authenticated
 * and applies their theme/font settings before rendering routes.
 */
function App() {
  useEffect(() => {
    // On app load / page refresh: if a user is already logged in,
    // apply their personal theme and font size; otherwise default to dark.
    if (authService.isAuthenticated()) {
      const user = authService.getUser()
      themeService.setUser(user?.email)
      applyStoredFontSize()
    } else {
      themeService.initialize()
      document.documentElement.style.fontSize = '16px'
    }
  }, [])

  return (
    <ErrorBoundary>
      <AppRouter />
    </ErrorBoundary>
  )
}

export default App
