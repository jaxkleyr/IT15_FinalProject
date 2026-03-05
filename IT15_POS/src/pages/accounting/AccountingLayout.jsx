/* ============================================================
   FILE: AccountingLayout.jsx
   PURPOSE: Shell layout for accounting users including sidebar
            navigation, navbar, notifications, and module routing.
   ============================================================ */

// React hooks for accounting layout state
import { useState, useEffect, useRef } from 'react'

// Router helpers for navigation + current route
import { NavLink, useNavigate, useLocation } from 'react-router-dom'

// Icons for navigation, actions, and status
import {
  LayoutDashboard,
  ShieldCheck,
  RotateCcw,
  ClipboardList,
  TrendingUp,
  DollarSign,
  Receipt,
  Truck,
  PieChart,
  Wallet,
  ArrowLeftRight,
  Coins,
  FileBarChart,
  FileText,
  BarChart2,
  Calculator,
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
  AlertCircle,
} from 'lucide-react'

// Authentication + theme services
import { authService } from '../../services/authService'
import { themeService } from '../../services/themeService'
import { notificationsService } from '../../services/notificationsService'
import { useBackendHealth } from '../../hooks/useBackendHealth'

// Core accounting shell modules (dashboard, settings, audit log)
import {
  AccountingDashboardModule,
  AccountingSettingsModule,
  AccountingAuditLogModule,
} from './AccountingModules'

// Feature modules wired to live backend data
import { ReturnsApprovalModule } from './modules/ReturnsApprovalModule'
import { PurchaseOrderApprovalModule } from './modules/PurchaseOrderApprovalModule'
import { DailySalesVerificationModule } from './modules/DailySalesVerificationModule'
import { ExpensesModule } from './modules/ExpensesModule'
import { SupplierPaymentsModule } from './modules/SupplierPaymentsModule'
import { IncomeBreakdownModule } from './modules/IncomeBreakdownModule'
import { CashInOutAuditModule } from './modules/CashInOutAuditModule'
import { PettyCashManagementModule } from './modules/PettyCashManagementModule'
import { DailySalesReportModule } from './modules/DailySalesReportModule'
import { SalesReportsModule } from './modules/SalesReportsModule'
import { ExpenseReportsModule } from './modules/ExpenseReportsModule'
import { ProfitLossModule } from './modules/ProfitLossModule'
import { TaxReportModule } from './modules/TaxReportModule'

// Shared admin shell styles reused by accounting
import { PrintStoreHeader } from '../../components/PrintStoreHeader'
import '../admin/admin-ui.css'
import '../admin/AdminLayout.css'

// Accounting-specific layout overrides
import './AccountingLayout.css'

// Navigation tree for accounting sidebar
const nav = [
  { to: '/accounting/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    label: 'Approvals',
    icon: ShieldCheck,
    children: [
      { to: '/accounting/approvals/returns', label: 'Returns' },
      { to: '/accounting/approvals/purchase-orders', label: 'Purchase Orders' },
    ],
  },
  {
    label: 'Financial Tracking',
    icon: TrendingUp,
    children: [
      { to: '/accounting/tracking/daily-sales', label: 'Daily Sales Verification' },
      { to: '/accounting/tracking/expenses', label: 'Expenses' },
      { to: '/accounting/tracking/supplier-payments', label: 'Supplier Payments' },
      { to: '/accounting/tracking/income-breakdown', label: 'Income Breakdown' },
    ],
  },
  {
    label: 'Cash Flow',
    icon: Wallet,
    children: [
      { to: '/accounting/cashflow/audit', label: 'Cash In/Out Audit' },
      { to: '/accounting/cashflow/petty-cash', label: 'Petty Cash Management' },
    ],
  },
  {
    label: 'Financial Reports',
    icon: FileBarChart,
    children: [
      { to: '/accounting/reports/daily-sales', label: 'Daily Sales Report' },
      { to: '/accounting/reports/sales', label: 'Sales Reports' },
      { to: '/accounting/reports/expenses', label: 'Expense Reports' },
      { to: '/accounting/reports/profit-loss', label: 'Profit & Loss Statement' },
      { to: '/accounting/reports/tax', label: 'Tax Report' },
    ],
  },
]

// Normalizes `/accounting/...` paths into section keys
function getAccountingPath(pathname) {
  const base = (pathname || '').replace(/^\/accounting\/?/i, '').replace(/\/$/, '') || 'dashboard'
  return base
}

/* ------------------------------------------------------------
   COMPONENT: AccountingContent
   PURPOSE: Resolves the current accounting route and renders
            the corresponding accounting module.
   ------------------------------------------------------------ */
function AccountingContent() {
  const location = useLocation()
  const path = getAccountingPath(location.pathname)
  // Scroll content area to top on route change
  useEffect(() => {
    const main = document.querySelector('.admin-main')
    if (main) main.scrollTo({ top: 0 })
  }, [location.pathname])
  if (path === 'dashboard') return <AccountingDashboardModule />
  if (path === 'approvals/returns') return <ReturnsApprovalModule />
  if (path === 'approvals/purchase-orders') return <PurchaseOrderApprovalModule />
  if (path === 'tracking/daily-sales') return <DailySalesVerificationModule />
  if (path === 'tracking/expenses') return <ExpensesModule />
  if (path === 'tracking/supplier-payments') return <SupplierPaymentsModule />
  if (path === 'tracking/income-breakdown') return <IncomeBreakdownModule />
  if (path === 'cashflow/audit') return <CashInOutAuditModule />
  if (path === 'cashflow/petty-cash') return <PettyCashManagementModule />
  if (path === 'reports/daily-sales') return <DailySalesReportModule />
  if (path === 'reports/sales') return <SalesReportsModule />
  if (path === 'reports/expenses') return <ExpenseReportsModule />
  if (path === 'reports/profit-loss') return <ProfitLossModule />
  if (path === 'reports/tax') return <TaxReportModule />
  if (path === 'settings') return <AccountingSettingsModule />
  if (path === 'audit') return <AccountingAuditLogModule />
  return <AccountingDashboardModule />
}

