/* ============================================================
   FILE: OwnerReports.jsx
   PURPOSE: Unified reporting and analytics hub for the Owner,
            covering manager, cashier, accounting, inventory,
            purchase/payment history, and transaction oversight.
   ============================================================ */

// Core React hooks for local state, effects, and DOM refs
import { useState, useEffect, useRef } from 'react'
// Router hook used to determine which reports sub‑route is active
import { useLocation } from 'react-router-dom'
// Icon set used across filters, tables, and summary cards
import {
  FileDown, Filter, RefreshCcw, Search, X, FileSearch,
  DollarSign, ShoppingCart, TrendingUp, RotateCcw,
  Package, AlertTriangle, Trash2, ChevronDown,
} from 'lucide-react'
// Shared admin components: cards, badges, section headers, icon buttons
import { Card, Badge, IconButton, SectionHeader } from '../admin/AdminComponents'
import { EChartsBar, EChartsPie } from '../../components/charts'
// Date range picker shared with other admin modules
import { DateRangePicker } from '../admin/DateRangePicker'
// Generic pagination hook and UI component
import { usePagination, PaginationBar } from '../admin/Pagination'
import { ownerApiService } from '../../services/ownerApiService'
import { managerApi } from '../../services/managerApi'
import { exportTableToPdf, exportReportToPdf } from '../../utils/exportPdf'
// Admin/owner base styles and report‑specific styles
import '../admin/admin-ui.css'
import '../admin/Reports.css'
import { toLocalDateString } from '../../utils/dateUtils'

// Constant: generic page size used by all report tables
const TABLE_PAGE_SIZE = 10

