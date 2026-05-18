/* ============================================================
   FILE: _shared.jsx
   PURPOSE: Shared constants, components, and hooks used across
            Manager module components.
   ============================================================ */

import React, { useState, useEffect, useRef } from 'react'
import {
  Search,
  X,
  FileDown,
  Filter,
  RefreshCcw,
} from 'lucide-react'
import { DateRangePicker } from '../../admin/DateRangePicker'
import { analyticsEngine } from '../../../services/analyticsEngine'
import { marketPriceService } from '../../../services/marketPriceService'
import '../../admin/admin-ui.css'
import { toLocalDateString } from '../../../utils/dateUtils'

/* ----------------------------------------------------------
   BADGE COMPONENT
   Maps status strings to CSS classes for consistent status display
   across tables (Active, Pending, Critical, etc.)
   ---------------------------------------------------------- */
export const BADGE_MAP = {
  Active: 'admin-badge admin-badge--active',
  Inactive: 'admin-badge admin-badge--inactive',
  Low: 'admin-badge admin-badge--low',
  Critical: 'admin-badge admin-badge--critical',
  Normal: 'admin-badge admin-badge--normal',
  Expiring: 'admin-badge admin-badge--expiring',
  Expired: 'admin-badge admin-badge--expired',
  Pending: 'admin-badge admin-badge--pending',
  Approved: 'admin-badge admin-badge--approved',
  Received: 'admin-badge admin-badge--received',
  Cancelled: 'admin-badge admin-badge--cancelled',
  Rejected: 'admin-badge admin-badge--rejected',
  'Stock In': 'admin-badge admin-badge--stock-in',
  'Stock Out': 'admin-badge admin-badge--stock-out',
  IN: 'admin-badge admin-badge--stock-in',
  OUT: 'admin-badge admin-badge--stock-out',
  ADJUSTMENT: 'admin-badge admin-badge--adjustment',
  Adjustment: 'admin-badge admin-badge--adjustment',
  Completed: 'admin-badge admin-badge--completed',
  Refunded: 'admin-badge admin-badge--refunded',
  Voided: 'admin-badge admin-badge--voided',
  Cash: 'admin-badge admin-badge--cash',
  PayPal: 'admin-badge admin-badge--paypal',
  Open: 'admin-badge admin-badge--open',
  Closed: 'admin-badge admin-badge--closed',
  Refund: 'admin-badge admin-badge--refund',
  Void: 'admin-badge admin-badge--void',
  Escalated: 'admin-badge admin-badge--escalated',
  Paid: 'admin-badge admin-badge--paid',
  Finalized: 'admin-badge admin-badge--paid',
}

/* Renders a status badge with appropriate styling based on status key */
export function ManagerBadge({ status, label }) {
  const cls = BADGE_MAP[status] || 'admin-badge admin-badge--inactive'
  return <span className={cls}>{label || status}</span>
}

/* ----------------------------------------------------------
   COMPONENT: TableToolbar
   Reusable toolbar for data tables - provides search, date range picker,
   status filter dropdown, PDF export, and slot for extra actions.
   Matches admin module pattern for consistency.
   ---------------------------------------------------------- */
