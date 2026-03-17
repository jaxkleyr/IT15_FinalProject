/* ============================================================
   FILE: CashierLayout.jsx
   PURPOSE: Shell layout for cashier users including sidebar
            navigation, navbar, notifications, and module routing.
   ============================================================ */

// React hooks for layout state and effects
import { useState, useEffect, useRef } from 'react'

// Router helpers for navigation and route awareness
import { NavLink, useNavigate, useLocation } from 'react-router-dom'

// Branding assets
import poseraLogo from '../../assets/posera-logo.png'
import poseraDark from '../../assets/posera-dark.png'

// Iconography for navigation and header actions
import {
  LayoutGrid,
  Receipt,
  Banknote,
  RotateCcw,
  User,
  LogOut,
  Menu,
  Bell,
  ChevronDown,
  ChevronUp,
  X,
  Loader2,
  ScrollText,
  Settings,
  BarChart3,
  FileBarChart,
  Wallet,
  AlertCircle,
} from 'lucide-react'

// Authentication + theming services
import { authService } from '../../services/authService'
import { poseraApiService } from '../../services/poseraApiService'
import { themeService } from '../../services/themeService'
import { notificationsService } from '../../services/notificationsService'
import { useBackendHealth } from '../../hooks/useBackendHealth'

// Cashier modules rendered within this layout
import {
  CashierDashboardModule,
  POSModule,
  ProductLookupModule,
  CashSessionModule,
  RefundModule,
  CashierReportsModule,
  CashierSettingsModule,
  CashierAuditLogModule,
} from './CashierModules'

// Shared admin shell styling reused by cashier
import { PrintStoreHeader } from '../../components/PrintStoreHeader'
import '../admin/admin-ui.css'
import '../admin/AdminLayout.css'

// Cashier-specific layout adjustments
import './CashierLayout.css'

// Cashier navigation tree used to render the sidebar
const nav = [
  { to: '/cashier/dashboard', label: 'Dashboard', icon: BarChart3 },
  {
    label: 'Transactions',
    icon: Receipt,
    children: [
      { to: '/cashier/transactions/pos', label: 'POS (Point of Sale)' },
      { to: '/cashier/transactions/product-lookup', label: 'Product Lookup' },
      { to: '/cashier/transactions/refunds', label: 'Returns / Refunds' },
    ],
  },
  { to: '/cashier/session', label: 'Cash Session', icon: Wallet },
  {
    label: 'Reports',
    icon: FileBarChart,
    children: [
      { to: '/cashier/reports/sales', label: 'Sales Report' },
      { to: '/cashier/reports/returns', label: 'Returns Report' },
      { to: '/cashier/reports/transaction-history', label: 'Transaction History' },
    ],
  },
]

// Normalizes a `/cashier/...` pathname to a simple route key
function getCashierPath(pathname) {
  const base = (pathname || '').replace(/^\/cashier\/?/i, '').replace(/\/$/, '') || 'dashboard'
  return base
}

/* ------------------------------------------------------------
   COMPONENT: CashierContent
   PURPOSE: Maps normalized cashier route keys to the correct
            cashier module component.
   ------------------------------------------------------------ */
function CashierContent() {
  const location = useLocation()
  const navigate = useNavigate()
  const path = getCashierPath(location.pathname)

  // Redirect bare parent paths to first child for nested routes
  useEffect(() => {
    if (path === 'transactions') navigate('/cashier/transactions/pos', { replace: true })
    else if (path === 'reports') navigate('/cashier/reports/sales', { replace: true })
  }, [path, navigate])
  // Scroll content area to top on route change
  useEffect(() => {
    const main = document.querySelector('.admin-main')
    if (main) main.scrollTo({ top: 0 })
  }, [location.pathname])

  if (path === 'dashboard') return <CashierDashboardModule />
  if (path === 'transactions/pos') return <POSModule />
  if (path === 'transactions/product-lookup') return <ProductLookupModule />
  if (path === 'transactions/refunds') return <RefundModule />
  if (path === 'session') return <CashSessionModule />
  if (path === 'reports/sales') return <CashierReportsModule initialTab="sales" />
  if (path === 'reports/returns') return <CashierReportsModule initialTab="returns" />
  if (path === 'reports/transaction-history') return <CashierReportsModule initialTab="transaction-history" />
  if (path === 'settings') return <CashierSettingsModule />
  if (path === 'audit') return <CashierAuditLogModule />
  return <CashierDashboardModule />
}

