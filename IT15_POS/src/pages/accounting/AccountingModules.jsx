/* ============================================================
   FILE: AccountingModules.jsx
   PURPOSE: Contains all sub-module components for the Accounting interface
   COMPONENTS: AccountingDashboardModule, ReturnsApprovalModule, PurchaseOrderApprovalModule, DailySalesVerificationModule, ExpensesModule, SupplierPaymentsModule, IncomeBreakdownModule, CashInOutAuditModule, PettyCashManagementModule, DailySalesReportModule, SalesReportsModule, ExpenseReportsModule, ProfitLossModule, TaxReportModule, AccountingSettingsModule, AccountingAuditLogModule
   ============================================================ */

// Core React library and hooks used throughout all accounting modules
import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

// Icon set from lucide-react used for actions, indicators, and visual cues
import {
  Search,
  Plus,
  X,
  FileSearch,
  Edit3,
  Trash2,
  DollarSign,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  RefreshCcw,
  Save,
  User,
  Key,
  Lock,
  Mail,
  Bell,
  Power,
  CheckCircle2,
  XCircle,
  Loader2,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  FileText,
  FileDown,
  Calendar,
  Truck,
  Tag,
  Download,
  ShoppingCart,
  Check,
  RotateCcw,
  Wallet,
  ArrowLeftRight,
  Coins,
  Receipt,
  PieChart,
  BarChart2,
  Calculator,
  ClipboardList,
  CreditCard,
  Package,
  Banknote,
  CircleDollarSign,
  TrendingUp as TrendUp,
  ImagePlus,
  Phone,
  AtSign,
  Palette,
  Eye,
  EyeOff,
  Link2,
  Unlink2,
} from 'lucide-react'

// Reusable user preferences panel shared with other admin areas
import { UserPreferences } from '../../components/UserPreferences'

// Shared admin UI building blocks (cards, section headers, etc.)
import { Card, SectionHeader } from '../admin/AdminComponents'

// Standardized date range picker used across reporting and filters
import { DateRangePicker } from '../admin/DateRangePicker'

// Shared pagination component for table-based modules
import { PaginationBar } from '../admin/Pagination'

// ECharts for animated dashboard/report charts
import { EChartsBar } from '../../components/charts'

// Accounting API and auth for real data
import { accountingApi } from '../../services/accountingApi'
import { authService } from '../../services/authService'
import { notificationsService } from '../../services/notificationsService'
import { poseraApiService } from '../../services/poseraApiService'
import { uploadImageToCloudinary } from '../../services/cloudinaryService'

// PDF export utility (full data, auto-pagination)
import { exportTableToPdf, exportReportToPdf } from '../../utils/exportPdf'
// Global admin styling for accounting pages
import '../admin/admin-ui.css'
import { toLocalDateString } from '../../utils/dateUtils'

// ====== Badge Component ======
// Map of semantic status labels to CSS badge class names for consistent status styling
const BADGE_MAP = {
  Verified: 'admin-badge admin-badge--verified',
  Approved: 'admin-badge admin-badge--approved',
  Pending: 'admin-badge admin-badge--pending',
  Rejected: 'admin-badge admin-badge--rejected',
  Overdue: 'admin-badge admin-badge--overdue',
  Paid: 'admin-badge admin-badge--paid',
  Unpaid: 'admin-badge admin-badge--unpaid',
  Partial: 'admin-badge admin-badge--partial',
  Discrepancy: 'admin-badge admin-badge--discrepancy',
  Matched: 'admin-badge admin-badge--matched',
  'Cash In': 'admin-badge admin-badge--cash-in',
  'Cash Out': 'admin-badge admin-badge--cash-out',
  Replenished: 'admin-badge admin-badge--replenished',
  Active: 'admin-badge admin-badge--active',
  Inactive: 'admin-badge admin-badge--inactive',
  Refund: 'admin-badge admin-badge--refund',
  Expense: 'admin-badge admin-badge--expense',
  Cancelled: 'admin-badge admin-badge--cancelled',
  Completed: 'admin-badge admin-badge--completed',
  Failed: 'admin-badge admin-badge--failed',
}

// Simple status badge component that renders text with the appropriate visual style
function AccountingBadge({ status }) {
  const cls = BADGE_MAP[status] || 'admin-badge admin-badge--inactive'
  return <span className={cls}>{status}</span>
}

