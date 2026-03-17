import { useState, useEffect } from 'react'

/**
 * Reactive hook: returns the current resolved theme string ('light' | 'dark')
 * and re-renders the consumer whenever the user switches themes.
 * Listens to the 'posera-theme-changed' event dispatched by themeService.
 */
export function useResolvedTheme() {
  const [resolved, setResolved] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'dark'
  )
  useEffect(() => {
    const onThemeChange = (e) => setResolved(e.detail || document.documentElement.getAttribute('data-theme') || 'dark')
    window.addEventListener('posera-theme-changed', onThemeChange)
    // Also watch for direct attribute mutations (e.g. SSR hydration)
    const observer = new MutationObserver(() => {
      setResolved(document.documentElement.getAttribute('data-theme') || 'dark')
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => {
      window.removeEventListener('posera-theme-changed', onThemeChange)
      observer.disconnect()
    }
  }, [])
  return resolved
}

/**
 * ECharts theme colors for dark/light mode (purple aesthetic).
 * Use with document.documentElement.getAttribute('data-theme') or pass 'light'|'dark'.
 */
export function getChartTheme(theme = null) {
  const isLight = (theme || document.documentElement.getAttribute('data-theme') || 'dark') === 'light'
  return {
    isLight,
    text: isLight ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.75)',
    textStrong: isLight ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.92)',
    gridBorder: isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)',
    splitLine: isLight ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.06)',
    primary: 'rgba(167, 139, 250, 0.9)',
    primaryGradient: [
      { offset: 0, color: 'rgba(167, 139, 250, 0.7)' },
      { offset: 1, color: 'rgba(139, 92, 246, 0.4)' },
    ],
    secondary: 'rgba(59, 130, 246, 0.85)',
    secondaryGradient: [
      { offset: 0, color: 'rgba(99, 102, 241, 0.6)' },
      { offset: 1, color: 'rgba(59, 130, 246, 0.35)' },
    ],
    success: 'rgba(16, 185, 129, 0.9)',
    palette: [
      'rgba(167, 139, 250, 0.9)',
      'rgba(59, 130, 246, 0.85)',
      'rgba(16, 185, 129, 0.9)',
      'rgba(245, 158, 11, 0.9)',
      'rgba(236, 72, 153, 0.85)',
    ],
  }
}
