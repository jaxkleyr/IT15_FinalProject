/* ============================================================
   FILE: ManagerLayout.jsx
   PURPOSE: Shell layout for store managers including sidebar
            navigation, navbar, notifications, and routed modules.
   ============================================================ */

// Branding assets
import poseraLogo from '../../assets/posera-logo.png'
import poseraDark from '../../assets/posera-dark.png'

// React hooks for manager layout state
import { useState, useEffect, useRef } from 'react'

// Router helpers for navigation and route awareness
import { NavLink, useNavigate, useLocation } from 'react-router-dom'

// Icons for navigation sections and navbar controls
import {
  LayoutDashboard,
  Package,
  Box,
  Truck,
  BarChart2,
  FileText,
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
  Receipt,
  AlertCircle,
} from 'lucide-react'

// Authentication + theming services
import { authService } from '../../services/authService'
import { poseraApiService } from '../../services/poseraApiService'
import { themeService } from '../../services/themeService'
// Manager toast and server health
import { ManagerToastProvider, useManagerToast } from '../../contexts/ManagerToastContext'
import { managerApi } from '../../services/managerApi'
import { notificationsService } from '../../services/notificationsService'

// Manager dashboard and modules rendered inside this frame
import {
  ManagerDashboardModule,
  ProductListModule,
  PriceAdjustmentModule,
  StockOverviewModule,
  ExpiryMonitoringModule,
  StockAdjustmentModule,
  SupplierListModule,
  PurchaseOrderModule,
  SalesTrendModule,
  PricingImpactModule,
  WasteRiskPredictionModule,
  InventoryMovementReportModule,
  SupplierReportModule,
  PurchaseOrderReportModule,
  StoreSalesReportModule,
  TransactionOversightModule,
  CashierSessionsModule,
  RefundVoidRequestModule,
  ManagerSettingsModule,
  ManagerAuditLogModule,
} from './ManagerModules'

// Shared admin shell styling
import { PrintStoreHeader } from '../../components/PrintStoreHeader'
import '../admin/admin-ui.css'
import '../admin/AdminLayout.css'

// Manager-specific layout overrides
import './ManagerLayout.css'
// Owner API client used here as well to read the current company's
// subscription plan and enabled modules for gating manager features.
import { ownerApiService } from '../../services/ownerApiService'

// Sidebar navigation tree for manager role.
// Optional `moduleKey` values map items to subscription modules.
const nav = [
  { to: '/manager/dashboard', label: 'Dashboard', icon: LayoutDashboard, moduleKey: 'dashboard' },
  {
    label: 'Products & Pricing',
    icon: Package,
    moduleKey: 'inventory',
    children: [
      { to: '/manager/products', label: 'Product List', moduleKey: 'inventory' },
      { to: '/manager/products/price-adjustment', label: 'Dynamic Pricing Requests', moduleKey: 'inventory' },
    ],
  },
  {
    label: 'Inventory Management',
    icon: Box,
    moduleKey: 'inventory',
    children: [
      { to: '/manager/inventory', label: 'Stock Overview', moduleKey: 'inventory' },
      { to: '/manager/inventory/expiry', label: 'Expiry Monitoring', moduleKey: 'inventory' },
      { to: '/manager/inventory/adjustment', label: 'Stock Adjustment', moduleKey: 'inventory' },
    ],
  },
  {
    label: 'Suppliers & Purchasing',
    icon: Truck,
    moduleKey: 'purchases',
    children: [
      { to: '/manager/suppliers', label: 'Supplier Directory', moduleKey: 'purchases' },
      { to: '/manager/suppliers/purchase-orders', label: 'Purchase Orders & Restocking', moduleKey: 'purchases' },
    ],
  },
  {
    label: 'Cashier & Transactions',
    icon: Receipt,
    moduleKey: 'sales',
    children: [
      { to: '/manager/oversight/refund-requests', label: 'Refund & Void Requests', moduleKey: 'sales' },
    ],
  },
  {
    label: 'Analytics & Intelligence',
    icon: BarChart2,
    moduleKey: 'reports',
    children: [
      { to: '/manager/analytics/sales-trend', label: 'Sales Trend Analysis', moduleKey: 'reports' },
      { to: '/manager/analytics/pricing-impact', label: 'Pricing Impact Analysis', moduleKey: 'reports' },
      { to: '/manager/analytics/waste-risk', label: 'Waste Prediction', moduleKey: 'reports' },
    ],
  },
  {
    label: 'Reports',
    icon: FileText,
    moduleKey: 'reports',
    children: [
      { to: '/manager/reports/transactions', label: 'Transaction Oversight', moduleKey: 'reports' },
      { to: '/manager/reports/cashier-sessions', label: 'Cashier Sessions', moduleKey: 'reports' },
      { to: '/manager/reports/inventory-movement', label: 'Inventory Movement', moduleKey: 'reports' },
      { to: '/manager/reports/supplier', label: 'Supplier & Purchasing', moduleKey: 'reports' },
      { to: '/manager/reports/purchase-order', label: 'Purchase Order Report', moduleKey: 'reports' },
      { to: '/manager/reports/store-sales', label: 'Store Sales & Performance', moduleKey: 'reports' },
    ],
  },
]