// ====== Reusable Table Toolbar ======
// Generic toolbar used above most accounting tables (search, date range, status filters, extra actions)
function TableToolbar({
  searchTerm,
  onSearchChange,
  searchPlaceholder = 'Search...',
  dateRange,
  onDateRangeChange,
  onApplyFilter,
  onResetAll,
  filterOpen,
  onFilterToggle,
  filterRef,
  filterOptions,
  filterValue,
  onFilterSelect,
  extraActions,
  periodOptions,
  periodValue,
  onPeriodSelect,
  onExportPdf,
}) {
  return (
    <div className="admin-table-toolbar">
      <div className="admin-search-row">
        <div className="admin-toolbar-left">
          <div className="admin-search-wrap">
            <Search size={16} className="admin-search-icon" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              className="admin-input admin-search-input"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search"
            />
            {searchTerm.trim() !== '' && (
              <button type="button" className="admin-search-clear" onClick={() => onSearchChange('')} title="Clear search" aria-label="Clear search">
                <X size={16} />
              </button>
            )}
          </div>
          <div className="admin-date-filters admin-date-filters--drp">
            <label className="admin-toolbar-status-label">Date range</label>
            <div className="admin-drp-and-reset">
              <DateRangePicker
                value={dateRange}
                onChange={onDateRangeChange}
                onApply={onApplyFilter}
                placeholder="Select date range"
              />
              <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={onResetAll} title="Reset all filters" aria-label="Reset all filters">
                <RefreshCcw size={18} />
              </button>
              <div className="admin-toolbar-filter-dropdown-wrap" ref={filterRef}>
                <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only" onClick={onFilterToggle} title="Filter" aria-label="Filter" aria-expanded={filterOpen}>
                  <Filter size={18} />
                </button>
                {filterOpen && (
                  <div className="admin-toolbar-filter-dropdown">
                    {filterOptions && filterOptions.length > 1 && (
                      <>
                        <div className="admin-toolbar-filter-dropdown-label">Status</div>
                        {filterOptions.map((opt) => (
                          <button key={opt} type="button" className={filterValue === opt ? 'active' : ''} onClick={() => { onFilterSelect(opt); if (!periodOptions) onFilterToggle(); }}>{opt}</button>
                        ))}
                      </>
                    )}
                    {periodOptions && periodOptions.length > 0 && (
                      <>
                        <div className="admin-toolbar-filter-dropdown-label" style={filterOptions && filterOptions.length > 1 ? { marginTop: 6, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.1)' } : undefined}>Period</div>
                        {periodOptions.map((opt) => (
                          <button key={opt} type="button" className={periodValue === opt ? 'active' : ''} onClick={() => { onPeriodSelect(opt); onFilterToggle(); }}>{opt.charAt(0).toUpperCase() + opt.slice(1)}</button>
                        ))}
                      </>
                    )}
                    <button type="button" onClick={onResetAll}>Reset all</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="admin-toolbar-right">
          <div className="admin-toolbar-actions">
            <button type="button" className="admin-btn admin-btn-primary admin-toolbar-export-pdf" onClick={onExportPdf ?? (() => window.print())} title="Export to PDF" aria-label="Export to PDF">
              <FileDown size={18} /> Export to PDF
            </button>
            {extraActions}
          </div>
        </div>
      </div>
    </div>
  )
}

// ====== Toolbar Hook ======
// Converts a Date object to 'YYYY-MM-DD' string in local time
function dateToStr(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Custom hook that centralizes common toolbar state/behaviour for list/report modules
function useTableToolbar(statusOptions = ['All'], periodOpts = null, defaultPeriod = 'monthly') {
  // Compute initial date range (first day of current month to today)
  const getDefaultRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 1)
    return { start, end: now }
  }

  // Free‑text search term used to filter rows
  const [searchTerm, setSearchTermRaw] = useState('')

  // Currently selected (but not yet applied) date range for the DateRangePicker
  const [dateRange, setDateRange] = useState(() => getDefaultRange())

  // Date range that has been explicitly applied and is used for actual filtering
  const [appliedDateRange, setAppliedDateRange] = useState(null)

  // Status filter selection (e.g., All, Pending, Approved)
  const [statusFilter, setStatusFilterRaw] = useState('All')

  // Controls visibility of the filter dropdown panel
  const [filterOpen, setFilterOpen] = useState(false)

  // Period granularity for some charts/reports (daily, monthly, etc.)
  const [period, setPeriodRaw] = useState(defaultPeriod)

  // Current page number for modules that paginate table results
  const [page, setPage] = useState(1)

  // Ref used to detect clicks outside of the filter dropdown
  const filterRef = useRef(null)

  // Wrapped setters that auto-reset page to 1
  const setSearchTerm = (val) => { setSearchTermRaw(val); setPage(1) }
  const setStatusFilter = (val) => { setStatusFilterRaw(val); setPage(1) }
  const setPeriod = (val) => { setPeriodRaw(val); setPage(1) }

  // Close the filter dropdown when clicking anywhere outside of it
  useEffect(() => {
    if (!filterOpen) return
    const handleClick = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [filterOpen])

  // Called when user clicks "Apply" in DateRangePicker — locks in the date range for filtering
  const applyFilter = (range) => {
    const r = range || dateRange
    if (r.start && r.end) {
      setAppliedDateRange({ start: dateToStr(r.start), end: dateToStr(r.end) })
    }
    setPage(1)
  }

  // Helper: check if a 'YYYY-MM-DD' date string falls within the applied date range
  const matchesDateRange = (itemDateStr) => {
    if (!appliedDateRange) return true
    return itemDateStr >= appliedDateRange.start && itemDateStr <= appliedDateRange.end
  }

  const resetAll = () => {
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedDateRange(null)
    setSearchTermRaw('')
    setStatusFilterRaw('All')
    if (periodOpts) setPeriodRaw(defaultPeriod)
    setPage(1)
    setFilterOpen(false)
  }

  return {
    searchTerm, setSearchTerm,
    dateRange, setDateRange,
    appliedDateRange,
    statusFilter, setStatusFilter,
    filterOpen, setFilterOpen,
    filterRef,
    applyFilter, resetAll,
    matchesDateRange,
    statusOptions,
    period, setPeriod,
    periodOptions: periodOpts,
    page, setPage,
  }
}

// ====== Pagination — delegate to standard PaginationBar ======
// Thin wrapper around the shared PaginationBar to keep the API consistent in this file
function Pagination({ currentPage, totalPages, onPageChange }) {
  return (
    <PaginationBar
      page={currentPage}
      totalPages={totalPages}
      setPage={onPageChange}
      onPrev={() => onPageChange(Math.max(1, currentPage - 1))}
      onNext={() => onPageChange(Math.min(totalPages, currentPage + 1))}
    />
  )
}

// ====================================================================
// 1. DASHBOARD MODULE
// ====================================================================
const DAILY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHLY_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatCurrency(num) {
  const n = typeof num === 'number' ? num : parseFloat(num)
  return Number.isFinite(n) ? `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₱0.00'
}

function getMonthRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 1)
  const y = start.getFullYear()
  const m = String(start.getMonth() + 1).padStart(2, '0')
  const endStr = toLocalDateString(now)
  const startStr = `${y}-${m}-01`
  return { startStr, endStr }
}

/* ----------------------------------------------------------
   COMPONENT: AccountingDashboardModule
   PURPOSE: High-level financial overview with KPIs, charts, and quick approval/expense summaries.
   ---------------------------------------------------------- */
export function AccountingDashboardModule() {
  const getDefaultRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 1)
    return { start, end: now }
  }
  const [dateRange, setDateRange] = useState(() => getDefaultRange())
  const [sortFilter, setSortFilter] = useState('monthly')
  const [sortOpen, setSortOpen] = useState(false)
  // When true, charts render in light theme so PDF export has visible labels/numbers (dark text on white)
  const [pdfExportMode, setPdfExportMode] = useState(false)
  const sortRef = useRef(null)
  const chartRefRevenue = useRef(null)

  // Live dashboard data from API
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState(null)
  const [stats, setStats] = useState([
    { label: 'Verified Daily Sales', value: 'N/A', change: 'N/A', trend: 'up', icon: DollarSign, colorClass: 'accounting-stat-icon--emerald' },
    { label: 'Pending Approvals', value: 'N/A', change: 'Action needed', trend: 'down', icon: ClipboardList, colorClass: 'accounting-stat-icon--amber' },
    { label: 'Total Expenses (MTD)', value: 'N/A', change: 'N/A', trend: 'up', icon: Receipt, colorClass: 'accounting-stat-icon--red' },
    { label: 'Supplier Payments Due', value: 'N/A', change: 'N/A', trend: 'down', icon: Truck, colorClass: 'accounting-stat-icon--purple' },
    { label: 'Cash Balance', value: 'N/A', change: 'N/A', trend: 'up', icon: Wallet, colorClass: 'accounting-stat-icon--blue' },
    { label: 'Net Profit (MTD)', value: 'N/A', change: 'N/A', trend: 'up', icon: TrendingUp, colorClass: 'accounting-stat-icon--emerald' },
  ])
  const [revenueBars, setRevenueBars] = useState(sortFilter === 'daily' ? [0, 0, 0, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  const [pendingApprovals, setPendingApprovals] = useState([])
  const [financialIndicators, setFinancialIndicators] = useState([
    { label: 'Daily Sales vs Target', status: 'green', text: 'N/A' },
    { label: 'Cash Discrepancy', status: 'green', text: 'N/A' },
    { label: 'Petty Cash Fund', status: 'amber', text: 'N/A' },
    { label: 'Overdue Supplier Payments', status: 'red', text: 'N/A' },
  ])
  const [expenseSummaryRows, setExpenseSummaryRows] = useState([])
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!sortOpen) return
    const handleClick = (e) => {
      if (sortRef.current && !sortRef.current.contains(e.target)) setSortOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [sortOpen])

  const resetFilters = () => {
    setDateRange(getDefaultRange())
    setSortFilter('monthly')
  }

  // Fetch dashboard data from APIs
  useEffect(() => {
    let cancelled = false
    setDashboardLoading(true)
    setDashboardError(null)
    const { startStr, endStr } = getMonthRange()
    Promise.all([
      accountingApi.getRefundVoidRequests().catch(() => []),
      accountingApi.getPurchaseOrders().catch(() => []),
      accountingApi.getDailySalesVerification().catch(() => []),
      accountingApi.getExpenseReport(startStr, endStr).catch(() => ({ totalExpenses: 0, categories: [] })),
      accountingApi.getSupplierPayments().catch(() => []),
      accountingApi.getPettyCashBalance().catch(() => ({ balance: 0, ceiling: 5000 })),
      accountingApi.getProfitLossReport(startStr, endStr).catch(() => ({ totalRevenue: 0, totalExpenses: 0, netProfit: 0 })),
      accountingApi.getSalesReport(startStr, endStr).catch(() => ({ weeklySales: [], totalRevenue: 0 })),
    ]).then(([returns, pos, dailySales, expenseReport, supplierPayments, pettyCash, plReport, salesReport]) => {
      if (cancelled) return
      const returnsList = Array.isArray(returns) ? returns : []
      const poList = Array.isArray(pos) ? pos : []
      const pendingReturns = returnsList.filter((r) => (String(r.status || '').toLowerCase()) === 'pending')
      const pendingPOs = poList.filter((p) => (String(p.status || '').toLowerCase()) === 'pending')
      const pendingCount = pendingReturns.length + pendingPOs.length
      const verifiedTotal = Array.isArray(dailySales)
        ? dailySales.filter((d) => d.verified_at || d.verified_by).reduce((sum, d) => sum + (Number(d.expected_sales ?? d.pos_total ?? 0) || 0), 0)
        : 0
      const discrepancyCount = Array.isArray(dailySales) ? dailySales.filter((d) => (String(d.status || '').toLowerCase()) === 'discrepancy').length : 0
      const totalExpenses = Number(expenseReport?.totalExpenses ?? 0) || 0
      const categories = Array.isArray(expenseReport?.categories) ? expenseReport.categories : []
      const unpaidPayments = Array.isArray(supplierPayments) ? supplierPayments.filter((p) => (String(p.status || '').toLowerCase()) === 'unpaid' || (String(p.status || '').toLowerCase()) === 'overdue') : []
      const dueAmount = unpaidPayments.reduce((s, p) => s + (Number(p.total_amount ?? p.amount ?? 0) || 0), 0)
      const overdueCount = Array.isArray(supplierPayments) ? supplierPayments.filter((p) => (String(p.status || '').toLowerCase()) === 'overdue').length : 0
      const balance = Number(pettyCash?.balance ?? 0) || 0
      const ceiling = Number(pettyCash?.ceiling ?? 5000) || 5000
      const netProfit = Number(plReport?.netProfit ?? plReport?.net_profit ?? 0) || 0
      const totalRevenue = Number(plReport?.totalRevenue ?? plReport?.total_revenue ?? 0) || 0
      const weeklySales = salesReport?.weeklySales ?? salesReport?.weekly ?? []
      const bars = Array.isArray(weeklySales) && weeklySales.length > 0
        ? weeklySales.slice(0, 12).map((w) => Number(w.revenue ?? w.amount ?? w.sales ?? 0) || 0)
        : (sortFilter === 'daily' ? [0, 0, 0, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      if (bars.length > 0) setRevenueBars(bars)
      const pendingList = []
      pendingReturns.slice(0, 3).forEach((r) => {
        pendingList.push({ id: r.refund_id ?? r.id ?? 'RET', type: 'Return', amount: formatCurrency(r.amount), from: r.cashier_name ?? r.requested_by ?? '—', time: 'Pending' })
      })
      pendingPOs.slice(0, 3).forEach((p) => {
        pendingList.push({ id: p.purchase_order_id ?? p.id ?? 'PO', type: 'Purchase Order', amount: formatCurrency(p.total_amount ?? p.total), from: p.supplier_name ?? '—', time: 'Pending' })
      })
      setPendingApprovals(pendingList.slice(0, 5))
      const totalCat = categories.reduce((s, c) => s + (Number(c.amount ?? 0) || 0), 0)
      setExpenseSummaryRows(categories.slice(0, 5).map((c) => ({ category: c.category_name ?? c.category ?? '—', amount: formatCurrency(c.amount), pct: totalCat > 0 ? Math.round((Number(c.amount ?? 0) / totalCat) * 100) : 0 })))
      setStats([
        { label: 'Verified Daily Sales', value: formatCurrency(verifiedTotal), change: discrepancyCount > 0 ? `${discrepancyCount} discrepancy` : 'On track', trend: discrepancyCount > 0 ? 'down' : 'up', icon: DollarSign, colorClass: 'accounting-stat-icon--emerald' },
        { label: 'Pending Approvals', value: String(pendingCount), change: pendingCount > 0 ? 'Action needed' : 'None', trend: 'down', icon: ClipboardList, colorClass: 'accounting-stat-icon--amber' },
        { label: 'Total Expenses (MTD)', value: formatCurrency(totalExpenses), change: 'MTD', trend: 'up', icon: Receipt, colorClass: 'accounting-stat-icon--red' },
        { label: 'Supplier Payments Due', value: formatCurrency(dueAmount), change: unpaidPayments.length > 0 ? `${unpaidPayments.length} due` : 'None', trend: 'down', icon: Truck, colorClass: 'accounting-stat-icon--purple' },
        { label: 'Cash Balance', value: formatCurrency(balance), change: ceiling > 0 ? `of ${formatCurrency(ceiling)}` : '—', trend: 'up', icon: Wallet, colorClass: 'accounting-stat-icon--blue' },
        { label: 'Net Profit (MTD)', value: formatCurrency(netProfit), change: totalRevenue > 0 ? 'MTD' : '—', trend: netProfit >= 0 ? 'up' : 'down', icon: TrendingUp, colorClass: 'accounting-stat-icon--emerald' },
      ])
      setFinancialIndicators([
        { label: 'Daily Sales vs Target', status: 'green', text: `${formatCurrency(verifiedTotal)} verified — ${discrepancyCount > 0 ? 'Review discrepancies' : 'On track'}` },
        { label: 'Cash Discrepancy', status: discrepancyCount > 0 ? 'red' : 'green', text: discrepancyCount > 0 ? `${discrepancyCount} day(s) with discrepancy` : 'No discrepancy' },
        { label: 'Petty Cash Fund', status: balance < ceiling * 0.2 ? 'red' : balance < ceiling * 0.5 ? 'amber' : 'green', text: `${formatCurrency(balance)} of ${formatCurrency(ceiling)}` },
        { label: 'Overdue Supplier Payments', status: overdueCount > 0 ? 'red' : 'green', text: overdueCount > 0 ? `${overdueCount} overdue (${formatCurrency(dueAmount)})` : 'None overdue' },
      ])
    }).catch((err) => {
      if (!cancelled) setDashboardError(err?.message || 'Failed to load dashboard.')
    }).finally(() => {
      if (!cancelled) setDashboardLoading(false)
    })
    return () => { cancelled = true }
  }, [refreshKey])

  const revenueLabels = sortFilter === 'daily' ? DAILY_LABELS : MONTHLY_LABELS
  const hasRevenueData = Array.isArray(revenueBars) && revenueBars.some((v) => Number(v) > 0)
  let revenueInterpretation
  if (!hasRevenueData) {
    revenueInterpretation = 'Factors: No verified revenue has been posted yet for this range, so all bars are flat. What to do: Once the manager and cashiers complete daily sales verification, this chart will show how cash moves through the store over time.'
  } else {
    const numericBars = revenueBars.map((v) => Number(v) || 0)
    const latest = numericBars[numericBars.length - 1] || 0
    const avg = numericBars.reduce((sum, v) => sum + v, 0) / numericBars.length
    if (latest >= avg * 1.1) {
      revenueInterpretation = 'Factors: The most recent bar is above the average verified revenue for this period, based on daily sales verification data. What to do: Confirm cash reconciliation for that day, and make sure inventory, petty cash, and supplier payments can support similar spikes.'
    } else if (latest <= avg * 0.9) {
      revenueInterpretation = 'Factors: The most recent bar is below the average verified revenue for this period, which may reflect slower sales, higher refunds, or discrepancies. What to do: Coordinate with the manager to review POS totals, refund approvals, and any discrepancy flags for that day.'
    } else {
      revenueInterpretation = 'Factors: Revenue bars are close to the period average, showing stable verified sales performance. What to do: Keep current verification and approval workflows, and focus investigation on any days where bars or discrepancies clearly stand out.'
    }
  }

  const navigate = useNavigate()
  const statRoutes = {
    'Verified Daily Sales': '/accounting/tracking/daily-sales',
    'Pending Approvals': '/accounting/approvals/returns',
    'Total Expenses (MTD)': '/accounting/tracking/expenses',
    'Supplier Payments Due': '/accounting/tracking/supplier-payments',
    'Cash Balance': '/accounting/cashflow/audit',
    'Net Profit (MTD)': '/accounting/reports/profit-loss',
  }

  return (
    <div className="admin-module admin-dashboard-module admin-animate-fade-in">
      <SectionHeader title="Financial Overview" subtitle="Real-time financial monitoring — sales, expenses, cash flow, and approvals." />

      {dashboardError && (
        <div className="admin-inline-error" style={{ marginBottom: 16 }} role="alert">
          <AlertTriangle size={18} /> {dashboardError}
        </div>
      )}

      {/* Toolbar section: controls for date range and revenue aggregation */}
      <div className="admin-dashboard-toolbar">
        <div className="admin-dashboard-filter-group">
          <label className="admin-dashboard-filter-label">Date range</label>
          <div className="admin-dashboard-date-row">
            <DateRangePicker
              value={dateRange}
              onChange={(range) => setDateRange(range)}
              onApply={() => {}}
              placeholder="Select date range"
            />
            <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters} title="Reset date" aria-label="Reset date">
              <RefreshCcw size={18} />
            </button>
            <div className="admin-dashboard-sort-dropdown-wrap" ref={sortRef}>
              <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only admin-dashboard-sort-btn" onClick={() => setSortOpen((o) => !o)} aria-label="Filter" aria-expanded={sortOpen}>
                <Filter size={18} />
              </button>
              {sortOpen && (
                <div className="admin-dashboard-sort-dropdown">
                  {['daily', 'monthly', 'annual'].map((mode) => (
                    <button key={mode} type="button" className={sortFilter === mode ? 'active' : ''} onClick={() => { setSortFilter(mode); setSortOpen(false); }}>
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn-primary admin-dashboard-export-pdf"
          onClick={async () => {
            // Render charts in light theme so labels/numbers are dark and visible in PDF
            setPdfExportMode(true)
            await new Promise((r) => setTimeout(r, 100))
            await new Promise((r) => requestAnimationFrame(r))
            await new Promise((r) => setTimeout(r, 700))
            const getChartData = (ref, title) => {
              try {
                const echartsRef = ref?.current
                const inst = typeof echartsRef?.getEchartsInstance === 'function' ? echartsRef.getEchartsInstance() : null
                return inst
                  ? { dataUrl: inst.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' }), title }
                  : null
              } catch { return null }
            }
            const chartItems = [getChartData(chartRefRevenue, 'Revenue Trend')].filter((c) => c?.dataUrl)
            const columns = ['Metric', 'Value']
            const rows = stats.map((s) => [s.label, s.value])
            await exportReportToPdf({
              title: 'Financial Overview (Accounting Dashboard)',
              subtitle: `Exported ${new Date().toLocaleString()}`,
              filename: 'accounting-dashboard.pdf',
              sections: [
                {
                  charts: chartItems,
                  tables: [{ columns, rows }],
                },
              ],
            })
            setPdfExportMode(false)
          }}
        >
          <FileDown size={18} /> Export to PDF
        </button>
      </div>

      {/* Stats grid: top-level KPI cards for the dashboard */}
      {dashboardLoading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, color: 'rgba(255,255,255,0.7)' }}>
          <Loader2 size={22} className="admin-btn-loading-spinner" /> Loading dashboard…
        </div>
      ) : (
        <div className="admin-stats-grid">
          {stats.map((stat, idx) => {
            const target = statRoutes[stat.label]
            return (
              <Card
                key={idx}
                className="admin-stat-card admin-stat-card--box"
                hover
                onClick={target ? () => navigate(target) : undefined}
                role={target ? 'button' : undefined}
                tabIndex={target ? 0 : undefined}
              >
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">{stat.label}</p>
                  <div className={`admin-stat-icon ${stat.colorClass}`}>
                    <stat.icon size={20} />
                  </div>
                </div>
                <div className="admin-stat-card-row admin-stat-card-row--bottom">
                  <h3 className="admin-stat-value">{stat.value}</h3>
                  <div className="admin-stat-change-row">
                    <span className={stat.trend === 'up' ? 'positive' : 'negative'}>{stat.change}</span>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Revenue chart + pending approvals side-by-side layout */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card
          className="admin-card admin-chart-card"
          hover
          onClick={() => navigate('/accounting/reports/sales')}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <h3>Revenue Trend ({sortFilter === 'daily' ? 'This Week' : 'This Year'})</h3>
            <span className="card-change positive">+18%</span>
          </div>
          <div style={{ pointerEvents: 'none' }}>
            <EChartsBar ref={chartRefRevenue} categories={revenueLabels} series={revenueBars} height={220} valueFormatter="₱%sk" theme={pdfExportMode ? 'light' : null} />
          </div>
          <div className="admin-chart-interpretation">
            <strong>Accounting insight:</strong> {revenueInterpretation}
          </div>
        </Card>

        <Card
          className="admin-card"
          hover
          onClick={() => navigate('/accounting/approvals/returns')}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <h3>Pending Approvals</h3>
            <span style={{ fontSize: '0.8rem', color: 'rgba(251,191,36,0.9)', fontWeight: 600 }}>{pendingApprovals.length} pending</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {pendingApprovals.length === 0 ? (
              <p style={{ padding: 16, color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>No pending approvals.</p>
            ) : (
              pendingApprovals.map((item) => (
                <div
                  key={item.id}
                  className="accounting-summary-item"
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (item.type === 'Purchase Order') {
                      navigate('/accounting/approvals/purchase-orders')
                    } else {
                      navigate('/accounting/approvals/returns')
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      e.stopPropagation()
                      if (item.type === 'Purchase Order') {
                        navigate('/accounting/approvals/purchase-orders')
                      } else {
                        navigate('/accounting/approvals/returns')
                      }
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.92)' }}>{item.id} — {item.type}</div>
                    <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.55)', marginTop: 2 }}>{item.from} · {item.time}</div>
                  </div>
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{item.amount}</span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Financial indicators + expense breakdown summary */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card
          className="admin-card"
          hover
          onClick={() => navigate('/accounting/tracking/income-breakdown')}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <h3>Quick Financial Indicators</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {financialIndicators.map((ind, i) => (
              <div key={i} className="accounting-indicator-row">
                <span className={`accounting-indicator-dot accounting-indicator-dot--${ind.status}`} />
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>{ind.label}:</span>
                <span className="accounting-indicator-text">{ind.text}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card
          className="admin-card"
          hover
          onClick={() => navigate('/accounting/tracking/expenses')}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <h3>Expense Summary (MTD)</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {expenseSummaryRows.length === 0 ? (
              <p style={{ padding: 16, color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>No expense data for this period.</p>
            ) : expenseSummaryRows.map((exp, i) => (
              <div key={i} style={{ padding: '10px 0', borderBottom: i < expenseSummaryRows.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.8)' }}>{exp.category}</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.95)' }}>{exp.amount}</span>
                </div>
                <div className="accounting-progress-bar">
                  <div className="accounting-progress-fill accounting-progress-fill--purple" style={{ width: `${exp.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}


// ====================================================================
// 2. APPROVALS — Returns
// ====================================================================

/* ----------------------------------------------------------
   COMPONENT: ReturnsApprovalModule
   PURPOSE: Workflow for reviewing, approving, or rejecting customer return/refund requests.
   ---------------------------------------------------------- */
export function ReturnsApprovalModule() {
  // Shared toolbar state (search, date range, status filter, pagination)
  const toolbar = useTableToolbar(['All', 'Pending', 'Approved', 'Rejected'])

  // Currently selected return record for the "View Details" modal
  const [viewItem, setViewItem] = useState(null)

  // Approve/Reject confirmation modal state (stores item + action type)
  const [actionModal, setActionModal] = useState(null) // { item, action: 'approve'|'reject' }

  // Optional note the accountant can add when approving/rejecting
  const [actionNote, setActionNote] = useState('')

  // Working dataset for returns — fetched from the real API
  const [returnsData, setReturnsData] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  // Short-lived toast message after actions (approve/reject)
  const [returnToast, setReturnToast] = useState(null)

  // Number of rows to show per page in the returns table
  const perPage = 10

  // Fetch refund/void requests from the backend
  const fetchReturns = () => {
    setLoading(true)
    setFetchError(null)
    accountingApi.getRefundVoidRequests()
      .then((list) => {
        const rows = (Array.isArray(list) ? list : []).map((r) => ({
          id: r.request_id ?? `RV-${r.refund_id}`,
          refund_id: r.refund_id,
          txnId: r.sale_id != null ? `TXN-${r.sale_id}` : '—',
          date: r.requested_at ? String(r.requested_at).slice(0, 10) : '—',
          cashier: r.cashier ?? '—',
          items: r.type ?? 'Refund',
          amount: r.amount != null ? `₱${Number(r.amount).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—',
          reason: r.reason ?? '',
          status: r.status ? r.status.charAt(0).toUpperCase() + r.status.slice(1) : 'Pending',
        }))
        setReturnsData(rows)
      })
      .catch((err) => setFetchError(err?.message || 'Failed to load return requests.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { fetchReturns() }, [])

  // Apply date, status, and text filters to the returns list
  const filtered = returnsData.filter((r) => {
    if (!toolbar.matchesDateRange(r.date)) return false
    if (toolbar.statusFilter !== 'All' && r.status !== toolbar.statusFilter) return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!r.id.toLowerCase().includes(s) && !r.cashier.toLowerCase().includes(s) && !(r.items || '').toLowerCase().includes(s) && !r.txnId.toLowerCase().includes(s)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  // Commit the chosen approve/reject decision via real API then refresh
  function handleAction() {
    if (!actionModal) return
    const { item, action } = actionModal
    const apiCall = action === 'approve'
      ? accountingApi.approveRefundVoid(item.refund_id)
      : accountingApi.rejectRefundVoid(item.refund_id)
    apiCall
      .then(() => {
        setReturnToast(`Return ${item.id} ${action === 'approve' ? 'approved' : 'rejected'}.`)
        setTimeout(() => setReturnToast(null), 4000)
        fetchReturns()
      })
      .catch((err) => {
        setReturnToast(`Error: ${err?.message || 'Action failed.'}`)
        setTimeout(() => setReturnToast(null), 5000)
      })
    setActionModal(null)
    setActionNote('')
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Return Approvals" subtitle="Review and validate refund or return transactions before financial posting." />
      <Card className="admin-table-card">
      {/* Toolbar section for searching/filtering return approvals */}
      <TableToolbar
        searchTerm={toolbar.searchTerm}
        onSearchChange={toolbar.setSearchTerm}
        searchPlaceholder="Search returns..."
        dateRange={toolbar.dateRange}
        onDateRangeChange={toolbar.setDateRange}
        filterOpen={toolbar.filterOpen}
        onFilterToggle={() => toolbar.setFilterOpen((o) => !o)}
        filterRef={toolbar.filterRef}
        filterOptions={toolbar.statusOptions}
        filterValue={toolbar.statusFilter}
        onFilterSelect={toolbar.setStatusFilter}
        onApplyFilter={toolbar.applyFilter}
        onResetAll={toolbar.resetAll}
        onExportPdf={async () => {
          const columns = ['Return ID', 'TXN ID', 'Date', 'Cashier', 'Type', 'Amount', 'Reason', 'Status']
          const rows = filtered.map((r) => [r.id, r.txnId, r.date, r.cashier, (r.items || '').slice(0, 40), r.amount, (r.reason || '').slice(0, 40), r.status])
          await exportTableToPdf({ title: 'Return Approvals', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} return(s)`, columns, rows, filename: 'accounting-returns-approval.pdf' })
        }}
      />
        {/* Table section listing individual return requests */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Return ID</th>
                <th>TXN ID</th>
                <th>Date</th>
                <th>Cashier</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}><Loader2 size={18} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : fetchError ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(239,68,68,0.8)' }}>{fetchError}</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No return requests found.</td></tr>
              ) : pageData.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.id}</td>
                  <td>{r.txnId}</td>
                  <td>{r.date}</td>
                  <td>{r.cashier}</td>
                  <td>{r.items || 'Refund'}</td>
                  <td style={{ fontWeight: 600 }}>{r.amount}</td>
                  <td><AccountingBadge status={r.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewItem(r)}><FileSearch size={18} /></button>
                      {r.status === 'Pending' && (
                        <>
                          <button type="button" className="admin-icon-btn admin-btn-approve" title="Approve" onClick={() => setActionModal({ item: r, action: 'approve' })}><CheckCircle2 size={18} /></button>
                          <button type="button" className="admin-icon-btn admin-btn-reject" title="Reject" onClick={() => setActionModal({ item: r, action: 'reject' })}><XCircle size={18} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination controls for return approvals table */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* View Modal */}
      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="admin-modal-header">
              <h3>Return Details — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Return ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Transaction ID</label><div className="admin-modal-field-value">{viewItem.txnId}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div><div className="admin-modal-field"><label>Cashier</label><div className="admin-modal-field-value">{viewItem.cashier}</div></div></div>
              <div className="admin-modal-field"><label>Items</label><div className="admin-modal-field-value">{viewItem.items || 'Refund'}</div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700, fontSize: '1.1rem' }}>{viewItem.amount}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
              <div className="admin-modal-field"><label>Reason</label><div className="admin-modal-field-value">{viewItem.reason}</div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Approve/Reject Modal */}
      {actionModal && (
        <div className="admin-modal-backdrop" onClick={() => { setActionModal(null); setActionNote(''); }}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>{actionModal.action === 'approve' ? 'Approve' : 'Reject'} Return — {actionModal.item.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => { setActionModal(null); setActionNote(''); }}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', marginBottom: 16 }}>
                {actionModal.action === 'approve'
                  ? `Confirm approval of refund ${actionModal.item.amount} for ${actionModal.item.items || 'Refund'}?`
                  : `Reject refund ${actionModal.item.amount} for ${actionModal.item.items || 'Refund'}? Please provide a reason.`}
              </p>
              <div className="admin-modal-field">
                <label>Note {actionModal.action === 'reject' ? '(required)' : '(optional)'}</label>
                <textarea className="admin-input" rows={3} value={actionNote} onChange={(e) => setActionNote(e.target.value)} placeholder={actionModal.action === 'reject' ? 'Reason for rejection...' : 'Optional note...'} style={{ resize: 'vertical', minHeight: 80 }} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { setActionModal(null); setActionNote(''); }}>Cancel</button>
              <button type="button" className={`admin-btn ${actionModal.action === 'approve' ? 'admin-btn-primary' : 'admin-btn-danger'}`} onClick={handleAction} disabled={actionModal.action === 'reject' && !actionNote.trim()}>
                {actionModal.action === 'approve' ? <><Check size={16} /> Approve</> : <><X size={16} /> Reject</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification for success feedback after actions */}
      {returnToast && (
        <div className="admin-toast">
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {returnToast}</div>
        </div>
      )}
    </div>
  )
}


// ====================================================================
// 2. APPROVALS — Purchase Orders
// ====================================================================

/* ----------------------------------------------------------
   COMPONENT: PurchaseOrderApprovalModule
   PURPOSE: Validate and approve purchase orders after stock receipt and invoice checking.
   ---------------------------------------------------------- */
export function PurchaseOrderApprovalModule() {
  // Shared toolbar state for PO approvals
  const toolbar = useTableToolbar(['All', 'Pending', 'Received', 'Cancelled'])

  // Selected PO for read-only detail view
  const [viewItem, setViewItem] = useState(null)

  // Approve/Reject modal state and any note entered by the user
  const [actionModal, setActionModal] = useState(null)
  const [actionNote, setActionNote] = useState('')

  // PO data fetched from the real API
  const [poData, setPoData] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  // Toast used to acknowledge PO receive/cancel
  const [poToast, setPoToast] = useState(null)

  // Rows per page for the PO table
  const perPage = 10

  // Fetch POs from the backend
  const fetchPOs = () => {
    setLoading(true)
    setFetchError(null)
    accountingApi.getPurchaseOrders()
      .then((list) => {
        const rows = (Array.isArray(list) ? list : []).map((po) => ({
          id: po.purchase_order_id,
          _rawId: String(po.purchase_order_id).replace(/^PO-/, ''),
          supplier: po.supplier_name ?? '—',
          date: po.created_at ? String(po.created_at).slice(0, 10) : '—',
          items: po.items_count ?? 0,
          total: po.total_amount != null ? `₱${Number(po.total_amount).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—',
          receivedQty: po.received_at ? 'Received' : '—',
          paymentDue: po.payment_due_date ? String(po.payment_due_date).slice(0, 10) : '—',
          status: po.status ?? 'Pending',
        }))
        setPoData(rows)
      })
      .catch((err) => setFetchError(err?.message || 'Failed to load purchase orders.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { fetchPOs() }, [])

  // Apply date, status, and search filters to the PO dataset
  const filtered = poData.filter((po) => {
    if (!toolbar.matchesDateRange(po.date)) return false
    if (toolbar.statusFilter !== 'All' && po.status !== toolbar.statusFilter) return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!po.id.toLowerCase().includes(s) && !po.supplier.toLowerCase().includes(s)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Purchase Order Approvals" subtitle="Verify received purchase orders, quantities, totals, and supplier billing accuracy." />
      <Card className="admin-table-card">
      {/* Toolbar section for searching/filtering purchase orders */}
      <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search purchase orders..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['PO ID', 'Supplier', 'Date', 'Items', 'Received', 'Total', 'Payment Due', 'Status']; const rows = filtered.map((po) => [po.id, po.supplier, po.date, String(po.items), po.receivedQty, po.total, po.paymentDue, po.status]); await exportTableToPdf({ title: 'Purchase Order Approvals', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} PO(s)`, columns, rows, filename: 'accounting-po-approvals.pdf' }); }} />

        {/* Purchase order table listing each PO and its status */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>PO ID</th>
                <th>Supplier</th>
                <th>Date</th>
                <th>Items</th>
                <th>Received</th>
                <th>Total</th>
                <th>Payment Due</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}><Loader2 size={18} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : fetchError ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(239,68,68,0.8)' }}>{fetchError}</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No purchase orders found.</td></tr>
              ) : pageData.map((po) => (
                <tr key={po.id}>
                  <td style={{ fontWeight: 600 }}>{po.id}</td>
                  <td>{po.supplier}</td>
                  <td>{po.date}</td>
                  <td>{po.items}</td>
                  <td>{po.receivedQty}</td>
                  <td style={{ fontWeight: 600 }}>{po.total}</td>
                  <td>{po.paymentDue}</td>
                  <td><AccountingBadge status={po.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewItem(po)}><FileSearch size={18} /></button>
                      {po.status === 'Pending' && (
                        <>
                          <button type="button" className="admin-icon-btn admin-btn-approve" title="Receive / Approve" onClick={() => setActionModal({ item: po, action: 'approve' })}><CheckCircle2 size={18} /></button>
                          <button type="button" className="admin-icon-btn admin-btn-reject" title="Cancel" onClick={() => setActionModal({ item: po, action: 'reject' })}><XCircle size={18} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination controls for purchase orders table */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* Modal: detailed view of a specific purchase order */}
      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="admin-modal-header">
              <h3>Purchase Order — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>PO ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Supplier</label><div className="admin-modal-field-value">{viewItem.supplier}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div><div className="admin-modal-field"><label>Payment Due</label><div className="admin-modal-field-value">{viewItem.paymentDue}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Total Items</label><div className="admin-modal-field-value">{viewItem.items}</div></div><div className="admin-modal-field"><label>Received</label><div className="admin-modal-field-value">{viewItem.receivedQty}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Total Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700, fontSize: '1.1rem' }}>{viewItem.total}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: approve / reject a specific purchase order */}
      {actionModal && (
        <div className="admin-modal-backdrop" onClick={() => { setActionModal(null); setActionNote(''); }}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>{actionModal.action === 'approve' ? 'Receive / Approve' : 'Cancel'} PO — {actionModal.item.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => { setActionModal(null); setActionNote(''); }}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', marginBottom: 16 }}>
                {actionModal.action === 'approve'
                  ? `Confirm receipt of PO ${actionModal.item.id} for ${actionModal.item.total} from ${actionModal.item.supplier}?`
                  : `Cancel PO ${actionModal.item.id}? Provide a reason below.`}
              </p>
              <div className="admin-modal-field">
                <label>Note {actionModal.action === 'reject' ? '(required)' : '(optional)'}</label>
                <textarea className="admin-input" rows={3} value={actionNote} onChange={(e) => setActionNote(e.target.value)} placeholder={actionModal.action === 'reject' ? 'Reason for cancellation...' : 'Optional note...'} style={{ resize: 'vertical', minHeight: 80 }} />
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { setActionModal(null); setActionNote(''); }}>Cancel</button>
              <button type="button" className={`admin-btn ${actionModal.action === 'approve' ? 'admin-btn-primary' : 'admin-btn-danger'}`} onClick={() => {
                const { item, action } = actionModal
                const apiCall = action === 'approve'
                  ? accountingApi.receivePurchaseOrder(item._rawId)
                  : accountingApi.cancelPurchaseOrder(item._rawId)
                apiCall
                  .then(() => {
                    setPoToast(`PO ${item.id} ${action === 'approve' ? 'received' : 'cancelled'}.`)
                    setTimeout(() => setPoToast(null), 4000)
                    fetchPOs()
                  })
                  .catch((err) => {
                    setPoToast(`Error: ${err?.message || 'Action failed.'}`)
                    setTimeout(() => setPoToast(null), 5000)
                  })
                setActionModal(null); setActionNote('');
              }} disabled={actionModal.action === 'reject' && !actionNote.trim()}>
                {actionModal.action === 'approve' ? <><Check size={16} /> Receive</> : <><X size={16} /> Cancel PO</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification confirming PO actions */}
      {poToast && (
        <div className="admin-toast">
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {poToast}</div>
        </div>
      )}
    </div>
  )
}


// ====================================================================
// 3. FINANCIAL TRACKING — Daily Sales Verification
// ====================================================================

function fmtMoney(n) {
  const v = Number(n) || 0
  return `₱${Math.abs(v).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/* ----------------------------------------------------------
   COMPONENT: DailySalesVerificationModule
   PURPOSE: Compare POS-recorded sales vs physical cash count and resolve discrepancies.
   ---------------------------------------------------------- */
export function DailySalesVerificationModule() {
  // Toolbar for date/status filtering and pagination
  const toolbar = useTableToolbar(['All', 'Matched', 'Discrepancy', 'Pending', 'Verified'])

  // Currently opened record in the verification modal
  const [verifyModal, setVerifyModal] = useState(null)

  // Dataset for daily sales verification records — fetched from real API
  const [salesData, setSalesData] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  // Second-step confirmation before marking a discrepancy as verified
  const [verifyConfirm, setVerifyConfirm] = useState(null)

  // Toast message indicating successful verification
  const [verifyToast, setVerifyToast] = useState(null)

  // Number of records shown per page in the verification table
  const perPage = 10

  // Fetch daily sales verification data from the backend
  const fetchData = () => {
    setLoading(true)
    setFetchError(null)
    accountingApi.getDailySalesVerification()
      .then((list) => {
        const rows = (Array.isArray(list) ? list : []).map((s) => ({
          date: s.date ? String(s.date).slice(0, 10) : '—',
          posTotal: fmtMoney(s.pos_total ?? s.posTotal ?? 0),
          cashCount: fmtMoney(s.cash_count ?? s.cashCount ?? 0),
          variance: (Number(s.variance) || 0) < 0 ? `-₱${Math.abs(Number(s.variance)).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : fmtMoney(s.variance ?? 0),
          _varianceNum: Number(s.variance) || 0,
          status: s.status ?? 'Pending',
          verifiedBy: s.verified_by ?? s.verifiedBy ?? '',
          transactions: s.transactions ?? 0,
        }))
        setSalesData(rows)
      })
      .catch((err) => setFetchError(err?.message || 'Failed to load sales data.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { fetchData() }, [])

  // Derived filtered + paginated data set based on toolbar state
  const filtered = salesData.filter((s) => {
    if (!toolbar.matchesDateRange(s.date)) return false
    if (toolbar.statusFilter !== 'All' && s.status !== toolbar.statusFilter) return false
    if (toolbar.searchTerm) {
      const t = toolbar.searchTerm.toLowerCase()
      if (!s.date.includes(t) && !(s.verifiedBy || '').toLowerCase().includes(t)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Daily Sales Verification" subtitle="Confirm cashier-recorded sales against system totals and detect discrepancies." />
      <Card className="admin-table-card">
      {/* Toolbar for searching and filtering daily sales records */}
      <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search by date..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['Date', 'POS Total', 'Cash Count', 'Variance', 'Status', 'Verified By']; const rows = filtered.map((s) => [s.date, s.posTotal, s.cashCount, s.variance, s.status, s.verifiedBy]); await exportTableToPdf({ title: 'Daily Sales Verification', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} record(s)`, columns, rows, filename: 'accounting-daily-sales-verification.pdf' }); }} />

        {/* Verification table: one row per sales date */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>POS Total</th>
                <th>Cash Count</th>
                <th>Variance</th>
                <th>Status</th>
                <th>Verified By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}><Loader2 size={18} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : fetchError ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'rgba(239,68,68,0.8)' }}>{fetchError}</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No sales records found.</td></tr>
              ) : pageData.map((s) => (
                <tr key={s.date}>
                  <td style={{ fontWeight: 600 }}>{s.date}</td>
                  <td>{s.posTotal}</td>
                  <td>{s.cashCount}</td>
                  <td style={{ fontWeight: 600, color: s._varianceNum === 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>{s.variance}</td>
                  <td><AccountingBadge status={s.status} /></td>
                  <td>{s.verifiedBy || 'Pending'}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setVerifyModal(s)}><FileSearch size={18} /></button>
                      {s.status === 'Discrepancy' && (
                        <button type="button" className="admin-icon-btn admin-btn-approve" title="Verify & Resolve" onClick={() => setVerifyModal(s)}><CheckCircle2 size={18} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination controls for sales verification table */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* Modal: verify or inspect details for a particular sales date */}
      {verifyModal && (
        <div className="admin-modal-backdrop" onClick={() => setVerifyModal(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Sales Verification — {verifyModal.date}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setVerifyModal(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>POS Total</label><div className="admin-modal-field-value">{verifyModal.posTotal}</div></div><div className="admin-modal-field"><label>Physical Cash Count</label><div className="admin-modal-field-value">{verifyModal.cashCount}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Variance</label><div className="admin-modal-field-value" style={{ color: verifyModal._varianceNum === 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)', fontWeight: 700 }}>{verifyModal.variance}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={verifyModal.status} /></div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Verified By</label><div className="admin-modal-field-value">{verifyModal.verifiedBy || 'Pending'}</div></div></div>
              {verifyModal.status === 'Discrepancy' && (
                <div className="admin-modal-field">
                  <label>Resolution Note</label>
                  <textarea className="admin-input" rows={3} placeholder="Explain the discrepancy and resolution..." style={{ resize: 'vertical', minHeight: 80 }} />
                </div>
              )}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setVerifyModal(null)}>Close</button>
              {verifyModal.status === 'Discrepancy' && (
                <button type="button" className="admin-btn admin-btn-primary" onClick={() => setVerifyConfirm(verifyModal)}><CheckCircle2 size={16} /> Mark as Verified</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Second‑step confirmation before marking a discrepancy as fully verified */}
      {verifyConfirm && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setVerifyConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Confirm Verification</h3>
              <button type="button" className="admin-modal-close" onClick={() => setVerifyConfirm(null)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to mark the sales record for <strong>{verifyConfirm.date}</strong> (variance: <strong>{verifyConfirm.variance}</strong>) as verified?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setVerifyConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => {
                accountingApi.verifyDailySales(verifyConfirm.date)
                  .then(() => {
                    setVerifyToast('Sales record marked as verified.')
                    setTimeout(() => setVerifyToast(null), 4000)
                    fetchData()
                  })
                  .catch((err) => {
                    setVerifyToast(`Error: ${err?.message || 'Verification failed.'}`)
                    setTimeout(() => setVerifyToast(null), 5000)
                  })
                setVerifyConfirm(null)
                setVerifyModal(null)
              }}><CheckCircle2 size={16} /> Confirm</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification for successful verification updates */}
      {verifyToast && (
        <div className="admin-toast">
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {verifyToast}</div>
        </div>
      )}
    </div>
  )
}


// ====================================================================
// 3. FINANCIAL TRACKING — Expenses
// ====================================================================

/* ----------------------------------------------------------
   COMPONENT: ExpensesModule
   PURPOSE: Track, view, and quickly add operational expenses from within accounting.
   ---------------------------------------------------------- */
export function ExpensesModule() {
  // Toolbar state for expense filtering (status, date range, search)
  const toolbar = useTableToolbar(['All', 'Paid', 'Unpaid'])

  // Controls visibility of the "Add New Expense" modal
  const [addModal, setAddModal] = useState(false)

  // Selected expense shown in the details (view) modal
  const [viewItem, setViewItem] = useState(null)

  // Expense being edited — opens edit modal with form
  const [editItem, setEditItem] = useState(null)

  // Expense data fetched from real API
  const [expenseData, setExpenseData] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  // Number of expense rows per page
  const perPage = 10

  // Local state that holds form values for the add-expense modal
  const [newExpense, setNewExpense] = useState({ category: '', description: '', amount: '', paymentMethod: 'Cash', receipt: 'No' })

  // Fetch expense records from backend
  const fetchExpenses = () => {
    setLoading(true); setFetchError(null)
    accountingApi.getExpenses()
      .then((list) => {
        const rows = (Array.isArray(list) ? list : []).map((e) => ({
          id: e.id,
          date: e.date ? String(e.date).slice(0, 10) : '—',
          category: e.category || '—',
          description: e.description || '',
          amount: `₱${Number(e.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          amountNum: Number(e.amount || 0),
          paymentMethod: e.payment_method || e.paymentMethod || '—',
          status: e.status || 'Unpaid',
          receipt: e.receipt || 'No',
        }))
        setExpenseData(rows)
      })
      .catch((err) => setFetchError(err?.message || 'Failed to load expenses.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { fetchExpenses() }, [])

  // Filter the expense list by date, status, and search term
  const filtered = expenseData.filter((e) => {
    if (!toolbar.matchesDateRange(e.date)) return false
    if (toolbar.statusFilter !== 'All' && e.status !== toolbar.statusFilter) return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!e.id.toLowerCase().includes(s) && !e.category.toLowerCase().includes(s) && !e.description.toLowerCase().includes(s)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Expense Tracking"
        subtitle="Record, categorize, and monitor all operational expenses."
        actions={<button type="button" className="admin-btn admin-btn-primary" onClick={() => setAddModal(true)}><Plus size={18} /> Add Expense</button>}
      />
      <Card className="admin-table-card">
      <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search expenses..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['ID', 'Date', 'Category', 'Description', 'Amount', 'Payment', 'Receipt', 'Status']; const rows = filtered.map((e) => [e.id, e.date, e.category, (e.description || '').slice(0, 50), e.amount, e.paymentMethod, e.receipt, e.status]); await exportTableToPdf({ title: 'Expense Tracking', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} expense(s)`, columns, rows, filename: 'accounting-expenses.pdf' }); }} />

        {/* Table section listing individual expense records */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Receipt</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}><Loader2 size={18} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : fetchError ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(239,68,68,0.8)' }}>{fetchError}</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No expenses found.</td></tr>
              ) : pageData.map((e) => (
                <tr key={e.id}>
                  <td style={{ fontWeight: 600 }}>{e.id}</td>
                  <td>{e.date}</td>
                  <td>{e.category}</td>
                  <td>{e.description}</td>
                  <td style={{ fontWeight: 600 }}>{e.amount}</td>
                  <td>{e.paymentMethod}</td>
                  <td>{e.receipt}</td>
                  <td><AccountingBadge status={e.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewItem(e)}><FileSearch size={18} /></button>
                      <button type="button" className="admin-icon-btn admin-btn-edit" title="Edit" onClick={() => setEditItem({ ...e })} aria-label="Edit expense"><Edit3 size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination controls for expenses table */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* Add Expense Modal */}
      {addModal && (
        <div className="admin-modal-backdrop" onClick={() => setAddModal(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="admin-modal-header">
              <h3>Add New Expense</h3>
              <button type="button" className="admin-modal-close" onClick={() => setAddModal(false)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Category</label><select className="admin-input" value={newExpense.category} onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}>
                  <option value="">Select category</option>
                  <option>Utilities</option><option>Supplies</option><option>Salaries</option><option>Logistics</option><option>Maintenance</option><option>Rent</option><option>Miscellaneous</option>
                </select></div>
                <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={newExpense.amount} onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })} /></div>
              </div>
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="Brief description..." value={newExpense.description} onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })} /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Payment Method</label><select className="admin-input" value={newExpense.paymentMethod} onChange={(e) => setNewExpense({ ...newExpense, paymentMethod: e.target.value })}>
                  <option>Cash</option><option>Bank Transfer</option><option>Petty Cash</option><option>Check</option>
                </select></div>
                <div className="admin-modal-field"><label>Receipt Attached</label><select className="admin-input" value={newExpense.receipt} onChange={(e) => setNewExpense({ ...newExpense, receipt: e.target.value })}>
                  <option>Yes</option><option>No</option>
                </select></div>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAddModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => {
                if (!newExpense.category || !newExpense.amount) return
                accountingApi.createExpense({
                  category: newExpense.category,
                  description: newExpense.description,
                  amount: parseFloat(String(newExpense.amount).replace(/[₱,\s]/g, '')) || 0,
                  paymentMethod: newExpense.paymentMethod,
                  receipt: newExpense.receipt,
                  status: 'Unpaid',
                })
                  .then(() => { fetchExpenses(); setAddModal(false); setNewExpense({ category: '', description: '', amount: '', paymentMethod: 'Cash', receipt: 'No' }) })
                  .catch((err) => alert(err?.message || 'Failed to save expense.'))
              }}><Save size={16} /> Save Expense</button>
            </div>
          </div>
        </div>
      )}

      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Expense Details — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Category</label><div className="admin-modal-field-value">{viewItem.category}</div></div><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700 }}>{viewItem.amount}</div></div></div>
              <div className="admin-modal-field"><label>Description</label><div className="admin-modal-field-value">{viewItem.description}</div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Payment Method</label><div className="admin-modal-field-value">{viewItem.paymentMethod}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Expense Modal — same fields as Add but prefilled; Save updates list */}
      {editItem && (
        <div className="admin-modal-backdrop" onClick={() => setEditItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="admin-modal-header">
              <h3>Edit Expense — {editItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setEditItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>ID</label><div className="admin-modal-field-value">{editItem.id}</div></div>
                <div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{editItem.date}</div></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Category</label>
                  <select className="admin-input" value={editItem.category} onChange={(e) => setEditItem({ ...editItem, category: e.target.value })}>
                    <option>Utilities</option><option>Supplies</option><option>Salaries</option><option>Logistics</option><option>Maintenance</option><option>Rent</option><option>Miscellaneous</option>
                  </select>
                </div>
                <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={editItem.amount} onChange={(e) => setEditItem({ ...editItem, amount: e.target.value })} /></div>
              </div>
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="Brief description..." value={editItem.description} onChange={(e) => setEditItem({ ...editItem, description: e.target.value })} /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Payment Method</label>
                  <select className="admin-input" value={editItem.paymentMethod} onChange={(e) => setEditItem({ ...editItem, paymentMethod: e.target.value })}>
                    <option>Cash</option><option>Bank Transfer</option><option>Petty Cash</option><option>Check</option>
                  </select>
                </div>
                <div className="admin-modal-field"><label>Receipt Attached</label>
                  <select className="admin-input" value={editItem.receipt} onChange={(e) => setEditItem({ ...editItem, receipt: e.target.value })}>
                    <option>Yes</option><option>No</option>
                  </select>
                </div>
              </div>
              <div className="admin-modal-field"><label>Status</label>
                <select className="admin-input" value={editItem.status} onChange={(e) => setEditItem({ ...editItem, status: e.target.value })}>
                  <option>Paid</option><option>Unpaid</option>
                </select>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setEditItem(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => {
                accountingApi.updateExpense(editItem.id, {
                  category: editItem.category,
                  description: editItem.description,
                  amount: (editItem.amountNum ?? parseFloat(String(editItem.amount || '0').replace(/[₱,\s]/g, ''))) || 0,
                  paymentMethod: editItem.paymentMethod,
                  receipt: editItem.receipt,
                  status: editItem.status,
                })
                  .then(() => { fetchExpenses(); setEditItem(null) })
                  .catch((err) => alert(err?.message || 'Failed to update expense.'))
              }}><Save size={16} /> Save Expense</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


// ====================================================================
// 3. FINANCIAL TRACKING — Supplier Payments
// ====================================================================


/* ----------------------------------------------------------
   COMPONENT: SupplierPaymentsModule
   PURPOSE: Monitor and confirm payments made to suppliers for fulfilled purchase orders.
   ---------------------------------------------------------- */
export function SupplierPaymentsModule() {
  // Toolbar configuration for filtering supplier payments by status, date, and search term
  const toolbar = useTableToolbar(['All', 'Paid', 'Unpaid', 'Overdue'])

  // Currently viewed payment entry in the details modal
  const [viewItem, setViewItem] = useState(null)

  // Modal state for entering payment reference details before marking as paid
  const [payModal, setPayModal] = useState(null)

  // Secondary confirmation dialog shown before committing a "mark as paid" change
  const [payConfirm, setPayConfirm] = useState(null)

  // Supplier payment data fetched from real API
  const [paymentData, setPaymentData] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  // Toast feedback after successfully marking a payment as paid
  const [payToast, setPayToast] = useState(null)

  // Fetch supplier payments from backend
  const fetchPayments = () => {
    setLoading(true); setFetchError(null)
    accountingApi.getSupplierPayments()
      .then((list) => setPaymentData(Array.isArray(list) ? list : []))
      .catch((err) => setFetchError(err?.message || 'Failed to load payments.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { fetchPayments() }, [])

  // Number of payment rows shown per page
  const perPage = 10

  // Apply toolbar-driven filters (date, status, search); sort so Unpaid/Overdue are on top, Paid below
  const statusOrder = { Overdue: 0, Unpaid: 1, Paid: 2 }
  const filtered = paymentData
    .filter((sp) => {
      if (!toolbar.matchesDateRange(sp.date)) return false
      if (toolbar.statusFilter !== 'All' && sp.status !== toolbar.statusFilter) return false
      if (toolbar.searchTerm) {
        const s = toolbar.searchTerm.toLowerCase()
        if (!(sp.id || '').toLowerCase().includes(s) && !(sp.supplier || '').toLowerCase().includes(s) && !(sp.poRef || '').toLowerCase().includes(s)) return false
      }
      return true
    })
    .sort((a, b) => (statusOrder[a.status] ?? 2) - (statusOrder[b.status] ?? 2))
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Supplier Payments" subtitle="Track all payments to suppliers for delivered goods. Ensure liabilities are settled." />
      <Card className="admin-table-card">
      {/* Toolbar section for searching and filtering supplier payment records */}
      <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search payments..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['Payment ID', 'Supplier', 'PO Ref', 'Date', 'Amount', 'Method', 'Due Date', 'Status']; const rows = filtered.map((sp) => [sp.id, sp.supplier, sp.poRef, sp.date, sp.amount, sp.method, sp.dueDate, sp.status]); await exportTableToPdf({ title: 'Supplier Payments', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} payment(s)`, columns, rows, filename: 'accounting-supplier-payments.pdf' }); }} />

        {/* Table section listing supplier payments and outstanding liabilities */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Supplier</th>
                <th>PO Ref</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}><Loader2 size={18} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : fetchError ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(239,68,68,0.8)' }}>{fetchError}</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No supplier payments found.</td></tr>
              ) : pageData.map((sp) => (
                <tr key={sp.id}>
                  <td style={{ fontWeight: 600 }}>{sp.id}</td>
                  <td>{sp.supplier}</td>
                  <td>{sp.poRef}</td>
                  <td>{sp.date}</td>
                  <td style={{ fontWeight: 600 }}>{sp.amount}</td>
                  <td>{sp.method}</td>
                  <td style={{ color: sp.status === 'Overdue' ? 'rgba(239,68,68,0.95)' : undefined }}>{sp.dueDate}</td>
                  <td><AccountingBadge status={sp.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewItem(sp)}><FileSearch size={18} /></button>
                      <button type="button" className="admin-icon-btn admin-btn-approve" title={sp.status === 'Paid' ? 'Already paid' : 'Mark as Paid'} onClick={() => setPayModal(sp)} disabled={sp.status === 'Paid'}><CheckCircle2 size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination controls for supplier payments table */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* Modal: view full details of a selected supplier payment */}
      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Payment Details — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Payment ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Supplier</label><div className="admin-modal-field-value">{viewItem.supplier}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>PO Reference</label><div className="admin-modal-field-value">{viewItem.poRef}</div></div><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700 }}>{viewItem.amount}</div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Method</label><div className="admin-modal-field-value">{viewItem.method}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date}</div></div><div className="admin-modal-field"><label>Due Date</label><div className="admin-modal-field-value">{viewItem.dueDate}</div></div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: capture optional payment reference before confirming as paid */}
      {payModal && (
        <div className="admin-modal-backdrop" onClick={() => setPayModal(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>Confirm Payment — {payModal.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPayModal(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', marginBottom: 16 }}>Mark payment of <strong>{payModal.amount}</strong> to <strong>{payModal.supplier}</strong> as paid?</p>
              <div className="admin-modal-field"><label>Payment Reference / Note</label><input className="admin-input" type="text" placeholder="e.g., Bank ref #12345" /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPayModal(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setPayConfirm(payModal)}><DollarSign size={16} /> Mark as Paid</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation overlay shown before permanently marking a payment as paid */}
      {payConfirm && (
        <div className="admin-modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setPayConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Confirm Payment</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPayConfirm(null)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to mark payment <strong>{payConfirm.id}</strong> ({payConfirm.amount}) to <strong>{payConfirm.supplier}</strong> as paid?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPayConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => {
                accountingApi.markSupplierPaymentPaid(payConfirm.id)
                  .then(() => {
                    setPayToast(`Payment ${payConfirm.id} marked as paid.`)
                    setTimeout(() => setPayToast(null), 4000)
                    fetchPayments()
                  })
                  .catch((err) => {
                    setPayToast(`Error: ${err?.message || 'Failed to mark as paid.'}`)
                    setTimeout(() => setPayToast(null), 5000)
                  })
                setPayConfirm(null)
                setPayModal(null)
              }}><DollarSign size={16} /> Confirm</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification summarizing the most recent payment action */}
      {payToast && (
        <div className="admin-toast">
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {payToast}</div>
        </div>
      )}
    </div>
  )
}


// ====================================================================
// 3. FINANCIAL TRACKING — Income Breakdown
// ====================================================================
/* ----------------------------------------------------------
   COMPONENT: IncomeBreakdownModule
   PURPOSE: Visualize revenue distribution by category and period to analyze contribution and growth.
   ---------------------------------------------------------- */
export function IncomeBreakdownModule() {
  // Toolbar used only for period/date context (no table here, but consistent UX with other modules)
  const toolbar = useTableToolbar(['All'], ['daily', 'weekly', 'monthly', 'annual'], 'monthly')

  // Static category-level revenue metrics and trends for the current period
  const categories = [
    { name: 'Prescription Medicines', revenue: '₱98,400', pct: 38, trend: '+12%', trendDir: 'up' },
    { name: 'OTC Medicines', revenue: '₱62,150', pct: 24, trend: '+8%', trendDir: 'up' },
    { name: 'Health Supplements', revenue: '₱41,800', pct: 16, trend: '+15%', trendDir: 'up' },
    { name: 'Personal Care', revenue: '₱28,600', pct: 11, trend: '-3%', trendDir: 'down' },
    { name: 'Medical Supplies', revenue: '₱18,200', pct: 7, trend: '+5%', trendDir: 'up' },
    { name: 'Miscellaneous', revenue: '₱9,370', pct: 4, trend: '+2%', trendDir: 'up' },
  ]

  // Placeholder palette list (can be used for dynamic color assignments if needed)
  const barColors = ['--emerald', '--purple', '--blue', '--amber', '--pink', '--red']

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Income Breakdown" subtitle="Revenue separated by category, product group, or source — analyze profitability and contribution." />
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        {/* Toolbar shell for date range / period filters related to the income breakdown visuals */}
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search categories..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const columns = ['Category', 'Revenue', '%', 'Trend']; const rows = categories.map((c) => [c.name, c.revenue, `${c.pct}%`, c.trend]); await exportTableToPdf({ title: 'Income Breakdown', subtitle: `Exported ${new Date().toLocaleString()} • ${toolbar.period}`, columns, rows, filename: 'accounting-income-breakdown.pdf' }); }} />
      </Card>

      {/* Two-column layout: textual breakdown on the left, chart representation on the right */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header">
            <h3>Revenue by Category</h3>
            <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)' }}>Total: ₱258,520</span>
          </div>
          {categories.map((cat, i) => (
            <div key={cat.name} style={{ padding: '12px 0', borderBottom: i < categories.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>{cat.name}</span>
                  <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', marginLeft: 8 }}>{cat.pct}%</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{cat.revenue}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: cat.trendDir === 'up' ? 'rgba(34,197,94,0.9)' : 'rgba(239,68,68,0.9)' }}>{cat.trend}</span>
                </div>
              </div>
              <div className="accounting-progress-bar">
                <div className={`accounting-progress-fill accounting-progress-fill${i % 2 === 0 ? '--green' : '--purple'}`} style={{ width: `${cat.pct}%` }} />
              </div>
            </div>
          ))}
        </Card>

        <Card className="admin-card" hover>
          <div className="card-header">
            <h3>Revenue Composition</h3>
          </div>
          <EChartsBar categories={categories.map((c) => c.name)} series={categories.map((c) => c.pct)} height={260} valueFormatter="%s%" />
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)' }}>Gross Revenue</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>₱258,520</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)' }}>Growth vs Last Period</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>+10.4%</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}


