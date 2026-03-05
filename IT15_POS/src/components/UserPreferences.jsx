/* ============================================================
   FILE: UserPreferences.jsx
   PURPOSE: Shared user preferences panel for Settings modules,
            including theme mode and base font size controls.
   ============================================================ */

// React hooks for local preference state
import { useState, useEffect } from 'react'

// Icons used in the preferences UI
import { Sun, Moon, Save, CheckCircle2, Loader2, Palette, Type } from 'lucide-react'

// Theme service for persisting dark/light mode
import { themeService } from '../services/themeService'

// Shared admin card layout component
import { Card } from '../pages/admin/AdminComponents'

/* ── Font-size persistence helpers ── */
const FONT_SIZE_PREFIX = 'it15pos_fontsize_'

// Builds a per-user key for font size based on stored user email
function getFontSizeKey() {
  try {
    const user = JSON.parse(localStorage.getItem('it15_user') || '{}')
    return FONT_SIZE_PREFIX + (user?.email || 'default').toLowerCase().trim()
  } catch { return FONT_SIZE_PREFIX + 'default' }
}

// Safely reads the stored font size value (or falls back)
function getStoredFontSize() {
  try { return localStorage.getItem(getFontSizeKey()) || 'default' } catch { return 'default' }
}

// Applies the chosen font size to the root element and persists it
function applyFontSize(size) {
  const root = document.documentElement
  const map = { small: '14px', default: '16px', large: '18px' }
  root.style.fontSize = map[size] || map.default
  try { localStorage.setItem(getFontSizeKey(), size) } catch { /* ignore */ }
}

/* ------------------------------------------------------------
   COMPONENT: UserPreferences
   PURPOSE: Renders theme and font-size preferences that apply
            across the admin/cashier/accounting/manager shells.
   ------------------------------------------------------------ */