// Normalizes `/manager/...` paths into simple section keys
function getManagerPath(pathname) {
  const base = (pathname || '').replace(/^\/manager\/?/i, '').replace(/\/$/, '') || 'dashboard'
  return base
}

// Maps normalized manager route paths to subscription module keys.
function getManagerModuleKey(path) {
  if (!path) return null
  if (path === 'dashboard') return 'dashboard'
  if (path === 'settings') return null
  if (path.startsWith('products')) return 'inventory'
  if (path.startsWith('inventory')) return 'inventory'
  if (path.startsWith('suppliers')) return 'purchases'
  if (path.startsWith('oversight')) return 'sales'
  if (path.startsWith('analytics')) return 'reports'
  if (path.startsWith('reports')) return 'reports'
  if (path === 'audit') return 'audit'
  return null
}

/* ------------------------------------------------------------
   COMPONENT: ManagerContent
   PURPOSE: Renders the appropriate manager module for the
            current route key and enforces subscription module
            access by redirecting away from blocked routes.
   ------------------------------------------------------------ */
function ManagerContent({ allowedModules }) {
  const location = useLocation()
  const navigate = useNavigate()
  const path = getManagerPath(location.pathname)
  const moduleKey = getManagerModuleKey(path)

  // Redirect managers away from routes that belong to modules not
  // included in the current subscription plan.
  useEffect(() => {
    if (!allowedModules || !moduleKey) return
    if (!allowedModules.has(moduleKey)) {
      navigate('/manager/dashboard', { replace: true })
    }
  }, [allowedModules, moduleKey, navigate])

  // Scroll content area to top on route change
  useEffect(() => {
    const main = document.querySelector('.admin-main')
    if (main) main.scrollTo({ top: 0 })
  }, [location.pathname])
  if (path === 'dashboard') return <ManagerDashboardModule />
  if (path === 'products') return <ProductListModule />
  if (path === 'products/price-adjustment') return <PriceAdjustmentModule />
  if (path === 'inventory') return <StockOverviewModule />
  if (path === 'inventory/expiry') return <ExpiryMonitoringModule />
  if (path === 'inventory/adjustment') return <StockAdjustmentModule />
  if (path === 'suppliers') return <SupplierListModule />
  if (path === 'suppliers/purchase-orders') return <PurchaseOrderModule />
  if (path === 'oversight/refund-requests') return <RefundVoidRequestModule />
  if (path === 'reports/transactions') return <TransactionOversightModule />
  if (path === 'reports/cashier-sessions') return <CashierSessionsModule />
  if (path === 'analytics/sales-trend') return <SalesTrendModule />
  if (path === 'analytics/pricing-impact') return <PricingImpactModule />
  if (path === 'analytics/waste-risk') return <WasteRiskPredictionModule />
  if (path === 'reports/inventory-movement') return <InventoryMovementReportModule />
  if (path === 'reports/supplier') return <SupplierReportModule />
  if (path === 'reports/purchase-order') return <PurchaseOrderReportModule />
  if (path === 'reports/store-sales') return <StoreSalesReportModule />
  if (path === 'settings') return <ManagerSettingsModule />
  if (path === 'audit') return <ManagerAuditLogModule />
  return <ManagerDashboardModule />
}

// Shared flag used to avoid closing the sidebar while printing
const isPrintingRef = { current: false }

/* ------------------------------------------------------------
   HOOK: useIsMobile
   PURPOSE: Tracks whether the viewport is narrower than the
            breakpoint to control mobile sidebar behavior.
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
   COMPONENT: ManagerLayout
   PURPOSE: Top-level layout for manager views (products,
            inventory, suppliers, analytics, reports, settings).
   ------------------------------------------------------------ */
