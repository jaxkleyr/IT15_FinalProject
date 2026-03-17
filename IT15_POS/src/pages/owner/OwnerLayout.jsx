/* ============================================================
   FILE: OwnerLayout.jsx
   PURPOSE: Top–level layout shell for the Owner experience,
            including sidebar navigation, top navbar, notifications,
            profile menu, and routing of owner pages.
   ============================================================ */

// React core hooks for local component state and lifecycle
import { useState, useEffect, useRef } from 'react'
// Router helpers for navigation and reading the current location
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
// Icon set used throughout the owner layout navigation and header
import {
  LayoutDashboard,
  Users,
  Package,
  Truck,
  CreditCard,
  ShieldCheck,
  ScrollText,
  FileBarChart,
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

// Auth and theme helpers for logging out and clearing user-specific theme
import { authService } from '../../services/authService'
import { poseraApiService } from '../../services/poseraApiService'
import { themeService } from '../../services/themeService'
import { notificationsService } from '../../services/notificationsService'
import { useBackendHealth } from '../../hooks/useBackendHealth'
// Owner API client used to fetch current subscription plan and enabled modules
import { ownerApiService } from '../../services/ownerApiService'
// Owner feature page components rendered inside the layout
import { OwnerDashboard } from './OwnerDashboard'
import { EmployeeManagement } from './EmployeeManagement'
import { ProductManagement } from './ProductManagement'
import { SupplierManagement } from './SupplierManagement'
import { SubscriptionBilling } from './SubscriptionBilling'
import { PermissionApproval } from './PermissionApproval'
import { OwnerAuditLogs } from './OwnerAuditLogs'
import { OwnerMyAuditLog } from './OwnerMyAuditLog'
import { OwnerReports } from './OwnerReports'
import { OwnerSettings } from './OwnerSettings'
// Print-only store header (visible in PDF)
import { PrintStoreHeader } from '../../components/PrintStoreHeader'
// Shared admin/owner visual styles
import '../admin/admin-ui.css'
import '../admin/AdminLayout.css'

// Static navigation configuration that drives the sidebar tree.
// Each item can optionally specify a `moduleKey` that maps to a
// subscription module (e.g. 'user_mgmt', 'store_mgmt', 'reports').
const nav = [
  { to: '/owner/dashboard', label: 'Dashboard', icon: LayoutDashboard, moduleKey: 'dashboard' },
  {
    label: 'Employee Management',
    icon: Users,
    moduleKey: 'user_mgmt',
    children: [
      { to: '/owner/employees/managers', label: 'Manager', moduleKey: 'user_mgmt' },
      { to: '/owner/employees/cashiers', label: 'Cashier', moduleKey: 'user_mgmt' },
      { to: '/owner/employees/accounting', label: 'Accounting', moduleKey: 'user_mgmt' },
      { to: '/owner/employees/permissions', label: 'Permission Requests', moduleKey: 'user_mgmt' },
    ],
  },
  {
    label: 'Product Management',
    icon: Package,
    moduleKey: 'store_mgmt',
    children: [
      { to: '/owner/products/categories', label: 'Categories', moduleKey: 'store_mgmt' },
      { to: '/owner/products/brands', label: 'Brands', moduleKey: 'store_mgmt' },
    ],
  },
  { to: '/owner/suppliers', label: 'Supplier Management', icon: Truck, moduleKey: 'store_mgmt' },
  // Billing is always accessible so no moduleKey gating
  { to: '/owner/billing', label: 'Subscription & Billing', icon: CreditCard },
  {
    label: 'Permission & Approval',
    icon: ShieldCheck,
    moduleKey: 'audit',
    children: [
      { to: '/owner/approvals/price-change', label: 'Price Change Request', moduleKey: 'audit' },
      { to: '/owner/approvals/discount-request', label: 'Discount Request', moduleKey: 'audit' },
      { to: '/owner/approvals/supplier-requests', label: 'Supplier Requests', moduleKey: 'audit' },
    ],
  },
  { to: '/owner/audit-logs', label: 'Audit Logs', icon: ScrollText, moduleKey: 'audit' },
  {
    label: 'Reports & Analytics',
    icon: FileBarChart,
    moduleKey: 'reports',
    children: [
      { to: '/owner/reports/manager', label: 'Manager Reports', moduleKey: 'reports' },
      { to: '/owner/reports/cashier', label: 'Cashier Reports', moduleKey: 'reports' },
      { to: '/owner/reports/accounting', label: 'Accounting Reports', moduleKey: 'reports' },
      { to: '/owner/reports/purchase-history', label: 'Purchase History', moduleKey: 'reports' },
      { to: '/owner/reports/payment-history', label: 'Payment History', moduleKey: 'reports' },
      { to: '/owner/reports/inventory', label: 'Inventory', moduleKey: 'reports' },
      { to: '/owner/reports/transactions', label: 'Transaction Oversight', moduleKey: 'reports' },
      { to: '/owner/reports/analytics', label: 'Analytics', moduleKey: 'reports' },
    ],
  },
]

// Utility: normalizes the current URL into a concise owner "path" key
// (e.g. "/owner/reports/manager" → "reports/manager")
function getOwnerPath(pathname) {
  const base = (pathname || '').replace(/^\/owner\/?/i, '').replace(/\/$/, '') || 'dashboard'
  return base
}

// Maps a normalized owner route path (e.g. "employees/managers") to the
// subscription module key that controls access to that area.
function getOwnerModuleKey(path) {
  if (!path) return null
  if (path === 'dashboard') return 'dashboard'
  if (path === 'settings') return null
  if (path.startsWith('employees')) return 'user_mgmt'
  if (path.startsWith('products') || path.startsWith('suppliers')) return 'store_mgmt'
  if (path.startsWith('approvals')) return 'audit'
  if (path === 'audit-logs' || path === 'audit-logs/my') return 'audit'
  if (path.startsWith('reports')) return 'reports'
  if (path.startsWith('billing')) return null
  return null
}

// Component: switches between owner sub‑modules based on normalized path,
// handles redirects for base grouping routes, and enforces subscription
// module access by redirecting away from blocked routes.
function OwnerContent({ allowedModules }) {
  const location = useLocation()
  const navigate = useNavigate()
  const path = getOwnerPath(location.pathname)
  const moduleKey = getOwnerModuleKey(path)

  // If the current route belongs to a disabled subscription module,
  // immediately redirect the user back to the dashboard.
  useEffect(() => {
    if (!allowedModules || !moduleKey) return
    if (!allowedModules.has(moduleKey)) {
      navigate('/owner/dashboard', { replace: true })
    }
  }, [allowedModules, moduleKey, navigate])
  // Route guard redirects: when user lands on a group root, push them
  // to a concrete default child route for that group.
  useEffect(() => {
    if (path === 'employees' || path === 'employees/admin') navigate('/owner/employees/managers', { replace: true })
    if (path === 'products') navigate('/owner/products/categories', { replace: true })
    if (path === 'approvals') navigate('/owner/approvals/price-change', { replace: true })
    if (path === 'reports') navigate('/owner/reports/manager', { replace: true })
  }, [path, navigate])
  // Scroll content area to top on every path change so new pages
  // always start from the top of the viewport.
  useEffect(() => {
    const main = document.querySelector('.admin-main')
    if (main) main.scrollTo({ top: 0 })
  }, [location.pathname])
  if (path === 'dashboard') return <OwnerDashboard />
  if (path.startsWith('employees')) return <EmployeeManagement />
  if (path.startsWith('products')) return <ProductManagement />
  if (path.startsWith('suppliers')) return <SupplierManagement />
  if (path.startsWith('billing')) return <SubscriptionBilling />
  if (path.startsWith('approvals')) return <PermissionApproval />
  if (path === 'audit-logs') return <OwnerAuditLogs />
  if (path === 'audit-logs/my') return <OwnerMyAuditLog />
  if (path.startsWith('reports')) return <OwnerReports />
  if (path === 'settings') return <OwnerSettings />
  return <OwnerDashboard />
}

// Shared mutable ref used to temporarily disable responsive listeners
// while the browser print dialog is open.
const isPrintingRef = { current: false }

// Custom hook: tracks whether the viewport is considered "mobile"
// so the layout can collapse the sidebar and adjust interactions.
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= breakpoint)
  // Set up a media query listener that updates state on width changes
  // (except while printing, see isPrintingRef guard).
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