export function UserPreferences() {
  // Theme preference state (light/dark)
  const [currentTheme, setCurrentTheme] = useState(() => themeService.getTheme())
  // Generic saving flag for the Save button
  const [saving, setSaving] = useState(false)
  // Toast message text when preferences are saved
  const [toast, setToast] = useState('')
  const [toastExiting, setToastExiting] = useState(false)
  // Current font size preference value
  const [fontSize, setFontSize] = useState(() => getStoredFontSize())

  // Keep theme state in sync & apply stored font size on mount
  useEffect(() => {
    setCurrentTheme(themeService.getTheme())
    const stored = getStoredFontSize()
    setFontSize(stored)
    applyFontSize(stored)
  }, [])

  // Helper for showing a temporary "saved" toast with fade-out
  const showToast = (msg) => {
    setToast(msg)
    setToastExiting(false)
    setTimeout(() => setToastExiting(true), 4500)
    setTimeout(() => { setToast(''); setToastExiting(false) }, 5000)
  }

  // Switch between light/dark themes and persist via themeService
  const handleThemeChange = (theme) => {
    themeService.setTheme(theme)
    setCurrentTheme(theme)
  }

  // Updates local font size state and applies it immediately
  const handleFontSizeChange = (size) => {
    setFontSize(size)
    applyFontSize(size)
  }

  // Simulates saving preferences; in a real app this could call
  // an API but here we just persist to localStorage and show toast.
  const handleSavePreferences = async () => {
    setSaving(true)
    applyFontSize(fontSize)
    await new Promise(r => setTimeout(r, 600))
    setSaving(false)
    showToast('Preferences saved successfully.')
  }

  // ===== User preferences content =====
  return (
    <div>
      {toast && (
        <div className={`admin-toast ${toastExiting ? 'admin-toast--exiting' : ''}`} role="status" aria-live="polite">
          <div className="admin-toast__content">
            <CheckCircle2 size={20} />
            {toast}
          </div>
        </div>
      )}

      <Card className="admin-settings-card" style={{ marginBottom: 20 }}>
        <h3 className="admin-settings-card-title">
          <Palette size={20} className="admin-settings-title-icon" /> Appearance
        </h3>
        <p className="admin-settings-card-desc">
          Choose your preferred theme. This setting is saved to your browser and applies across all pages.
        </p>

        <div style={{ marginTop: 20 }}>
          <label className="admin-field-label" style={{ marginBottom: 12, display: 'block' }}>Theme Mode</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            {/* Dark Mode Card */}
            <button
              type="button"
              onClick={() => handleThemeChange('dark')}
              style={{
                padding: 20,
                borderRadius: 14,
                border: currentTheme === 'dark' ? '2px solid rgba(139, 92, 246, 0.7)' : '2px solid transparent',
                background: currentTheme === 'dark' ? 'rgba(139, 92, 246, 0.08)' : 'rgba(128, 128, 128, 0.06)',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s ease',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              {/* Dark mode mini preview */}
              <div style={{
                width: '100%',
                height: 80,
                borderRadius: 10,
                background: '#1A1E2F',
                border: '1px solid rgba(255,255,255,0.15)',
                overflow: 'hidden',
                position: 'relative',
              }}>
                <div style={{ position: 'absolute', left: 0, top: 0, width: '30%', height: '100%', background: '#151827', borderRight: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ margin: '8px 6px', height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.2)', width: '60%' }} />
                  <div style={{ margin: '5px 6px', height: 3, borderRadius: 2, background: 'rgba(139,92,246,0.5)', width: '80%' }} />
                  <div style={{ margin: '5px 6px', height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.1)', width: '70%' }} />
                </div>
                <div style={{ position: 'absolute', left: '30%', top: 0, right: 0, height: 14, background: '#151827', borderBottom: '1px solid rgba(255,255,255,0.08)' }} />
                <div style={{ position: 'absolute', left: '34%', top: 22, right: 8, height: 24, borderRadius: 4, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }} />
                <div style={{ position: 'absolute', left: '34%', top: 52, right: '40%', height: 16, borderRadius: 4, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Moon size={18} style={{ color: currentTheme === 'dark' ? 'rgba(139,92,246,0.95)' : 'inherit' }} />
                <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Dark Mode</span>
              </div>
              {currentTheme === 'dark' && (
                <span style={{ fontSize: '0.72rem', padding: '3px 10px', borderRadius: 20, background: 'rgba(139,92,246,0.15)', color: 'rgba(139,92,246,0.95)', fontWeight: 600 }}>
                  Active
                </span>
              )}
            </button>

            {/* Light Mode Card */}
            <button
              type="button"
              onClick={() => handleThemeChange('light')}
              style={{
                padding: 20,
                borderRadius: 14,
                border: currentTheme === 'light' ? '2px solid rgba(99, 102, 241, 0.7)' : '2px solid transparent',
                background: currentTheme === 'light' ? 'rgba(99, 102, 241, 0.08)' : 'rgba(128, 128, 128, 0.06)',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s ease',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              {/* Light mode mini preview */}
              <div style={{
                width: '100%',
                height: 80,
                borderRadius: 10,
                background: '#F0F2F8',
                border: '1px solid rgba(0,0,0,0.1)',
                overflow: 'hidden',
                position: 'relative',
              }}>
                <div style={{ position: 'absolute', left: 0, top: 0, width: '30%', height: '100%', background: '#FFFFFF', borderRight: '1px solid rgba(0,0,0,0.06)' }}>
                  <div style={{ margin: '8px 6px', height: 4, borderRadius: 2, background: 'rgba(0,0,0,0.15)', width: '60%' }} />
                  <div style={{ margin: '5px 6px', height: 3, borderRadius: 2, background: 'rgba(99,102,241,0.5)', width: '80%' }} />
                  <div style={{ margin: '5px 6px', height: 3, borderRadius: 2, background: 'rgba(0,0,0,0.08)', width: '70%' }} />
                </div>
                <div style={{ position: 'absolute', left: '30%', top: 0, right: 0, height: 14, background: '#FFFFFF', borderBottom: '1px solid rgba(0,0,0,0.06)' }} />
                <div style={{ position: 'absolute', left: '34%', top: 22, right: 8, height: 24, borderRadius: 4, background: 'rgba(0,0,0,0.04)', border: '1px solid rgba(0,0,0,0.08)' }} />
                <div style={{ position: 'absolute', left: '34%', top: 52, right: '40%', height: 16, borderRadius: 4, background: 'rgba(0,0,0,0.03)', border: '1px solid rgba(0,0,0,0.06)' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sun size={18} style={{ color: currentTheme === 'light' ? 'rgba(245,158,11,0.95)' : 'inherit' }} />
                <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Light Mode</span>
              </div>
              {currentTheme === 'light' && (
                <span style={{ fontSize: '0.72rem', padding: '3px 10px', borderRadius: 20, background: 'rgba(99,102,241,0.12)', color: 'rgba(99,102,241,0.95)', fontWeight: 600 }}>
                  Active
                </span>
              )}
            </button>
          </div>
        </div>
      </Card>

      <Card className="admin-settings-card" style={{ marginBottom: 20 }}>
        <h3 className="admin-settings-card-title">
          <Type size={20} className="admin-settings-title-icon" /> Font Size
        </h3>
        <p className="admin-settings-card-desc">
          Adjust the base font size across the interface. Changes apply immediately.
        </p>
        <div style={{ marginTop: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {[
              { value: 'small', label: 'Small', preview: '14px', desc: 'Compact view' },
              { value: 'default', label: 'Default', preview: '16px', desc: 'Recommended' },
              { value: 'large', label: 'Large', preview: '18px', desc: 'Easier to read' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleFontSizeChange(opt.value)}
                style={{
                  padding: '16px 12px',
                  borderRadius: 12,
                  border: fontSize === opt.value ? '2px solid rgba(139, 92, 246, 0.7)' : '2px solid transparent',
                  background: fontSize === opt.value ? 'rgba(139, 92, 246, 0.08)' : 'rgba(128, 128, 128, 0.06)',
                  cursor: 'pointer',
                  textAlign: 'center',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span style={{ fontSize: opt.preview, fontWeight: 700, lineHeight: 1.2 }}>Aa</span>
                <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{opt.label}</span>
                <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>{opt.desc}</span>
                {fontSize === opt.value && (
                  <span style={{ fontSize: '0.72rem', padding: '2px 10px', borderRadius: 20, background: 'rgba(139,92,246,0.15)', color: 'rgba(139,92,246,0.95)', fontWeight: 600, marginTop: 2 }}>
                    Active
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
        <button
          type="button"
          className="admin-btn admin-btn-primary admin-btn--loading-wrap"
          onClick={handleSavePreferences}
          disabled={saving}
        >
          {saving ? <><Loader2 size={16} className="admin-btn-loading-spinner" /> Saving...</> : <><Save size={16} /> Save Preferences</>}
        </button>
      </div>
    </div>
  )
}