// Helper to format currency and dates for report tables
const fmt = (n) => (n != null && typeof n === 'number') ? `₱${Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : (n ?? '—')
const fmtDate = (d) => d ? (typeof d === 'string' ? new Date(d) : d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
const fmtTime = (d) => d ? (typeof d === 'string' ? new Date(d) : d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'

/* ───────── TRANSACTION OVERSIGHT ───────── */
// Mapping for transaction/payment statuses to badge classes
const BADGE_MAP = {
  Completed: 'admin-badge admin-badge--completed',
  Refunded: 'admin-badge admin-badge--refunded',
  Voided: 'admin-badge admin-badge--voided',
  Cash: 'admin-badge admin-badge--cash',
  PayPal: 'admin-badge admin-badge--paypal',
  Pending: 'admin-badge admin-badge--pending',
}
// Simple badge renderer for status chips within tables and modals
function TxBadge({ status }) {
  return <span className={BADGE_MAP[status] || 'admin-badge admin-badge--closed'}>{status}</span>
}
const TX_FILTERS = ['All', 'Completed', 'Refunded', 'Voided']

/* ============================================================
   OWNER REPORTS & ANALYTICS — UNIFIED COMPONENT
   ============================================================ */
export function OwnerReports() {
  const { pathname } = useLocation()
  const path = pathname.replace(/^\/owner\/reports\/?/, '').replace(/\/$/, '') || 'manager'

  // Route flags for the main report sections
  const isManager = path === 'manager'
  const isCashier = path === 'cashier'
  const isAccounting = path === 'accounting'
  const isAnalytics = path === 'analytics'
  const isPurchaseHistory = path === 'purchase-history'
  const isPaymentHistory = path === 'payment-history'
  const isInventory = path === 'inventory'
  const isTransactions = path === 'transactions'

  // Global filters: date range, applied date window, status, and sub‑tabs
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), 0, 1), end: now } }
  const [dateRange, setDateRange] = useState(() => getDefaultRange())
  const [appliedRange, setAppliedRange] = useState({ from: '', to: '' })
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)
  const chartRefAnalyticsBar = useRef(null)
  const chartRefAnalyticsPie = useRef(null)
  const [reportTypeDropdownOpen, setReportTypeDropdownOpen] = useState(false)
  const reportTypeDropdownRef = useRef(null)
  const [subTab, setSubTab] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewingItem, setViewingItem] = useState(null)
  const [viewTx, setViewTx] = useState(null)
  const [txFilter, setTxFilter] = useState('All')
  const [purchaseHistoryReportData, setPurchaseHistoryReportData] = useState([])
  const [paymentHistoryReportData, setPaymentHistoryReportData] = useState([])
  // DB-backed report data (manager, cashier, accounting, analytics, inventory, transactions)
  const [managerStockIn, setManagerStockIn] = useState([])
  const [managerStockOut, setManagerStockOut] = useState([])
  const [cashierTransactions, setCashierTransactions] = useState([])
  const [cashierRefunds, setCashierRefunds] = useState([])
  const [accountingDailySales, setAccountingDailySales] = useState([])
  const [accountingTaxReport, setAccountingTaxReport] = useState([])
  const [accountingProfitLoss, setAccountingProfitLoss] = useState([])
  const [accountingExpenses, setAccountingExpenses] = useState([])
  const [analyticsBestSellers, setAnalyticsBestSellers] = useState([])
  const [analyticsWorstSellers, setAnalyticsWorstSellers] = useState([])
  const [analyticsDailySales, setAnalyticsDailySales] = useState([]) // for Analytics bar chart (sales trend)
  // Supplier & Store Sales (Manager API)
  const [supplierReport, setSupplierReport] = useState([])
  const [storeSalesReport, setStoreSalesReport] = useState(null)
  // Analytics Intelligence (Manager API)
  const [salesTrend, setSalesTrend] = useState(null)
  const [salesTrendPeriod, setSalesTrendPeriod] = useState('weekly')
  const [pricingImpact, setPricingImpact] = useState([])
  const [wastePrediction, setWastePrediction] = useState([])
  const [inventoryStock, setInventoryStock] = useState([])
  const [inventoryExpiry, setInventoryExpiry] = useState([])
  const [inventoryWaste, setInventoryWaste] = useState([])
  const [transactionOversightData, setTransactionOversightData] = useState([])
  const [reportsLoading, setReportsLoading] = useState(false)

  useEffect(() => {
    if (path.includes('purchase-history')) {
      ownerApiService.getPurchaseOrders().then((res) => {
        if (res.ok && Array.isArray(res.data))
          setPurchaseHistoryReportData(res.data.map((po) => ({
            id: po.poNumber || String(po.purchaseOrderId),
            supplier: po.supplierName,
            items: po.itemsCount,
            totalAmount: typeof po.totalAmount === 'number' ? `₱${po.totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : po.totalAmount,
            status: (po.status || '').charAt(0).toUpperCase() + (po.status || '').slice(1),
            date: po.createdAt ? new Date(po.createdAt).toLocaleDateString('en-US') : '—',
            receivedDate: po.receivedAt ? new Date(po.receivedAt).toLocaleDateString('en-US') : '—',
          })))
        else setPurchaseHistoryReportData([])
      })
    }
    if (path.includes('payment-history')) {
      ownerApiService.getSubscriptionHistory().then((res) => {
        if (res.ok && Array.isArray(res.data))
          setPaymentHistoryReportData(res.data.map((s) => {
            const raw = (s.status || '').toLowerCase()
            const payStatus = raw === 'active' ? 'Active' : raw === 'scheduled' ? 'Scheduled' : raw === 'cancelled' ? 'Cancelled' : 'Paid'
            return {
              id: `PAY-${s.subscriptionId}`,
              description: `${s.planName} - Monthly`,
              amount: `₱${Number(s.planPrice).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`,
              status: payStatus,
              date: s.startDate ? new Date(s.startDate).toLocaleDateString('en-US') : '—',
              method: s.paymentMethod || '—',
            }
          }))
        else setPaymentHistoryReportData([])
      })
    }
  }, [path])

  // Effective subTab for fetch: when path changed, use default for that path so first load fetches immediately
  const effectiveSubTab = path === 'manager' && !['stockIn', 'stockOut', 'supplierReport', 'storeSales'].includes(subTab) ? 'stockIn'
    : path === 'cashier' && !['transactions', 'refunds'].includes(subTab) ? 'transactions'
    : path === 'accounting' && !['dailySales', 'taxReport', 'profitLoss', 'expenses'].includes(subTab) ? 'dailySales'
    : path === 'analytics' && !['bestSellers', 'worstSellers', 'salesTrend', 'pricingImpact', 'wastePrediction'].includes(subTab) ? 'bestSellers'
    : path === 'inventory' && !['stock', 'expiry', 'waste'].includes(subTab) ? 'stock'
    : subTab

  // Fetch DB-backed reports when path, subTab, or date range changes
  useEffect(() => {
    const from = appliedRange.from || (dateRange.start ? toLocalDateString(dateRange.start) : null)
    const to = appliedRange.to || (dateRange.end ? toLocalDateString(dateRange.end) : null)
    const fromDt = from ? new Date(from + 'T00:00:00') : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const toDt = to ? new Date(to + 'T23:59:59') : new Date()
    const tab = effectiveSubTab

    const run = async () => {
      setReportsLoading(true)
      try {
        if (path === 'manager' && tab === 'stockIn') {
          const res = await ownerApiService.getReportStockIn(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setManagerStockIn(raw.map((r) => ({ id: r.id, product: r.product, supplier: r.supplier, quantity: r.quantity, date: fmtDate(r.date) })))
        } else if (path === 'manager' && tab === 'stockOut') {
          const res = await ownerApiService.getReportStockOut(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setManagerStockOut(raw.map((r) => ({ id: r.id, product: r.product, reason: r.reason, quantity: r.quantity, date: fmtDate(r.date) })))
        } else if (path === 'cashier' && tab === 'transactions') {
          const res = await ownerApiService.getReportTransactions(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setCashierTransactions(raw.map((r) => ({ id: r.id, cashier: r.cashier, items: r.items, total: fmt(r.total), paymentMethod: r.paymentMethod, date: fmtDate(r.date), time: fmtTime(r.time) })))
        } else if (path === 'cashier' && tab === 'refunds') {
          const res = await ownerApiService.getReportRefunds(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setCashierRefunds(raw.map((r) => ({ id: r.id, transaction: r.transaction, cashier: r.cashier, amount: fmt(r.amount), reason: r.reason, date: fmtDate(r.date) })))
        } else if (path === 'accounting' && tab === 'dailySales') {
          const res = await ownerApiService.getReportDailySales(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setAccountingDailySales(raw.map((r) => ({ date: fmtDate(r.date), transactions: r.transactions, totalSales: fmt(r.totalSales), returns: fmt(r.returns), netSales: fmt(r.netSales) })))
        } else if (path === 'accounting' && tab === 'taxReport') {
          const res = await ownerApiService.getReportTaxReport(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setAccountingTaxReport(raw.map((r) => ({ id: r.id, description: r.description, period: r.period, amount: fmt(r.amount), status: (r.status || 'Filed').charAt(0).toUpperCase() + (r.status || '').slice(1) })))
        } else if (path === 'accounting' && tab === 'profitLoss') {
          const res = await ownerApiService.getReportProfitLoss(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setAccountingProfitLoss(raw.map((r) => ({ category: r.category, subcategory: r.subcategory || '', amount: fmt(r.amount) })))
        } else if (path === 'accounting' && tab === 'expenses') {
          const res = await ownerApiService.getReportExpenses(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setAccountingExpenses(raw.map((r) => ({ id: r.id, description: r.description, amount: fmt(r.amount), category: r.category, date: fmtDate(r.date), loggedBy: r.loggedBy })))
        } else if (path === 'analytics' && (tab === 'bestSellers' || tab === 'worstSellers')) {
          const [resBest, resWorst, resDaily] = await Promise.all([
            ownerApiService.getReportBestSellers(fromDt, toDt, 10),
            ownerApiService.getReportWorstSellers(fromDt, toDt, 10),
            ownerApiService.getReportDailySales(fromDt, toDt),
          ])
          const rawBest = (resBest.ok && Array.isArray(resBest.data)) ? resBest.data : []
          const rawWorst = (resWorst.ok && Array.isArray(resWorst.data)) ? resWorst.data : []
          const rawDaily = (resDaily.ok && Array.isArray(resDaily.data)) ? resDaily.data : []
          setAnalyticsBestSellers(rawBest.map((r) => ({ rank: r.rank, product: r.product, category: r.category, unitsSold: r.unitsSold, revenue: fmt(r.revenue) })))
          setAnalyticsWorstSellers(rawWorst.map((r) => ({ rank: r.rank, product: r.product, category: r.category, unitsSold: r.unitsSold, revenue: fmt(r.revenue) })))
          setAnalyticsDailySales(rawDaily)
        } else if (path === 'analytics' && tab === 'salesTrend') {
          try {
            const data = await managerApi.getSalesTrend(salesTrendPeriod, from, to)
            setSalesTrend(data)
          } catch { setSalesTrend(null) }
        } else if (path === 'analytics' && tab === 'pricingImpact') {
          try {
            const data = await managerApi.getPricingImpact()
            setPricingImpact(Array.isArray(data) ? data : [])
          } catch { setPricingImpact([]) }
        } else if (path === 'analytics' && tab === 'wastePrediction') {
          try {
            const data = await managerApi.getWasteRisk(from, to)
            setWastePrediction(Array.isArray(data) ? data : [])
          } catch { setWastePrediction([]) }
        } else if (path === 'manager' && tab === 'supplierReport') {
          try {
            const data = await managerApi.getSupplierReport()
            setSupplierReport(Array.isArray(data) ? data : [])
          } catch { setSupplierReport([]) }
        } else if (path === 'manager' && tab === 'storeSales') {
          try {
            const data = await managerApi.getStoreSalesReport()
            setStoreSalesReport(data && typeof data === 'object' ? data : null)
          } catch { setStoreSalesReport(null) }
        }
        if (path === 'inventory' && tab === 'stock') {
          const res = await ownerApiService.getReportStockOverview()
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setInventoryStock(raw.map((r) => ({ id: r.id, name: r.name, category: r.category, brand: r.brand, quantity: r.quantity, minStock: r.minStock, unit: r.unit || 'pcs', costPrice: fmt(r.costPrice), sellingPrice: fmt(r.sellingPrice), status: r.status })))
        } else if (path === 'inventory' && tab === 'expiry') {
          const res = await ownerApiService.getReportExpiry()
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setInventoryExpiry(raw.map((r) => ({ id: r.id, product: r.product, sku: r.sku, category: r.category, quantity: r.quantity, expiryDate: r.expiryDate ? (typeof r.expiryDate === 'string' ? r.expiryDate : new Date(r.expiryDate).toISOString().slice(0, 10)) : '—', daysLeft: r.daysLeft, status: r.status })))
        } else if (path === 'inventory' && tab === 'waste') {
          const res = await ownerApiService.getReportWaste(fromDt, toDt)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setInventoryWaste(raw.map((r) => ({ id: r.id, product: r.product, sku: r.sku, reason: r.reason, quantity: r.quantity, unit: r.unit || 'pcs', valueAt: fmt(r.valueAt), date: fmtDate(r.date), handledBy: r.handledBy })))
        } else if (path === 'transactions') {
          const res = await ownerApiService.getReportTransactionOversight(fromDt, toDt, txFilter !== 'All' ? txFilter.toLowerCase() : undefined)
          const raw = (res.ok && Array.isArray(res.data)) ? res.data : []
          setTransactionOversightData(raw.map((r) => ({ ...r, status: (r.status || 'Completed').charAt(0).toUpperCase() + (r.status || 'completed').slice(1) })))
        }
      } finally {
        setReportsLoading(false)
      }
    }
    if (path === 'manager' || path === 'cashier' || path === 'accounting' || path === 'analytics' || path === 'inventory' || path === 'transactions') run()
  }, [path, subTab, effectiveSubTab, appliedRange.from, appliedRange.to, dateRange.start, dateRange.end, txFilter, salesTrendPeriod])

  // When the report route changes, reset context and open the default sub‑tab
  useEffect(() => {
    setReportTypeDropdownOpen(false)
    setStatusFilter('All')
    setAppliedRange({ from: '', to: '' })
    setSearchQuery('')
    setViewingItem(null)
    setViewTx(null)
    setTxFilter('All')
    if (isManager) setSubTab('stockIn')
    else if (isCashier) setSubTab('transactions')
    else if (isAccounting) setSubTab('dailySales')
    else if (isAnalytics) setSubTab('bestSellers')
    else if (isInventory) setSubTab('stock')
    else setSubTab('')
  }, [path])

  // Close the filter dropdown when user clicks outside its wrapper
  useEffect(() => { if (!filterOpen) return; const h = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false) }; document.addEventListener('click', h); return () => document.removeEventListener('click', h) }, [filterOpen])
  // Close report type dropdown when user clicks outside
  useEffect(() => { if (!reportTypeDropdownOpen) return; const h = (e) => { if (reportTypeDropdownRef.current && !reportTypeDropdownRef.current.contains(e.target)) setReportTypeDropdownOpen(false) }; document.addEventListener('click', h); return () => document.removeEventListener('click', h) }, [reportTypeDropdownOpen])

  // Reset all filters (date, search, status, tx filter) to defaults
  const resetFilters = () => {
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedRange({ from: '', to: '' })
    setStatusFilter('All')
    setSearchQuery('')
    setTxFilter('All')
  }

  /* ─── Title and subtitle ─── */
  const title = isManager ? 'Manager Reports' : isCashier ? 'Cashier Reports' : isAccounting ? 'Accounting Reports'
    : isAnalytics ? 'Analytics' : isPurchaseHistory ? 'Purchase History' : isPaymentHistory ? 'Payment History'
    : isInventory ? 'Inventory' : isTransactions ? 'Transaction Oversight' : 'Reports'
  const subtitle = isManager ? 'Stock In / Stock Out monitoring and inventory movement accountability.'
    : isCashier ? 'Transactions, total sales, refunds, and void summaries.'
    : isAccounting ? 'Tax, Profit & Loss, Expense, Daily Sales, and Income reports.'
    : isAnalytics ? 'Sales trends, pricing impact, waste vs. profit, and best/worst sellers.'
    : isPurchaseHistory ? 'View all completed and pending purchase transactions from suppliers.'
    : isPaymentHistory ? 'All billing transactions and invoices for your subscription.'
    : isInventory ? 'Stock levels, expiry tracking, and waste monitoring at a glance.'
    : isTransactions ? 'Full visibility into all store transactions across cashiers.'
    : ''

  /* ─── Sub-tabs ─── */
  const subTabs = isManager
    ? [{ key: 'stockIn', label: 'Stock In' }, { key: 'stockOut', label: 'Stock Out' }, { key: 'supplierReport', label: 'Supplier & Purchasing' }, { key: 'storeSales', label: 'Store Sales & Performance' }]
    : isCashier
      ? [{ key: 'transactions', label: 'Transactions' }, { key: 'refunds', label: 'Refunds & Voids' }]
      : isAccounting
        ? [{ key: 'dailySales', label: 'Daily Sales' }, { key: 'taxReport', label: 'Tax Report' }, { key: 'profitLoss', label: 'P&L' }, { key: 'expenses', label: 'Expenses' }]
        : isAnalytics
          ? [{ key: 'bestSellers', label: 'Best Sellers' }, { key: 'worstSellers', label: 'Worst Sellers' }, { key: 'salesTrend', label: 'Sales Trend Analysis' }, { key: 'pricingImpact', label: 'Pricing Impact Analysis' }, { key: 'wastePrediction', label: 'Waste Prediction' }]
          : isInventory
            ? [{ key: 'stock', label: 'Stock Overview' }, { key: 'expiry', label: 'Expiry Overview' }, { key: 'waste', label: 'Waste Summary' }]
            : []

  /* ─── Table data + columns (from DB via API) ─── */
  let tableData = []
  let columns = []

  if (isManager && subTab === 'stockIn') {
    tableData = managerStockIn; columns = ['Product', 'Supplier', 'Quantity', 'Date']
  } else if (isManager && subTab === 'stockOut') {
    tableData = managerStockOut; columns = ['Product', 'Reason', 'Quantity', 'Date']
  } else if (isManager && subTab === 'supplierReport') {
    tableData = supplierReport.map((s) => ({ supplier_name: s.supplier_name, status: s.status || 'active', total_orders: s.total_orders, fulfillment_rate: s.fulfillment_rate + '%', total_spending: fmt(s.total_spending), avg_order_value: fmt(s.avg_order_value), last_order_date: s.last_order_date ? fmtDate(s.last_order_date) : '—' }))
    columns = ['Supplier', 'Orders', 'Fulfillment', 'Total Spending', 'Avg Order', 'Last Order']
  } else if (isManager && subTab === 'storeSales') {
    const ws = Array.isArray(storeSalesReport?.weeklySales) ? storeSalesReport.weeklySales : []
    tableData = ws.map((w) => ({ period: w.period, revenue: fmt(w.revenue), transactions: w.transactions, avg_transaction: fmt(w.avg_transaction), units_sold: w.units_sold, growth: w.growth || '—' }))
    columns = ['Period', 'Revenue', 'Transactions', 'Avg Transaction', 'Units Sold', 'Growth']
  } else if (isCashier && subTab === 'transactions') {
    tableData = cashierTransactions; columns = ['Transaction', 'Cashier', 'Total', 'Payment']
  } else if (isCashier && subTab === 'refunds') {
    tableData = cashierRefunds; columns = ['Refund', 'Cashier', 'Amount', 'Date']
  } else if (isAccounting && subTab === 'dailySales') {
    tableData = accountingDailySales; columns = ['Date', 'Transactions', 'Total Sales', 'Net Sales']
  } else if (isAccounting && subTab === 'taxReport') {
    tableData = accountingTaxReport; columns = ['Description', 'Period', 'Amount', 'Status']
  } else if (isAccounting && subTab === 'profitLoss') {
    tableData = accountingProfitLoss; columns = ['Category', 'Subcategory', 'Amount', '']
  } else if (isAccounting && subTab === 'expenses') {
    tableData = accountingExpenses; columns = ['Description', 'Category', 'Amount', 'Date']
  } else if (isAnalytics && (subTab === 'bestSellers' || subTab === 'worstSellers')) {
    tableData = subTab === 'worstSellers' ? analyticsWorstSellers : analyticsBestSellers
    columns = ['Rank', 'Product', 'Units Sold', 'Revenue']
  } else if (isAnalytics && subTab === 'salesTrend') {
    const best = salesTrend?.bestSelling ?? []
    tableData = best.map((b, i) => ({ rank: i + 1, product: b.name, sold: b.sold, revenue: fmt(b.revenue) }))
    columns = ['Rank', 'Product', 'Units Sold', 'Revenue']
  } else if (isAnalytics && subTab === 'pricingImpact') {
    tableData = pricingImpact.map((p) => ({ product: p.product, old_price: fmt(p.old_price), new_price: fmt(p.new_price), sales_before: p.sales_before, sales_after: p.sales_after, margin_before: p.margin_before + '%', margin_after: p.margin_after + '%' }))
    columns = ['Product', 'Old Price', 'New Price', 'Sales Before', 'Sales After', 'Margin Before', 'Margin After']
  } else if (isAnalytics && subTab === 'wastePrediction') {
    tableData = wastePrediction.map((w) => ({ product: w.product_name, expiry_date: w.expiry_date, days_left: w.days_left, stock: w.stock_remaining, cost_price: fmt(w.cost_price), selling_price: fmt(w.selling_price), estimated_loss: fmt(w.estimated_loss) }))
    columns = ['Product', 'Expiry Date', 'Days Left', 'Stock', 'Cost Price', 'Selling Price', 'Est. Loss']
  } else if (isPurchaseHistory) {
    tableData = purchaseHistoryReportData; columns = ['PO Number', 'Supplier', 'Status', 'Total Amount']
  } else if (isPaymentHistory) {
    tableData = paymentHistoryReportData; columns = ['Transaction', 'Description', 'Status', 'Amount']
  } else if (isInventory && subTab === 'stock') {
    tableData = inventoryStock; columns = ['Product', 'Category', 'Status', 'Quantity']
  } else if (isInventory && subTab === 'expiry') {
    tableData = inventoryExpiry; columns = ['Product', 'Category', 'Status', 'Expiry Date']
  } else if (isInventory && subTab === 'waste') {
    tableData = inventoryWaste; columns = ['Product', 'Reason', 'Quantity', 'Value Lost']
  }

  /* ─── Filtering (date + search + status for applicable views) ─── */
  const applyDateFilter = (data) => {
    if (!appliedRange.from && !appliedRange.to) return data
    return data.filter((item) => {
      const dateField = item.date || item.period || item.expiryDate
      if (!dateField) return true
      const parsed = new Date(dateField)
      if (isNaN(parsed.getTime())) return true
      const ds = toLocalDateString(parsed)
      if (appliedRange.from && ds < appliedRange.from) return false
      if (appliedRange.to && ds > appliedRange.to) return false
      return true
    })
  }

  const applySearch = (data) => {
    if (!searchQuery.trim()) return data
    const q = searchQuery.toLowerCase()
    return data.filter((i) => Object.values(i).some((v) => typeof v === 'string' && v.toLowerCase().includes(q)))
  }

  const applyStatus = (data) => {
    if (statusFilter === 'All') return data
    return data.filter((i) => i.status === statusFilter)
  }

  // Transaction oversight: data from API; filter by search and date client-side
  const filteredTx = isTransactions ? transactionOversightData.filter(tx => {
    if (searchQuery && !(
      String(tx.sale_id).includes(searchQuery) ||
      (tx.cashier || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (tx.payment_method || '').toLowerCase().includes(searchQuery.toLowerCase())
    )) return false
    if (appliedRange.from || appliedRange.to) {
      const d = new Date(tx.sale_date)
      if (appliedRange.from && d < new Date(appliedRange.from)) return false
      if (appliedRange.to) { const end = new Date(appliedRange.to); end.setHours(23, 59, 59, 999); if (d > end) return false }
    }
    return true
  }) : []

  const filteredTableData = isTransactions ? filteredTx : applyStatus(applySearch(applyDateFilter(tableData)))

  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(isTransactions ? filteredTx.length : filteredTableData.length)
  // Reset page index whenever the active sub‑tab or filtered dataset size changes
  useEffect(() => { setPage(1) }, [subTab, filteredTableData.length, setPage])
  const pageData = isTransactions
    ? (filteredTx.length <= TABLE_PAGE_SIZE ? filteredTx : slice(filteredTx))
    : (filteredTableData.length <= TABLE_PAGE_SIZE ? filteredTableData : slice(filteredTableData))

  /* ─── Filter options for purchase/payment/inventory ─── */
  const getFilterOptions = () => {
    if (isPurchaseHistory) return ['All', 'Completed', 'Pending', 'Cancelled']
    if (isPaymentHistory) return ['All', 'Paid', 'Failed']
    if (isInventory && subTab === 'stock') return ['All', 'In Stock', 'Low Stock', 'Out of Stock']
    if (isInventory && subTab === 'expiry') return ['All', 'Good', 'Near Expiry', 'Critical', 'Expired']
    if (isInventory && subTab === 'waste') return ['All', 'Expired', 'Damaged', 'Spillage']
    return null
  }
  const filterOptions = getFilterOptions()

  /* ─── Summary cards (from current report data) ─── */
  const summaryCards = isManager && subTab === 'stockIn' ? (() => {
    const totalQty = managerStockIn.reduce((s, r) => s + (Number(r.quantity) || 0), 0)
    const suppliers = new Set(managerStockIn.map(r => r.supplier).filter(Boolean)).size
    return [
      { label: 'Restock Events', value: String(managerStockIn.length) },
      { label: 'Total Units In', value: String(totalQty) },
      { label: 'Suppliers Used', value: String(suppliers) },
      { label: 'Avg Qty / Order', value: managerStockIn.length ? String(Math.round(totalQty / managerStockIn.length)) : '—' },
    ]
  })() : isManager && subTab === 'stockOut' ? (() => {
    const totalQty = managerStockOut.reduce((s, r) => s + (Number(r.quantity) || 0), 0)
    const products = new Set(managerStockOut.map(r => r.product).filter(Boolean)).size
    return [
      { label: 'Adjustments Made', value: String(managerStockOut.length) },
      { label: 'Total Units Out', value: String(totalQty) },
      { label: 'Products Affected', value: String(products) },
      { label: 'Most Recent', value: managerStockOut.length > 0 ? managerStockOut[0].date : '—' },
    ]
  })() : isManager && subTab === 'supplierReport' ? (() => {
    const totalSpending = supplierReport.reduce((s, r) => s + (r.total_spending || 0), 0)
    const totalOrders = supplierReport.reduce((s, r) => s + (r.total_orders || 0), 0)
    const avgFulfillment = supplierReport.length ? Math.round(supplierReport.reduce((s, r) => s + (r.fulfillment_rate || 0), 0) / supplierReport.length) : 0
    return [
      { label: 'Total Suppliers', value: String(supplierReport.length) },
      { label: 'Total Orders', value: String(totalOrders) },
      { label: 'Total Spending', value: fmt(totalSpending) },
      { label: 'Avg Fulfillment', value: avgFulfillment + '%' },
    ]
  })() : isManager && subTab === 'storeSales' ? (() => {
    const totalRev = Number(storeSalesReport?.totalRevenue ?? 0)
    const totalTx = Number(storeSalesReport?.totalTransactions ?? 0)
    const ws = Array.isArray(storeSalesReport?.weeklySales) ? storeSalesReport.weeklySales : []
    const totalUnits = ws.reduce((s, w) => s + (w.units_sold ?? w.unitsSold ?? 0), 0)
    return [
      { label: 'Total Revenue', value: fmt(totalRev) },
      { label: 'Transactions', value: String(totalTx) },
      { label: 'Avg Transaction', value: totalTx > 0 ? fmt(Math.round(totalRev / totalTx)) : '—' },
      { label: 'Units Sold', value: String(totalUnits) },
    ]
  })() : isCashier && subTab === 'transactions' ? (() => {
    const toNum = (r) => parseFloat(String(r.total).replace(/[₱,\s]/g, '')) || 0
    const total = cashierTransactions.reduce((s, r) => s + toNum(r), 0)
    const cashCount = cashierTransactions.filter(r => (r.paymentMethod || '').toLowerCase() === 'cash').length
    const paypalCount = cashierTransactions.filter(r => (r.paymentMethod || '').toLowerCase() === 'paypal').length
    return [
      { label: 'Total Transactions', value: String(cashierTransactions.length) },
      { label: 'Total Sales', value: fmt(total) },
      { label: 'Cash Payments', value: String(cashCount) },
      { label: 'Online Payments', value: String(paypalCount) },
    ]
  })() : isCashier && subTab === 'refunds' ? (() => {
    const toNum = (r) => parseFloat(String(r.amount).replace(/[₱,\s]/g, '')) || 0
    const total = cashierRefunds.reduce((s, r) => s + toNum(r), 0)
    return [
      { label: 'Total Refunds', value: String(cashierRefunds.length) },
      { label: 'Total Refunded', value: fmt(total) },
      { label: 'Avg Refund', value: cashierRefunds.length ? fmt(total / cashierRefunds.length) : '—' },
      { label: 'Most Recent', value: cashierRefunds.length > 0 ? cashierRefunds[0].date : '—' },
    ]
  })() : isAnalytics && subTab === 'salesTrend' ? (() => {
    const totalRev = salesTrend?.totalRevenue ?? 0
    const txCount = salesTrend?.transactionCount ?? 0
    const aov = salesTrend?.averageOrderValue ?? 0
    return [
      { label: 'Total Revenue', value: fmt(totalRev) },
      { label: 'Transactions', value: String(txCount) },
      { label: 'Avg Order Value', value: fmt(aov) },
      { label: 'Period', value: (salesTrend?.periodDays ?? 30) + ' days' },
    ]
  })() : isAnalytics && subTab === 'pricingImpact' ? [
    { label: 'Price Changes', value: String(pricingImpact.length) },
    { label: 'Avg Sales Before', value: pricingImpact.length ? String(Math.round(pricingImpact.reduce((s, p) => s + (p.sales_before || 0), 0) / pricingImpact.length)) : '—' },
    { label: 'Avg Sales After', value: pricingImpact.length ? String(Math.round(pricingImpact.reduce((s, p) => s + (p.sales_after || 0), 0) / pricingImpact.length)) : '—' },
    { label: 'Avg Margin After', value: pricingImpact.length ? Math.round(pricingImpact.reduce((s, p) => s + (p.margin_after || 0), 0) / pricingImpact.length) + '%' : '—' },
  ] : isAnalytics && subTab === 'wastePrediction' ? (() => {
    const totalLoss = wastePrediction.reduce((s, w) => s + (w.estimated_loss || 0), 0)
    const critical = wastePrediction.filter(w => (w.days_left ?? 999) <= 7).length
    return [
      { label: 'At-Risk Products', value: String(wastePrediction.length) },
      { label: 'Critical (≤7 days)', value: String(critical) },
      { label: 'Total Stock At Risk', value: String(wastePrediction.reduce((s, w) => s + (w.stock_remaining || 0), 0)) },
      { label: 'Estimated Loss', value: fmt(totalLoss) },
    ]
  })() : isAnalytics ? (() => {
    const best = analyticsBestSellers
    const totalUnits = best.reduce((s, r) => s + (Number(r.unitsSold) || 0), 0)
    const totalRev = best.reduce((s, r) => { const m = (typeof r.revenue === 'string' && r.revenue.startsWith('₱')) ? parseFloat(r.revenue.replace(/[₱,\s]/g, '')) : r.revenue; return s + (Number(m) || 0) }, 0)
    return [
      { label: 'Total Products Sold', value: String(totalUnits) },
      { label: 'Total Revenue (top 10)', value: fmt(totalRev) },
      { label: 'Best Sellers Count', value: String(best.length) },
      { label: 'Waste Loss', value: '—' },
    ]
  })() : isAccounting && subTab === 'dailySales' ? (() => {
    const ds = accountingDailySales
    const periodSales = ds.reduce((s, r) => s + (parseFloat(String(r.totalSales).replace(/[₱,\s]/g, '')) || 0), 0)
    const returns = ds.reduce((s, r) => s + (parseFloat(String(r.returns).replace(/[₱,\s]/g, '')) || 0), 0)
    const net = ds.reduce((s, r) => s + (parseFloat(String(r.netSales).replace(/[₱,\s]/g, '')) || 0), 0)
    return [
      { label: 'Period Sales', value: fmt(periodSales) },
      { label: 'Avg. Daily', value: ds.length ? fmt(periodSales / ds.length) : '—' },
      { label: 'Total Returns', value: fmt(returns) },
      { label: 'Net Sales', value: fmt(net) },
    ]
  })() : isInventory && subTab === 'stock' ? [
    { label: 'Total Products', value: String(inventoryStock.length) },
    { label: 'In Stock', value: String(inventoryStock.filter(s => s.status === 'In Stock').length) },
    { label: 'Low Stock', value: String(inventoryStock.filter(s => s.status === 'Low Stock').length) },
    { label: 'Out of Stock', value: String(inventoryStock.filter(s => s.status === 'Out of Stock').length) },
  ] : isInventory && subTab === 'expiry' ? [
    { label: 'Total Tracked', value: String(inventoryExpiry.length) },
    { label: 'Good', value: String(inventoryExpiry.filter(s => s.status === 'Good').length) },
    { label: 'Near Expiry', value: String(inventoryExpiry.filter(s => s.status === 'Near Expiry').length) },
    { label: 'Expired/Critical', value: String(inventoryExpiry.filter(s => s.status === 'Expired' || s.status === 'Critical').length) },
  ] : isInventory && subTab === 'waste' ? (() => {
    const totalLoss = inventoryWaste.reduce((s, r) => s + (parseFloat(String(r.valueAt).replace(/[₱,\s]/g, '')) || 0), 0)
    return [
      { label: 'Total Waste', value: String(inventoryWaste.length) },
      { label: 'Expired', value: String(inventoryWaste.filter(w => (w.reason || '').toLowerCase().includes('expir')).length) },
      { label: 'Damaged', value: String(inventoryWaste.filter(w => (w.reason || '').toLowerCase().includes('damag')).length) },
      { label: 'Total Loss', value: fmt(totalLoss) },
    ]
  })() : isTransactions ? (() => {
    const txs = transactionOversightData
    const completedTxs = txs.filter(t => (t.status || '').toLowerCase() === 'completed')
    const today = new Date().toISOString().slice(0, 10)
    const todayTxs = txs.filter(t => (t.sale_date && String(t.sale_date).slice(0, 10)) === today)
    const todayCompleted = todayTxs.filter(t => (t.status || '').toLowerCase() === 'completed')
    return [
      { label: "Today's Revenue", value: fmt(todayCompleted.reduce((s, t) => s + (t.total_amount || 0), 0)) },
      { label: "Today's Transactions", value: String(todayTxs.length) },
      { label: 'Avg Transaction', value: completedTxs.length ? fmt(completedTxs.reduce((s, t) => s + (t.total_amount || 0), 0) / completedTxs.length) : '—' },
      { label: 'Refunds / Voids', value: String(txs.filter(t => (t.status || '').toLowerCase() !== 'completed').length) },
    ]
  })() : null

  /* ─── RENDER ─── */
  return (
    <div className="admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay">
      <div className={viewingItem || viewTx ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        {/* Section header describing the active report scope */}
        <SectionHeader title={title} subtitle={subtitle} />

        {/* Summary cards */}
        {summaryCards && (
          <div className="admin-stats-grid" style={{ marginBottom: '24px' }}>
            {summaryCards.map((stat, idx) => (
              <Card key={idx} className="admin-stat-card admin-stat-card--box" hover>
                <div className="admin-stat-card-row admin-stat-card-row--top">
                  <p className="admin-stat-label">{stat.label}</p>
                  <div className={`admin-stat-icon ${idx === 0 ? 'admin-stat-icon--emerald' : idx === 3 ? 'admin-stat-icon--amber' : 'admin-stat-icon--blue'}`}>
                    {isTransactions
                      ? (idx === 0 ? <DollarSign size={20} /> : idx === 1 ? <ShoppingCart size={20} /> : idx === 2 ? <TrendingUp size={20} /> : <RotateCcw size={20} />)
                      : isInventory
                        ? (subTab === 'waste' ? <Trash2 size={20} /> : subTab === 'expiry' ? <AlertTriangle size={20} /> : <Package size={20} />)
                      : isManager
                        ? <Package size={20} />
                      : isCashier
                        ? (subTab === 'transactions' ? <ShoppingCart size={20} /> : <RotateCcw size={20} />)
                        : <DollarSign size={20} />}
                  </div>
                </div>
                <h3 className="admin-stat-value" style={
                  (isTransactions && idx === 3) || (isCashier && subTab === 'refunds' && idx === 1)
                    ? { color: 'rgba(239,68,68,0.95)' } : undefined
                }>{stat.value}</h3>
              </Card>
            ))}
          </div>
        )}

        {/* Report type dropdown (Manager, Cashier, Accounting, Inventory, Analytics) — opens directly below the button */}
        {subTabs.length > 0 && (
          <div className="admin-toolbar-filter-dropdown-wrap" ref={reportTypeDropdownRef} style={{ marginBottom: '20px', display: 'inline-block', position: 'relative' }}>
            <button
              type="button"
              className="admin-btn admin-btn-apply-filter"
              onClick={() => setReportTypeDropdownOpen((o) => !o)}
              aria-expanded={reportTypeDropdownOpen}
              style={{ minWidth: 220, justifyContent: 'space-between' }}
            >
              <span>{subTabs.find((t) => t.key === subTab)?.label ?? subTabs[0]?.label ?? 'Select report'}</span>
              <ChevronDown size={18} style={{ opacity: reportTypeDropdownOpen ? 1 : 0.7 }} />
            </button>
            {reportTypeDropdownOpen && (
              <div className="admin-toolbar-filter-dropdown" style={{ minWidth: 220, left: 0, right: 'auto', top: '100%', marginTop: 4 }}>
                <div className="admin-toolbar-filter-dropdown-label">Report type</div>
                {subTabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={subTab === tab.key ? 'active' : ''}
                    onClick={() => { setSubTab(tab.key); setReportTypeDropdownOpen(false) }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Analytics charts — driven by report data (daily sales, best/worst sellers) */}
        {isAnalytics && (subTab === 'bestSellers' || subTab === 'worstSellers') && (
          <div className="admin-dashboard-charts-grid" style={{ marginBottom: '24px' }}>
            <Card className="admin-chart-card">
              <div className="admin-chart-header"><h3 className="admin-chart-title">Sales Trend</h3></div>
              <EChartsBar
                ref={chartRefAnalyticsBar}
                categories={analyticsDailySales.length > 0 ? analyticsDailySales.slice(0, 31).map((r) => fmtDate(r.date)).reverse() : ['No data']}
                series={analyticsDailySales.length > 0 ? analyticsDailySales.slice(0, 31).map((r) => Number(r.totalSales) || 0).reverse() : [0]}
                height={220}
                valueFormatter="₱%sk"
              />
              <div className="admin-chart-interpretation"><strong>Data:</strong> Daily total sales for the selected date range. Use the date filter above to change the period.</div>
            </Card>
            <Card className="admin-chart-card">
              <div className="admin-chart-header"><h3 className="admin-chart-title">Revenue: Best vs Worst Sellers</h3></div>
              <EChartsPie
                ref={chartRefAnalyticsPie}
                data={(() => {
                  const toNum = (r) => typeof r.revenue === 'string' ? parseFloat(String(r.revenue).replace(/[₱,\s]/g, '')) || 0 : Number(r.revenue) || 0
                  const bestRev = analyticsBestSellers.reduce((s, r) => s + toNum(r), 0)
                  const worstRev = analyticsWorstSellers.reduce((s, r) => s + toNum(r), 0)
                  const total = bestRev + worstRev
                  if (total <= 0) return [{ name: 'No sales in range', value: 100 }]
                  return [
                    { name: 'Top 10 Best Sellers', value: Math.round((bestRev / total) * 100) },
                    { name: 'Top 10 Worst Sellers', value: Math.round((worstRev / total) * 100) },
                  ]
                })()}
                height={220}
              />
              <div className="admin-chart-pie-legend" style={{ marginTop: 8, display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
                <span><em style={{ background: 'rgba(16, 185, 129, 0.8)' }} /> Best Sellers (revenue)</span>
                <span><em style={{ background: 'rgba(239, 68, 68, 0.8)' }} /> Worst Sellers (revenue)</span>
              </div>
              <div className="admin-chart-interpretation"><strong>Data:</strong> Revenue from top 10 best and worst sellers in the selected date range.</div>
            </Card>
          </div>
        )}

        {/* Sales Trend chart + period selector */}
        {isAnalytics && subTab === 'salesTrend' && (
          <div style={{ marginBottom: '24px' }}>
            <div style={{ marginBottom: 12 }}>
              <select className="admin-select" value={salesTrendPeriod} onChange={(e) => setSalesTrendPeriod(e.target.value)} style={{ maxWidth: 220 }}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly (by day of week)</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <Card className="admin-chart-card">
              <div className="admin-chart-header"><h3 className="admin-chart-title">Sales Chart ({salesTrendPeriod})</h3></div>
              <EChartsBar
                categories={(salesTrend?.categories ?? []).length > 0 ? salesTrend.categories : ['No data']}
                series={(salesTrend?.series ?? []).length > 0 ? salesTrend.series : [0]}
                height={260}
                valueFormatter="₱%s"
              />
            </Card>
          </div>
        )}

        {/* Store Sales: category breakdown cards */}
        {isManager && subTab === 'storeSales' && storeSalesReport && (
          <div style={{ marginBottom: '24px' }}>
            {Array.isArray(storeSalesReport.categorySales) && storeSalesReport.categorySales.length > 0 && (
              <>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.9)', marginBottom: 12 }}>Sales by Category</h3>
                <div className="admin-stats-grid" style={{ marginBottom: 16 }}>
                  {storeSalesReport.categorySales.slice(0, 8).map((cat, i) => (
                    <Card key={i} className="admin-stat-card admin-stat-card--box" hover>
                      <p className="admin-stat-label">{cat.category}</p>
                      <h3 className="admin-stat-value" style={{ fontSize: '1.1rem' }}>{fmt(cat.revenue)}</h3>
                      <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', margin: 0 }}>{cat.units} units • {cat.pct}% • Top: {cat.top_product}</p>
                    </Card>
                  ))}
                </div>
              </>
            )}
            {Array.isArray(storeSalesReport.topProducts) && storeSalesReport.topProducts.length > 0 && (
              <>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'rgba(255,255,255,0.9)', marginBottom: 12 }}>Top Products</h3>
                <div className="admin-stats-grid" style={{ marginBottom: 16 }}>
                  {storeSalesReport.topProducts.slice(0, 8).map((p, i) => (
                    <Card key={i} className="admin-stat-card admin-stat-card--box" hover>
                      <p className="admin-stat-label">{p.name}</p>
                      <h3 className="admin-stat-value" style={{ fontSize: '1.1rem' }}>{fmt(p.revenue)}</h3>
                      <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', margin: 0 }}>{p.sold} sold • {p.margin}% margin • {p.category}</p>
                    </Card>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Table card with toolbar */}
        <Card className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="admin-search-row">
              <div className="admin-toolbar-left">
                {/* Free‑text search across all visible report fields */}
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input type="text" placeholder="Search..." className="admin-input admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                  {searchQuery.trim() !== '' && (<button type="button" className="admin-search-clear" onClick={() => setSearchQuery('')}><X size={16} /></button>)}
                </div>
                {/* Date range picker, filter dropdown, and transaction pills */}
                <div className="admin-date-filters admin-date-filters--drp">
                  <label className="admin-toolbar-status-label">Date range</label>
                  <div className="admin-drp-and-reset">
                    <DateRangePicker
                      value={dateRange}
                      onChange={(range) => { setDateRange(range); setAppliedRange({ from: range.start ? toLocalDateString(range.start) : '', to: range.end ? toLocalDateString(range.end) : '' }) }}
                      onApply={() => {}}
                      placeholder="Select date range"
                    />
                    <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetFilters}><RefreshCcw size={18} /></button>
                    {/* Status/Category filter dropdown */}
                    {filterOptions && (
                      <div className="admin-toolbar-filter-dropdown-wrap" ref={filterRef}>
                        <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only" onClick={() => setFilterOpen((o) => !o)}><Filter size={18} /></button>
                        {filterOpen && (
                          <div className="admin-toolbar-filter-dropdown">
                            <div className="admin-toolbar-filter-dropdown-label">Status</div>
                            {filterOptions.map((opt) => (<button key={opt} type="button" className={statusFilter === opt ? 'active' : ''} onClick={() => { setStatusFilter(opt); setFilterOpen(false) }}>{opt}</button>))}
                          </div>
                        )}
                      </div>
                    )}
                    {/* Transaction status pills */}
                    {isTransactions && (
                      <div className="admin-filter-pills" style={{ display: 'flex', gap: '6px', marginLeft: '8px' }}>
                        {TX_FILTERS.map(f => (
                          <button key={f} type="button" className={`admin-pill ${txFilter === f ? 'admin-pill--active' : ''}`} onClick={() => setTxFilter(f)}>{f}</button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="admin-toolbar-right">
                <div className="admin-toolbar-actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
                    onClick={async () => {
                      const getChartData = (ref, title) => {
                        try {
                          const inst = ref?.current?.getEchartsInstance?.()
                          return inst ? { dataUrl: inst.getDataURL({ type: 'png', pixelRatio: 2 }), title } : null
                        } catch { return null }
                      }
                      const chartItems = [
                        getChartData(chartRefAnalyticsBar, 'Sales Trend'),
                        getChartData(chartRefAnalyticsPie, 'Waste vs. Profit'),
                      ].filter((c) => c?.dataUrl)
                      if (isTransactions) {
                        const columns = ['TXN ID', 'Date', 'Time', 'Cashier', 'Items', 'Payment', 'Status', 'Total']
                        const rows = filteredTx.map((tx) => [
                          `#${tx.sale_id}`,
                          new Date(tx.sale_date).toLocaleDateString(),
                          new Date(tx.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                          tx.cashier || '—',
                          String(tx.items_count ?? tx.items ?? 0),
                          tx.payment_method || '—',
                          tx.status || 'Completed',
                          fmt(tx.total_amount),
                        ])
                        await exportReportToPdf({
                          title: 'Transaction Oversight',
                          subtitle: `Exported ${new Date().toLocaleString()} • ${filteredTx.length} transaction(s)`,
                          filename: 'owner-transactions.pdf',
                          sections: [
                            {
                              charts: chartItems,
                              tables: [{ columns, rows }],
                            },
                          ],
                        })
                      } else {
                        const data = filteredTableData
                        const columns = data.length && typeof data[0] === 'object' && data[0] !== null ? Object.keys(data[0]).filter((k) => typeof data[0][k] !== 'object' || data[0][k] === null) : ['Data']
                        const rows = data.map((item) => (columns.length ? columns.map((c) => (item[c] != null ? String(item[c]).slice(0, 60) : '—')) : ['—']))
                        await exportReportToPdf({
                          title: title || 'Owner Report',
                          subtitle: `Exported ${new Date().toLocaleString()} • ${data.length} row(s)`,
                          filename: 'owner-report.pdf',
                          sections: [
                            {
                              charts: chartItems,
                              tables: [{
                                columns: columns.length ? columns : ['Value'],
                                rows,
                              }],
                            },
                          ],
                        })
                      }
                    }}
                  >
                    <FileDown size={18} /> Export to PDF
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ─── TABLE ─── */}
          {reportsLoading && (isManager || isCashier || isAccounting || isAnalytics || isInventory || isTransactions) ? (
            <div className="admin-table-wrap" style={{ padding: '40px', textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>
              Loading report data...
            </div>
          ) : isTransactions ? (
            /* Transaction Oversight table */
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>TXN ID</th>
                    <th>Date & Time</th>
                    <th>Cashier</th>
                    <th>Items</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.length === 0 ? (
                    <tr><td colSpan={8} className="admin-table-empty" style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No transactions found.</td></tr>
                  ) : pageData.map(tx => (
                    <tr key={tx.sale_id}>
                      <td className="admin-table-cell" style={{ fontFamily: 'monospace', fontWeight: 600 }}>#{tx.sale_id}</td>
                      <td className="admin-table-cell">{new Date(tx.sale_date).toLocaleDateString()} {new Date(tx.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                      <td className="admin-table-cell">{tx.cashier}</td>
                      <td className="admin-table-cell">{tx.items_count} items</td>
                      <td><TxBadge status={tx.payment_method} /></td>
                      <td><TxBadge status={tx.status} /></td>
                      <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700 }}>₱{tx.total_amount.toLocaleString()}</td>
                      <td><div className="admin-table-actions"><button type="button" className="admin-icon-btn admin-btn-view" title="View Details" onClick={() => setViewTx(tx)}><FileSearch size={18} /></button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            /* Standard table for all other report types */
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr>{columns.map((col, i) => (<th key={i}>{col}</th>))}{(isPurchaseHistory || isPaymentHistory || isInventory) && <th>Action</th>}</tr></thead>
                <tbody>
                  {pageData.length > 0 ? pageData.map((item, idx) => (
                    <tr key={idx}>
                      {/* Manager: Stock In */}
                      {isManager && subTab === 'stockIn' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{item.product.charAt(0)}</div><div><div className="admin-table-name">{item.product}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.supplier}</td><td>{item.quantity}</td><td>{item.date}</td></>)}
                      {/* Manager: Stock Out */}
                      {isManager && subTab === 'stockOut' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{item.product.charAt(0)}</div><div><div className="admin-table-name">{item.product}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.reason}</td><td>{item.quantity}</td><td>{item.date}</td></>)}
                      {/* Manager: Supplier Report */}
                      {isManager && subTab === 'supplierReport' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{(item.supplier_name || 'S').charAt(0)}</div><div><div className="admin-table-name">{item.supplier_name}</div><div className="admin-table-muted">{item.status}</div></div></div></td><td>{item.total_orders}</td><td>{item.fulfillment_rate}</td><td>{item.total_spending}</td><td>{item.avg_order_value}</td><td>{item.last_order_date}</td></>)}
                      {/* Manager: Store Sales */}
                      {isManager && subTab === 'storeSales' && (<><td>{item.period}</td><td>{item.revenue}</td><td>{item.transactions}</td><td>{item.avg_transaction}</td><td>{item.units_sold}</td><td>{item.growth}</td></>)}
                      {/* Cashier: Transactions */}
                      {isCashier && subTab === 'transactions' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">T</div><div><div className="admin-table-name">{item.id}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.cashier}</td><td>{item.total}</td><td>{item.paymentMethod}</td></>)}
                      {/* Cashier: Refunds */}
                      {isCashier && subTab === 'refunds' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">R</div><div><div className="admin-table-name">{item.id}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.cashier}</td><td>{item.amount}</td><td>{item.date}</td></>)}
                      {/* Accounting: Daily Sales */}
                      {isAccounting && subTab === 'dailySales' && (<><td>{item.date}</td><td>{item.transactions}</td><td>{item.totalSales}</td><td>{item.netSales}</td></>)}
                      {/* Accounting: Tax */}
                      {isAccounting && subTab === 'taxReport' && (<><td>{item.description}</td><td>{item.period}</td><td>{item.amount}</td><td><Badge status={item.status === 'Paid' ? 'Active' : 'Pending'} /></td></>)}
                      {/* Accounting: P&L */}
                      {isAccounting && subTab === 'profitLoss' && (() => {
                        const isHighlight = item.category === 'Net Profit' || item.category === 'Gross Profit'
                        const amtNum = parseFloat(String(item.amount).replace(/[₱,\s]/g, '')) || 0
                        const netColor = item.category === 'Net Profit'
                          ? (amtNum >= 0 ? 'rgba(34,197,94,0.95)' : 'rgba(239,68,68,0.9)')
                          : item.category === 'Gross Profit' ? 'rgba(167,139,250,0.9)' : 'inherit'
                        return (<><td style={{ fontWeight: isHighlight ? 700 : 400, color: netColor }}>{item.category}</td><td style={{ color: 'rgba(255,255,255,0.5)' }}>{item.subcategory}</td><td style={{ fontWeight: isHighlight ? 700 : 400, color: netColor }}>{item.amount}</td><td></td></>)
                      })()}
                      {/* Accounting: Expenses */}
                      {isAccounting && subTab === 'expenses' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">E</div><div><div className="admin-table-name">{item.description}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.category}</td><td>{item.amount}</td><td>{item.date}</td></>)}
                      {/* Analytics: Best/Worst Sellers */}
                      {isAnalytics && (subTab === 'bestSellers' || subTab === 'worstSellers') && (<><td style={{ fontWeight: 700, color: 'rgba(167,139,250,0.9)' }}>#{item.rank}</td><td><div className="admin-table-user"><div className="admin-table-avatar">{item.product.charAt(0)}</div><div><div className="admin-table-name">{item.product}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.unitsSold}</td><td>{item.revenue}</td></>)}
                      {/* Analytics: Sales Trend (best selling table) */}
                      {isAnalytics && subTab === 'salesTrend' && (<><td style={{ fontWeight: 700, color: 'rgba(167,139,250,0.9)' }}>#{item.rank}</td><td><div className="admin-table-user"><div className="admin-table-avatar">{(item.product || 'P').charAt(0)}</div><div><div className="admin-table-name">{item.product}</div></div></div></td><td>{item.sold}</td><td>{item.revenue}</td></>)}
                      {/* Analytics: Pricing Impact */}
                      {isAnalytics && subTab === 'pricingImpact' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{(item.product || 'P').charAt(0)}</div><div><div className="admin-table-name">{item.product}</div></div></div></td><td>{item.old_price}</td><td>{item.new_price}</td><td>{item.sales_before}</td><td>{item.sales_after}</td><td>{item.margin_before}</td><td>{item.margin_after}</td></>)}
                      {/* Analytics: Waste Prediction */}
                      {isAnalytics && subTab === 'wastePrediction' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{(item.product || 'W').charAt(0)}</div><div><div className="admin-table-name">{item.product}</div></div></div></td><td>{item.expiry_date}</td><td style={{ color: (item.days_left ?? 999) <= 7 ? 'rgba(239,68,68,0.9)' : (item.days_left ?? 999) <= 30 ? 'rgba(245,158,11,0.9)' : 'inherit', fontWeight: 700 }}>{item.days_left} days</td><td>{item.stock}</td><td>{item.cost_price}</td><td>{item.selling_price}</td><td style={{ color: 'rgba(239,68,68,0.9)', fontWeight: 700 }}>{item.estimated_loss}</td></>)}
                      {/* Purchase History */}
                      {isPurchaseHistory && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{item.id.charAt(0)}</div><div><div className="admin-table-name">{item.id}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.supplier}</td><td><Badge status={item.status} /></td><td>{item.totalAmount}</td><td><div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => setViewingItem(item)} className="admin-btn-view" /></div></td></>)}
                      {/* Payment History */}
                      {isPaymentHistory && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{item.id.charAt(0)}</div><div><div className="admin-table-name">{item.id}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.description}</td><td><Badge status={item.status} /></td><td>{item.amount}</td><td><div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => setViewingItem(item)} className="admin-btn-view" /></div></td></>)}
                      {/* Inventory: Stock */}
                      {isInventory && subTab === 'stock' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{item.name.charAt(0)}</div><div><div className="admin-table-name">{item.name}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.category}</td><td><Badge status={item.status === 'In Stock' ? 'Active' : item.status === 'Low Stock' ? 'Pending' : 'Inactive'} /></td><td>{item.quantity}</td><td><div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => setViewingItem(item)} className="admin-btn-view" /></div></td></>)}
                      {/* Inventory: Expiry */}
                      {isInventory && subTab === 'expiry' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{item.product.charAt(0)}</div><div><div className="admin-table-name">{item.product}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.category}</td><td><Badge status={item.status === 'Good' ? 'Active' : item.status === 'Near Expiry' ? 'Pending' : 'Inactive'} /></td><td>{item.expiryDate}</td><td><div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => setViewingItem(item)} className="admin-btn-view" /></div></td></>)}
                      {/* Inventory: Waste */}
                      {isInventory && subTab === 'waste' && (<><td><div className="admin-table-user"><div className="admin-table-avatar">{item.product.charAt(0)}</div><div><div className="admin-table-name">{item.product}</div><div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div></div></div></td><td>{item.reason}</td><td>{item.quantity} {item.unit}</td><td>{item.valueAt}</td><td><div className="admin-table-actions"><IconButton icon={FileSearch} title="View" onClick={() => setViewingItem(item)} className="admin-btn-view" /></div></td></>)}
                    </tr>
                  )) : (<tr><td colSpan={columns.length + ((isPurchaseHistory || isPaymentHistory || isInventory) ? 1 : 0)} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No data available.</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        </Card>
      </div>

      {/* ─── View Detail Modal (Purchase History, Payment History, Inventory) ─── */}
      {viewingItem && (
        <div className="admin-modal-backdrop" onClick={() => setViewingItem(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">
                {isPurchaseHistory ? 'Purchase Order Details' : isPaymentHistory ? 'Payment Details'
                  : isInventory && subTab === 'stock' ? 'Stock Details' : isInventory && subTab === 'expiry' ? 'Expiry Details' : 'Waste Details'}
              </h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewingItem(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              {/* Purchase History detail */}
              {isPurchaseHistory && (<>
                <div className="admin-modal-field"><label>PO Number</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.id}</p></div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Supplier</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.supplier}</p></div>
                  <div className="admin-modal-field"><label>Items</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.items}</p></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Total Amount</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.totalAmount}</p></div>
                  <div className="admin-modal-field"><label>Status</label><div style={{ marginTop: '4px' }}><Badge status={viewingItem.status} /></div></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Order Date</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.date}</p></div>
                  <div className="admin-modal-field"><label>Received Date</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.receivedDate}</p></div>
                </div>
              </>)}
              {/* Payment History detail */}
              {isPaymentHistory && (<>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Transaction ID</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.id}</p></div>
                  <div className="admin-modal-field"><label>Date</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.date}</p></div>
                </div>
                <div className="admin-modal-field"><label>Description</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.description}</p></div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Amount</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.amount}</p></div>
                  <div className="admin-modal-field"><label>Status</label><div style={{ marginTop: '4px' }}><Badge status={viewingItem.status} /></div></div>
                </div>
                <div className="admin-modal-field"><label>Payment Method</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.method}</p></div>
              </>)}
              {/* Inventory: Stock detail */}
              {isInventory && subTab === 'stock' && (<>
                <div className="admin-modal-field"><label>Product</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.name}</p></div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Category</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.category}</p></div>
                  <div className="admin-modal-field"><label>Brand</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.brand}</p></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Quantity</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.quantity} {viewingItem.unit}</p></div>
                  <div className="admin-modal-field"><label>Min Stock</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.minStock}</p></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Cost Price</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.costPrice}</p></div>
                  <div className="admin-modal-field"><label>Selling Price</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.sellingPrice}</p></div>
                </div>
              </>)}
              {/* Inventory: Expiry detail */}
              {isInventory && subTab === 'expiry' && (<>
                <div className="admin-modal-field"><label>Product</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.product}</p></div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Category</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.category}</p></div>
                  <div className="admin-modal-field"><label>Quantity</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.quantity}</p></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Expiry Date</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.expiryDate}</p></div>
                  <div className="admin-modal-field"><label>Days Left</label><p style={{ color: viewingItem.daysLeft < 0 ? 'rgba(239,68,68,0.9)' : viewingItem.daysLeft < 10 ? 'rgba(245,158,11,0.9)' : 'rgba(255,255,255,0.9)', margin: '4px 0 0', fontWeight: 700 }}>{viewingItem.daysLeft < 0 ? `${Math.abs(viewingItem.daysLeft)} days overdue` : `${viewingItem.daysLeft} days`}</p></div>
                </div>
              </>)}
              {/* Inventory: Waste detail */}
              {isInventory && subTab === 'waste' && (<>
                <div className="admin-modal-field"><label>Product</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.product}</p></div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Reason</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.reason}</p></div>
                  <div className="admin-modal-field"><label>Quantity</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.quantity} {viewingItem.unit}</p></div>
                </div>
                <div className="admin-modal-field-row">
                  <div className="admin-modal-field"><label>Value Lost</label><p style={{ color: 'rgba(239,68,68,0.9)', margin: '4px 0 0', fontWeight: 700 }}>{viewingItem.valueAt}</p></div>
                  <div className="admin-modal-field"><label>Handled By</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.handledBy}</p></div>
                </div>
                <div className="admin-modal-field"><label>Date</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingItem.date}</p></div>
              </>)}
            </div>
            <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewingItem(null)}>Close</button></div>
          </div>
        </div>
      )}

      {/* ─── Transaction Detail Modal ─── */}
      {viewTx && (
        <div className="admin-modal-backdrop" onClick={() => setViewTx(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Transaction #{viewTx.sale_id}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewTx(null)}><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><p className="admin-field-label">Date</p><p className="admin-field-value">{new Date(viewTx.sale_date).toLocaleDateString()}</p></div>
                <div><p className="admin-field-label">Time</p><p className="admin-field-value">{new Date(viewTx.sale_date).toLocaleTimeString()}</p></div>
                <div><p className="admin-field-label">Cashier</p><p className="admin-field-value">{viewTx.cashier}</p></div>
                <div><p className="admin-field-label">Payment</p><TxBadge status={viewTx.payment_method} /></div>
                <div><p className="admin-field-label">Status</p><TxBadge status={viewTx.status} /></div>
                <div><p className="admin-field-label">Total</p><p className="admin-field-value" style={{ fontWeight: 700, fontSize: '1.2rem' }}>₱{viewTx.total_amount.toLocaleString()}</p></div>
              </div>
              <div style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                <p className="admin-field-label" style={{ marginBottom: 10 }}>Items Purchased</p>
                {viewTx.items.map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.9rem', color: 'rgba(255,255,255,0.85)' }}>
                    <span>{item.qty}x {item.name}</span>
                    <span style={{ fontWeight: 600 }}>₱{(item.qty * item.price).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