// Root owner layout component: wraps all owner routes with sidebar,
// header, overlays, and shared behaviors (logout, notifications, etc.).
export function OwnerLayout() {
  const navigate = useNavigate()
  const user = authService.getUser()
  const location = useLocation()
  const isMobile = useIsMobile()

  // Sidebar state: which navigation group is expanded and whether
  // the sidebar is collapsed (especially important on mobile).
  const [expandedGroup, setExpandedGroup] = useState(null)
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 768)
  const [theme, setTheme] = useState(() =>
    document.documentElement.getAttribute('data-theme') || themeService.getTheme()
  )

  // Subscription-based module access: list of enabled module keys for
  // the current company (e.g. "user_mgmt", "inventory", "reports").
  const [allowedModules, setAllowedModules] = useState(null)

  // Free-plan welcome modal: shown once per account when the owner is on
  // the Free plan. Suppressed permanently after dismissal or upgrade.
  const [showFreeModal, setShowFreeModal] = useState(false)

  function dismissFreeModal() {
    setShowFreeModal(false)
    try {
      const companyId = authService.getCompanyId()
      window.localStorage.setItem(`posera_free_modal_seen_${companyId}`, '1')
    } catch { /* ignore */ }
  }

  // Logout confirmation dialog states
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)

  // Header interaction dropdown states (notifications + profile)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)

  const { serverUnavailable, retryHealth } = useBackendHealth()

  // Keep logo in sync when user toggles light/dark theme
  useEffect(() => {
    const handler = () => setTheme(themeService.getTheme())
    window.addEventListener('posera-theme-changed', handler)
    return () => window.removeEventListener('posera-theme-changed', handler)
  }, [])

  // Prompt to change default password when flagged on login (any role)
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

  // When user presses browser back while in owner, always land on dashboard (avoid stale pre-logout routes)
  useEffect(() => {
    const handlePopState = () => {
      navigate('/owner/dashboard', { replace: true })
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

  // Handler: executes logout flow and routes back to login screen
  async function onLogout() {
    setLogoutLoading(true)
    await new Promise((r) => setTimeout(r, 800))
    setLogoutConfirmOpen(false)
    setLogoutLoading(false)
    authService.logout()
    themeService.clearUser()
    navigate('/login', { replace: true })
  }

  // Handler: toggles sidebar navigation groups, auto‑expanding the
  // sidebar if it is currently collapsed.
  function toggleGroup(label) {
    if (collapsed) {
      setCollapsed(false)
      setExpandedGroup(label)
    } else {
      setExpandedGroup((prev) => (prev === label ? null : label))
    }
  }

  // Derived: normalized path and human‑readable page title for the navbar
  const path = getOwnerPath(location.pathname)
  const pageTitle = path === 'dashboard'
    ? 'Dashboard'
    : path === 'settings'
      ? 'Settings'
      : path === 'audit-logs/my'
        ? 'My Audit Log'
        : path.split('/').map((s) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, ' ')).join(' / ')

  // Auto-expand group containing current route so the user can see
  // which child item is active when navigating nested sections.
  useEffect(() => {
    if (path === 'dashboard' || path === 'audit-logs' || path === 'audit-logs/my' || path === 'settings' || path === 'suppliers' || path.startsWith('billing')) {
      setExpandedGroup(null)
      return
    }
    if (collapsed) return
    if (path.startsWith('employees')) setExpandedGroup('Employee Management')
    else if (path.startsWith('products')) setExpandedGroup('Product Management')
    else if (path.startsWith('approvals')) setExpandedGroup('Permission & Approval')
    else if (path.startsWith('reports')) setExpandedGroup('Reports & Analytics')
  }, [path, collapsed])

  // Auto-close sidebar on navigation when on mobile to maximize
  // available content space after selecting a menu item.
  useEffect(() => {
    if (isMobile) setCollapsed(true)
  }, [location.pathname, isMobile])

  // Prevent sidebar from reacting to resize events while printing
  // by toggling the shared isPrintingRef flag around print events.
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

  // Close profile dropdown when clicking outside of the profile area.
  useEffect(() => {
    if (!profileMenuOpen) return
    const handleClick = (e) => {
      if (e.target.closest('.admin-navbar-profile-wrap')) return
      setProfileMenuOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [profileMenuOpen])

  // Load the current subscription plan to determine which modules this
  // owner account is allowed to access. If the request fails we fall
  // back to allowing everything (the backend middleware will still
  // enforce access on API calls).
  useEffect(() => {
    let isMounted = true
    async function loadPlan() {
      try {
        const res = await ownerApiService.getCurrentPlan()
        const features =
          (res && res.data && Array.isArray(res.data.features) && res.data.features) ||
          (res && res.data && Array.isArray(res.data.Features) && res.data.Features) ||
          null
        if (!isMounted) return
        if (features && features.length) {
          const normalized = new Set(features.map((f) => String(f).toLowerCase()))
          setAllowedModules(normalized)
        } else {
          setAllowedModules(null)
        }
        // Show free-plan welcome modal once per account
        try {
          const planName = (res && res.data && res.data.planName) ? String(res.data.planName) : ''
          const planStatus = (res && res.data && res.data.status) ? String(res.data.status) : ''
          const companyId = authService.getCompanyId()
          const freeModalKey = `posera_free_modal_seen_${companyId}`
          if (planName.toLowerCase() === 'free' && planStatus.toLowerCase() === 'active') {
            if (!window.localStorage.getItem(freeModalKey)) {
              setShowFreeModal(true)
            }
          } else if (planName && planName.toLowerCase() !== 'free') {
            // Already on a paid plan — permanently suppress the modal
            window.localStorage.setItem(freeModalKey, '1')
          }
        } catch { /* ignore */ }
      } catch {
        if (!isMounted) return
        setAllowedModules(null)
      }
    }
    loadPlan()
    return () => {
      isMounted = false
    }
  }, [])

  function isModuleAllowed(moduleKey) {
    if (!moduleKey) return true
    if (!allowedModules) return true
    return allowedModules.has(String(moduleKey).toLowerCase())
  }

  // Layout shell: sidebar + top navbar + main content area +
  // global overlays such as logout confirmation.
  return (
    <div className="admin-layout">
      {showFreeModal && (
        <div className="admin-default-pw-overlay" onClick={(e) => e.target === e.currentTarget && dismissFreeModal()}>
          <div className="admin-free-plan-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-free-plan-title">You're on the Free Trial</h3>
            <p className="admin-free-plan-body">
              You have full access to POSERA during your free trial period. Upgrade to a paid plan anytime to keep uninterrupted access after your trial ends.
            </p>
            <div className="admin-default-pw-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={dismissFreeModal}>Maybe Later</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { dismissFreeModal(); navigate('/owner/billing/current-plan') }}>View Plans</button>
            </div>
          </div>
        </div>
      )}
      {showDefaultPwPrompt && (
        <div className="admin-default-pw-overlay" onClick={(e) => e.target === e.currentTarget && dismissDefaultPwPrompt()}>
          <div className="admin-default-pw-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-default-pw-title">Change your default password</h3>
            <p className="admin-default-pw-body">Your account is currently using a default password. For security, please update it to a strong, unique password in Settings.</p>
            <div className="admin-default-pw-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={dismissDefaultPwPrompt}>Later</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { try { window.localStorage.setItem('it15pos_open_settings_security', '1') } catch { /* ignore */ }; dismissDefaultPwPrompt(); navigate('/owner/settings') }}>Go to Settings</button>
            </div>
          </div>
        </div>
      )}
      {/* Mobile sidebar backdrop */}
      {/* Mobile sidebar backdrop: dark overlay that closes the sidebar when clicked */}
      {isMobile && (
        <div
          className={`admin-sidebar-backdrop ${!collapsed ? 'active' : ''}`}
          onClick={() => setCollapsed(true)}
        />
      )}
      {/* Left navigation sidebar with owner‑specific sections */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="admin-sidebar-brand">
          <img
            src={theme === 'dark' ? poseraDark : poseraLogo}
            alt="POSÉRA logo"
            className="admin-sidebar-logo-image"
          />
        </div>

        {/* Primary navigation tree (groups and leaf links).
            Items that belong to modules not included in the current
            subscription are visually disabled and not clickable. */}
        <nav className="admin-sidebar-nav" aria-label="Main navigation">
          {nav.map((item) => {
            const groupAllowed = isModuleAllowed(item.moduleKey)
            if (item.children) {
              return (
                <div key={item.label} className="admin-nav-group">
                  <button
                    type="button"
                    className={`admin-nav-group-title ${expandedGroup === item.label ? 'expanded' : ''}`}
                    onClick={() => groupAllowed && toggleGroup(item.label)}
                    aria-expanded={expandedGroup === item.label}
                    title={collapsed ? item.label : undefined}
                    disabled={!groupAllowed}
                    style={!groupAllowed ? { opacity: 0.4, cursor: 'not-allowed' } : undefined}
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
                      {item.children.map((child) => {
                        const childAllowed = isModuleAllowed(child.moduleKey || item.moduleKey)
                        if (!childAllowed) {
                          return (
                            <div
                              key={child.to}
                              className="admin-nav-link admin-nav-link--sub"
                              style={{ opacity: 0.4, pointerEvents: 'none', cursor: 'not-allowed' }}
                            >
                              <span className="link-text">{child.label}</span>
                            </div>
                          )
                        }
                        return (
                          <NavLink
                            key={child.to}
                            to={child.to}
                            end={child.to === '/owner/billing/current-plan'}
                            className={({ isActive }) =>
                              `admin-nav-link admin-nav-link--sub ${isActive && path !== 'settings' && path !== 'audit-logs/my' ? 'active' : ''}`
                            }
                          >
                            <span className="link-text">{child.label}</span>
                          </NavLink>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            }

            const itemAllowed = isModuleAllowed(item.moduleKey)
            if (!itemAllowed) {
              return (
                <div
                  key={item.to}
                  className="admin-nav-link"
                  style={{ opacity: 0.4, pointerEvents: 'none', cursor: 'not-allowed' }}
                  title={collapsed ? item.label : undefined}
                >
                  <item.icon size={20} />
                  <span className="link-text">{item.label}</span>
                </div>
              )
            }

            return (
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
          })}
        </nav>

        {/* Role indicator */}
        <div className="sidebar-role-badge">
          <div className="sidebar-role-dot" />
          <span className="sidebar-role-label">Store Owner</span>
        </div>
      </aside>

      {/* Main content wrapper: top navbar + page content */}
      <div className="admin-body">
        {/* Top navigation bar with menu toggle, title, notifications, and profile menu */}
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
          <div className="admin-navbar-actions">
            {/* Notification bell and slide‑out list */}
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
            {/* Profile menu: avatar, email, and owner shortcuts */}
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
                    to="/owner/audit-logs/my"
                    className="admin-navbar-profile-item"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <ScrollText size={18} />
                    <span>My Audit Log</span>
                  </NavLink>
                  <NavLink
                    to="/owner/settings"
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
        {/* Routed owner module content */}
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
          <OwnerContent allowedModules={allowedModules} />
        </main>
      </div>

      {/* Logout confirmation modal overlay */}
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