// ====================================================================
// 4. CASH FLOW — Cash In/Out Audit
// ====================================================================


/* ----------------------------------------------------------
   COMPONENT: CashInOutAuditModule
   PURPOSE: Register and audit manual cash movements (cash in/out) that affect store cash balances.
   ---------------------------------------------------------- */
export function CashInOutAuditModule() {
  // Toolbar with custom status values to distinguish Cash In/Out versus Pending/Approved states
  const toolbar = useTableToolbar(['All', 'Cash In', 'Cash Out', 'Pending', 'Approved'])

  // Selected cash movement entry for the details modal
  const [viewItem, setViewItem] = useState(null)

  // Controls visibility of the "Log Cash Movement" form modal
  const [addModal, setAddModal] = useState(false)

  // Cash audit data fetched from real API
  const [cashData, setCashData] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  // Confirmation dialog state for approving a pending cash entry
  const [approveConfirm, setApproveConfirm] = useState(null)

  // Toast message describing the last approval action
  const [cashToast, setCashToast] = useState(null)

  // Form state for the "Log Cash Movement" modal
  const [newEntry, setNewEntry] = useState({ type: 'Cash In', amount: '', description: '', justification: '' })

  // Fetch cash flow audit entries from backend
  const fetchCashData = () => {
    setLoading(true); setFetchError(null)
    accountingApi.getCashFlowAudit()
      .then((list) => setCashData(Array.isArray(list) ? list : []))
      .catch((err) => setFetchError(err?.message || 'Failed to load cash audit entries.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { fetchCashData() }, [])

  // Rows per page in the cash audit table
  const perPage = 10

  // Apply advanced filtering logic (status conditions differ per filter option)
  const filtered = cashData.filter((c) => {
    if (!toolbar.matchesDateRange(c.date)) return false
    if (toolbar.statusFilter === 'Cash In' && c.type !== 'Cash In') return false
    if (toolbar.statusFilter === 'Cash Out' && c.type !== 'Cash Out') return false
    if (toolbar.statusFilter === 'Pending' && c.status !== 'Pending') return false
    if (toolbar.statusFilter === 'Approved' && c.status !== 'Approved') return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!c.id.toLowerCase().includes(s) && !c.description.toLowerCase().includes(s) && !c.authorizedBy.toLowerCase().includes(s)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Cash In/Out Audit"
        subtitle="Log and audit all manual cash additions or deductions. Every movement requires justification."
        actions={<button type="button" className="admin-btn admin-btn-primary" onClick={() => setAddModal(true)}><Plus size={18} /> Log Entry</button>}
      />
      <Card className="admin-table-card">
      <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search cash movements..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['ID', 'Date', 'Time', 'Type', 'Description', 'Amount', 'Authorized By', 'Status']; const rows = filtered.map((c) => [c.id, c.date, c.time, c.type, (c.description || '').slice(0, 40), c.amount, c.authorizedBy, c.status]); await exportTableToPdf({ title: 'Cash In/Out Audit', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} entry(ies)`, columns, rows, filename: 'accounting-cash-audit.pdf' }); }} />

        {/* Table listing each cash in/out entry with status and justification */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Date</th>
                <th>Time</th>
                <th>Type</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Authorized By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}><Loader2 size={18} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : fetchError ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(239,68,68,0.8)' }}>{fetchError}</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No cash movements found.</td></tr>
              ) : pageData.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 600 }}>{c.id}</td>
                  <td>{c.date}</td>
                  <td>{c.time}</td>
                  <td><AccountingBadge status={c.type} /></td>
                  <td>{c.description}</td>
                  <td style={{ fontWeight: 600 }}>{c.amount}</td>
                  <td>{c.authorizedBy}</td>
                  <td><AccountingBadge status={c.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewItem(c)}><FileSearch size={18} /></button>
                      {c.status === 'Pending' && (
                        <button type="button" className="admin-icon-btn admin-btn-approve" title="Approve" onClick={() => setApproveConfirm(c)}><CheckCircle2 size={18} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination controls for cash in/out audit table */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* Modal: approve a pending cash entry before it affects balances */}
      {approveConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setApproveConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Approve Cash Entry</h3>
              <button type="button" className="admin-modal-close" onClick={() => setApproveConfirm(null)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to approve cash entry <strong>{approveConfirm.id}</strong> ({approveConfirm.type} — {approveConfirm.amount})?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setApproveConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => {
                accountingApi.approveCashFlowAuditEntry(approveConfirm.id)
                  .then(() => {
                    setCashToast(`Cash entry ${approveConfirm.id} approved.`)
                    setTimeout(() => setCashToast(null), 4000)
                    fetchCashData()
                  })
                  .catch((err) => {
                    setCashToast(`Error: ${err?.message || 'Approval failed.'}`)
                    setTimeout(() => setCashToast(null), 5000)
                  })
                setApproveConfirm(null)
              }}><CheckCircle2 size={16} /> Approve</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: minimal form for logging a new cash movement record */}
      {addModal && (
        <div className="admin-modal-backdrop" onClick={() => setAddModal(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Log Cash Movement</h3>
              <button type="button" className="admin-modal-close" onClick={() => setAddModal(false)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Type</label><select className="admin-input" value={newEntry.type} onChange={(e) => setNewEntry({ ...newEntry, type: e.target.value })}><option>Cash In</option><option>Cash Out</option></select></div>
                <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={newEntry.amount} onChange={(e) => setNewEntry({ ...newEntry, amount: e.target.value })} /></div>
              </div>
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="Brief description..." value={newEntry.description} onChange={(e) => setNewEntry({ ...newEntry, description: e.target.value })} /></div>
              <div className="admin-modal-field"><label>Justification</label><textarea className="admin-input" rows={3} placeholder="Reason for this cash movement..." style={{ resize: 'vertical', minHeight: 80 }} value={newEntry.justification} onChange={(e) => setNewEntry({ ...newEntry, justification: e.target.value })} /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAddModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => {
                if (!newEntry.amount || !newEntry.description) return
                accountingApi.createCashFlowAuditEntry({
                  type: newEntry.type,
                  amount: parseFloat(String(newEntry.amount).replace(/[₱,\s]/g, '')) || 0,
                  description: newEntry.description,
                  justification: newEntry.justification,
                })
                  .then(() => { fetchCashData(); setAddModal(false); setNewEntry({ type: 'Cash In', amount: '', description: '', justification: '' }) })
                  .catch((err) => alert(err?.message || 'Failed to log entry.'))
              }}><Save size={16} /> Save Entry</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: read-only view of a specific logged cash entry */}
      {viewItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <h3>Cash Entry — {viewItem.id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>ID</label><div className="admin-modal-field-value">{viewItem.id}</div></div><div className="admin-modal-field"><label>Type</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.type} /></div></div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Date</label><div className="admin-modal-field-value">{viewItem.date} {viewItem.time}</div></div><div className="admin-modal-field"><label>Amount</label><div className="admin-modal-field-value" style={{ fontWeight: 700 }}>{viewItem.amount}</div></div></div>
              <div className="admin-modal-field"><label>Description</label><div className="admin-modal-field-value">{viewItem.description}</div></div>
              <div className="admin-modal-field"><label>Justification</label><div className="admin-modal-field-value">{viewItem.justification}</div></div>
              <div className="admin-modal-field-row"><div className="admin-modal-field"><label>Authorized By</label><div className="admin-modal-field-value">{viewItem.authorizedBy}</div></div><div className="admin-modal-field"><label>Status</label><div className="admin-modal-field-value"><AccountingBadge status={viewItem.status} /></div></div></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification summarizing last approval that was performed */}
      {cashToast && (
        <div className="admin-toast">
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {cashToast}</div>
        </div>
      )}
    </div>
  )
}


// ====================================================================
// 4. CASH FLOW — Petty Cash Management
// ====================================================================


/* ----------------------------------------------------------
   COMPONENT: PettyCashManagementModule
   PURPOSE: Manage petty cash fund usage, approvals, and replenishments for small expenses.
   ---------------------------------------------------------- */
export function PettyCashManagementModule() {
  // Toolbar supporting filters for petty cash type and approval status
  const toolbar = useTableToolbar(['All', 'Expense', 'Replenished', 'Pending', 'Approved'])

  // Modal toggles for logging new petty cash and for replenishing the main fund
  const [addModal, setAddModal] = useState(false)
  const [replenishModal, setReplenishModal] = useState(false)

  // Petty cash data fetched from real API
  const [pettyData, setPettyData] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  // Confirmation dialog state when approving a pending petty cash request
  const [pettyApproveConfirm, setPettyApproveConfirm] = useState(null)

  // Toast message summarizing last petty cash approval
  const [pettyToast, setPettyToast] = useState(null)

  // Number of petty cash rows to show per page
  const perPage = 10

  // Petty cash fund balance from real API
  const [currentBalance, setCurrentBalance] = useState(0)
  const [totalFund, setTotalFund] = useState(5000)

  // Form state for the "Log Petty Cash Expense" modal
  const [newPetty, setNewPetty] = useState({ description: '', amount: '', requestedBy: '', receipt: 'No' })

  // Fetch petty cash entries and balance from backend
  const fetchPetty = () => {
    setLoading(true); setFetchError(null)
    Promise.all([accountingApi.getPettyCash(), accountingApi.getPettyCashBalance()])
      .then(([list, bal]) => {
        setPettyData(Array.isArray(list) ? list : [])
        if (bal) { setCurrentBalance(Number(bal.balance) || 0); setTotalFund(Number(bal.ceiling) || 5000) }
      })
      .catch((err) => setFetchError(err?.message || 'Failed to load petty cash data.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { fetchPetty() }, [])

  // Apply filters to petty cash records based on type, status, date range, and search term
  const filtered = pettyData.filter((pc) => {
    if (!toolbar.matchesDateRange(pc.date)) return false
    if (toolbar.statusFilter === 'Expense' && pc.type !== 'Expense') return false
    if (toolbar.statusFilter === 'Replenished' && pc.type !== 'Replenished') return false
    if (toolbar.statusFilter === 'Pending' && pc.status !== 'Pending') return false
    if (toolbar.statusFilter === 'Approved' && pc.status !== 'Approved') return false
    if (toolbar.searchTerm) {
      const s = toolbar.searchTerm.toLowerCase()
      if (!pc.id.toLowerCase().includes(s) && !pc.description.toLowerCase().includes(s) && !pc.requestedBy.toLowerCase().includes(s)) return false
    }
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  // Percent utilization of the petty cash fund (drives progress bar color and width)
  const balancePct = Math.round((currentBalance / totalFund) * 100)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Petty Cash Management" subtitle="Track petty cash allocations, usage, and replenishment. Keep minor expenses transparent." />

      {/* Balance card: overview of remaining petty cash and quick actions */}
      <Card className="admin-card" hover style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)', marginBottom: 4 }}>Current Petty Cash Balance</div>
            <div className="accounting-petty-cash-amount">₱{currentBalance.toLocaleString()}.00</div>
            <div style={{ marginTop: 8 }}>
              <div className="accounting-progress-bar" style={{ width: 200 }}>
                <div className={`accounting-progress-fill ${balancePct > 40 ? 'accounting-progress-fill--green' : balancePct > 20 ? 'accounting-progress-fill--amber' : 'accounting-progress-fill--red'}`} style={{ width: `${balancePct}%` }} />
              </div>
              <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>{balancePct}% of ₱{totalFund.toLocaleString()}.00 fund</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setReplenishModal(true)}><RefreshCcw size={16} /> Replenish Fund</button>
            <button type="button" className="admin-btn admin-btn-primary" onClick={() => setAddModal(true)}><Plus size={16} /> Log Expense</button>
          </div>
        </div>
      </Card>

      {/* Table card: detailed petty cash ledger with filters and pagination */}
      <Card className="admin-table-card">
      {/* Toolbar for petty cash search, date range, and status filters */}
      <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search petty cash..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['ID', 'Date', 'Description', 'Amount', 'Type', 'Requested By', 'Status']; const rows = filtered.map((pc) => [pc.id, pc.date, (pc.description || '').slice(0, 40), pc.amount, pc.type, pc.requestedBy, pc.status]); await exportTableToPdf({ title: 'Petty Cash Management', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} record(s)`, columns, rows, filename: 'accounting-petty-cash.pdf' }); }} />

        {/* Petty cash log table */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Date</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Type</th>
                <th>Requested By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}><Loader2 size={18} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : fetchError ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(239,68,68,0.8)' }}>{fetchError}</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No petty cash records found.</td></tr>
              ) : pageData.map((pc) => (
                <tr key={pc.id}>
                  <td style={{ fontWeight: 600 }}>{pc.id}</td>
                  <td>{pc.date}</td>
                  <td>{pc.description}</td>
                  <td style={{ fontWeight: 600 }}>{pc.amount}</td>
                  <td><AccountingBadge status={pc.type === 'Replenished' ? 'Replenished' : 'Expense'} /></td>
                  <td>{pc.requestedBy}</td>
                  <td><AccountingBadge status={pc.status} /></td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View"><FileSearch size={18} /></button>
                      {pc.status === 'Pending' && (
                        <button type="button" className="admin-icon-btn admin-btn-approve" title="Approve" onClick={() => setPettyApproveConfirm(pc)}><CheckCircle2 size={18} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination controls for petty cash ledger */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>

      {/* Modal: approve a pending petty cash record */}
      {pettyApproveConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setPettyApproveConfirm(null)}>
          <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Approve Petty Cash</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPettyApproveConfirm(null)}><X size={20} /></button>
            </div>
            <p>Are you sure you want to approve petty cash entry <strong>{pettyApproveConfirm.id}</strong> ({pettyApproveConfirm.amount}) requested by <strong>{pettyApproveConfirm.requestedBy}</strong>?</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPettyApproveConfirm(null)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => {
                accountingApi.approvePettyCashEntry(pettyApproveConfirm.id)
                  .then(() => {
                    setPettyToast(`Petty cash entry ${pettyApproveConfirm.id} approved.`)
                    setTimeout(() => setPettyToast(null), 4000)
                    fetchPetty()
                  })
                  .catch((err) => {
                    setPettyToast(`Error: ${err?.message || 'Approval failed.'}`)
                    setTimeout(() => setPettyToast(null), 5000)
                  })
                setPettyApproveConfirm(null)
              }}><CheckCircle2 size={16} /> Approve</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: capture details for a new petty cash expense */}
      {addModal && (
        <div className="admin-modal-backdrop" onClick={() => setAddModal(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>Log Petty Cash Expense</h3>
              <button type="button" className="admin-modal-close" onClick={() => setAddModal(false)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Description</label><input className="admin-input" type="text" placeholder="What was the expense for?" value={newPetty.description} onChange={(e) => setNewPetty({ ...newPetty, description: e.target.value })} /></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Amount</label><input className="admin-input" type="text" placeholder="₱0.00" value={newPetty.amount} onChange={(e) => setNewPetty({ ...newPetty, amount: e.target.value })} /></div>
                <div className="admin-modal-field"><label>Requested By</label><input className="admin-input" type="text" placeholder="Name" value={newPetty.requestedBy} onChange={(e) => setNewPetty({ ...newPetty, requestedBy: e.target.value })} /></div>
              </div>
              <div className="admin-modal-field"><label>Receipt Available</label><select className="admin-input" value={newPetty.receipt} onChange={(e) => setNewPetty({ ...newPetty, receipt: e.target.value })}><option>Yes</option><option>No</option></select></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAddModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => {
                if (!newPetty.description || !newPetty.amount) return
                accountingApi.createPettyCashEntry({
                  type: 'Expense',
                  description: newPetty.description,
                  amount: parseFloat(String(newPetty.amount).replace(/[₱,\s]/g, '')) || 0,
                  receipt: newPetty.receipt,
                })
                  .then(() => { fetchPetty(); setAddModal(false); setNewPetty({ description: '', amount: '', requestedBy: '', receipt: 'No' }) })
                  .catch((err) => alert(err?.message || 'Failed to log petty cash.'))
              }}><Save size={16} /> Log Expense</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: process petty cash replenishment from another source */}
      {replenishModal && (
        <div className="admin-modal-backdrop" onClick={() => setReplenishModal(false)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="admin-modal-header">
              <h3>Replenish Petty Cash Fund</h3>
              <button type="button" className="admin-modal-close" onClick={() => setReplenishModal(false)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem', marginBottom: 16 }}>Current balance: <strong>₱{currentBalance.toLocaleString()}</strong> / ₱{totalFund.toLocaleString()}</p>
              <div className="admin-modal-field"><label>Replenishment Amount</label><input className="admin-input" type="text" placeholder="₱0.00" defaultValue={`₱${(totalFund - currentBalance).toLocaleString()}.00`} /></div>
              <div className="admin-modal-field"><label>Source</label><select className="admin-input"><option>Main Cash Fund</option><option>Bank Withdrawal</option></select></div>
              <div className="admin-modal-field"><label>Note</label><input className="admin-input" type="text" placeholder="Optional note..." /></div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setReplenishModal(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => setReplenishModal(false)}><RefreshCcw size={16} /> Replenish</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast summarizing last petty cash action */}
      {pettyToast && (
        <div className="admin-toast">
          <div className="admin-toast__content"><CheckCircle2 size={18} /> {pettyToast}</div>
        </div>
      )}
    </div>
  )
}


// ====================================================================
// 5. FINANCIAL REPORTS — Daily Sales Report
// ====================================================================
/* ----------------------------------------------------------
   COMPONENT: DailySalesReportModule
   PURPOSE: Read-only report of finalized daily sales verification records for accounting.
   ---------------------------------------------------------- */
export function DailySalesReportModule() {
  // Toolbar configured with status filter options shared with verification module
  const toolbar = useTableToolbar(['All', 'Matched', 'Discrepancy', 'Pending', 'Verified'])

  // Number of rows per page for the report table
  const perPage = 10

  // Fetch daily sales verification data from backend
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    accountingApi.getDailySalesVerification()
      .then((list) => {
        const rows = (Array.isArray(list) ? list : []).map((s) => ({
          date: s.date ? String(s.date).slice(0, 10) : '—',
          posTotal: s.posTotal ?? `₱${Number(s.pos_total || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
          cashCount: s.cashCount ?? `₱${Number(s.cash_count || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
          variance: s.variance ?? (Number(s.variance) < 0 ? `-₱${Math.abs(Number(s.variance)).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : `₱${Number(s.variance || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`),
          status: s.status ?? 'Pending',
          verifiedBy: s.verified_by ?? s.verifiedBy ?? '',
        }))
        setData(rows)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  // Apply date, status, and basic text filters to the sales verification dataset
  const filtered = data.filter((s) => {
    if (!toolbar.matchesDateRange(s.date)) return false
    if (toolbar.statusFilter !== 'All' && s.status !== toolbar.statusFilter) return false
    if (toolbar.searchTerm && !s.date.includes(toolbar.searchTerm)) return false
    return true
  })
  const totalPages = Math.ceil(filtered.length / perPage)
  const pageData = filtered.slice((toolbar.page - 1) * perPage, toolbar.page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Daily Sales Verification Report" subtitle="Finalized daily revenue confirmation — the official accounting sales record." />
      <Card className="admin-table-card">
      {/* Toolbar for constraining the sales report by date and verification status */}
      <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search by date..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} onExportPdf={async () => { const columns = ['Date', 'POS Total', 'Cash Count', 'Variance', 'Status', 'Verified By']; const rows = filtered.map((s) => [s.date, s.posTotal, s.cashCount, s.variance, s.status, s.verifiedBy]); await exportTableToPdf({ title: 'Daily Sales Verification Report', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} record(s)`, columns, rows, filename: 'accounting-daily-sales-report.pdf' }); }} />

        {/* Read-only table of daily sales verification outcomes */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>POS Total</th>
                <th>Cash Count</th>
                <th>Variance</th>
                <th>Status</th>
                <th>Verified By</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}><Loader2 size={18} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} />Loading…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>
              ) : pageData.map((s) => (
                <tr key={s.date || s.id}>
                  <td style={{ fontWeight: 600 }}>{s.date || '—'}</td>
                  <td>{s.posTotal || '₱0.00'}</td>
                  <td>{s.cashCount || '₱0.00'}</td>
                  <td style={{ fontWeight: 600, color: (s.variance === '₱0.00' || !s.variance) ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.95)' }}>{s.variance || '₱0.00'}</td>
                  <td><AccountingBadge status={s.status || 'Matched'} /></td>
                  <td>{s.verifiedBy || 'Pending'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination for the daily sales report table */}
        <Pagination currentPage={toolbar.page} totalPages={totalPages} onPageChange={toolbar.setPage} />
      </Card>
    </div>
  )
}


// ====================================================================
// 5. FINANCIAL REPORTS — Sales Reports
// ====================================================================
/* ----------------------------------------------------------
   COMPONENT: SalesReportsModule
   PURPOSE: Present aggregate sales trends and summary statistics across selected periods.
   ---------------------------------------------------------- */
export function SalesReportsModule() {
  // Toolbar configured with period granularity options (weekly, monthly, etc.)
  const toolbar = useTableToolbar(['All'], ['weekly', 'monthly', 'quarterly', 'annual'], 'monthly')

  // Aggregated monthly summary dataset displayed in the summary table
  const monthlyData = [
    { month: 'January', sales: '₱248,520', transactions: 1842, avgTicket: '₱135', growth: '+12%' },
    { month: 'February', sales: '₱258,520', transactions: 1920, avgTicket: '₱135', growth: '+4%' },
  ]

  // Bar heights for simple trend charts (weekly vs monthly views)
  const weeklyBars = [68, 72, 65, 80, 75, 92, 85]
  const monthlyBars = [55, 72, 60, 88, 65, 78, 92, 98, 70, 82, 64, 105]

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Sales Reports" subtitle="Revenue trends across selected periods. Supports forecasting and performance review." />
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        {/* Toolbar shell for controlling the date range and aggregation period of sales visuals */}
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search sales data..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const columns = ['Period', 'Total Sales', 'Transactions', 'Avg. Ticket', 'Growth']; const rows = monthlyData.map((m) => [m.month + ' 2026', m.sales, String(m.transactions), m.avgTicket, m.growth]); await exportTableToPdf({ title: 'Sales Reports', subtitle: `Exported ${new Date().toLocaleString()} • ${toolbar.period}`, columns, rows, filename: 'accounting-sales-reports.pdf' }); }} />
      </Card>

      {/* Two-column layout: trend chart on the left, key summary metrics on the right */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header">
            <h3>Sales Trend</h3>
            <span className="card-change positive">+18%</span>
          </div>
          <EChartsBar
            categories={toolbar.period === 'weekly' ? DAILY_LABELS : MONTHLY_LABELS}
            series={toolbar.period === 'weekly' ? weeklyBars : monthlyBars}
            height={220}
            valueFormatter="₱%sk"
          />
        </Card>

        <Card className="admin-card" hover>
          <div className="card-header"><h3>Summary</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { label: 'Total Revenue', value: '₱258,520', positive: true },
              { label: 'Total Transactions', value: '1,920' },
              { label: 'Average Ticket Size', value: '₱135' },
              { label: 'Growth Rate', value: '+4.0%', positive: true },
              { label: 'Peak Sales Day', value: 'Saturday' },
              { label: 'Best Category', value: 'Prescription Medicines' },
            ].map((item, i) => (
              <div key={i} className="accounting-summary-item">
                <span className="accounting-summary-label">{item.label}</span>
                <span className={`accounting-summary-value ${item.positive ? 'accounting-summary-value--positive' : ''}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="admin-table-card">
        {/* Tabular monthly rollup of key sales metrics for reference/export */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Total Sales</th>
                <th>Transactions</th>
                <th>Avg. Ticket</th>
                <th>Growth</th>
              </tr>
            </thead>
            <tbody>
              {monthlyData.map((m) => (
                <tr key={m.month}>
                  <td style={{ fontWeight: 600 }}>{m.month} 2026</td>
                  <td style={{ fontWeight: 600 }}>{m.sales}</td>
                  <td>{m.transactions}</td>
                  <td>{m.avgTicket}</td>
                  <td style={{ color: 'rgba(34,197,94,0.95)', fontWeight: 600 }}>{m.growth}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}


// ====================================================================
// 5. FINANCIAL REPORTS — Expense Reports
// ====================================================================
/* ----------------------------------------------------------
   COMPONENT: ExpenseReportsModule
   PURPOSE: Summarize expenses by category and compare against notional budgets.
   ---------------------------------------------------------- */
export function ExpenseReportsModule() {
  // Toolbar with status options and period controls for expense reporting
  const toolbar = useTableToolbar(['All', 'Paid', 'Unpaid'], ['weekly', 'monthly', 'quarterly', 'annual'], 'monthly')

  // Static example dataset of categorized expense totals and their share of total
  const categories = [
    { category: 'Salaries', amount: '₱52,000', pct: 40.5 },
    { category: 'Rent', amount: '₱35,000', pct: 27.2 },
    { category: 'Supplies', amount: '₱15,850', pct: 12.3 },
    { category: 'Utilities', amount: '₱11,600', pct: 9.0 },
    { category: 'Logistics', amount: '₱7,000', pct: 5.4 },
    { category: 'Maintenance', amount: '₱4,800', pct: 3.7 },
    { category: 'Miscellaneous', amount: '₱2,200', pct: 1.7 },
  ]

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Expense Reports" subtitle="Summarized categorized operational costs. Control spending and budget effectively." />
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        {/* Toolbar for constraining the expense reporting period and filtering by payment status */}
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search expenses..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const columns = ['Category', 'Amount', '% of Total', 'Budget', 'Variance']; const rows = categories.map((c) => [c.category, c.amount, `${c.pct}%`, `₱${(parseInt(c.amount.replace(/[₱,]/g, '')) * 1.1).toLocaleString()}`, 'Under budget']); await exportTableToPdf({ title: 'Expense Reports', subtitle: `Exported ${new Date().toLocaleString()} • ${toolbar.period}`, columns, rows, filename: 'accounting-expense-reports.pdf' }); }} />
      </Card>

      {/* Two-column layout: category breakdown list and high-level expense overview */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Expense Breakdown by Category</h3></div>
          {categories.map((cat, i) => (
            <div key={cat.category} style={{ padding: '12px 0', borderBottom: i < categories.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>{cat.category}</span>
                  <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', marginLeft: 8 }}>{cat.pct}%</span>
                </div>
                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(255,255,255,0.95)' }}>{cat.amount}</span>
              </div>
              <div className="accounting-progress-bar">
                <div className="accounting-progress-fill accounting-progress-fill--amber" style={{ width: `${cat.pct}%` }} />
              </div>
            </div>
          ))}
        </Card>

        <Card className="admin-card" hover>
          <div className="card-header"><h3>Expense Overview</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { label: 'Total Expenses', value: '₱128,450' },
              { label: 'vs Last Month', value: '+3.2%' },
              { label: 'Largest Category', value: 'Salaries' },
              { label: 'Number of Entries', value: '42' },
              { label: 'Unpaid Expenses', value: '₱4,800', negative: true },
              { label: 'Budget Utilization', value: '87%' },
            ].map((item, i) => (
              <div key={i} className="accounting-summary-item">
                <span className="accounting-summary-label">{item.label}</span>
                <span className={`accounting-summary-value ${item.negative ? 'accounting-summary-value--negative' : ''}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="admin-table-card">
        {/* Table summarizing each category against its calculated budget and variance */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Amount</th>
                <th>% of Total</th>
                <th>Budget</th>
                <th>Variance</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.category}>
                  <td style={{ fontWeight: 600 }}>{c.category}</td>
                  <td style={{ fontWeight: 600 }}>{c.amount}</td>
                  <td>{c.pct}%</td>
                  <td>₱{(parseInt(c.amount.replace(/[₱,]/g, '')) * 1.1).toLocaleString()}</td>
                  <td style={{ color: 'rgba(34,197,94,0.95)', fontWeight: 600 }}>Under budget</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}


// ====================================================================
// 5. FINANCIAL REPORTS — Profit & Loss Statement
// ====================================================================
/* ----------------------------------------------------------
   COMPONENT: ProfitLossModule
   PURPOSE: Provide a simplified Profit & Loss view (income vs expenses and resulting profit).
   ---------------------------------------------------------- */
export function ProfitLossModule() {
  // Toolbar for selecting reporting period granularity for the P&L view
  const toolbar = useTableToolbar(['All'], ['monthly', 'quarterly', 'annual'], 'monthly')

  // Revenue line items that make up total income for the period
  const revenue = [
    { label: 'Prescription Medicines', amount: '₱98,400' },
    { label: 'OTC Medicines', amount: '₱62,150' },
    { label: 'Health Supplements', amount: '₱41,800' },
    { label: 'Personal Care', amount: '₱28,600' },
    { label: 'Medical Supplies', amount: '₱18,200' },
    { label: 'Miscellaneous Revenue', amount: '₱9,370' },
  ]

  // Expense line items that make up total costs for the period
  const expenses = [
    { label: 'Cost of Goods Sold (COGS)', amount: '₱142,080' },
    { label: 'Salaries & Wages', amount: '₱52,000' },
    { label: 'Rent', amount: '₱35,000' },
    { label: 'Utilities', amount: '₱11,600' },
    { label: 'Supplies', amount: '₱15,850' },
    { label: 'Logistics & Delivery', amount: '₱7,000' },
    { label: 'Maintenance & Repairs', amount: '₱4,800' },
    { label: 'Depreciation', amount: '₱3,200' },
    { label: 'Miscellaneous Expenses', amount: '₱2,200' },
  ]

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Profit & Loss Statement" subtitle="Compare income against expenses. Measure true business performance." />
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        {/* Toolbar shell for selecting the P&L reporting window and period */}
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search P&L items..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const columns = ['Line Item', 'Amount']; const rows = [...revenue.map((r) => [r.label, r.amount]), ['Total Revenue', '₱258,520'], ...expenses.map((e) => [e.label, e.amount]), ['Total Expenses', '₱273,730'], ['Net Profit', '₱68,240']]; await exportTableToPdf({ title: 'Profit & Loss Statement', subtitle: `Exported ${new Date().toLocaleString()} • ${toolbar.period}`, columns, rows, filename: 'accounting-profit-loss.pdf' }); }} />
      </Card>

      {/* Two-column layout: detailed P&L on the left, summary metrics and mini chart on the right */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Income Statement — February 2026</h3></div>

          {/* Revenue Section */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(167,139,250,0.95)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Revenue</div>
            {revenue.map((r) => (
              <div key={r.label} className="accounting-pl-row">
                <span className="accounting-pl-label">{r.label}</span>
                <span className="accounting-pl-amount">{r.amount}</span>
              </div>
            ))}
            <div className="accounting-pl-row accounting-pl-row--total">
              <span className="accounting-pl-label accounting-pl-label--bold">Total Revenue</span>
              <span className="accounting-pl-amount" style={{ color: 'rgba(34,197,94,0.95)', fontWeight: 700, fontSize: '1.05rem' }}>₱258,520</span>
            </div>
          </div>

          {/* Expenses Section */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(239,68,68,0.85)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Expenses</div>
            {expenses.map((e) => (
              <div key={e.label} className="accounting-pl-row">
                <span className="accounting-pl-label">{e.label}</span>
                <span className="accounting-pl-amount">{e.amount}</span>
              </div>
            ))}
            <div className="accounting-pl-row accounting-pl-row--total">
              <span className="accounting-pl-label accounting-pl-label--bold">Total Expenses</span>
              <span className="accounting-pl-amount" style={{ color: 'rgba(239,68,68,0.95)', fontWeight: 700, fontSize: '1.05rem' }}>₱273,730</span>
            </div>
          </div>

          {/* Net Result */}
          <div style={{ padding: '20px 0', borderTop: '2px solid rgba(167,139,250,0.3)' }}>
            <div className="accounting-pl-row" style={{ borderBottom: 'none' }}>
              <span className="accounting-pl-label accounting-pl-label--bold" style={{ fontSize: '1.1rem' }}>Gross Profit</span>
              <span className="accounting-pl-amount accounting-pl-amount--profit" style={{ fontSize: '1.1rem' }}>₱116,440</span>
            </div>
            <div className="accounting-pl-row" style={{ borderBottom: 'none' }}>
              <span className="accounting-pl-label accounting-pl-label--bold" style={{ fontSize: '1.1rem' }}>Operating Expenses</span>
              <span className="accounting-pl-amount" style={{ fontSize: '1.1rem' }}>₱131,650</span>
            </div>
            <div className="accounting-pl-row" style={{ borderBottom: 'none', paddingTop: 16, borderTop: '2px solid rgba(255,255,255,0.15)', marginTop: 8 }}>
              <span className="accounting-pl-label accounting-pl-label--bold" style={{ fontSize: '1.2rem' }}>Net Profit</span>
              <span className="accounting-pl-amount accounting-pl-amount--profit" style={{ fontSize: '1.3rem' }}>₱68,240</span>
            </div>
          </div>
        </Card>

        <Card className="admin-card" hover>
          <div className="card-header"><h3>Key Metrics</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { label: 'Gross Margin', value: '45.0%', positive: true },
              { label: 'Operating Margin', value: '26.4%', positive: true },
              { label: 'Net Profit Margin', value: '26.4%', positive: true },
              { label: 'Revenue Growth', value: '+4.0%', positive: true },
              { label: 'Expense Growth', value: '+3.2%' },
              { label: 'COGS Ratio', value: '54.9%' },
            ].map((item, i) => (
              <div key={i} className="accounting-summary-item">
                <span className="accounting-summary-label">{item.label}</span>
                <span className={`accounting-summary-value ${item.positive ? 'accounting-summary-value--positive' : ''}`}>{item.value}</span>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="card-header" style={{ marginBottom: 12 }}><h3>Revenue vs Expenses</h3></div>
            <EChartsBar
              categories={['Jan', 'Feb']}
              series={[{ name: 'Revenue', data: [70, 75] }, { name: 'Expenses', data: [55, 58] }]}
              height={180}
            />
          </div>
        </Card>
      </div>
    </div>
  )
}


// ====================================================================
// 5. FINANCIAL REPORTS — Tax Report
// ====================================================================
/* ----------------------------------------------------------
   COMPONENT: TaxReportModule
   PURPOSE: Summarize taxable sales, tax credits, and the resulting net VAT payable.
   ---------------------------------------------------------- */
export function TaxReportModule() {
  // Toolbar controlling the tax reporting period (monthly, quarterly, annual)
  const toolbar = useTableToolbar(['All'], ['monthly', 'quarterly', 'annual'], 'monthly')

  // Output VAT-related figures derived from taxable sales
  const taxData = [
    { category: 'Taxable Sales (VAT 12%)', amount: '₱258,520', tax: '₱31,022.40' },
    { category: 'VAT-Exempt Sales', amount: '₱12,400', tax: '₱0.00' },
    { category: 'Zero-Rated Sales', amount: '₱0.00', tax: '₱0.00' },
  ]

  // Tax credits and deduction line items that offset the total output VAT
  const deductions = [
    { category: 'Input VAT (Purchases)', amount: '₱18,240.00' },
    { category: 'Withholding Tax Credits', amount: '₱2,580.00' },
  ]

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="Tax Report" subtitle="Summarized taxable sales, expenses, and obligations for regulatory compliance and filing." />
      <Card className="admin-table-card" style={{ marginBottom: 24 }}>
        {/* Toolbar shell for tax reporting filters and period selection */}
        <TableToolbar searchTerm={toolbar.searchTerm} onSearchChange={toolbar.setSearchTerm} searchPlaceholder="Search tax data..." dateRange={toolbar.dateRange} onDateRangeChange={toolbar.setDateRange} filterOpen={toolbar.filterOpen} onFilterToggle={() => toolbar.setFilterOpen((o) => !o)} filterRef={toolbar.filterRef} filterOptions={toolbar.statusOptions} filterValue={toolbar.statusFilter} onFilterSelect={toolbar.setStatusFilter} onApplyFilter={toolbar.applyFilter} onResetAll={toolbar.resetAll} periodOptions={toolbar.periodOptions} periodValue={toolbar.period} onPeriodSelect={toolbar.setPeriod} onExportPdf={async () => { const columns = ['Category', 'Amount', 'VAT/Tax']; const rows = [...taxData.map((t) => [t.category, t.amount, t.tax]), ...deductions.map((d) => [d.category, d.amount, '—'])]; await exportTableToPdf({ title: 'Tax Report', subtitle: `Exported ${new Date().toLocaleString()} • ${toolbar.period}`, columns, rows, filename: 'accounting-tax-report.pdf' }); }} />
      </Card>

      {/* Two-column layout: formal tax tables on the left, compliance summary on the right */}
      <div className="accounting-two-col" style={{ marginBottom: 24 }}>
        <Card className="admin-card" hover>
          <div className="card-header"><h3>Tax Summary — February 2026</h3></div>

          {/* Output VAT */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(167,139,250,0.95)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Output VAT (Sales)</div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Sales Amount</th>
                    <th>VAT Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {taxData.map((t) => (
                    <tr key={t.category}>
                      <td>{t.category}</td>
                      <td style={{ fontWeight: 600 }}>{t.amount}</td>
                      <td style={{ fontWeight: 600 }}>{t.tax}</td>
                    </tr>
                  ))}
                  <tr style={{ borderTop: '2px solid rgba(255,255,255,0.15)' }}>
                    <td style={{ fontWeight: 700 }}>Total Output VAT</td>
                    <td></td>
                    <td style={{ fontWeight: 700, color: 'rgba(239,68,68,0.95)' }}>₱31,022.40</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Input VAT / Deductions */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'rgba(34,197,94,0.85)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tax Credits & Deductions</div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {deductions.map((d) => (
                    <tr key={d.category}>
                      <td>{d.category}</td>
                      <td style={{ fontWeight: 600, color: 'rgba(34,197,94,0.95)' }}>{d.amount}</td>
                    </tr>
                  ))}
                  <tr style={{ borderTop: '2px solid rgba(255,255,255,0.15)' }}>
                    <td style={{ fontWeight: 700 }}>Total Deductions</td>
                    <td style={{ fontWeight: 700, color: 'rgba(34,197,94,0.95)' }}>₱20,820.00</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Net Tax Payable */}
          <div style={{ padding: '20px 0', borderTop: '2px solid rgba(167,139,250,0.3)' }}>
            <div className="accounting-pl-row" style={{ borderBottom: 'none' }}>
              <span className="accounting-pl-label accounting-pl-label--bold" style={{ fontSize: '1.15rem' }}>Net VAT Payable</span>
              <span className="accounting-pl-amount" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'rgba(239,68,68,0.95)' }}>₱10,202.40</span>
            </div>
          </div>
        </Card>

        <Card className="admin-card" hover>
          <div className="card-header"><h3>Tax Compliance Status</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { label: 'Filing Status', value: 'Up to Date', positive: true },
              { label: 'Next Filing Due', value: 'Mar 20, 2026' },
              { label: 'Last Filed', value: 'Jan 2026' },
              { label: 'Outstanding Balance', value: '₱10,202.40', negative: true },
              { label: 'Year-to-Date Tax Paid', value: '₱28,450.00' },
              { label: 'Effective Tax Rate', value: '11.0%' },
            ].map((item, i) => (
              <div key={i} className="accounting-summary-item">
                <span className="accounting-summary-label">{item.label}</span>
                <span className={`accounting-summary-value ${item.positive ? 'accounting-summary-value--positive' : ''} ${item.negative ? 'accounting-summary-value--negative' : ''}`}>{item.value}</span>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255,255,255,0.7)', marginBottom: 12 }}>Quick Reminders</div>
            {[
              { status: 'green', text: 'BIR Form 2550M — Filed for January' },
              { status: 'amber', text: 'BIR Form 2550M — Due Mar 20 for February' },
              { status: 'green', text: 'Books of Accounts — Updated' },
              { status: 'amber', text: 'Annual ITR Filing — Due Apr 15, 2026' },
            ].map((r, i) => (
              <div key={i} className="accounting-indicator-row" style={{ marginBottom: 8 }}>
                <span className={`accounting-indicator-dot accounting-indicator-dot--${r.status}`} />
                <span className="accounting-indicator-text">{r.text}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}


// ====================================================================
// SETTINGS MODULE
// ====================================================================
/* ----------------------------------------------------------
   COMPONENT: AccountingSettingsModule
   PURPOSE: Handle user-facing accounting settings including profile, security, notifications, and account status.
   ---------------------------------------------------------- */
export function AccountingSettingsModule() {
  // Currently active tab within the settings view (profile / security / notifications / preferences / status)
  const [activeTab, setActiveTab] = useState('profile')

  useEffect(() => {
    try {
      if (window.localStorage.getItem('it15pos_open_settings_security')) {
        setActiveTab('security')
        window.localStorage.removeItem('it15pos_open_settings_security')
      }
    } catch {
      // ignore
    }
  }, [])

  // Notification preference flags for various accounting-related alerts (from service so navbar can filter)
  const [notifications, setNotifications] = useState(() => notificationsService.getNotificationPreferences())

  // Toast message content displayed at the top of the settings page
  const [settingsToast, setSettingsToast] = useState('')

  // Controls fade-out animation state of the toast
  const [settingsToastExiting, setSettingsToastExiting] = useState(false)

  // Loading flags for different save operations (profile, security, notifications)
  const [profileSaving, setProfileSaving] = useState(false)
  const [securitySaving, setSecuritySaving] = useState(false)
  const [notificationsSaving, setNotificationsSaving] = useState(false)

  // Generic confirmation dialog state indicating which settings action is being confirmed
  const [settingsConfirm, setSettingsConfirm] = useState(null)

  // Password change form state and visibility toggles
  const [passwordState, setPasswordState] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  // Pending permission request ID — used to poll for approval so the form refreshes automatically
  const [pendingRequestId, setPendingRequestId] = useState(null)
  const navigate = useNavigate()

  // Current profile image preview (hosted URL) and upload-in-progress flag
  const [profileImageUrl, setProfileImageUrl] = useState(() => {
    try {
      const uid = authService.getUserId()
      return uid ? window.localStorage.getItem(`posera_profile_image_${uid}`) || null : null
    } catch { return null }
  })
  const [profileUploading, setProfileUploading] = useState(false)
  const [googleLinked, setGoogleLinked] = useState(false)
  const [googleEmail, setGoogleEmail] = useState('')
  const [googleLinkLoading, setGoogleLinkLoading] = useState(false)

  // Profile form state (Personal Information) — submitted as permission request for Admin approval
  const [profile, setProfile] = useState({ first: '', last: '', middlename: '', email: '', contactNumber: '', username: '' })
  useEffect(() => {
    const user = authService.getUser()
    if (user) {
      const parts = (user.name ?? user.email ?? '').trim().split(/\s+/)
      const first = parts[0] || 'Accountant'
      const last = parts.length >= 2 ? parts.slice(1).join(' ') : 'User'
      setProfile({
        first,
        last,
        middlename: '',
        email: user.email || 'accounting@posera.com',
        contactNumber: '',
        username: user.email?.split('@')[0] ?? 'accounting',
      })
    }
    // Load live profile from backend
    const userId = authService.getUserId()
    if (userId) {
      poseraApiService.get(`/api/users/${userId}`).then((res) => {
        if (res.ok && res.data) {
          const me = res.data
          const parts = (me.fullName || '').trim().split(/\s+/)
          const first = parts[0] || 'Accountant'
          const last = parts.length >= 2 ? parts.slice(1).join(' ') : 'User'
          setProfile((p) => ({ ...p, first, last, email: me.email || p.email, contactNumber: me.contactNumber || '' }))
          setGoogleLinked(Boolean(me.googleLinked))
          setGoogleEmail(me.googleEmail || '')
          if (me.profileImageUrl) {
            setProfileImageUrl(me.profileImageUrl)
            try { window.localStorage.setItem(`posera_profile_image_${userId}`, me.profileImageUrl) } catch { /* ignore */ }
          }
          try { authService.updateUser({ name: me.fullName, email: me.email }) } catch { /* ignore */ }
        }
      }).catch(() => {})
    }
  }, [])

  // Handle file input changes for the profile picture field: upload to Cloudinary and use hosted URL
  const handleSettingsProfileImageChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setProfileUploading(true)
    try {
      const { url } = await uploadImageToCloudinary(file)
      setProfileImageUrl(url)
      const uid = authService.getUserId()
      if (uid) {
        try { window.localStorage.setItem(`posera_profile_image_${uid}`, url) } catch { /* ignore */ }
        try { window.dispatchEvent(new Event('posera_profile_image_updated')) } catch { /* ignore */ }
        const saveRes = await poseraApiService.put(`/api/users/${uid}`, { profileImageUrl: url })
        if (!saveRes.ok) {
          setSettingsToast(saveRes.message || 'Profile image uploaded but could not be saved to server.')
        } else {
          setSettingsToast('Profile picture updated.')
        }
      }
    } catch (err) {
      setSettingsToast(err instanceof Error ? err.message : 'Failed to upload profile image.')
    } finally {
      setProfileUploading(false)
    }
  }

  // Toggle a specific notification preference flag by key
  const toggleNotification = (key) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Auto-hide settings toast after a short delay, with a brief exit animation state
  useEffect(() => {
    if (!settingsToast) return
    const t1 = setTimeout(() => setSettingsToastExiting(true), 4500)
    const t2 = setTimeout(() => {
      setSettingsToast('')
      setSettingsToastExiting(false)
    }, 5000)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [settingsToast])

  // Poll every 8 seconds when a profile_update permission request is pending, refresh form on approval
  useEffect(() => {
    if (!pendingRequestId) return
    const interval = setInterval(async () => {
      try {
        const res = await poseraApiService.get(`/api/permissionrequests/${pendingRequestId}`)
        if (!res.ok) return
        const { status } = res.data
        if (status === 'approved') {
          clearInterval(interval)
          setPendingRequestId(null)
          const userId = authService.getUserId()
          if (userId) {
            const userRes = await poseraApiService.get(`/api/users/${userId}`)
            if (userRes.ok && userRes.data) {
              const me = userRes.data
              const parts = (me.fullName || '').trim().split(/\s+/)
              const first = parts[0] || 'Accountant'
              const last = parts.length >= 2 ? parts.slice(1).join(' ') : 'User'
              setProfile((p) => ({ ...p, first, last, email: me.email || p.email, contactNumber: me.contactNumber || '' }))
              try { authService.updateUser({ name: me.fullName, email: me.email }) } catch { /* ignore */ }
            }
          }
          setSettingsToast('Profile updated! Your changes have been approved.')
        } else if (status === 'rejected') {
          clearInterval(interval)
          setPendingRequestId(null)
          setSettingsToast('Your profile change request was rejected.')
        }
      } catch { /* ignore polling errors */ }
    }, 8000)
    return () => clearInterval(interval)
  }, [pendingRequestId])

  // Submit profile change as permission request for Admin approval; when accepted, profile updates automatically.
  const handleSaveProfile = async () => {
    setSettingsConfirm(null)
    setProfileSaving(true)
    const fullName = [profile.first, profile.middlename, profile.last].filter(Boolean).join(' ').trim() || profile.email
    const notes = JSON.stringify({
      fullName,
      username: (profile.username || '').trim(),
      email: (profile.email || '').trim(),
      contactNumber: (profile.contactNumber || '').trim().slice(0, 11) || '',
    })
    const res = await poseraApiService.post('/api/permissionrequests', { requestType: 'profile_update', notes })
    setProfileSaving(false)
    if (res.ok) {
      if (res.data?.requestId) setPendingRequestId(res.data.requestId)
      setSettingsToast('Profile change submitted for Admin approval. Your information will update when they accept.')
    } else {
      setSettingsToast(res.message || 'Failed to submit. Please try again.')
    }
  }

  const handleUpdatePassword = async () => {
    setSettingsConfirm(null)
    const current = (passwordState.currentPassword || '').trim()
    const newPw = (passwordState.newPassword || '').trim()
    const confirm = (passwordState.confirmPassword || '').trim()
    if (!current) { setSettingsToast('Please enter your current password.'); return }
    if (newPw.length < 12) { setSettingsToast('New password must be at least 12 characters.'); return }
    if (newPw !== confirm) { setSettingsToast('New password and confirmation do not match.'); return }
    setSecuritySaving(true)
    const res = await poseraApiService.post('/api/auth/change-password', { currentPassword: current, newPassword: newPw })
    setSecuritySaving(false)
    if (res.ok) {
      setPasswordState({ currentPassword: '', newPassword: '', confirmPassword: '' })
      try { window.localStorage.removeItem('it15pos_default_pw_superadmin') } catch { /* ignore */ }
      authService.logout()
      navigate('/login', { replace: true })
    } else {
      setSettingsToast(res.message || res.data?.message || 'Failed to update password.')
    }
  }

  // Simulate async save of notification preference changes and persist via service
  const handleSaveNotifications = async () => {
    setSettingsConfirm(null)
    setNotificationsSaving(true)
    notificationsService.saveNotificationPreferences(notifications)
    await new Promise((r) => setTimeout(r, 400))
    setNotificationsSaving(false)
    setSettingsToast('Notification preferences saved.')
  }

  // Handler invoked when account deactivation is confirmed
  const handleConfirmDeactivate = () => {
    setSettingsConfirm(null)
    setSettingsToast('Account deactivation request submitted. An administrator will process it.')
  }

  const handleLinkGoogle = async () => {
    setGoogleLinkLoading(true)
    try {
      const data = await authService.linkGoogleAccount()
      setGoogleLinked(true)
      setGoogleEmail(data.googleEmail || googleEmail)
      setSettingsToast(data.message || 'Google account linked successfully.')
    } catch (err) {
      setSettingsToast(err instanceof Error ? err.message : 'Failed to link Google account.')
    } finally {
      setGoogleLinkLoading(false)
    }
  }

  const handleUnlinkGoogle = async () => {
    setGoogleLinkLoading(true)
    try {
      const data = await authService.unlinkGoogleAccount()
      setGoogleLinked(false)
      setGoogleEmail('')
      setSettingsToast(data.message || 'Google account unlinked successfully.')
    } catch (err) {
      setSettingsToast(err instanceof Error ? err.message : 'Failed to unlink Google account.')
    } finally {
      setGoogleLinkLoading(false)
    }
  }

  return (
    <div className="admin-module admin-settings admin-animate-fade-in">
      {/* Toast banner for cross-tab settings feedback (profile/security/notifications/status) */}
      {settingsToast && (
        <div className={`admin-toast ${settingsToastExiting ? 'admin-toast--exiting' : ''}`} role="status" aria-live="polite">
          <div className="admin-toast__content">
            <CheckCircle2 size={20} />
            {settingsToast}
          </div>
        </div>
      )}
      <SectionHeader title="Account Settings" subtitle="Manage your profile, security, and notification preferences." />
      <div className="admin-settings-layout">
        {/* Left column: vertical navigation between settings tabs */}
        <div className="admin-settings-nav">
          <button type="button" className={`admin-settings-nav-btn ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
            <User size={16} className="admin-settings-nav-icon" /> Profile Information
          </button>
          <button type="button" className={`admin-settings-nav-btn ${activeTab === 'security' ? 'active' : ''}`} onClick={() => setActiveTab('security')}>
            <Key size={16} className="admin-settings-nav-icon" /> Security
          </button>
          <button type="button" className={`admin-settings-nav-btn ${activeTab === 'notifications' ? 'active' : ''}`} onClick={() => setActiveTab('notifications')}>
            <Bell size={16} className="admin-settings-nav-icon" /> Notifications
          </button>
          <button type="button" className={`admin-settings-nav-btn ${activeTab === 'preferences' ? 'active' : ''}`} onClick={() => setActiveTab('preferences')}>
            <Palette size={16} className="admin-settings-nav-icon" /> Preferences
          </button>
          <button type="button" className={`admin-settings-nav-btn admin-settings-nav-btn--danger ${activeTab === 'status' ? 'active' : ''}`} onClick={() => setActiveTab('status')}>
            <AlertTriangle size={16} className="admin-settings-nav-icon" /> Account Status
          </button>
        </div>
        {/* Right column: content area that renders the active settings panel */}
        <div className="admin-settings-content">
          {activeTab === 'preferences' && (
            <UserPreferences />
          )}
          {/* Profile tab: general user metadata used in accounting screens */}
          {activeTab === 'profile' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><User size={20} className="admin-settings-title-icon" /> General Information</h3>
              <p className="admin-settings-card-desc">Update your display name and contact details. This information is used across the accounting dashboard and system records.</p>
              <div className="admin-settings-form">
                <div className="admin-settings-profile-row">
                  <div className="admin-settings-profile-upload">
                    <label className="admin-field-label">Profile Picture</label>
                    <div className="admin-profile-upload admin-profile-upload--circle">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleSettingsProfileImageChange}
                        disabled={profileUploading || profileSaving}
                        className="admin-profile-upload-input"
                        id="accounting-settings-profile-pic"
                      />
                      <label htmlFor="accounting-settings-profile-pic" className="admin-profile-upload-label admin-profile-upload-label--circle">
                        {profileUploading ? (
                          <Loader2 size={28} className="admin-btn-loading-spinner" />
                        ) : profileImageUrl ? (
                          <img src={profileImageUrl} alt="Profile" className="admin-profile-upload-preview admin-profile-upload-preview--circle" />
                        ) : (
                          <ImagePlus size={28} />
                        )}
                      </label>
                    </div>
                    <span className="admin-settings-profile-hint">Choose image</span>
                  </div>
                  <div className="admin-settings-profile-fields">
                    <div className="admin-settings-row">
                      <div className="admin-settings-field">
                        <label className="admin-field-label">First Name</label>
                        <div className="admin-input-with-icon">
                          <User size={16} className="admin-input-icon-left" />
                          <input type="text" value={profile.first} onChange={(e) => setProfile((p) => ({ ...p, first: e.target.value }))} placeholder="Enter first name" disabled={profileSaving} />
                        </div>
                      </div>
                      <div className="admin-settings-field">
                        <label className="admin-field-label">Last Name</label>
                        <div className="admin-input-with-icon">
                          <User size={16} className="admin-input-icon-left" />
                          <input type="text" value={profile.last} onChange={(e) => setProfile((p) => ({ ...p, last: e.target.value }))} placeholder="Enter last name" disabled={profileSaving} />
                        </div>
                      </div>
                    </div>
                    <div className="admin-settings-field">
                      <label className="admin-field-label">Middlename</label>
                      <div className="admin-input-with-icon">
                        <User size={16} className="admin-input-icon-left" />
                        <input type="text" value={profile.middlename} onChange={(e) => setProfile((p) => ({ ...p, middlename: e.target.value }))} placeholder="Middlename (optional)" disabled={profileSaving} />
                      </div>
                    </div>
                    <div className="admin-settings-field">
                      <label className="admin-field-label">Username</label>
                      <div className="admin-input-with-icon">
                        <AtSign size={16} className="admin-input-icon-left" />
                        <input type="text" value={profile.username} onChange={(e) => setProfile((p) => ({ ...p, username: e.target.value }))} placeholder="Enter username" disabled={profileSaving} />
                      </div>
                      <p className="admin-field-hint">Changes require Admin approval.</p>
                    </div>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Email Address</label>
                  <div className="admin-input-with-icon">
                    <Mail size={16} className="admin-input-icon-left" />
                    <input type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} placeholder="accounting@posera.com" disabled={profileSaving} />
                  </div>
                  <p className="admin-field-hint">Changes require Admin approval.</p>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Contact Number</label>
                  <div className="admin-input-with-icon">
                    <Phone size={16} className="admin-input-icon-left" />
                    <input type="tel" value={profile.contactNumber} onChange={(e) => setProfile((p) => ({ ...p, contactNumber: e.target.value }))} placeholder="+63 912 345 6789" disabled={profileSaving} />
                  </div>
                </div>
              </div>
              <div className="admin-settings-card-actions">
                <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={() => setSettingsConfirm('saveProfile')} disabled={profileSaving}>
                  {profileSaving ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> Saving...</>) : (<><Save size={16} /> Save Changes</>)}
                </button>
              </div>
            </Card>
          )}
          {activeTab === 'profile' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Mail size={20} className="admin-settings-title-icon" /> Google Account</h3>
              <p className="admin-settings-card-desc">Link your Google account to sign in with Google on this accounting profile.</p>
              <div className="admin-settings-form">
                <div className="admin-settings-field">
                  <label className="admin-field-label">Status</label>
                  <div className="admin-input-with-icon">
                    <Mail size={16} className="admin-input-icon-left" />
                    <input type="text" value={googleLinked ? `Linked: ${googleEmail || 'Google account'}` : 'Not linked'} readOnly className="admin-input" />
                  </div>
                </div>
              </div>
              <div className="admin-settings-card-actions">
                {!googleLinked ? (
                  <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleLinkGoogle} disabled={googleLinkLoading}>
                    {googleLinkLoading ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> Linking...</>) : (<><Link2 size={16} /> Link Google</>)}
                  </button>
                ) : (
                  <button type="button" className="admin-btn admin-btn-danger-outline admin-btn--loading-wrap" onClick={handleUnlinkGoogle} disabled={googleLinkLoading}>
                    {googleLinkLoading ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> Unlinking...</>) : (<><Unlink2 size={16} /> Unlink Google</>)}
                  </button>
                )}
              </div>
            </Card>
          )}
          {/* Security tab: password change form */}
          {activeTab === 'security' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Key size={20} className="admin-settings-title-icon" /> Change Password</h3>
              <p className="admin-settings-card-desc">Use a strong password with at least 12 characters. Changing your password will log you out of other sessions.</p>
              <div className="admin-settings-form admin-settings-form--narrow">
                <div className="admin-settings-field">
                  <label className="admin-field-label">Current Password</label>
                  <div className="admin-input-with-icon admin-input-with-icon--password">
                    <Lock size={16} className="admin-input-icon-left" />
                    <input type={showCurrentPassword ? 'text' : 'password'} value={passwordState.currentPassword} onChange={(e) => setPasswordState((p) => ({ ...p, currentPassword: e.target.value }))} placeholder="Enter current password" disabled={securitySaving} autoComplete="current-password" />
                    <button type="button" className="admin-input-icon-right" onClick={() => setShowCurrentPassword((s) => !s)} aria-label={showCurrentPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>{showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">New Password</label>
                  <div className="admin-input-with-icon admin-input-with-icon--password">
                    <Lock size={16} className="admin-input-icon-left" />
                    <input type={showNewPassword ? 'text' : 'password'} value={passwordState.newPassword} onChange={(e) => setPasswordState((p) => ({ ...p, newPassword: e.target.value }))} placeholder="Enter new password (min 12 characters)" disabled={securitySaving} autoComplete="new-password" />
                    <button type="button" className="admin-input-icon-right" onClick={() => setShowNewPassword((s) => !s)} aria-label={showNewPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>{showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Confirm New Password</label>
                  <div className="admin-input-with-icon admin-input-with-icon--password">
                    <Lock size={16} className="admin-input-icon-left" />
                    <input type={showConfirmPassword ? 'text' : 'password'} value={passwordState.confirmPassword} onChange={(e) => setPasswordState((p) => ({ ...p, confirmPassword: e.target.value }))} placeholder="Confirm new password" disabled={securitySaving} autoComplete="new-password" />
                    <button type="button" className="admin-input-icon-right" onClick={() => setShowConfirmPassword((s) => !s)} aria-label={showConfirmPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>{showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                </div>
              </div>
              <div className="admin-settings-card-actions">
                <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={() => setSettingsConfirm('updatePassword')} disabled={securitySaving}>
                  {securitySaving ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> Updating...</>) : (<>Update Password</>)}
                </button>
              </div>
            </Card>
          )}
          {/* Notifications tab: switches for key accounting event alerts */}
          {activeTab === 'notifications' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Bell size={20} className="admin-settings-title-icon" /> Notification Preferences</h3>
              <p className="admin-settings-card-desc">Choose how you want to be notified about approvals, discrepancies, payments, and financial reports.</p>
              <div className="admin-settings-notifications">
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Pending approval alerts</span>
                    <span className="admin-settings-notification-desc">Receive notifications when new return requests or purchase orders need review.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.approvalAlerts} onClick={() => toggleNotification('approvalAlerts')} className={`admin-toggle ${notifications.approvalAlerts ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Sales discrepancy alerts</span>
                    <span className="admin-settings-notification-desc">Get notified when daily cash count differs from POS-recorded total.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.discrepancyAlerts} onClick={() => toggleNotification('discrepancyAlerts')} className={`admin-toggle ${notifications.discrepancyAlerts ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Supplier payment reminders</span>
                    <span className="admin-settings-notification-desc">Remind when supplier payments are approaching or past their due dates.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.supplierDueAlerts} onClick={() => toggleNotification('supplierDueAlerts')} className={`admin-toggle ${notifications.supplierDueAlerts ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Petty cash low balance</span>
                    <span className="admin-settings-notification-desc">Alert when petty cash fund drops below the minimum threshold.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.pettyCashAlerts} onClick={() => toggleNotification('pettyCashAlerts')} className={`admin-toggle ${notifications.pettyCashAlerts ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Report generation alerts</span>
                    <span className="admin-settings-notification-desc">Notify when scheduled financial reports (P&L, tax, sales) are ready for review.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.reportReady} onClick={() => toggleNotification('reportReady')} className={`admin-toggle ${notifications.reportReady ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
              </div>
              <div className="admin-settings-card-actions">
                <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={() => setSettingsConfirm('saveNotifications')} disabled={notificationsSaving}>
                  {notificationsSaving ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> Saving...</>) : (<><Save size={16} /> Save Preferences</>)}
                </button>
              </div>
            </Card>
          )}
          {/* Status tab: account deactivation controls and explanation */}
          {activeTab === 'status' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><AlertTriangle size={20} className="admin-settings-title-icon admin-settings-title-icon--danger" /> Account Deactivation</h3>
              <p className="admin-settings-card-desc">Deactivating your account will disable your access to the POSÉRA accounting dashboard. This action is reversible by an administrator.</p>
              <div className="admin-settings-status-alert">
                <div className="admin-settings-status-alert-icon">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h4 className="admin-settings-status-alert-title">Deactivate Account</h4>
                  <p className="admin-settings-status-alert-desc">Your accounting access will be suspended. Contact an administrator or store admin to restore access.</p>
                </div>
              </div>
              <div className="admin-settings-card-actions">
                <button type="button" className="admin-btn admin-btn-danger-outline" onClick={() => setSettingsConfirm('deactivateAccount')}>
                  <Power size={18} /> Deactivate My Account
                </button>
              </div>
            </Card>
          )}
        </div>
      </div>
      {/* Global confirmation dialog for all destructive or important settings actions */}
      {settingsConfirm && (
        <div className="admin-settings-confirm-overlay" onClick={() => setSettingsConfirm(null)}>
          <div className="admin-settings-confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-settings-confirm-title">
              {settingsConfirm === 'saveProfile' && 'Save profile changes?'}
              {settingsConfirm === 'updatePassword' && 'Update password?'}
              {settingsConfirm === 'saveNotifications' && 'Save notification preferences?'}
              {settingsConfirm === 'deactivateAccount' && 'Deactivate your account?'}
            </h3>
            <p className="admin-settings-confirm-desc">
              {settingsConfirm === 'saveProfile' && 'Your display name and contact details will be updated across the accounting dashboard.'}
              {settingsConfirm === 'updatePassword' && 'You will be logged out of other sessions. Continue?'}
              {settingsConfirm === 'saveNotifications' && 'Your notification settings will be saved.'}
              {settingsConfirm === 'deactivateAccount' && 'You will lose access to the accounting dashboard until an administrator restores your account. This action can be reversed.'}
            </p>
            <div className="admin-settings-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setSettingsConfirm(null)}>Cancel</button>
              <button
                type="button"
                className={settingsConfirm === 'deactivateAccount' ? 'admin-btn admin-btn-danger' : 'admin-btn admin-btn-primary'}
                onClick={
                  settingsConfirm === 'saveProfile' ? handleSaveProfile :
                  settingsConfirm === 'updatePassword' ? handleUpdatePassword :
                  settingsConfirm === 'saveNotifications' ? handleSaveNotifications :
                  handleConfirmDeactivate
                }
              >
                {settingsConfirm === 'saveProfile' && (<>Save Changes</>)}
                {settingsConfirm === 'updatePassword' && (<>Update Password</>)}
                {settingsConfirm === 'saveNotifications' && (<>Save Preferences</>)}
                {settingsConfirm === 'deactivateAccount' && (<>Deactivate Account</>)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


// ====================================================================
// AUDIT LOG MODULE
// ====================================================================
// Format audit log row from API (audit_log_id, module_name, action_type, details, created_at) for table display
function mapAuditRow(r, index) {
  const action = [r.module_name, r.action_type].filter(Boolean).join(' — ') || '—'
  return {
    id: r.audit_log_id ?? index + 1,
    action,
    target: r.module_name || '—',
    details: r.details || '—',
    timestamp: r.created_at || '—',
  }
}

/* ----------------------------------------------------------
   COMPONENT: AccountingAuditLogModule
   PURPOSE: Provide a personal audit trail of key accounting actions performed by the user.
   ---------------------------------------------------------- */
export function AccountingAuditLogModule() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchTerm, setSearchTermRaw] = useState('')
  const [page, setPage] = useState(1)
  const perPage = 10

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    const userId = authService.getUserId()
    accountingApi.getAuditLogs(userId != null ? { userId } : {})
      .then((data) => {
        if (!cancelled) setLogs(Array.isArray(data) ? data : [])
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Failed to load audit logs.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const handleSearchChange = (val) => { setSearchTermRaw(val); setPage(1) }

  const rows = logs.map(mapAuditRow)
  const filtered = rows.filter((l) => {
    if (!searchTerm.trim()) return true
    const s = searchTerm.toLowerCase()
    return (l.action && l.action.toLowerCase().includes(s)) ||
      (l.target && l.target.toLowerCase().includes(s)) ||
      (l.details && l.details.toLowerCase().includes(s))
  })
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const pageData = filtered.slice((page - 1) * perPage, page * perPage)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader title="My Audit Log" subtitle="Complete activity log for your accounting actions and system events." />

      <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div className="admin-search-wrap" style={{ maxWidth: 360 }}>
          <Search size={16} className="admin-search-icon" />
          <input type="text" placeholder="Search audit logs..." className="admin-input admin-search-input" value={searchTerm} onChange={(e) => handleSearchChange(e.target.value)} />
          {searchTerm && <button type="button" className="admin-search-clear" onClick={() => handleSearchChange('')}><X size={16} /></button>}
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <button
            type="button"
            className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
            onClick={async () => {
              const columns = ['#', 'Timestamp', 'Action', 'Target', 'Details']
              const rows = filtered.map((l) => [String(l.id), l.timestamp, l.action ?? '—', l.target ?? '—', (l.details ?? '—').slice(0, 80)])
              await exportTableToPdf({ title: 'My Audit Log (Accounting)', subtitle: `Exported ${new Date().toLocaleString()} • ${filtered.length} entry(ies)`, columns, rows, filename: 'accounting-my-audit-log.pdf' })
            }}
          >
            <FileDown size={18} /> Export to PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-inline-error" style={{ marginBottom: 16 }} role="alert">
          <AlertTriangle size={18} /> {error}
        </div>
      )}

      <Card className="admin-table-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Target</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.6)' }}><Loader2 size={24} className="admin-btn-loading-spinner" style={{ display: 'inline-block', marginRight: 8 }} /> Loading audit logs…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'rgba(255,255,255,0.5)' }}>No audit logs found.</td></tr>
              ) : pageData.map((l) => (
                <tr key={l.id}>
                  <td style={{ color: 'rgba(255,255,255,0.5)' }}>{l.id}</td>
                  <td className="admin-audit-ts">{l.timestamp}</td>
                  <td style={{ fontWeight: 600 }}>{l.action}</td>
                  <td>{l.target}</td>
                  <td style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)' }}>{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </Card>
    </div>
  )
}