export function TableToolbar({
  searchTerm,
  onSearchChange,
  searchPlaceholder = 'Search...',
  dateRange,
  onDateRangeChange,
  onResetDate,
  filterOpen,
  onFilterToggle,
  filterRef,
  filterOptions,
  filterValue,
  onFilterSelect,
  onApplyFilter,
  onResetAll,
  extraActions,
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
              <button
                type="button"
                className="admin-search-clear"
                onClick={() => onSearchChange('')}
                title="Clear search"
                aria-label="Clear search"
              >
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
              <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={onResetDate} title="Reset date to present" aria-label="Reset date">
                <RefreshCcw size={18} />
              </button>
              <div className="admin-toolbar-filter-dropdown-wrap" ref={filterRef}>
                <button
                  type="button"
                  className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only"
                  onClick={onFilterToggle}
                  title="Filter"
                  aria-label="Filter"
                  aria-expanded={filterOpen}
                >
                  <Filter size={18} />
                </button>
                {filterOpen && (
                  <div className="admin-toolbar-filter-dropdown">
                    <div className="admin-toolbar-filter-dropdown-label">Status</div>
                    {filterOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={filterValue === opt ? 'active' : ''}
                        onClick={() => onFilterSelect(opt)}
                      >
                        {opt}
                      </button>
                    ))}
                    <button type="button" onClick={onResetAll}>Reset all</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="admin-toolbar-right">
          <div className="admin-toolbar-actions">
            <button
              type="button"
              className="admin-btn admin-btn-primary admin-toolbar-export-pdf"
              onClick={onExportPdf ?? (() => window.print())}
              title="Export to PDF"
              aria-label="Export to PDF"
            >
              <FileDown size={18} /> Export to PDF
            </button>
            {extraActions}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------
   HOOK: useTableToolbar
   Reusable state and handlers for table filtering.
   Returns search term, date range, status filter, and inRange()
   helper for date filtering. Also provides toolbarProps for TableToolbar.
   ---------------------------------------------------------- */
export function useTableToolbar(statusOptions = ['All']) {
  /* Returns current month date range as default (1st of month to today) */
  const getDefaultRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 1)
    return { start, end: now }
  }

  const [searchTerm, setSearchTerm] = useState('')
  const [dateRange, setDateRange] = useState(() => getDefaultRange())
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)

  /* Close filter dropdown when clicking outside */
  useEffect(() => {
    if (!filterOpen) return
    const handleClick = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [filterOpen])

  /* Update date range and applied date strings for filtering */
  const handleDateChange = (range) => {
    setDateRange(range)
    setAppliedFrom(range.start ? toLocalDateString(range.start) : '')
    setAppliedTo(range.end ? toLocalDateString(range.end) : '')
  }

  /* Apply current date range and status filter, close dropdown */
  const applyFilters = (range) => {
    const r = range || dateRange
    setAppliedFrom(r.start ? toLocalDateString(r.start) : '')
    setAppliedTo(r.end ? toLocalDateString(r.end) : '')
    setFilterOpen(false)
  }

  /* Reset to default date range and clear all filters */
  const resetDate = () => {
    const def = getDefaultRange()
    setDateRange(def)
    setAppliedFrom('')
    setAppliedTo('')
    setStatusFilter('All')
    setFilterOpen(false)
  }

  /* Check if a date string (YYYY-MM-DD) falls within applied range */
  const inRange = (dateStr) => {
    if (!appliedFrom && !appliedTo) return true
    const d = dateStr.slice(0, 10)
    if (appliedFrom && d < appliedFrom) return false
    if (appliedTo && d > appliedTo) return false
    return true
  }

  return {
    searchTerm, setSearchTerm,
    dateRange, handleDateChange,
    appliedFrom, appliedTo,
    statusFilter, setStatusFilter,
    filterOpen, setFilterOpen, filterRef,
    applyFilters, resetDate, inRange,
    toolbarProps: {
      searchTerm,
      onSearchChange: setSearchTerm,
      dateRange,
      onDateRangeChange: handleDateChange,
      onResetDate: resetDate,
      filterOpen,
      onFilterToggle: () => setFilterOpen(o => !o),
      filterRef,
      filterOptions: statusOptions,
      filterValue: statusFilter,
      onFilterSelect: (opt) => { setStatusFilter(opt); setFilterOpen(false) },
      onApplyFilter: applyFilters,
      onResetAll: resetDate,
    },
  }
}

/* ----------------------------------------------------------
   MOCK DATA (based on ERD - Entity Relationship Diagram)
   Used for development/demo when backend API is not connected.
   ---------------------------------------------------------- */