// Shared print guard so responsive handlers do not fight printing
const isPrintingRef = { current: false }

/* ------------------------------------------------------------
   HOOK: useIsMobile
   PURPOSE: Tracks whether viewport is below the breakpoint to
            toggle sidebar collapse behavior.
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
   COMPONENT: AccountingLayout
   PURPOSE: Main shell for all accounting views (approvals,
            tracking, cash flow, financial reports, settings).
   ------------------------------------------------------------ */
export function AccountingLayout() {
  const navigate = useNavigate()
  const user = authService.getUser()
  const location = useLocation()
  const isMobile = useIsMobile()

  // Sidebar expansion and collapse state
  const [expandedGroup, setExpandedGroup] = useState(null)
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 768)

  // Logout confirmation dialog state
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)

  // Navbar dropdown state — notifications from API, filtered by preferences
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)

  const { serverUnavailable, retryHealth } = useBackendHealth()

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

  // When user presses browser back while in accounting, always land on dashboard (avoid stale pre-logout routes)
  useEffect(() => {
    const handlePopState = () => {
      navigate('/accounting/dashboard', { replace: true })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [navigate])

  useEffect(() => {
    let isMounted = true
    setNotificationsLoading(true)
    notificationsService.fetchNotifications()
      .then((list) => {
        if (!isMounted) return
        setNotifications(list.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          time: n.time ? (typeof n.time === 'string' ? n.time : new Date(n.time).toLocaleString()) : '',
          type: n.type || 'info',
          read: !!n.read,
        })))
      })
      .catch(() => { if (isMounted) setNotifications([]) })
      .finally(() => { if (isMounted) setNotificationsLoading(false) })
    return () => { isMounted = false }
  }, [])

  const path = getAccountingPath(location.pathname)

  // Friendly page titles per accounting route
  const pageTitles = {
    'approvals/returns': 'Return Approvals',
    'approvals/purchase-orders': 'Purchase Order Approvals',
    'tracking/daily-sales': 'Daily Sales Verification',
    'tracking/expenses': 'Expense Tracking',
    'tracking/supplier-payments': 'Supplier Payments',
    'tracking/income-breakdown': 'Income Breakdown',
    'cashflow/audit': 'Cash In/Out Audit',
    'cashflow/petty-cash': 'Petty Cash Management',
    'reports/daily-sales': 'Daily Sales Report',
    'reports/sales': 'Sales Reports',
    'reports/expenses': 'Expense Reports',
    'reports/profit-loss': 'Profit & Loss Statement',
    'reports/tax': 'Tax Report',
    settings: 'Settings',
    audit: 'My Audit Log',
  }
  const pageTitle = pageTitles[path] || 'Accounting Dashboard'

  const displayName = user?.name || user?.email || 'Accountant'
  const initial = (displayName || 'A').charAt(0).toUpperCase()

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

  // Handle accounting logout with consistent UX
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

  // Toggle a sidebar navigation group and expand when re-opening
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
    if (path.startsWith('approvals')) setExpandedGroup('Approvals')
    else if (path.startsWith('tracking')) setExpandedGroup('Financial Tracking')
    else if (path.startsWith('cashflow')) setExpandedGroup('Cash Flow')
    else if (path.startsWith('reports')) setExpandedGroup('Financial Reports')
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

  // ===== Accounting layout shell =====
  return (
    <div className="admin-layout accounting-layout">
      {showDefaultPwPrompt && (
        <div className="admin-default-pw-overlay" onClick={(e) => e.target === e.currentTarget && dismissDefaultPwPrompt()}>
          <div className="admin-default-pw-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-default-pw-title">Change your default password</h3>
            <p className="admin-default-pw-body">Your account is currently using a default password. For security, please update it to a strong, unique password in Settings.</p>
            <div className="admin-default-pw-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={dismissDefaultPwPrompt}>Later</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { try { window.localStorage.setItem('it15pos_open_settings_security', '1') } catch { /* ignore */ }; dismissDefaultPwPrompt(); navigate('/accounting/settings') }}>Go to Settings</button>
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
      {/* Sidebar / primary navigation rail */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="admin-sidebar-brand">
          <span className="admin-sidebar-logo">POSÉRA</span>
          <span className="admin-sidebar-logo-mini">P</span>
          <span className="admin-sidebar-role">Accounting</span>
        </div>

        {/* Navigation groups and links */}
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
                          `admin-nav-link admin-nav-link--sub ${isActive ? 'active' : ''}`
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
      </aside>

      {/* Main accounting body: navbar + routed content */}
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
          {/* Navbar actions and profile menu */}
          <div className="admin-navbar-actions">
            {/* Notifications dropdown with unread count */}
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
                <div className="admin-navbar-user-avatar">{initial}</div>
                <span className="admin-navbar-user-email">{displayName}</span>
                <ChevronDown size={16} className="admin-navbar-user-chevron" />
              </button>
              {profileMenuOpen && (
                <div className="admin-navbar-profile-menu">
                  <NavLink
                    to="/accounting/audit"
                    className="admin-navbar-profile-item"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <ScrollText size={18} />
                    <span>My Audit Log</span>
                  </NavLink>
                  <NavLink
                    to="/accounting/settings"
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
          <AccountingContent />
        </main>
      </div>

      {/* Logout Confirmation */}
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
