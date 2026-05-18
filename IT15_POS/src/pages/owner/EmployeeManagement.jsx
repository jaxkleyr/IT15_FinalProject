/* ============================================================
   FILE: EmployeeManagement.jsx
   PURPOSE: Unified owner interface for managing Manager, Cashier,
            and Accounting user accounts as well as permission
            requests, including CRUD, archiving, filters, and
            approval workflows.
   ============================================================ */

// Core React hooks for local state, lifecycle, and DOM refs
import { useState, useEffect, useRef } from 'react'
// Router hook to determine which employee sub‑section is active
import { useLocation } from 'react-router-dom'
// Icon set used in tables, toolbars, and modals
import {
  Search, Filter, RefreshCcw, FileDown, Plus, Edit3, Archive, X, Loader2,
  FileSearch, CheckCircle2, XCircle, Power, User, Mail, Phone, Key, Save, ImagePlus, ArrowLeft,
} from 'lucide-react'
// Shared admin components: cards, badges, buttons, headers
import { Card, Badge, IconButton, SectionHeader } from '../admin/AdminComponents'
// Shared date range picker for table filtering
import { DateRangePicker } from '../admin/DateRangePicker'
// Generic pagination logic and pagination bar UI
import { usePagination, PaginationBar } from '../admin/Pagination'
// Owner API (employees, permissions, etc.)
import { ownerApiService } from '../../services/ownerApiService'
import { activityLogger } from '../../services/activityLogger'
import { exportTableToPdf } from '../../utils/exportPdf'
// Base admin/owner styles
import '../admin/admin-ui.css'
import { toLocalDateString } from '../../utils/dateUtils'

// Constant: number of rows per page in the employee table
const TABLE_PAGE_SIZE = 10

// Map API user to table row shape
function mapUserToRow(u) {
  const created = u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
  return {
    id: String(u.userId),
    name: u.fullName || u.email,
    email: u.email,
    contactNumber: u.contactNumber || '—',
    role: u.role,
    status: u.isActive ? 'Active' : 'Archived',
    created,
  }
}

// Map API permission request to table row shape
function mapPermissionToRow(p) {
  const d = p.createdAt ? new Date(p.createdAt) : null
  const date = d ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
  const dateTime = d ? d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'
  return {
    id: String(p.requestId),
    req: p.requestType,
    user: p.userName,
    fullName: p.userName,
    userRole: p.userRole ?? '',
    role: '—',
    status: (p.status || 'pending').charAt(0).toUpperCase() + (p.status || '').slice(1).toLowerCase(),
    date,
    dateTime,
    description: p.notes || '—',
    currentData: p.currentData ?? null,
    requestedData: p.requestedData ?? null,
  }
}

// Helper: default shape for employee create/edit form
const defaultEmployeeForm = () => ({
  lastname: '', firstname: '', middlename: '', username: '', email: '', contactNumber: '', role: '', status: 'Active',
})