/* Product catalog with name, category, brand, pricing, stock, expiry */
export const MOCK_PRODUCTS = [
  { product_id: 101, product_name: 'Hydrating Facial Serum', category_name: 'Skincare', brand_name: 'GlowLab', cost_price: 450, selling_price: 899, status: 'Active', expiry_date: '2026-12-15', current_stock: 45 },
  { product_id: 102, product_name: 'Matte Lipstick - Ruby', category_name: 'Cosmetics', brand_name: 'LuxeVisage', cost_price: 200, selling_price: 450, status: 'Active', expiry_date: '2027-06-20', current_stock: 2 },
  { product_id: 103, product_name: 'Vitamin C Day Cream', category_name: 'Skincare', brand_name: 'NaturePure', cost_price: 600, selling_price: 1200, status: 'Active', expiry_date: '2026-08-10', current_stock: 120 },
  { product_id: 104, product_name: 'Rose Perfume 50ml', category_name: 'Fragrance', brand_name: 'ScentEssence', cost_price: 800, selling_price: 1500, status: 'Active', expiry_date: '2028-01-01', current_stock: 8 },
  { product_id: 105, product_name: 'Aloe Vera Gel 300ml', category_name: 'Skincare', brand_name: 'NaturePure', cost_price: 150, selling_price: 350, status: 'Active', expiry_date: '2026-03-15', current_stock: 5 },
]

/* Inventory levels with min thresholds and stock status (Normal/Low/Critical) */
export const MOCK_INVENTORY = [
  { product_id: 101, product_name: 'Hydrating Facial Serum', current_stock: 45, min_level: 20, expiry_date: '2026-12-15', status: 'Normal' },
  { product_id: 102, product_name: 'Matte Lipstick - Ruby', current_stock: 2, min_level: 15, expiry_date: '2027-06-20', status: 'Critical' },
  { product_id: 103, product_name: 'Vitamin C Day Cream', current_stock: 120, min_level: 30, expiry_date: '2026-08-10', status: 'Normal' },
  { product_id: 104, product_name: 'Rose Perfume 50ml', current_stock: 8, min_level: 10, expiry_date: '2028-01-01', status: 'Low' },
  { product_id: 105, product_name: 'Aloe Vera Gel 300ml', current_stock: 5, min_level: 20, expiry_date: '2026-03-15', status: 'Critical' },
]

/* Products nearing or past expiry with suggested actions (Discount/Dispose) */
export const MOCK_EXPIRY = [
  { product_id: 105, product_name: 'Aloe Vera Gel 300ml', expiry_date: '2026-03-15', stock_remaining: 5, days_left: 36, category: '30days', suggested_action: 'Discount' },
  { product_id: 201, product_name: 'Organic Toner', expiry_date: '2026-02-14', stock_remaining: 12, days_left: 7, category: '7days', suggested_action: 'Discount' },
  { product_id: 202, product_name: 'Night Repair Cream', expiry_date: '2026-02-10', stock_remaining: 8, days_left: 3, category: '7days', suggested_action: 'Dispose' },
  { product_id: 203, product_name: 'Anti-Aging Serum', expiry_date: '2026-02-05', stock_remaining: 3, days_left: -2, category: 'expired', suggested_action: 'Dispose' },
  { product_id: 204, product_name: 'Moisturizing Lotion', expiry_date: '2026-03-01', stock_remaining: 20, days_left: 22, category: '30days', suggested_action: 'Discount' },
]