function ManagerLayoutInner() {
  const navigate = useNavigate()
  const user = authService.getUser()
  const location = useLocation()
  const isMobile = useIsMobile()
  const { serverUnavailable, retryHealth } = useManagerToast()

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

  // When user presses browser back while in manager, always land on dashboard (avoid stale pre-logout routes)
  useEffect(() => {
    const handlePopState = () => {
      navigate('/manager/dashboard', { replace: true })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [navigate])

  // Sidebar navigation state
  const [expandedGroup, setExpandedGroup] = useState(null)
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 768)
  const [theme, setTheme] = useState(() =>
    document.documentElement.getAttribute('data-theme') || themeService.getTheme()
  )

  // Subscription-based module access: enabled module keys for the
  // current company (shared with the owner subscription model).
  const [allowedModules, setAllowedModules] = useState(null)

  // Logout confirmation state
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)

  // Navbar dropdown state
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)

  // Load notifications from API (filtered by notification preferences)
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

  // Keep logo in sync when user toggles light/dark theme
  useEffect(() => {
    const handler = () => setTheme(themeService.getTheme())
    window.addEventListener('posera-theme-changed', handler)
    return () => window.removeEventListener('posera-theme-changed', handler)
  }, [])

  const path = getManagerPath(location.pathname)

  // Human-readable titles mapped from route keys
  const pageTitles = {
    dashboard: 'Inventory Manager Dashboard',
    products: 'Product List',
    'products/price-adjustment': 'Dynamic Pricing Requests',
    inventory: 'Stock Overview',
    'inventory/expiry': 'Expiry Monitoring',
    'inventory/adjustment': 'Stock Adjustment',
    suppliers: 'Supplier Directory',
    'suppliers/purchase-orders': 'Purchase Orders & Restocking',
    'analytics/sales-trend': 'Sales Trend Analysis',
    'analytics/pricing-impact': 'Pricing Impact Analysis',
    'analytics/waste-risk': 'Waste Prediction',
    'oversight/refund-requests': 'Refund & Void Requests',
    'reports/transactions': 'Transaction Oversight',
    'reports/cashier-sessions': 'Cashier Sessions',
    'reports/inventory-movement': 'Inventory Movement Report',
    'reports/supplier': 'Supplier & Purchasing Report',
    'reports/purchase-order': 'Purchase Order Report',
    'reports/store-sales': 'Store Sales & Performance',
    settings: 'Settings',
    audit: 'My Audit Log',
  }
  const pageTitle = pageTitles[path] || 'Manager Dashboard'

  const displayName = user?.name || user?.email || 'Manager'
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

  // Load the current subscription plan so the manager UI can disable
  // navigation items that belong to modules not included in the plan.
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

  // Handle logout and reset theme sizing to system default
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

  // Toggle a sidebar group open or closed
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
    if (path === 'dashboard') {
      setExpandedGroup(null)
      return
    }
    if (collapsed) return
    if (path === 'products' || path.startsWith('products/')) setExpandedGroup('Products & Pricing')
    else if (path === 'inventory' || path.startsWith('inventory/')) setExpandedGroup('Inventory Management')
    else if (path === 'suppliers' || path.startsWith('suppliers/')) setExpandedGroup('Suppliers & Purchasing')
    else if (path.startsWith('oversight/')) setExpandedGroup('Cashier & Transactions')
    else if (path.startsWith('analytics/')) setExpandedGroup('Analytics & Intelligence')
    else if (path.startsWith('reports/')) setExpandedGroup('Reports')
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

  // ===== Manager layout shell =====
  return (
    <div className="admin-layout manager-layout">
      {showDefaultPwPrompt && (
        <div className="admin-default-pw-overlay" onClick={(e) => e.target === e.currentTarget && dismissDefaultPwPrompt()}>
          <div className="admin-default-pw-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-default-pw-title">Change your default password</h3>
            <p className="admin-default-pw-body">Your account is currently using a default password. For security, please update it to a strong, unique password in Settings.</p>
            <div className="admin-default-pw-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={dismissDefaultPwPrompt}>Later</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { try { window.localStorage.setItem('it15pos_open_settings_security', '1') } catch { /* ignore */ }; dismissDefaultPwPrompt(); navigate('/manager/settings') }}>Go to Settings</button>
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
      {/* Sidebar / manager navigation */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="admin-sidebar-brand">
          <img
            src={theme === 'dark' ? poseraDark : poseraLogo}
            alt="POSÉRA logo"
            className="admin-sidebar-logo-image"
          />
        </div>

        {/* Main navigation groups and links. Items belonging to modules
            not included in the current subscription are greyed-out and
            non-clickable. */}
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
                            end={child.to === '/manager/products' || child.to === '/manager/inventory' || child.to === '/manager/suppliers'}
                            className={({ isActive }) =>
                              `admin-nav-link admin-nav-link--sub ${isActive ? 'active' : ''}`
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
                  `admin-nav-link ${isActive ? 'active' : ''}`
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
          <span className="sidebar-role-label">Store Manager</span>
        </div>
      </aside>

      {/* Main body: navbar + routed manager content */}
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
          {/* Navbar actions: notifications + profile menu */}
          <div className="admin-navbar-actions">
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
            {/* Profile dropdown */}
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
                    to="/manager/audit"
                    className="admin-navbar-profile-item"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <ScrollText size={18} />
                    <span>My Audit Log</span>
                  </NavLink>
                  <NavLink
                    to="/manager/settings"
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
          <ManagerContent allowedModules={allowedModules} />
        </main>
      </div>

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

export function ManagerLayout() {
  return (
    <ManagerToastProvider>
      <ManagerLayoutInner />
    </ManagerToastProvider>
  )
}
