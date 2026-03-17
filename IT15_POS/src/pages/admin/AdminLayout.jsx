/* ============================================================
   FILE: AdminLayout.jsx
   PURPOSE: Admin shell layout providing sidebar navigation,
            top navbar, notifications, profile menu, and
            routing to all admin modules.
   ============================================================ */

// React core hooks
import { useState, useEffect, useRef } from 'react'

// Routing helpers
import { NavLink, useNavigate, useLocation } from 'react-router-dom'

// Icon set used throughout the admin chrome
import {
  LayoutDashboard,
  Users,
  User,
  Store,
  CreditCard,
  FileBarChart,
  ScrollText,
  Settings,
  LogOut,
  Menu,
  Bell,
  ChevronDown,
  ChevronUp,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react'

// Branding assets
import poseraLogo from '../../assets/posera-logo.png'
import poseraDark from '../../assets/posera-dark.png'

// Domain services
import { authService } from '../../services/authService'
import { poseraApiService } from '../../services/poseraApiService'
import { themeService } from '../../services/themeService'
import { notificationsService } from '../../services/notificationsService'
import { useBackendHealth } from '../../hooks/useBackendHealth'

// Admin content modules (routed into the layout)
import { AdminDashboard } from './AdminDashboard'
import { UserManagement } from './UserManagement'
import { StoreManagement } from './StoreManagement'
import { SubscriptionManagement } from './SubscriptionManagement'
import { Reports } from './Reports'
import { AuditLogs } from './AuditLogs'
import { UserAuditLogs } from './UserAuditLogs'
import { Settings as SettingsPage } from './Settings'

// Print-only store header (visible in PDF)
import { PrintStoreHeader } from '../../components/PrintStoreHeader'
// Layout and admin-specific styles
import './admin-ui.css'
import './AdminLayout.css'

// Static definition of all primary admin navigation items
const nav = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    label: 'User Management',
    icon: Users,
    children: [
      { to: '/admin/users/admins', label: 'Super Admin Accounts' },
      { to: '/admin/users/owners', label: 'Admin Accounts' },
      { to: '/admin/users/permissions', label: 'Permission Requests' },
    ],
  },
  { to: '/admin/stores', label: 'Store Management', icon: Store },
  {
    label: 'Subscriptions',
    icon: CreditCard,
    children: [
      { to: '/admin/subscriptions', label: 'Plans & Pricing' },
      { to: '/admin/subscriptions/modules', label: 'System Modules' },
    ],
  },
  {
    label: 'Reports',
    icon: FileBarChart,
    children: [
      { to: '/admin/reports/financial', label: 'Financial' },
      { to: '/admin/reports/growth', label: 'Growth' },
      { to: '/admin/reports/health', label: 'Health' },
    ],
  },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
]

// Normalizes a raw URL path into a simple admin "section" key
function getAdminPath(pathname) {
  const base = (pathname || '').replace(/^\/admin\/?/i, '').replace(/\/$/, '') || 'dashboard'
  return base
}

/* ------------------------------------------------------------
   COMPONENT: AdminContent
   PURPOSE: Resolves the current admin route and renders the
            appropriate module inside the layout's main area.
   ------------------------------------------------------------ */
function AdminContent() {
  const location = useLocation()
  const navigate = useNavigate()
  const path = getAdminPath(location.pathname)
  // When the base path is `/admin/users`, redirect to default child
  useEffect(() => {
    if (path === 'users') navigate('/admin/users/admins', { replace: true })
  }, [path, navigate])
  // Scroll content area to top on route change
  // Scroll content area to top on every route change so pages
  // always start at the top when navigating between sections.
  useEffect(() => {
    const main = document.querySelector('.admin-main')
    if (main) main.scrollTo({ top: 0 })
  }, [location.pathname])
  if (path === 'dashboard') return <AdminDashboard />
  if (path === 'users' || path.startsWith('users/')) return <UserManagement />
  if (path === 'stores') return <StoreManagement />
  if (path.startsWith('subscriptions')) return <SubscriptionManagement />
  if (path.startsWith('reports/')) return <Reports />
  if (path === 'audit-logs') return <AuditLogs />
  if (path === 'audit-logs/my') return <UserAuditLogs />
  if (path === 'settings') return <SettingsPage />
  return <AdminDashboard />
}