/* Stock adjustment records with quantity changes and reasons */
export const MOCK_ADJUSTMENTS = [
  { adjustment_id: 'ADJ-001', product_name: 'Hydrating Facial Serum', current_stock: 45, quantity_change: -2, reason: 'Damaged Goods', type: 'Damage', adjusted_by: 'Manager', created_at: '2026-02-01T10:30:00' },
  { adjustment_id: 'ADJ-002', product_name: 'Matte Lipstick - Ruby', current_stock: 2, quantity_change: +10, reason: 'Inventory Count Correction', type: 'Correction', adjusted_by: 'Manager', created_at: '2026-01-28T14:15:00' },
  { adjustment_id: 'ADJ-003', product_name: 'Aloe Vera Gel 300ml', current_stock: 5, quantity_change: -5, reason: 'Expired Items Removed', type: 'Expired', adjusted_by: 'Manager', created_at: '2026-01-25T09:00:00' },
]

/* Supplier directory (owner-managed, manager can view) */
export const MOCK_SUPPLIERS = [
  { supplier_id: 1, supplier_name: 'BeautySupplies Inc.', contact_info: 'contact@beautysupplies.com', address: '123 Commerce Blvd, Manila', status: true, total_orders: 15 },
  { supplier_id: 2, supplier_name: 'Global Cosmetics', contact_info: 'sales@globalcosmetics.com', address: '456 Trade Ave, Cebu', status: true, total_orders: 8 },
  { supplier_id: 3, supplier_name: 'Pure Organics Ltd.', contact_info: 'orders@pureorganics.com', address: '789 Green St, Davao', status: true, total_orders: 12 },
]

/* Manager-submitted supplier requests awaiting owner approval */
export const MOCK_SUPPLIER_REQUESTS = [
  {
    request_id: 'SR-2026-001',
    supplier_name: 'K-Beauty Direct',
    contact_info: 'orders@kbeautydirect.com',
    address: '22 Seoul Ave, Makati',
    reason: 'Expanding Korean skincare product line — offers competitive bulk pricing and exclusive K-beauty brands not available from current suppliers.',
    status: 'Pending',
    submitted_by: 'Manager',
    submitted_at: '2026-02-06T10:00:00',
    reviewed_by: null,
    reviewed_at: null,
    notes: '',
  },
  {
    request_id: 'SR-2026-002',
    supplier_name: 'EcoBeauty Wholesale',
    contact_info: 'info@ecobeauty.ph',
    address: '88 Green Commerce Park, Quezon City',
    reason: 'Organic and eco-friendly product demand increasing. This supplier specializes in sustainable beauty products with competitive margins.',
    status: 'Approved',
    submitted_by: 'Manager',
    submitted_at: '2026-01-20T14:30:00',
    reviewed_by: 'Owner',
    reviewed_at: '2026-01-22T09:00:00',
    notes: 'Approved. Added to supplier directory — proceed with initial order.',
  },
  {
    request_id: 'SR-2026-003',
    supplier_name: 'LuxeFrag International',
    contact_info: '+63 917 555 1234',
    address: 'Unit 5, Fragrance Hub, Pasig',
    reason: 'Need a dedicated fragrance supplier for expanding perfume collection.',
    status: 'Rejected',
    submitted_by: 'Manager',
    submitted_at: '2026-01-15T11:00:00',
    reviewed_by: 'Owner',
    reviewed_at: '2026-01-16T16:00:00',
    notes: 'Rejected. ScentEssence already covers our fragrance needs. Revisit if they cannot meet demand.',
  },
]

/* Purchase orders with supplier, items, amounts, status */
export const MOCK_PURCHASE_ORDERS = [
  { purchase_order_id: 'PO-2024-001', supplier_name: 'BeautySupplies Inc.', total_amount: 15000, status: 'Pending', created_at: '2026-02-01T09:00:00', items: [{ product: 'Hydrating Facial Serum', qty: 20, cost: 450 }, { product: 'Matte Lipstick - Ruby', qty: 10, cost: 200 }] },
  { purchase_order_id: 'PO-2024-002', supplier_name: 'Global Cosmetics', total_amount: 8500, status: 'Received', created_at: '2026-01-28T11:30:00', items: [{ product: 'Vitamin C Day Cream', qty: 10, cost: 600 }] },
  { purchase_order_id: 'PO-2024-003', supplier_name: 'Pure Organics Ltd.', total_amount: 12000, status: 'Approved', created_at: '2026-01-25T15:45:00', items: [{ product: 'Aloe Vera Gel 300ml', qty: 50, cost: 150 }] },
]