// Shared printing guard so responsive behavior does not interfere
const isPrintingRef = { current: false }

/* ------------------------------------------------------------
   HOOK: useIsMobile
   PURPOSE: Tracks whether the viewport is below the breakpoint
            to control sidebar collapse behavior.
   ------------------------------------------------------------ */
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= breakpoint)
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`)
    const handler = (e) => {
      if (isPrintingRef.current) return
      setIsMobile(e.matches)
    }
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [breakpoint])
  return isMobile
}

/* ------------------------------------------------------------
   COMPONENT: CashierLayout
   PURPOSE: Main layout frame for all cashier features (POS,
            transactions, session, reports, settings, audit).
   ------------------------------------------------------------ */
export function CashierLayout() {
  const navigate = useNavigate()
  const user = authService.getUser()
  const location = useLocation()
  const isMobile = useIsMobile()

  // Sidebar state (which group is expanded/collapsed)
  const [expandedGroup, setExpandedGroup] = useState(null)
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 768)
  const [theme, setTheme] = useState(() =>
    document.documentElement.getAttribute('data-theme') || themeService.getTheme()
  )

  // Logout confirmation dialog state
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)

  // Navbar dropdown state — notifications from API, filtered by preferences
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)

  const { serverUnavailable, retryHealth } = useBackendHealth()

  // Keep logo in sync when user toggles light/dark theme
  useEffect(() => {
    const handler = () => setTheme(themeService.getTheme())
    window.addEventListener('posera-theme-changed', handler)
    return () => window.removeEventListener('posera-theme-changed', handler)
  }, [])

  // Prompt to change default password when flagged on login
  const [showDefaultPwPrompt, setShowDefaultPwPrompt] = useState(false)
  const defaultPwDismissedRef = useRef(false)
  useEffect(() => {
    if (!user || defaultPwDismissedRef.current) return
    try {
      const raw = window.localStorage.getItem('it15pos_default_pw_superadmin')
      if (!raw) return
      const data = JSON.parse(raw)
      if (data?.mustChange && data.email && data.email.toLowerCase() === (user.email || '').toLowerCase()) {
        setShowDefaultPwPrompt(true)
      }
    } catch {
      // ignore
    }
  }, [user])
  function dismissDefaultPwPrompt() {
    defaultPwDismissedRef.current = true
    setShowDefaultPwPrompt(false)
    try { window.localStorage.removeItem('it15pos_default_pw_superadmin') } catch { /* ignore */ }
  }

  // When user presses browser back while in cashier, always land on dashboard (avoid stale pre-logout routes)
  useEffect(() => {
    const handlePopState = () => {
      navigate('/cashier/dashboard', { replace: true })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [navigate])

  function loadNotifications() {
    setNotificationsLoading(true)
    notificationsService.fetchNotifications()
      .then((list) => {
        setNotifications(list.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          time: n.time ? (typeof n.time === 'string' ? n.time : new Date(n.time).toLocaleString()) : '',
          type: n.type || 'info',
          read: !!n.read,
        })))
      })
      .catch(() => { setNotifications([]) })
      .finally(() => { setNotificationsLoading(false) })
  }

  useEffect(() => {
    loadNotifications()
    window.addEventListener('posera_notification_prefs_updated', loadNotifications)
    return () => window.removeEventListener('posera_notification_prefs_updated', loadNotifications)
  }, [])

  const path = getCashierPath(location.pathname)

  // Dynamic page title from path
  const pageTitleMap = {
    'dashboard': 'Dashboard',
    'transactions/pos': 'Point of Sale',
    'transactions/product-lookup': 'Product Lookup',
    'transactions/refunds': 'Returns / Refunds',
    'session': 'Cash Session',
    'reports/sales': 'Sales Report',
    'reports/returns': 'Returns Report',
    'reports/transaction-history': 'Transaction History',
    'settings': 'Settings',
    'audit': 'My Audit Log',
  }
  const pageTitle = pageTitleMap[path] || 'Dashboard'

  const displayName = user?.name || user?.email || 'Cashier'
  const username = (user?.email || displayName).split('@')[0]
  const initial = username.charAt(0).toUpperCase()

  const [profileImageUrl, setProfileImageUrl] = useState(() => {
    try {
      const uid = authService.getUserId()
      return uid ? window.localStorage.getItem(`posera_profile_image_${uid}`) || null : null
    } catch { return null }
  })
  useEffect(() => {
    const handler = () => {
      try {
        const uid = authService.getUserId()
        setProfileImageUrl(uid ? window.localStorage.getItem(`posera_profile_image_${uid}`) || null : null)
      } catch { /* ignore */ }
    }
    window.addEventListener('posera_profile_image_updated', handler)
    return () => window.removeEventListener('posera_profile_image_updated', handler)
  }, [])

  // Fetch profile image from backend on mount so it shows on any device
  useEffect(() => {
    const uid = authService.getUserId()
    if (!uid) return
    poseraApiService.get(`/api/users/${uid}`).then((res) => {
      if (res.ok && res.data?.profileImageUrl) {
        const url = res.data.profileImageUrl
        try { window.localStorage.setItem(`posera_profile_image_${uid}`, url) } catch { /* ignore */ }
        setProfileImageUrl(url)
      }
    }).catch(() => {})
  }, [])

  // When opening the notifications dropdown, mark all notifications as read
  function toggleNotifications() {
    setNotificationsOpen((open) => {
      const next = !open
      if (!open) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      }
      return next
    })
  }

  // Handle logout with a brief loading state
  async function onLogout() {
    setLogoutLoading(true)
    await new Promise((r) => setTimeout(r, 800))
    setLogoutConfirmOpen(false)
    setLogoutLoading(false)
    authService.logout()
    themeService.clearUser()
    document.documentElement.style.fontSize = '16px'
    navigate('/login', { replace: true })
  }

  // Expand/collapse a sidebar dropdown group
  function toggleGroup(label) {
    if (collapsed) {
      setCollapsed(false)
      setExpandedGroup(label)
    } else {
      setExpandedGroup((prev) => (prev === label ? null : label))
    }
  }

  // Auto-expand the group that contains the current route
  useEffect(() => {
    if (path === 'dashboard' || path === 'session' || path === 'settings' || path === 'audit') {
      setExpandedGroup(null)
      return
    }
    if (collapsed) return
    if (path.startsWith('transactions')) setExpandedGroup('Transactions')
    else if (path.startsWith('reports')) setExpandedGroup('Reports')
  }, [path, collapsed])

  // Auto-close sidebar on navigation (mobile)
  useEffect(() => {
    if (isMobile) setCollapsed(true)
  }, [location.pathname, isMobile])

  // Prevent sidebar from closing during print
  useEffect(() => {
    const beforePrint = () => { isPrintingRef.current = true }
    const afterPrint = () => { setTimeout(() => { isPrintingRef.current = false }, 500) }
    window.addEventListener('beforeprint', beforePrint)
    window.addEventListener('afterprint', afterPrint)
    return () => {
      window.removeEventListener('beforeprint', beforePrint)
      window.removeEventListener('afterprint', afterPrint)
    }
  }, [])

  // Close profile menu when clicking outside
  useEffect(() => {
    if (!profileMenuOpen) return
    const handleClick = (e) => {
      if (e.target.closest('.admin-navbar-profile-wrap')) return
      setProfileMenuOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [profileMenuOpen])

  // ===== Cashier layout shell =====
  return (
    <div className="admin-layout cashier-layout">
      {showDefaultPwPrompt && (
        <div className="admin-default-pw-overlay" onClick={(e) => e.target === e.currentTarget && dismissDefaultPwPrompt()}>
          <div className="admin-default-pw-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-default-pw-title">Change your default password</h3>
            <p className="admin-default-pw-body">Your account is currently using a default password. For security, please update it to a strong, unique password in Settings.</p>
            <div className="admin-default-pw-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={dismissDefaultPwPrompt}>Later</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { try { window.localStorage.setItem('it15pos_open_settings_security', '1') } catch { /* ignore */ }; dismissDefaultPwPrompt(); navigate('/cashier/settings') }}>Go to Settings</button>
            </div>
          </div>
        </div>
      )}
      {/* Mobile sidebar backdrop */}
      {isMobile && (
        <div
          className={`admin-sidebar-backdrop ${!collapsed ? 'active' : ''}`}
          onClick={() => setCollapsed(true)}
        />
      )}
      {/* Sidebar / navigation rail */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="admin-sidebar-brand">
          <img
            src={theme === 'dark' ? poseraDark : poseraLogo}
            alt="POSÉRA logo"
            className="admin-sidebar-logo-image"
          />
        </div>

        {/* Main navigation list */}
        <nav className="admin-sidebar-nav" aria-label="Main navigation">
          {nav.map((item) =>
            item.children ? (
              <div key={item.label} className="admin-nav-group">
                <button
                  type="button"
                  className={`admin-nav-group-title ${expandedGroup === item.label ? 'expanded' : ''}`}
                  onClick={() => toggleGroup(item.label)}
                  aria-expanded={expandedGroup === item.label}
                  title={collapsed ? item.label : undefined}
                >
                  <item.icon size={20} />
                  <span className="link-text">{item.label}</span>
                  {!collapsed && (expandedGroup === item.label ? (
                    <ChevronUp size={16} className="admin-nav-chevron" />
                  ) : (
                    <ChevronDown size={16} className="admin-nav-chevron" />
                  ))}
                </button>
                {expandedGroup === item.label && !collapsed && (
                  <div className="admin-nav-group-children">
                    {item.children.map((child) => (
                      <NavLink
                        key={child.to}
                        to={child.to}
                        className={({ isActive }) =>
                          `admin-nav-link admin-nav-link--sub ${isActive && path !== 'settings' && path !== 'audit' ? 'active' : ''}`
                        }
                      >
                        <span className="link-text">{child.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `admin-nav-link ${isActive && path !== 'settings' && path !== 'audit' ? 'active' : ''}`
                }
                title={collapsed ? item.label : undefined}
              >
                <item.icon size={20} />
                <span className="link-text">{item.label}</span>
              </NavLink>
            )
          )}
        </nav>

        {/* Role indicator */}
        <div className="sidebar-role-badge">
          <div className="sidebar-role-dot" />
          <span className="sidebar-role-label">Cashier</span>
        </div>
      </aside>

      {/* Main body: navbar + cashier content */}
      <div className="admin-body">
        {/* Top navbar */}
        <header className="admin-navbar">
          <button
            type="button"
            className="admin-navbar-menu"
            onClick={() => setCollapsed(!collapsed)}
            aria-label="Toggle sidebar"
          >
            <Menu size={22} />
          </button>
          <h1 className="admin-navbar-title">{pageTitle}</h1>
          {/* Navbar actions: notifications and profile */}
          <div className="admin-navbar-actions">
            {/* Notifications dropdown */}
            <div className="admin-notifications-dropdown-wrap">
              <button
                type="button"
                className="admin-navbar-icon"
                aria-label="Notifications"
                onClick={toggleNotifications}
              >
                <Bell size={20} />
                {notifications.filter((n) => !n.read).length > 0 && (
                  <span className="admin-navbar-notif-badge">{notifications.filter((n) => !n.read).length}</span>
                )}
              </button>
              {notificationsOpen && (
                <>
                  <div className="admin-notifications-overlay" onClick={() => setNotificationsOpen(false)} />
                  <div className="admin-notifications-modal">
                    <div className="admin-notifications-header">
                      <h3 className="admin-notifications-title">Notifications</h3>
                      <button type="button" className="admin-notifications-close" onClick={() => setNotificationsOpen(false)} aria-label="Close">
                        <X size={20} />
                      </button>
                    </div>
                    <div className="admin-notifications-list">
                      {notificationsLoading ? (
                        <p className="admin-notifications-empty" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Loader2 size={18} className="admin-spin" /> Loading…
                        </p>
                      ) : notifications.length === 0 ? (
                        <p className="admin-notifications-empty">No notifications.</p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className={`admin-notification-item admin-notification-item--${n.type} ${n.read ? 'read' : ''}`}>
                            <div className="admin-notification-content">
                              <p className="admin-notification-title">{n.title}</p>
                              <p className="admin-notification-message">{n.message}</p>
                              <span className="admin-notification-time">{n.time}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            {/* Profile menu dropdown */}
            <div className="admin-navbar-profile-wrap">
              <button
                type="button"
                className="admin-navbar-user-trigger"
                onClick={() => setProfileMenuOpen((o) => !o)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="true"
                title="Account menu"
              >
                <div className="admin-navbar-user-avatar" style={profileImageUrl ? { padding: 0, overflow: 'hidden' } : {}}>
                  {profileImageUrl ? <img src={profileImageUrl} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : initial}
                </div>
                <span className="admin-navbar-user-email">{username}</span>
                <ChevronDown size={16} className="admin-navbar-user-chevron" />
              </button>
              {profileMenuOpen && (
                <div className="admin-navbar-profile-menu">
                  <NavLink
                    to="/cashier/audit"
                    className="admin-navbar-profile-item"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <ScrollText size={18} />
                    <span>My Audit Log</span>
                  </NavLink>
                  <NavLink
                    to="/cashier/settings"
                    className="admin-navbar-profile-item"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <Settings size={18} />
                    <span>Settings</span>
                  </NavLink>
                  <button
                    type="button"
                    className="admin-navbar-profile-item admin-navbar-profile-item--logout"
                    onClick={() => { setProfileMenuOpen(false); setLogoutConfirmOpen(true); }}
                  >
                    <LogOut size={18} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="admin-main">
          <PrintStoreHeader />
          {serverUnavailable && (
            <div className="admin-banner admin-banner--warning" role="alert" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={20} />
                Cannot connect to the POSÉRA backend. Check that the backend is running and that <code style={{ background: 'rgba(0,0,0,0.2)', padding: '2px 6px', borderRadius: 4 }}>VITE_POSERA_API_URL</code> points to it.
              </span>
              <button type="button" className="admin-btn admin-btn-secondary" style={{ flexShrink: 0 }} onClick={() => retryHealth()}>Retry</button>
            </div>
          )}
          <CashierContent />
        </main>
      </div>

      {/* Logout confirmation modal */}
      {logoutConfirmOpen && (
        <div className="admin-logout-confirm-overlay" onClick={() => !logoutLoading && setLogoutConfirmOpen(false)}>
          <div className="admin-logout-confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-logout-confirm-title">Log out?</h3>
            <p className="admin-logout-confirm-desc">You will be returned to the login page. Are you sure you want to log out?</p>
            <div className="admin-logout-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setLogoutConfirmOpen(false)} disabled={logoutLoading}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={onLogout} disabled={logoutLoading}>
                {logoutLoading ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Logging out...</>) : (<><LogOut size={16} /> Log out</>)}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