// Shared flag to indicate that a print dialog is open so that
// responsive behavior (like auto-collapse) does not interfere.
const isPrintingRef = { current: false }

// Helper to trigger a full-page print and protect responsive state
function handleExportPdf() {
  isPrintingRef.current = true
  window.print()
  // Reset after a short delay to allow print dialog to close
  setTimeout(() => { isPrintingRef.current = false }, 1000)
}

/* ------------------------------------------------------------
   HOOK: useIsMobile
   PURPOSE: Tracks whether the viewport is considered "mobile"
            at a given breakpoint. Used to control sidebar
            behavior (collapsed vs expanded).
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
   COMPONENT: AdminLayout
   PURPOSE: Top-level shell for all admin pages including
            sidebar navigation, top navbar, notifications,
            profile menu, and logout handling.
   ------------------------------------------------------------ */
export function AdminLayout() {
  const navigate = useNavigate()
  const user = authService.getUser()
  const location = useLocation()
  const isMobile = useIsMobile()

  const [theme, setTheme] = useState(() =>
    document.documentElement.getAttribute('data-theme') || themeService.getTheme()
  )

  // Sidebar interaction & layout state
  const [expandedGroup, setExpandedGroup] = useState(null)
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 768)

  // Logout confirmation dialog state
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)

  // Navbar dropdowns (notifications + profile) state
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)

  // Backend connectivity (same URL for all roles)
  const { serverUnavailable, retryHealth } = useBackendHealth()

  // Keep logo in sync when user toggles light/dark theme
  useEffect(() => {
    const handler = () => setTheme(themeService.getTheme())
    window.addEventListener('posera-theme-changed', handler)
    return () => window.removeEventListener('posera-theme-changed', handler)
  }, [])

  // Prompt any user (admin, superadmin, etc.) to change default password when flagged on login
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
      // ignore parse/storage errors
    }
  }, [user])

  function dismissDefaultPwPrompt() {
    defaultPwDismissedRef.current = true
    setShowDefaultPwPrompt(false)
    try {
      window.localStorage.removeItem('it15pos_default_pw_superadmin')
    } catch {
      // ignore
    }
  }

  // When user presses browser back while in admin, always land on dashboard (avoid stale pre-logout routes)
  useEffect(() => {
    const handlePopState = () => {
      navigate('/admin/dashboard', { replace: true })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [navigate])

  // Notifications: load from API and filter by notification preferences
  const [notifications, setNotifications] = useState([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)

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
          read: n.read,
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

  // Get user initials for avatar
  const email = user?.email || 'Admin'
  const username = email.split('@')[0]
  const initial = username.charAt(0).toUpperCase()

  const [profileImageUrl, setProfileImageUrl] = useState(() => {
    try {
      const uid = authService.getUserId()
      return uid ? window.localStorage.getItem(`posera_profile_image_${uid}`) || null : null
    } catch { return null }
  })
  useEffect(() => {
    const handler = () => {
      const uid = authService.getUserId()
      setProfileImageUrl(uid ? window.localStorage.getItem(`posera_profile_image_${uid}`) || null : null)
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

  // Perform a graceful logout with a short loading state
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

  // Expand/collapse a sidebar group and auto-expand when clicking
  // a group while the sidebar is fully collapsed.
  function toggleGroup(label) {
    if (collapsed) {
      setCollapsed(false)
      setExpandedGroup(label)
    } else {
      setExpandedGroup((prev) => (prev === label ? null : label))
    }
  }

  // Derive a friendly page title from the current route
  const path = getAdminPath(location.pathname)
  const pathToTitle = (p) => {
    if (p === 'dashboard') return 'Dashboard'
    if (p === 'audit-logs/my') return 'My Audit Log'
    return path.split('/').map((s) => (s === 'admins' ? 'Super Admin Accounts' : s.charAt(0).toUpperCase() + s.slice(1))).join(' / ')
  }
  const pageTitle = pathToTitle(path)

  // Auto-expand the group that contains the current route when path changes.
  // When a top-level module is clicked (Dashboard, Store Management, Audit Logs, Settings, My Audit Log), close any open dropdown.
  // Auto-expand the sidebar group that matches the current route.
  // Also ensure that direct/top-level routes collapse any open group.
  useEffect(() => {
    if (path === 'dashboard' || path === 'stores' || path === 'audit-logs' || path === 'settings' || path === 'audit-logs/my') {
      setExpandedGroup(null)
      return
    }
    if (collapsed) return // Don't auto-expand if collapsed
    if (path === 'users' || path.startsWith('users/')) setExpandedGroup('User Management')
    else if (path.startsWith('subscriptions')) setExpandedGroup('Subscriptions')
    else if (path.startsWith('reports/')) setExpandedGroup('Reports')
  }, [path, collapsed])

  // Auto-close sidebar on navigation (mobile)
  // Auto-close sidebar on navigation when in mobile view so that
  // the main content is visible after each route change.
  useEffect(() => {
    if (isMobile) setCollapsed(true)
  }, [location.pathname, isMobile])

  // Prevent sidebar from closing during print
  // Prevent sidebar from closing during print (keep layout stable)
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
  // Close profile menu when clicking outside of its container
  useEffect(() => {
    if (!profileMenuOpen) return
    const handleClick = (e) => {
      if (e.target.closest('.admin-navbar-profile-wrap')) return
      setProfileMenuOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [profileMenuOpen])

  // ===== Main admin layout shell =====
  return (
    <div className="admin-layout">
      {showDefaultPwPrompt && (
        <div className="admin-default-pw-overlay" onClick={(e) => e.target === e.currentTarget && dismissDefaultPwPrompt()}>
          <div className="admin-default-pw-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-default-pw-title">Change your default password</h3>
            <p className="admin-default-pw-body">
              Your account is currently using a default password. For security, please update it to a strong, unique password in Settings.
            </p>
            <div className="admin-default-pw-actions">
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={dismissDefaultPwPrompt}
              >
                Later
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                onClick={() => {
                  try {
                    window.localStorage.setItem('it15pos_open_settings_security', '1')
                  } catch {
                    // ignore
                  }
                  dismissDefaultPwPrompt()
                  navigate('/admin/settings')
                }}
              >
                Go to Settings
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Sidebar backdrop for mobile view */}
      {isMobile && (
        <div
          className={`admin-sidebar-backdrop ${!collapsed ? 'active' : ''}`}
          onClick={() => setCollapsed(true)}
        />
      )}
      {/* Sidebar navigation rail */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
        {/* Sidebar branding / role label */}
        <div className="admin-sidebar-brand">
          <img
            src={theme === 'dark' ? poseraDark : poseraLogo}
            alt="POSÉRA logo"
            className="admin-sidebar-logo-image"
          />
        </div>

        {/* Primary sidebar navigation */}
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
                {/* Child navigation items (collapsible group contents) */}
                {expandedGroup === item.label && !collapsed && (
                  <div className="admin-nav-group-children">
                    {item.children.map((child) => (
                      <NavLink
                        key={child.to}
                        to={child.to}
                        end={child.to === '/admin/subscriptions'}
                        className={({ isActive }) =>
                          `admin-nav-link admin-nav-link--sub ${isActive && path !== 'settings' && path !== 'audit-logs/my' ? 'active' : ''}`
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
                  `admin-nav-link ${isActive && path !== 'settings' && path !== 'audit-logs/my' ? 'active' : ''}`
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
          <span className="sidebar-role-label">Super Admin</span>
        </div>
      </aside>

      {/* Main body: navbar + routed content */}
      <div className="admin-body">
        {/* Top navbar / header */}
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
          {/* Right-side navbar actions (notifications + profile) */}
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
                    to="/admin/audit-logs/my"
                    className="admin-navbar-profile-item"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <ScrollText size={18} />
                    <span>My Audit Log</span>
                  </NavLink>
                  <NavLink
                    to="/admin/settings"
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
        {/* Routed admin content */}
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
          <AdminContent />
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