/* Stock in/out/adjustment movement log with reference IDs */
export const MOCK_INVENTORY_MOVEMENTS = [
  { movement_id: 1, product_name: 'Hydrating Facial Serum', movement_type: 'IN', quantity_change: +50, reference: 'PO-2024-002', created_at: '2026-02-01T10:00:00' },
  { movement_id: 2, product_name: 'Matte Lipstick - Ruby', movement_type: 'OUT', quantity_change: -5, reference: 'SALE-0041', created_at: '2026-02-01T16:00:00' },
  { movement_id: 3, product_name: 'Vitamin C Day Cream', movement_type: 'ADJUSTMENT', quantity_change: -3, reference: 'ADJ-001', created_at: '2026-01-30T14:30:00' },
  { movement_id: 4, product_name: 'Rose Perfume 50ml', movement_type: 'OUT', quantity_change: -2, reference: 'SALE-0039', created_at: '2026-01-29T11:00:00' },
  { movement_id: 5, product_name: 'Aloe Vera Gel 300ml', movement_type: 'IN', quantity_change: +30, reference: 'PO-2024-001', created_at: '2026-01-28T09:00:00' },
]

/* Weekly sales data for charts (Mon-Sun amounts) */
export const MOCK_SALES = [
  { date: 'Mon', amount: 8500 },
  { date: 'Tue', amount: 12400 },
  { date: 'Wed', amount: 9800 },
  { date: 'Thu', amount: 15600 },
  { date: 'Fri', amount: 11200 },
  { date: 'Sat', amount: 18900 },
  { date: 'Sun', amount: 14500 },
]

/* Audit trail of manager actions across modules */
export const MOCK_AUDIT_LOGS = [
  { audit_log_id: 1, module_name: 'Products', action_type: 'UPDATE', created_at: '2026-02-01T10:30:00', details: 'Updated price for Hydrating Facial Serum' },
  { audit_log_id: 2, module_name: 'Inventory', action_type: 'CREATE', created_at: '2026-02-01T09:15:00', details: 'Created stock adjustment ADJ-001' },
  { audit_log_id: 3, module_name: 'Purchase Orders', action_type: 'CREATE', created_at: '2026-01-28T11:00:00', details: 'Created purchase order PO-2024-001' },
  { audit_log_id: 4, module_name: 'Price Adjustment', action_type: 'CREATE', created_at: '2026-02-06T14:30:00', details: 'Submitted price adjustment request PAR-2026-001 for Moisturizing Lotion' },
  { audit_log_id: 5, module_name: 'Inventory', action_type: 'CREATE', created_at: '2026-02-05T11:00:00', details: 'Marked 3 units of Anti-Aging Serum for disposal (expired)' },
]

/* --- Analytics-driven Price Adjustment Suggestions --- */
const PRICING_INPUT_DATA = [
  { name: 'Aloe Vera Gel 300ml', currentPrice: 350, costPrice: 150, salesLast30: 41, stock: 5, daysToExpiry: 36 },
  { name: 'Organic Toner', currentPrice: 580, costPrice: 300, salesLast30: 18, stock: 12, daysToExpiry: 7 },
  { name: 'Hydrating Facial Serum', currentPrice: 899, costPrice: 450, salesLast30: 145, stock: 80, daysToExpiry: null },
  { name: 'Night Repair Cream', currentPrice: 1200, costPrice: 600, salesLast30: 12, stock: 8, daysToExpiry: 3 },
  { name: 'Matte Lipstick - Ruby', currentPrice: 450, costPrice: 180, salesLast30: 87, stock: 2, daysToExpiry: null },
]