// Main component: handles all owner employee management flows
// (Managers, Cashiers, Accounting, and Permission Requests tab).
export function EmployeeManagement() {
  const { pathname } = useLocation()
  const path = pathname.replace(/^\/owner\/employees\/?/, '').replace(/\/$/, '') || 'managers'

  const isManagers = path === 'managers'
  const isCashiers = path === 'cashiers'
  const isAccounting = path === 'accounting'
  const isAdmin = path === 'admin'
  const isPermissions = path === 'permissions'

  const employeeType = isManagers ? 'manager' : isCashiers ? 'cashier' : isAccounting ? 'accounting' : isAdmin ? 'admin' : 'permission'
  const typeLabel = isManagers ? 'Manager' : isCashiers ? 'Cashier' : isAccounting ? 'Accounting' : isAdmin ? 'Admin' : 'Permission'

  const [managersData, setManagersData] = useState([])
  const [cashiersData, setCashiersData] = useState([])
  const [accountingData, setAccountingData] = useState([])
  const [adminData, setAdminData] = useState([])
  const [permissionsData, setPermissionsData] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [listRetryKey, setListRetryKey] = useState(0)

  // Filtering, search, and date range states used by the table
  const [showArchived, setShowArchived] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef(null)
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const getDefaultRange = () => { const now = new Date(); return { start: new Date(now.getFullYear(), 0, 1), end: now } }
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultRange())

  // Modal & dialog state for create/edit/archive and permission flows
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [employeeForm, setEmployeeForm] = useState(defaultEmployeeForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [toastIsError, setToastIsError] = useState(false)
  const [toastExiting, setToastExiting] = useState(false)
  const [viewingPermission, setViewingPermission] = useState(null)
  const [viewingEmployee, setViewingEmployee] = useState(null)
  const [permissionToApprove, setPermissionToApprove] = useState(null)
  const [permissionToReject, setPermissionToReject] = useState(null)
  const [approveLoading, setApproveLoading] = useState(false)
  const [rejectLoading, setRejectLoading] = useState(false)

  // Fetch employees and permissions from API when tab or type changes (or retry)
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setListError(null)
    const roleMap = { managers: 'manager', cashiers: 'cashier', accounting: 'accounting', admin: 'admin' }
    const doFetch = async () => {
      try {
        if (isPermissions) {
          const res = await ownerApiService.getPermissionRequests({ requestType: 'profile_update' })
          if (!cancelled) {
            if (res.ok && Array.isArray(res.data)) {
              // Only show employee requests (exclude owners/admins who submit to superadmin)
              const rows = res.data
                .map(mapPermissionToRow)
                .filter((r) => r.userRole !== 'owner' && r.userRole !== 'admin')
              setPermissionsData(rows)
            } else {
              setPermissionsData([])
              if (!res.ok) setListError(res.message || 'Failed to load permission requests.')
            }
          }
        } else {
          const role = roleMap[path] || 'manager'
          const res = await ownerApiService.getEmployees(role)
          if (!cancelled) {
            const dataArray = Array.isArray(res.data) ? res.data : []
            if (res.ok) {
              const mapped = dataArray.map(mapUserToRow)
              if (path === 'managers') setManagersData(mapped)
              else if (path === 'cashiers') setCashiersData(mapped)
              else if (path === 'accounting') setAccountingData(mapped)
              else if (path === 'admin') setAdminData(mapped)
            } else {
              if (path === 'managers') setManagersData([])
              else if (path === 'cashiers') setCashiersData([])
              else if (path === 'accounting') setAccountingData([])
              else if (path === 'admin') setAdminData([])
              setListError(res.message || 'Failed to load employees. The server may be down or returned an error.')
            }
          }
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    doFetch()
    return () => { cancelled = true }
  }, [path, isPermissions, listRetryKey])

  // Reset all filters and date range when the active employee type tab changes
  useEffect(() => {
    setShowArchived(false)
    setSearchQuery('')
    setStatusFilter('All')
    setAppliedDateFrom('')
    setAppliedDateTo('')
    const def = getDefaultRange()
    setTableDateRange(def)
  }, [employeeType])

  // Close the status filter dropdown when clicking outside its wrapper
  useEffect(() => {
    if (!filterOpen) return
    const handleClick = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false) }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [filterOpen])

  // Auto‑hide toast notifications after a short delay with exit animation
  useEffect(() => {
    if (!toastMessage) return
    const t1 = setTimeout(() => setToastExiting(true), 4500)
    const t2 = setTimeout(() => { setToastMessage(''); setToastExiting(false) }, 5000)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [toastMessage])

  const getRawData = () => {
    if (isManagers) return managersData
    if (isCashiers) return cashiersData
    if (isAccounting) return accountingData
    if (isAdmin) return adminData
    if (isPermissions) return permissionsData
    return []
  }

  const rawData = getRawData()

  // Filter data based on archive, status, search text, and applied date range
  const filteredData = (() => {
    let d = [...rawData]
    if (statusFilter !== 'All') d = d.filter((i) => i.status === statusFilter)
    else if (!isPermissions && showArchived) d = d.filter((i) => i.status === 'Archived')
    else if (!isPermissions) d = d.filter((i) => i.status !== 'Archived')
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      d = d.filter((i) => Object.values(i).some((v) => typeof v === 'string' && v.toLowerCase().includes(q)))
    }
    if (appliedDateFrom || appliedDateTo) {
      d = d.filter((i) => {
        const dateStr = i.created || i.date
        if (!dateStr) return true
        const itemDate = new Date(dateStr)
        if (isNaN(itemDate.getTime())) return true
        const ds = toLocalDateString(itemDate)
        if (appliedDateFrom && ds < appliedDateFrom) return false
        if (appliedDateTo && ds > appliedDateTo) return false
        return true
      })
    }
    return d
  })()

  // Permission requests: pending at top, then accepted/rejected below
  const dataForTable = isPermissions
    ? [...filteredData].sort((a, b) => {
        const pa = (a.status || '').toLowerCase() === 'pending'
        const pb = (b.status || '').toLowerCase() === 'pending'
        if (pa && !pb) return -1
        if (!pa && pb) return 1
        return 0
      })
    : filteredData

  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(dataForTable.length)
  // Whenever the filtered set changes in size, reset pagination
  useEffect(() => { setPage(1) }, [dataForTable.length, setPage])
  const pageData = dataForTable.length <= TABLE_PAGE_SIZE ? dataForTable : slice(dataForTable)

  // Available status filter options differ for employee vs permission tabs
  const statusOptions = isPermissions
    ? ['All', 'Pending', 'Approved', 'Rejected']
    : ['All', 'Active', 'Inactive', 'Archived']

  // Table column headers vary depending on whether we show permissions or users
  const columns = isPermissions
    ? ['Request', 'User', 'Status', 'Date']
    : ['Employee', 'Role', 'Status', 'Created']

  // Fixed role per submodule (no dropdown: each submodule only creates/edits its own role)
  const roleOptions = isManagers
    ? ['Store Manager', 'Asst. Manager']
    : isCashiers
      ? ['Senior Cashier', 'Cashier']
      : isAccounting
        ? ['Head Accountant', 'Accountant', 'Junior Accountant']
        : isAdmin
          ? ['admin']
          : []

  // Reset handler for the date + filters section in the table toolbar
  const resetTableDate = () => {
    const def = getDefaultRange()
    setTableDateRange(def)
    setAppliedDateFrom('')
    setAppliedDateTo('')
    setStatusFilter('All')
    setSearchQuery('')
  }

  // When any modal is open, we blur the background module content
  const showBlur = createOpen || editOpen || Boolean(archiveTarget) || Boolean(viewingPermission) || Boolean(viewingEmployee) || Boolean(permissionToApprove) || Boolean(permissionToReject)

  // ===== CRUD handlers ======================================================

  // Open the create modal and seed form with default values for the active role
  const openCreate = () => {
    setEmployeeForm({ ...defaultEmployeeForm(), role: roleOptions[0] })
    setCreateOpen(true)
  }
  const closeCreate = () => { if (!isSubmitting) setCreateOpen(false) }

  // Open the edit modal for a specific employee, splitting the existing
  // name into first/middle/last where possible.
  const openEdit = (item) => {
    const parts = (item.name || '').trim().split(/\s+/)
    setEmployeeForm({
      firstname: parts[0] || '', middlename: parts.length > 2 ? parts.slice(1, -1).join(' ') : '', lastname: parts.length > 1 ? parts[parts.length - 1] : '',
      username: '', email: item.email || '', contactNumber: item.contactNumber || '', role: item.role || roleOptions[0], status: item.status || 'Active',
    })
    setEditingEmployee(item)
    setEditOpen(true)
  }
  const closeEdit = () => { if (!isSubmitting) { setEditOpen(false); setEditingEmployee(null) } }

  // Canonical role sent to API so backend list filter matches (manager/cashier/accounting)
  const apiRole = employeeType === 'permission' ? employeeForm.role : employeeType

  // Create employee via API (backend requires password; use default for new accounts)
  const handleSubmitCreate = async () => {
    const fullName = [employeeForm.firstname, employeeForm.middlename, employeeForm.lastname].filter(Boolean).join(' ')
    const contactNumber = (employeeForm.contactNumber || '').trim().slice(0, 20)
    if (!fullName.trim()) {
      setToastIsError(true)
      setToastMessage('Please enter at least first or last name.')
      return
    }
    if (!(employeeForm.email || '').trim()) {
      setToastIsError(true)
      setToastMessage('Email is required.')
      return
    }
    if (!contactNumber) {
      setToastIsError(true)
      setToastMessage('Contact number is required.')
      return
    }
    setIsSubmitting(true)
    try {
      const res = await ownerApiService.createEmployee({
        fullName: fullName.trim() || employeeForm.email.trim(),
        email: (employeeForm.email || '').trim(),
        contactNumber: contactNumber || '00000000000',
        password: 'ChangeMe@123',
        role: apiRole,
      })
      if (res.ok && res.data) {
        const newRow = mapUserToRow(res.data)
        activityLogger.logCrud('create', 'Employee', res.data?.userId ?? res.data?.user_id ?? newRow?.id, employeeForm.email || fullName)
        if (isManagers) setManagersData((p) => [...p, newRow])
        else if (isCashiers) setCashiersData((p) => [...p, newRow])
        else if (isAccounting) setAccountingData((p) => [...p, newRow])
        else if (isAdmin) setAdminData((p) => [...p, newRow])
        setCreateOpen(false)
        setToastIsError(false)
        setToastMessage(`${typeLabel} account created successfully.`)
        // Refetch list so table matches server (e.g. companyId filter)
        const refetch = await ownerApiService.getEmployees(apiRole)
        if (refetch.ok && Array.isArray(refetch.data)) {
          const mapped = refetch.data.map(mapUserToRow)
          if (isManagers) setManagersData(mapped)
          else if (isCashiers) setCashiersData(mapped)
          else if (isAccounting) setAccountingData(mapped)
          else if (isAdmin) setAdminData(mapped)
        }
      } else {
        setToastIsError(true)
        setToastMessage(res.message || 'Failed to create account.')
      }
    } finally { setIsSubmitting(false) }
  }

  // Update employee via API (use canonical role so list filter still matches)
  const handleSubmitEdit = async () => {
    if (!editingEmployee) return
    setIsSubmitting(true)
    try {
      const fullName = [employeeForm.firstname, employeeForm.middlename, employeeForm.lastname].filter(Boolean).join(' ')
      const res = await ownerApiService.updateEmployee(editingEmployee.id, {
        fullName: fullName || employeeForm.email,
        email: employeeForm.email,
        contactNumber: employeeForm.contactNumber,
        role: apiRole,
        isActive: employeeForm.status === 'Active',
      })
      if (res.ok && res.data) {
        const updated = mapUserToRow(res.data)
        const updater = (prev) => prev.map((a) => a.id === editingEmployee.id ? updated : a)
        if (isManagers) setManagersData(updater)
        else if (isCashiers) setCashiersData(updater)
        else if (isAccounting) setAccountingData(updater)
        else if (isAdmin) setAdminData(updater)
        setEditOpen(false)
        setEditingEmployee(null)
        setToastIsError(false)
        setToastMessage(`${typeLabel} account updated successfully.`)
      } else {
        setToastIsError(true)
        setToastMessage(res.message || 'Failed to update account.')
      }
    } finally { setIsSubmitting(false) }
  }

  // Archive/restore employee via API
  const confirmArchive = async () => {
    if (!archiveTarget) return
    setArchiveLoading(true)
    try {
      const isActive = showArchived
      const res = await ownerApiService.setEmployeeStatus(archiveTarget.id, isActive)
      if (res.ok && res.data) {
        const updated = mapUserToRow(res.data)
        const updater = (prev) => prev.map((a) => a.id === archiveTarget.id ? updated : a)
        if (isManagers) setManagersData(updater)
        else if (isCashiers) setCashiersData(updater)
        else if (isAccounting) setAccountingData(updater)
        else if (isAdmin) setAdminData(updater)
        setArchiveTarget(null)
        setToastIsError(false)
        setToastMessage(showArchived ? `${typeLabel} account restored.` : `${typeLabel} account archived.`)
      } else {
        setToastIsError(true)
        setToastMessage(res.message || 'Failed to update status.')
      }
    } finally { setArchiveLoading(false) }
  }

  // Approve permission request via API
  const confirmApprove = async () => {
    if (!permissionToApprove) return
    setApproveLoading(true)
    try {
      const res = await ownerApiService.setPermissionRequestStatus(permissionToApprove.id, 'approved')
      if (res.ok) {
        setPermissionsData((prev) => prev.map((p) => p.id === permissionToApprove.id ? { ...p, status: 'Approved' } : p))
        setPermissionToApprove(null)
        setToastIsError(false)
        setToastMessage('Permission request approved.')
      } else {
        setToastIsError(true)
        setToastMessage(res.message || 'Failed to approve.')
      }
    } finally { setApproveLoading(false) }
  }

  // Reject permission request via API
  const confirmReject = async () => {
    if (!permissionToReject) return
    setRejectLoading(true)
    try {
      const res = await ownerApiService.setPermissionRequestStatus(permissionToReject.id, 'rejected')
      if (res.ok) {
        setPermissionsData((prev) => prev.map((p) => p.id === permissionToReject.id ? { ...p, status: 'Rejected' } : p))
        setPermissionToReject(null)
        setToastIsError(false)
        setToastMessage('Permission request rejected.')
      } else {
        setToastIsError(true)
        setToastMessage(res.message || 'Failed to reject.')
      }
    } finally { setRejectLoading(false) }
  }

  // Section header metadata based on whether we are in the permissions tab
  const title = isPermissions ? 'Permission Requests' : `${typeLabel} Accounts`
  const subtitle = isPermissions
    ? 'Approve or reject permission requests from employees.'
    : `Create, view, update, and manage ${typeLabel.toLowerCase()} accounts.`

  // Main owner employee module layout
  return (
    <div className={`admin-module admin-module--full admin-animate-fade-in admin-module-with-overlay`}>
      {/* Toast banner for create/update/archive/approval feedback */}
      {toastMessage && (
        <div className={`admin-toast ${toastIsError ? 'admin-toast--error' : 'admin-toast--success'} ${toastExiting ? 'admin-toast--exiting' : ''}`} role="status">
          <div className="admin-toast__content">
            {toastIsError ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
      <div className={showBlur ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
        {/* Header with context‑aware title, subtitle, and actions */}
        <SectionHeader
          title={title}
          subtitle={subtitle}
          actions={
            <>
              {!isPermissions && (
                <button type="button" onClick={() => setShowArchived(!showArchived)} className={`admin-btn ${showArchived ? 'admin-btn-back' : 'admin-btn-archived-view'}`}>
                  {showArchived ? <ArrowLeft size={16} /> : <Archive size={16} />}
                  {showArchived ? 'Back' : 'View Archived'}
                </button>
              )}
              {!isPermissions && (
                <button type="button" className="admin-btn admin-btn-primary" onClick={openCreate}>
                  <Plus size={16} /> Create {typeLabel}
                </button>
              )}
            </>
          }
        />
        {/* Main employee / permission request table */}
        <Card className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="admin-search-row">
              <div className="admin-toolbar-left">
                {/* Free‑text search across all visible fields */}
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input type="text" placeholder="Search..." className="admin-input admin-search-input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} aria-label="Search" />
                  {searchQuery.trim() !== '' && (
                    <button type="button" className="admin-search-clear" onClick={() => setSearchQuery('')} title="Clear search" aria-label="Clear search"><X size={16} /></button>
                  )}
                </div>
                {/* Date range picker + reset + status filter dropdown */}
                <div className="admin-date-filters admin-date-filters--drp">
                  <label className="admin-toolbar-status-label">Date range</label>
                  <div className="admin-drp-and-reset">
                    <DateRangePicker
                      value={tableDateRange}
                      onChange={(range) => { setTableDateRange(range); setAppliedDateFrom(range.start ? toLocalDateString(range.start) : ''); setAppliedDateTo(range.end ? toLocalDateString(range.end) : '') }}
                      onApply={() => { setAppliedDateFrom(tableDateRange.start ? toLocalDateString(tableDateRange.start) : ''); setAppliedDateTo(tableDateRange.end ? toLocalDateString(tableDateRange.end) : '') }}
                      placeholder="Select date range"
                    />
                    <button type="button" className="admin-btn admin-btn-secondary admin-toolbar-reset admin-toolbar-reset--icon" onClick={resetTableDate} title="Reset" aria-label="Reset date"><RefreshCcw size={18} /></button>
                    <div className="admin-toolbar-filter-dropdown-wrap" ref={filterRef}>
                      <button type="button" className="admin-btn admin-btn-apply-filter admin-btn-apply-filter--icon-only" onClick={() => setFilterOpen((o) => !o)} title="Filter" aria-label="Filter" aria-expanded={filterOpen}><Filter size={18} /></button>
                      {filterOpen && (
                        <div className="admin-toolbar-filter-dropdown">
                          <div className="admin-toolbar-filter-dropdown-label">Status</div>
                          {statusOptions.map((opt) => (
                            <button key={opt} type="button" className={statusFilter === opt ? 'active' : ''} onClick={() => { setStatusFilter(opt); setFilterOpen(false) }}>{opt}</button>
                          ))}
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
                    onClick={async () => {
                      const cols = isPermissions ? ['Request', 'User', 'Status', 'Date'] : ['Employee', 'Role', 'Status', 'Created']
                      const rows = dataForTable.map((item) => isPermissions ? [item.name || item.req, item.user || '—', item.status || '—', item.date || '—'] : [item.name || item.req, item.role || '—', item.status || 'Active', item.created || '—'])
                      await exportTableToPdf({ title: isPermissions ? 'Permission Requests' : 'Employees', subtitle: `Exported ${new Date().toLocaleString()} • ${dataForTable.length} record(s)`, columns: cols, rows, filename: isPermissions ? 'owner-permission-requests.pdf' : 'owner-employees.pdf' })
                    }}
                    title="Export to PDF"
                    aria-label="Export to PDF"
                  >
                    <FileDown size={18} /> Export to PDF
                  </button>
                </div>
              </div>
            </div>
          </div>
          {listError && (
            <div className="admin-table-wrap" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '12px 16px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.4)', borderRadius: 8, marginBottom: 12 }}>
                <span style={{ color: 'rgba(255,255,255,0.95)' }}>{listError}</span>
                <button type="button" className="admin-btn admin-btn-primary" onClick={() => setListRetryKey((k) => k + 1)}>
                  <RefreshCcw size={16} /> Retry
                </button>
              </div>
            </div>
          )}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  {columns.map((col, i) => (<th key={i}>{col}</th>))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>Loading...</td></tr>
                ) : pageData.length > 0 ? pageData.map((item, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className="admin-table-user">
                        <div className="admin-table-avatar">{(item.name || item.req || 'U').charAt(0)}</div>
                        <div>
                          <div className="admin-table-name">{item.name || item.req}</div>
                          <div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className="admin-table-cell">{isPermissions ? (item.user || '—') : (item.role || '—')}</span></td>
                    <td><Badge status={item.status || 'Active'} /></td>
                    <td><span className="admin-table-cell">{isPermissions ? (item.date || '—') : (item.created || '—')}</span></td>
                    <td>
                      {isPermissions ? (
                        <div className="admin-table-actions">
                          <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewingPermission(item)}><FileSearch size={18} /></button>
                          {(() => {
                            const resolved = item.status && String(item.status).toLowerCase() !== 'pending'
                            return (
                              <>
                                <button type="button" className={`admin-icon-btn admin-btn-approve admin-btn-approve--lg ${resolved ? 'admin-btn-action-done' : ''}`} title={resolved ? 'Already resolved' : 'Approve'} onClick={() => !resolved && setPermissionToApprove(item)} disabled={resolved}><CheckCircle2 size={20} /></button>
                                <button type="button" className={`admin-icon-btn admin-btn-reject admin-btn-reject--lg ${resolved ? 'admin-btn-action-done' : ''}`} title={resolved ? 'Already resolved' : 'Reject'} onClick={() => !resolved && setPermissionToReject(item)} disabled={resolved}><XCircle size={20} /></button>
                              </>
                            )
                          })()}
                        </div>
                      ) : showArchived ? (
                        <div className="admin-table-actions">
                          <IconButton icon={RefreshCcw} title="Retrieve" onClick={() => setArchiveTarget(item)} className="admin-btn-archive" />
                        </div>
                      ) : (
                        <div className="admin-table-actions">
                          <IconButton icon={FileSearch} title="View account" onClick={() => setViewingEmployee(item)} className="admin-btn-view" />
                          <IconButton icon={Edit3} title="Edit" onClick={() => openEdit(item)} className="admin-btn-edit" />
                          <IconButton icon={Archive} title="Archive" onClick={() => setArchiveTarget(item)} className="admin-btn-archive" />
                        </div>
                      )}
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.5)' }}>No records found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
        </Card>
      </div>

      {/* ================= Create Employee Modal ==================== */}
      {createOpen && (
        <div className="admin-modal-backdrop" onClick={closeCreate}>
          <div className="admin-modal-dialog admin-modal-dialog--create-admin" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Create {typeLabel}</h3>
              <button type="button" className="admin-modal-close" onClick={closeCreate} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>First Name</label><input type="text" className="admin-input" value={employeeForm.firstname} onChange={(e) => setEmployeeForm((f) => ({ ...f, firstname: e.target.value }))} /></div>
                <div className="admin-modal-field"><label>Last Name</label><input type="text" className="admin-input" value={employeeForm.lastname} onChange={(e) => setEmployeeForm((f) => ({ ...f, lastname: e.target.value }))} /></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Middle Name</label><input type="text" className="admin-input" value={employeeForm.middlename} onChange={(e) => setEmployeeForm((f) => ({ ...f, middlename: e.target.value }))} /></div>
                <div className="admin-modal-field"><label>Username</label><input type="text" className="admin-input" value={employeeForm.username} onChange={(e) => setEmployeeForm((f) => ({ ...f, username: e.target.value }))} /></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Email</label><input type="email" className="admin-input" value={employeeForm.email} onChange={(e) => setEmployeeForm((f) => ({ ...f, email: e.target.value }))} /></div>
                <div className="admin-modal-field"><label>Contact Number</label><input type="text" className="admin-input" value={employeeForm.contactNumber} onChange={(e) => setEmployeeForm((f) => ({ ...f, contactNumber: e.target.value }))} /></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Status</label>
                  <select className="admin-input admin-modal-select" value={employeeForm.status} onChange={(e) => setEmployeeForm((f) => ({ ...f, status: e.target.value }))}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
              {!isPermissions && (
                <p className="admin-modal-muted" style={{ marginTop: 12, fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)' }}>
                  Default password: <strong style={{ color: 'rgba(255,255,255,0.85)' }}>ChangeMe@123</strong> — user should change on first login.
                </p>
              )}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={closeCreate} disabled={isSubmitting}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSubmitCreate} disabled={isSubmitting}>
                {isSubmitting ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Creating...</>) : (<><Save size={16} /> Create {typeLabel}</>)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================== Edit Employee Modal ===================== */}
      {editOpen && editingEmployee && (
        <div className="admin-modal-backdrop" onClick={closeEdit}>
          <div className="admin-modal-dialog admin-modal-dialog--create-admin" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Edit {typeLabel}</h3>
              <button type="button" className="admin-modal-close" onClick={closeEdit} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>First Name</label><input type="text" className="admin-input" value={employeeForm.firstname} onChange={(e) => setEmployeeForm((f) => ({ ...f, firstname: e.target.value }))} /></div>
                <div className="admin-modal-field"><label>Last Name</label><input type="text" className="admin-input" value={employeeForm.lastname} onChange={(e) => setEmployeeForm((f) => ({ ...f, lastname: e.target.value }))} /></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Email</label><input type="email" className="admin-input" value={employeeForm.email} onChange={(e) => setEmployeeForm((f) => ({ ...f, email: e.target.value }))} /></div>
                <div className="admin-modal-field"><label>Contact Number</label><input type="text" className="admin-input" value={employeeForm.contactNumber} onChange={(e) => setEmployeeForm((f) => ({ ...f, contactNumber: e.target.value }))} /></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Status</label>
                  <select className="admin-input admin-modal-select" value={employeeForm.status} onChange={(e) => setEmployeeForm((f) => ({ ...f, status: e.target.value }))}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={closeEdit} disabled={isSubmitting}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleSubmitEdit} disabled={isSubmitting}>
                {isSubmitting ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Saving...</>) : (<><Save size={16} /> Save Changes</>)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= View Account (Manager / Cashier / Accounting) ================= */}
      {viewingEmployee && !isPermissions && (
        <div className="admin-modal-backdrop" onClick={() => setViewingEmployee(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">{typeLabel} account</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewingEmployee(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field">
                <label>Name</label>
                <p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingEmployee.name || '—'}</p>
              </div>
              <div className="admin-modal-field">
                <label>Email</label>
                <p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingEmployee.email || '—'}</p>
              </div>
              <div className="admin-modal-field">
                <label>Contact number</label>
                <p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingEmployee.contactNumber || '—'}</p>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Role</label>
                  <p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingEmployee.role || typeLabel}</p>
                </div>
                <div className="admin-modal-field">
                  <label>Status</label>
                  <div style={{ marginTop: '4px' }}><Badge status={viewingEmployee.status || 'Active'} /></div>
                </div>
              </div>
              <div className="admin-modal-field">
                <label>Created</label>
                <p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingEmployee.created || '—'}</p>
              </div>
              <p className="admin-modal-muted" style={{ marginTop: 12, fontSize: '0.85rem', color: 'rgba(255,255,255,0.5)' }}>
                This account can log in to the {typeLabel} dashboard. Default password is ChangeMe@123 until they change it.
              </p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewingEmployee(null)}>Close</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={() => { setViewingEmployee(null); openEdit(viewingEmployee) }}>
                <Edit3 size={16} /> Edit account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= Archive / Restore Confirm ================= */}
      {archiveTarget && (
        <div className="admin-modal-backdrop" onClick={() => !archiveLoading && setArchiveTarget(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">{showArchived ? 'Restore' : 'Archive'} {typeLabel}?</h3>
              <button type="button" className="admin-modal-close" onClick={() => setArchiveTarget(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.7)', margin: 0 }}>
                {showArchived ? `Are you sure you want to restore "${archiveTarget.name}" back to active status?` : `Are you sure you want to archive "${archiveTarget.name}"? This account will be deactivated.`}
              </p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setArchiveTarget(null)} disabled={archiveLoading}>Cancel</button>
              <button type="button" className={`admin-btn ${showArchived ? 'admin-btn-primary' : 'admin-btn-danger'}`} onClick={confirmArchive} disabled={archiveLoading}>
                {archiveLoading ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Processing...</>) : (showArchived ? 'Restore' : 'Archive')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================ View Permission Detail Modal =============== */}
      {viewingPermission && (
        <div className="admin-modal-backdrop" onClick={() => setViewingPermission(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Permission Request Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewingPermission(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field"><label>Request</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingPermission.req}</p></div>
              <div className="admin-modal-field"><label>Requested By</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingPermission.fullName} ({viewingPermission.role})</p></div>
              <div className="admin-modal-field"><label>Date & Time</label><p style={{ color: 'rgba(255,255,255,0.9)', margin: '4px 0 0' }}>{viewingPermission.dateTime}</p></div>
              <div className="admin-modal-field"><label>Status</label><div style={{ marginTop: '4px' }}><Badge status={viewingPermission.status} /></div></div>
              {/* Before / After comparison table */}
              {viewingPermission.currentData && viewingPermission.requestedData ? (
                <div className="admin-modal-field" style={{ gridColumn: '1 / -1' }}>
                  <label>Changes (Before → After)</label>
                  <div style={{ overflowX: 'auto', marginTop: 4 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.5)', fontWeight: 500 }}>Field</th>
                          <th style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid rgba(255,255,255,0.12)', color: 'rgba(239,68,68,0.85)', fontWeight: 500 }}>Before</th>
                          <th style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid rgba(255,255,255,0.12)', color: 'rgba(34,197,94,0.9)', fontWeight: 500 }}>Requested</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from(new Set([...Object.keys(viewingPermission.currentData), ...Object.keys(viewingPermission.requestedData)])).map((key) => {
                          const before = viewingPermission.currentData[key] ?? '—'
                          const after = viewingPermission.requestedData[key] ?? '—'
                          const changed = before !== after
                          return (
                            <tr key={key} style={{ background: changed ? 'rgba(99,102,241,0.07)' : undefined }}>
                              <td style={{ padding: '5px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', fontWeight: 500 }}>{key}</td>
                              <td style={{ padding: '5px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: changed ? 'rgba(239,68,68,0.85)' : 'rgba(255,255,255,0.55)' }}>{before}</td>
                              <td style={{ padding: '5px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: changed ? 'rgba(34,197,94,0.9)' : 'rgba(255,255,255,0.55)', fontWeight: changed ? 600 : undefined }}>{after}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="admin-modal-field"><label>Description</label><p style={{ color: 'rgba(255,255,255,0.7)', margin: '4px 0 0', lineHeight: 1.5 }}>{viewingPermission.description}</p></div>
              )}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setViewingPermission(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ================= Approve Permission Confirm ================ */}
      {permissionToApprove && (
        <div className="admin-modal-backdrop" onClick={() => !approveLoading && setPermissionToApprove(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Approve Request?</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPermissionToApprove(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.7)', margin: 0 }}>Approve "{permissionToApprove.req}" requested by {permissionToApprove.fullName}?</p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPermissionToApprove(null)} disabled={approveLoading}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-activate" onClick={confirmApprove} disabled={approveLoading}>
                {approveLoading ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Approving...</>) : (<><CheckCircle2 size={16} /> Approve</>)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= Reject Permission Confirm ================= */}
      {permissionToReject && (
        <div className="admin-modal-backdrop" onClick={() => !rejectLoading && setPermissionToReject(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Reject Request?</h3>
              <button type="button" className="admin-modal-close" onClick={() => setPermissionToReject(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.7)', margin: 0 }}>Reject "{permissionToReject.req}" requested by {permissionToReject.fullName}?</p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setPermissionToReject(null)} disabled={rejectLoading}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-danger" onClick={confirmReject} disabled={rejectLoading}>
                {rejectLoading ? (<><Loader2 size={16} className="admin-btn-loading-spinner" /> Rejecting...</>) : (<><XCircle size={16} /> Reject</>)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
