/* ============================================================
 * FILE: themeService.js
 * PURPOSE: Manage per-user light/dark theme preferences and
 *          apply the correct theme to the document root on
 *          login, logout, and runtime toggles.
 * ============================================================ */

const THEME_PREFIX = 'it15pos_theme_'
const VALID_THEMES = ['dark', 'light']
const DEFAULT_THEME = 'dark'

/** Currently active user key (set on login, cleared on logout). */
let _currentUserKey = null

/**
 * Build a localStorage key for a given user email.
 */
function userKey(email) {
  return THEME_PREFIX + (email || 'default').toLowerCase().trim()
}

/**
 * Read stored theme for the current user.
 */
function getStoredTheme() {
  try {
    const key = _currentUserKey || THEME_PREFIX + 'default'
    const stored = window.localStorage.getItem(key)
    if (stored && VALID_THEMES.includes(stored)) return stored
  } catch { /* ignore */ }
  return null
}

/**
 * Apply theme to DOM.
 */
function applyTheme(theme) {
  const root = document.documentElement
  root.setAttribute('data-theme', theme)
  root.style.colorScheme = theme
  try {
    window.dispatchEvent(new CustomEvent('posera-theme-changed', { detail: theme }))
  } catch { /* ignore */ }
}

export const themeService = {
  /**
   * Initialize theme on app startup (before any user is known).
   * Applies the default dark theme. The actual per-user theme
   * is applied later when setUser() is called after login.
   */
  initialize() {
    applyTheme(DEFAULT_THEME)
    return DEFAULT_THEME
  },

  /**
   * Call after login — sets the current user and applies their saved theme.
   * @param {string} email — the logged-in user's email
   */
  setUser(email) {
    _currentUserKey = userKey(email)
    const stored = getStoredTheme()
    const theme = stored || DEFAULT_THEME
    applyTheme(theme)
    return theme
  },

  /**
   * Call on logout — clears the user context and resets to dark.
   */
  clearUser() {
    _currentUserKey = null
    applyTheme(DEFAULT_THEME)
  },

  /**
   * Get the current user's theme.
   */
  getTheme() {
    return getStoredTheme() || DEFAULT_THEME
  },

  /**
   * Set and apply a new theme for the current user.
   */
  setTheme(theme) {
    if (!VALID_THEMES.includes(theme)) return
    const key = _currentUserKey || THEME_PREFIX + 'default'
    try {
      window.localStorage.setItem(key, theme)
    } catch { /* ignore */ }
    applyTheme(theme)
  },

  /**
   * Toggle between light and dark for the current user.
   */
  toggle() {
    const current = this.getTheme()
    const next = current === 'dark' ? 'light' : 'dark'
    this.setTheme(next)
    return next
  },

  /**
   * Check if current theme is dark.
   */
  isDark() {
    return this.getTheme() === 'dark'
  },

  /**
   * Check if current theme is light.
   */
  isLight() {
    return this.getTheme() === 'light'
  },
}