export const MOCK_PRICE_SUGGESTIONS = PRICING_INPUT_DATA.map((item, idx) => {
  const marketData = marketPriceService.getMarketData(item.name)
  const recommendation = analyticsEngine.generatePricingRecommendation({
    productName: item.name,
    currentPrice: item.currentPrice,
    costPrice: item.costPrice,
    salesLast30Days: item.salesLast30,
    stockRemaining: item.stock,
    daysToExpiry: item.daysToExpiry,
    marketAvgPrice: marketData?.marketAvgPrice || null,
    competitorPrices: marketData?.competitors || [],
    historicalPriceChanges: item.name === 'Matte Lipstick - Ruby'
      ? [{ oldPrice: 499, newPrice: 450, oldQuantity: 65, newQuantity: 87 }]
      : [],
  })
  const marketPosition = marketData ? marketPriceService.analyzePricePosition(item.name, item.currentPrice) : null
  return {
    id: `SUG-00${idx + 1}`,
    product_name: recommendation.productName,
    current_price: recommendation.currentPrice,
    suggested_price: recommendation.suggestedPrice,
    discount_pct: recommendation.discountPct,
    reason: recommendation.reason,
    source: recommendation.source,
    priority: recommendation.priority,
    estimated_loss_if_unsold: recommendation.estimatedLossIfUnsold,
    confidence: recommendation.confidence,
    current_margin: recommendation.currentMargin,
    projected_margin: recommendation.projectedMargin,
    algorithm: recommendation.algorithm,
    market_avg_price: marketData?.marketAvgPrice || null,
    market_position: marketPosition?.positionLabel || null,
    market_diff_pct: marketPosition?.diffPct || null,
    competitors: marketPosition?.competitorPrices || [],
    demand_index: marketData?.demandIndex || null,
    market_trend: marketData?.trend || null,
    price_history_30d: marketData?.priceHistory30d || null,
  }
})

export const MOCK_PRICE_REQUESTS = [
  {
    request_id: 'PAR-2026-001',
    product_name: 'Moisturizing Lotion',
    current_price: 420,
    requested_price: 336,
    discount_pct: 20,
    reason: 'Expiring in 22 days with 20 units in stock. Recommend 20% discount to accelerate sales before expiry and reduce waste risk. Potential loss if unsold: ₱3,000.',
    source: 'Waste Risk + Expiry Monitoring',
    status: 'Pending',
    submitted_by: 'Manager',
    submitted_at: '2026-02-06T14:30:00',
    reviewed_by: null,
    reviewed_at: null,
    notes: '',
  },
  {
    request_id: 'PAR-2026-002',
    product_name: 'Vitamin C Day Cream',
    current_price: 1200,
    requested_price: 1080,
    discount_pct: 10,
    reason: 'Expiring in 6 months with adequate stock. Proactive 10% reduction based on sales trend analysis to maintain steady sales velocity and prevent future waste buildup.',
    source: 'Sales Trend + Waste Risk',
    status: 'Approved',
    submitted_by: 'Manager',
    submitted_at: '2026-02-03T09:15:00',
    reviewed_by: 'Owner',
    reviewed_at: '2026-02-04T11:00:00',
    notes: 'Approved. Monitor sales impact for 2 weeks.',
  },
  {
    request_id: 'PAR-2026-003',
    product_name: 'Rose Perfume 50ml',
    current_price: 1500,
    requested_price: 1650,
    discount_pct: -10,
    reason: 'High demand with limited stock (8 units). Price increase justified by strong brand positioning and 52 units sold this month. Sales trend supports higher pricing.',
    source: 'Sales Trend + Pricing Impact',
    status: 'Rejected',
    submitted_by: 'Manager',
    submitted_at: '2026-02-01T16:45:00',
    reviewed_by: 'Owner',
    reviewed_at: '2026-02-02T08:30:00',
    notes: 'Rejected. Maintain current pricing — price increase may deter loyal customers during peak season.',
  },
]
