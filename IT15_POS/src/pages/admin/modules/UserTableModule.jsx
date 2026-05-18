/* ============================================================
   FILE: UserTableModule.jsx
   PURPOSE: Reusable table module for Admin users, Store Owners,
            or Permission Requests with filters, pagination,
            and CRUD/modals.
   ============================================================ */

import React, { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  Archive,
  CheckCircle2,
     ChevronDown,
  Edit3,
  FileSearch,
  Filter,
  ImagePlus,
  Loader2,
  Phone,
  Plus,
  Power,
  RefreshCcw,
  Save,
  Search,
  X,
  XCircle,
} from 'lucide-react'

import { Card, Badge, IconButton, SectionHeader } from '../AdminComponents'
import { DateRangePicker } from '../DateRangePicker'
import { usePagination, PaginationBar } from '../Pagination'
import { ExportPdfButton } from '../../../components/ExportPdfButton'
import { exportTableToPdf } from '../../../utils/exportPdf'
import '../admin-ui.css'
import { uploadImageToCloudinary } from '../../../services/cloudinaryService'

import { TABLE_PAGE_SIZE } from './_shared'
import { toLocalDateString } from '../../../utils/dateUtils'

const defaultCreateAdminForm = () => ({
  lastname: '',
  firstname: '',
  middlename: '',
  email: '',
  contactNumber: '',
  })

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const isValidEmail = (v) => typeof v === 'string' && EMAIL_REGEX.test(v.trim())
  const normalizeContactDigits = (v) => (typeof v === 'string' ? v.replace(/\D/g, '') : '')
  const contactMaxDigits = 11
  const validateContact = (v) => {
    const digits = normalizeContactDigits(v)
    if (digits.length === 0) return { valid: false, message: 'Contact number is required.' }
    if (digits.length !== contactMaxDigits) return { valid: false, message: `Contact number must be exactly ${contactMaxDigits} digits.` }
    return { valid: true }
  }
  const DEFAULT_ADMIN_PASSWORD = 'Posera@2026!'
   
export function UserTableModule({
  title,
  subtitle,
  data,
  columns,
  type,
  showArchiveToggle,
  isArchived,
  onToggleArchive,
  onArchiveAdmin,
  onCreateAdmin,
  onUpdateAdmin,
  onArchiveOwner,
     onUpdateOwner,
     onViewPermission,
     onApprovePermission,
     onRejectPermission,
     permissionActionMessage,
     permissionActionMessageIsError = false,
     loading = false,
     error = '',
     onRetry,
   }) {
  const [ownersData, setOwnersData] = useState(type === 'owner' ? [...(data || [])] : null)
  const [adminsData, setAdminsData] = useState(type === 'admin' ? [...(data || [])] : null)
  const [permissionsData, setPermissionsData] = useState(type === 'permission' ? [...(data || [])] : null)
   
     useEffect(() => { if (type === 'owner' && data) setOwnersData([...data]) }, [type, data])
     useEffect(() => { if (type === 'admin' && data) setAdminsData([...data]) }, [type, data])
     useEffect(() => { if (type === 'permission' && data) setPermissionsData([...data]) }, [type, data])
   
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
   
  const getDefaultTableRange = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 1)
    return { start, end: now }
  }
   
  const [tableDateRange, setTableDateRange] = useState(() => getDefaultTableRange())
  const [statusFilter, setStatusFilter] = useState('All')
  const [tableSearchQuery, setTableSearchQuery] = useState('')
   
  useEffect(() => {
    const def = getDefaultTableRange()
    setTableDateRange(def)
    setAppliedDateFrom('')
    setAppliedDateTo('')
    setStatusFilter('All')
    setTableSearchQuery('')
  }, [type])
   
  const rawDisplayData = type === 'owner' && ownersData
    ? ownersData
    : type === 'admin' && adminsData
      ? (showArchiveToggle ? adminsData.filter((a) => isArchived ? a.status === 'Archived' : a.status !== 'Archived') : adminsData)
      : type === 'permission' && permissionsData
        ? permissionsData
        : data
   
  const statusFilterOptions = type === 'admin'
    ? ['All', 'Active', 'Inactive', 'Pending', 'Archived']
    : type === 'owner'
      ? ['All', 'Active', 'Inactive', 'Pending']
      : ['All', 'Pending', 'Approved', 'Rejected']
   
  const statusFilteredData = (() => {
    if (!rawDisplayData || !statusFilter || statusFilter === 'All') return rawDisplayData
    return rawDisplayData.filter((item) => (item.status || 'Active') === statusFilter)
  })()
   
  const searchFilteredData = (() => {
    if (!statusFilteredData) return statusFilteredData
    const q = tableSearchQuery.trim().toLowerCase()
    if (!q) return statusFilteredData
    return statusFilteredData.filter((item) =>
      Object.values(item || {}).some((val) =>
        typeof val === 'string' && val.toLowerCase().includes(q)
      )
    )
  })()
   
  const displayData = (() => {
    if (!searchFilteredData) return searchFilteredData
    if (!appliedDateFrom && !appliedDateTo) return searchFilteredData
    return searchFilteredData.filter((item) => {
      const dateStr = item.dateCreated || item.date || item.created
      if (!dateStr) return true
      const itemDate = new Date(dateStr)
      if (isNaN(itemDate.getTime())) return true
      const d = toLocalDateString(itemDate)
      if (appliedDateFrom && d < appliedDateFrom) return false
      if (appliedDateTo && d > appliedDateTo) return false
      return true
    })
  })()

  // Permission requests: pending at top, then accepted/rejected below
  const dataForPage = type === 'permission' && displayData
    ? [...displayData].sort((a, b) => {
        const pa = (a.status || '').toLowerCase() === 'pending'
        const pb = (b.status || '').toLowerCase() === 'pending'
        if (pa && !pb) return -1
        if (!pa && pb) return 1
        return 0
      })
    : displayData
   
  const totalItems = dataForPage?.length ?? 0
  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(totalItems)
   
     useEffect(() => { setPage(1) }, [totalItems, setPage])
  const pageData = totalItems <= TABLE_PAGE_SIZE ? (dataForPage ?? []) : slice(dataForPage ?? [])

    const [tableFilterOpen, setTableFilterOpen] = useState(false)
    const tableFilterRef = useRef(null)
   
  const [createAdminOpen, setCreateAdminOpen] = useState(false)
     const [createAdminForm, setCreateAdminForm] = useState(() => defaultCreateAdminForm())
     const [createAdminErrors, setCreateAdminErrors] = useState({})
  const [profileImageUrl, setProfileImageUrl] = useState('')
  const [profileUploading, setProfileUploading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [adminConfirmMessage, setAdminConfirmMessage] = useState('')
     const [adminConfirmIsError, setAdminConfirmIsError] = useState(false)
  const [adminToArchive, setAdminToArchive] = useState(null)
  const [archiveConfirmLoading, setArchiveConfirmLoading] = useState(false)
     const [ownerToArchive, setOwnerToArchive] = useState(null)
     const [editingAdmin, setEditingAdmin] = useState(null)
     const [editAdminForm, setEditAdminForm] = useState({ firstname: '', lastname: '', middlename: '', username: '', email: '', contactNumber: '' })
     const [editAdminErrors, setEditAdminErrors] = useState({})
     const [editAdminSubmitting, setEditAdminSubmitting] = useState(false)
     const [editingOwner, setEditingOwner] = useState(null)
     const [editOwnerForm, setEditOwnerForm] = useState({ name: '', email: '', contactNumber: '', status: 'Active' })
     const [editOwnerSubmitting, setEditOwnerSubmitting] = useState(false)
     const [viewingAdmin, setViewingAdmin] = useState(null)
     const [viewingOwner, setViewingOwner] = useState(null)
  const [viewingPermission, setViewingPermission] = useState(null)
  // No in-app confirm modal for permission requests — uses window.confirm() directly, same as Admin (PermissionApproval.jsx)

     const openCreateAdmin = () => {
       setCreateAdminForm(defaultCreateAdminForm())
       setCreateAdminErrors({})
       setProfileImageUrl('')
      setAdminConfirmMessage('')
       setAdminConfirmIsError(false)
       setCreateAdminOpen(true)
     }
     const closeCreateAdmin = () => {
       if (!isSubmitting) { setCreateAdminOpen(false); setCreateAdminErrors({}) }
     }
    const handleCreateAdminSubmit = async () => {
      if (type !== 'admin') return
      const name = [createAdminForm.firstname, createAdminForm.middlename, createAdminForm.lastname].filter(Boolean).join(' ').trim()
      const email = (createAdminForm.email || '').trim()
      const contact = createAdminForm.contactNumber?.trim() ?? ''
      const err = {}
      if (!name) err.name = 'Full name is required.'
      if (!email) err.email = 'Email is required.'
      else if (!isValidEmail(email)) err.email = 'Please enter a valid email address.'
      const contactCheck = validateContact(contact)
      if (!contactCheck.valid) err.contactNumber = contactCheck.message
      if (Object.keys(err).length) { setCreateAdminErrors(err); return }
      setCreateAdminErrors({})
      setIsSubmitting(true)
      setAdminConfirmMessage('')
      setAdminConfirmIsError(false)
      try {
        const contactDigits = normalizeContactDigits(contact).slice(0, contactMaxDigits)
        const payload = {
          fullName: name || email,
          email,
          contactNumber: contactDigits,
          password: DEFAULT_ADMIN_PASSWORD,
          role: 'Super Admin',
        }
        await onCreateAdmin?.(payload)
        setCreateAdminOpen(false)
        setCreateAdminForm(defaultCreateAdminForm())
        setProfileImageUrl('')
        setAdminConfirmMessage('Admin account created successfully.')
        setAdminConfirmIsError(false)
      } catch (e) {
        setAdminConfirmMessage(e?.message || 'Failed to create account.')
        setAdminConfirmIsError(true)
    } finally {
        setIsSubmitting(false)
      }
    }
     const handleProfileImageChange = async (e) => {
       const file = e.target.files?.[0]
       if (!file) return
       setProfileUploading(true)
       try {
         const { url } = await uploadImageToCloudinary(file)
         setProfileImageUrl(url)
       } catch (err) {
         // eslint-disable-next-line no-console
         console.error(err)
         setProfileImageUrl('')
       } finally {
         setProfileUploading(false)
       }
     }
   
     const confirmArchiveAdmin = async () => {
       if (!adminToArchive || type !== 'admin') return
       setArchiveConfirmLoading(true)
       setAdminConfirmMessage('')
       try {
         const newStatus = isArchived ? 'Active' : 'Archived'
         await onArchiveAdmin?.(adminToArchive, newStatus)
         setAdminToArchive(null)
         setAdminConfirmMessage(isArchived ? 'Admin account restored.' : 'Admin account archived.')
         setAdminConfirmIsError(false)
       } catch (err) {
         setAdminConfirmMessage(err?.message || 'Failed to update status.')
         setAdminConfirmIsError(true)
    } finally {
         setArchiveConfirmLoading(false)
       }
     }
     const confirmArchiveOwner = () => {
       if (!ownerToArchive || type !== 'owner') return
       const newStatus = isArchived ? 'Active' : 'Archived'
       onArchiveOwner?.(ownerToArchive, newStatus)
      setOwnerToArchive(null)
     }

     const openEditAdmin = (admin) => {
       if (!admin || type !== 'admin') return
       const parts = (admin.name || '').trim().split(/\s+/).filter(Boolean)
       const firstname = parts[0] ?? ''
    const lastname = parts.length > 1 ? parts[parts.length - 1] : ''
    const middlename = parts.length > 2 ? parts.slice(1, -1).join(' ') : ''
       setEditingAdmin(admin)
       setEditAdminForm({
      firstname,
         lastname,
      middlename,
         email: admin.email || '',
         contactNumber: admin.contactNumber ?? '',
       })
       setEditAdminErrors({})
     }
  const closeEditAdmin = () => {
       if (!editAdminSubmitting) { setEditingAdmin(null); setEditAdminForm({ firstname: '', lastname: '', middlename: '', email: '', contactNumber: '' }); setEditAdminErrors({}) }
     }
     const handleEditAdminSubmit = async () => {
       if (!editingAdmin || type !== 'admin') return
       const email = (editAdminForm.email || '').trim()
       const contact = editAdminForm.contactNumber?.trim() ?? ''
       const err = {}
       if (!email) err.email = 'Email is required.'
       else if (!isValidEmail(email)) err.email = 'Please enter a valid email address.'
       const contactCheck = validateContact(contact)
       if (!contactCheck.valid) err.contactNumber = contactCheck.message
      if (Object.keys(err).length) { setEditAdminErrors(err); return }
      const name = [editAdminForm.firstname, editAdminForm.middlename, editAdminForm.lastname].filter(Boolean).join(' ') || editingAdmin.name
      setEditAdminErrors({})
      setEditAdminSubmitting(true)
      setAdminConfirmMessage('')
      setAdminConfirmIsError(false)
      try {
         const contactDigits = normalizeContactDigits(contact).slice(0, contactMaxDigits)
         await onUpdateAdmin?.(editingAdmin, {
        name,
           email,
           contactNumber: contactDigits,
           role: editingAdmin.role || 'Super Admin',
           status: editingAdmin.status || 'Active',
         })
      setEditingAdmin(null)
      setAdminConfirmMessage('Admin account updated successfully.')
         setAdminConfirmIsError(false)
       } catch (e) {
         setAdminConfirmMessage(e?.message || 'Failed to update account.')
         setAdminConfirmIsError(true)
    } finally {
         setEditAdminSubmitting(false)
       }
     }

     const openEditOwner = (owner) => {
       if (!owner || type !== 'owner') return
       setEditingOwner(owner)
       setEditOwnerForm({
         name: owner.name || '',
         email: owner.email || '',
         contactNumber: owner.contactNumber ?? '',
         status: owner.status || 'Active',
       })
     }
     const closeEditOwner = () => {
       if (!editOwnerSubmitting) { setEditingOwner(null) }
     }
    const handleEditOwnerSubmit = () => {
      if (!editingOwner || type !== 'owner') return
      setEditOwnerSubmitting(true)
      try {
         onUpdateOwner?.(editingOwner, {
         name: editOwnerForm.name,
         email: editOwnerForm.email,
         contactNumber: editOwnerForm.contactNumber ?? '',
         status: editOwnerForm.status,
       })
         setEditingOwner(null)
    } finally {
         setEditOwnerSubmitting(false)
       }
     }
   
  const applyTableFilters = () => {
    setAppliedDateFrom(tableDateRange.start ? toLocalDateString(tableDateRange.start) : '')
    setAppliedDateTo(tableDateRange.end ? toLocalDateString(tableDateRange.end) : '')
  }
   
  const resetTableDate = () => {
    const def = getDefaultTableRange()
    setTableDateRange(def)
    setAppliedDateFrom('')
    setAppliedDateTo('')
    setStatusFilter('All')
    setTableSearchQuery('')
  }

  useEffect(() => {
       if (!tableFilterOpen) return
       const handleClick = (e) => {
         if (tableFilterRef.current && !tableFilterRef.current.contains(e.target)) setTableFilterOpen(false)
       }
       document.addEventListener('mousedown', handleClick)
       return () => document.removeEventListener('mousedown', handleClick)
     }, [tableFilterOpen])

  return (
       <div className="admin-module admin-module--full admin-animate-fade-in">
         <div className="admin-module-content">
      <SectionHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {showArchiveToggle && (
              <button
                type="button"
                onClick={onToggleArchive}
                className={`admin-btn ${isArchived ? 'admin-btn-back' : 'admin-btn-archived-view'}`}
              >
                {isArchived ? <ArrowLeft size={16} /> : <Archive size={16} />}
                {isArchived ? 'Back' : 'View Archived'}
              </button>
            )}
            {type === 'admin' && (
              <button type="button" className="admin-btn admin-btn-primary" onClick={openCreateAdmin}>
                <Plus size={16} /> Create Admin
              </button>
            )}
          </>
        }
      />
   
      <Card className="admin-table-card">
             {((type === 'admin' || type === 'permission') && loading) && (
               <div className="admin-table-loading">
                 <Loader2 size={32} className="admin-btn-loading-spinner" />
                 <span>{type === 'permission' ? 'Loading permission requests…' : 'Loading users…'}</span>
               </div>
             )}
             {((type === 'admin' || type === 'permission') && error && !loading) && (
               <div className="admin-table-error">
                 <p>{error}</p>
                 {onRetry && (
                   <button type="button" className="admin-btn admin-btn-primary" onClick={onRetry}>
                     <RefreshCcw size={16} /> Retry
                   </button>
                 )}
               </div>
             )}
             {!((type === 'admin' || type === 'permission') && (loading || error)) && (
             <>
        <div className="admin-table-toolbar">
          <div className="admin-search-row">
            <div className="admin-toolbar-left">
          <div className="admin-search-wrap">
            <Search size={16} className="admin-search-icon" />
                <input
                  type="text"
                  placeholder="Search..."
                  className="admin-input admin-search-input"
                  value={tableSearchQuery}
                  onChange={(e) => setTableSearchQuery(e.target.value)}
                />
                {tableSearchQuery.trim() !== '' && (
                       <button type="button" className="admin-search-clear" onClick={() => setTableSearchQuery('')}>
                    <X size={16} />
                  </button>
                )}
          </div>
              <div className="admin-date-filters admin-date-filters--drp">
                  <DateRangePicker
                    value={tableDateRange}
                    onChange={(range) => {
                      setTableDateRange(range)
                      setAppliedDateFrom(range.start ? toLocalDateString(range.start) : '')
                      setAppliedDateTo(range.end ? toLocalDateString(range.end) : '')
                    }}
                    onApply={applyTableFilters}
                  />
                     <button type="button" className="admin-btn admin-btn-secondary" onClick={resetTableDate}>
                    <RefreshCcw size={18} />
                  </button>
                  <div className="admin-toolbar-filter-dropdown-wrap" ref={tableFilterRef}>
                    <button
                      type="button"
                         className="admin-btn admin-btn-apply-filter"
                         onClick={() => setTableFilterOpen(!tableFilterOpen)}
                      aria-label="Filter"
                      aria-expanded={tableFilterOpen}
                    >
                      <Filter size={18} />
                         <ChevronDown size={14} className="admin-toolbar-filter-chevron" />
                    </button>
                    {tableFilterOpen && (
                      <div className="admin-toolbar-filter-dropdown">
                        {statusFilterOptions.map((opt) => (
                          <button
                            key={opt}
                            className={statusFilter === opt ? 'active' : ''}
                            onClick={() => { setStatusFilter(opt); setTableFilterOpen(false); }}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="admin-toolbar-right">
                <ExportPdfButton
                  onClick={async () => {
                    const list = dataForPage ?? []
                    const rows = list.map((item) =>
                      type === 'permission'
                        ? [String(item.req ?? '').slice(0, 60), String(item.user ?? ''), String(item.status ?? ''), String(item.date ?? item.created ?? '')]
                        : [String(item.name ?? '').slice(0, 60), String(item.role ?? ''), String(item.status ?? ''), String(item.created ?? item.dateCreated ?? '')]
                    )
                    await exportTableToPdf({
                      title: type === 'permission' ? 'Permission Requests' : type === 'owner' ? 'Admin Accounts' : 'Super Admin Accounts',
                      subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} row(s)`,
                      columns,
                      rows,
                      filename: type === 'permission' ? 'admin-permission-requests.pdf' : type === 'owner' ? 'admin-owners.pdf' : 'admin-users.pdf',
                    })
                  }}
                />
              </div>
            </div>
              </div>
   
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                     {columns.map((col, i) => <th key={i}>{col}</th>)}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageData.length > 0 ? (
                pageData.map((item, idx) => (
                  <tr key={idx}>
                    {columns.map((col, i) => (
                      <td key={i}>
                        {i === 0 && (
                          <div className="admin-table-user">
                            <div className="admin-table-avatar">
                              {(item.name || item.req || 'U').charAt(0)}
                            </div>
                            <div>
                              <div className="admin-table-name">{item.name || item.req}</div>
                              <div className="admin-table-muted">#{(page - 1) * TABLE_PAGE_SIZE + idx + 1}</div>
                            </div>
                          </div>
                        )}
                        {type === 'owner' && i === 1 && (
                              <span className="admin-table-cell">
                                {(item.role || '').toLowerCase() === 'owner' ? 'Admin' : (item.role ?? '—')}
                              </span>
                            )}
                             {type === 'permission' && i === 1 && <span className="admin-table-cell">{item.user ?? '—'}</span>}
                             {type === 'permission' && i === 3 && <span className="admin-table-cell">{item.date ?? '—'}</span>}
                             {type === 'owner' && i === 3 && <span className="admin-table-cell">{item.created ?? item.dateCreated ?? '—'}</span>}
                             {i === 2 && <Badge status={item.status || 'Active'} />}
                        {i !== 0 && i !== 2 && !(type === 'owner' && (i === 1 || i === 3)) && !(type === 'permission' && (i === 1 || i === 3)) && (
                          <span className="admin-table-cell">
                                {type === 'admin' && i === 1
                                  ? (item.role ?? '—')
                                  : type === 'owner' && i === 1
                                    ? ((item.role || '').toLowerCase() === 'owner' ? 'Admin' : (item.role ?? '—'))
                                    : (type === 'admin' || type === 'owner') && i === 3
                                      ? (item.created ?? '—')
                                      : (item[col.toLowerCase().replace(/\s/g, '')] ?? item.date ?? '—')}
                          </span>
                        )}
                      </td>
                    ))}
                    <td>
                        <div className="admin-table-actions">
                             {type === 'permission' ? (
                               <>
                                 <IconButton icon={FileSearch} title="View" onClick={() => setViewingPermission(item)} className="admin-btn-view" />
                                 {(() => {
                                   const resolved = item.status && String(item.status).toLowerCase() !== 'pending'
                                   return (
                                     <>
                                       <IconButton icon={CheckCircle2} title={resolved ? 'Already resolved' : 'Approve'} onClick={() => { if (!resolved && window.confirm(`Approve this ${item.req ?? 'permission'} request?`)) onApprovePermission?.(item) }} className={`admin-btn-approve admin-btn-approve--lg ${resolved ? 'admin-btn-action-done' : ''}`} disabled={resolved} />
                                       <IconButton icon={XCircle} title={resolved ? 'Already resolved' : 'Reject'} onClick={() => { if (!resolved && window.confirm(`Reject this ${item.req ?? 'permission'} request?`)) onRejectPermission?.(item) }} className={`admin-btn-reject admin-btn-reject--lg ${resolved ? 'admin-btn-action-done' : ''}`} disabled={resolved} />
                                     </>
                                   )
                                 })()}
                               </>
                      ) : type === 'owner' ? (
                               <>
                                 <IconButton icon={FileSearch} title="View" onClick={() => setViewingOwner(item)} className="admin-btn-view" />
                                 {showArchiveToggle && (isArchived ? (
                                   <IconButton icon={RefreshCcw} title="Retrieve" onClick={() => setOwnerToArchive(item)} className="admin-btn-archive" />
                                 ) : (
                                   <IconButton icon={Archive} title="Archive" onClick={() => setOwnerToArchive(item)} className="admin-btn-archive" />
                                 ))}
                               </>
                          ) : (
                            <>
                                 <IconButton icon={FileSearch} title="View" onClick={() => setViewingAdmin(item)} className="admin-btn-view" />
                                 {!isArchived && <IconButton icon={Edit3} title="Edit" onClick={() => openEditAdmin(item)} className="admin-btn-edit" />}
                                 {showArchiveToggle && (isArchived ? (
                                   <IconButton icon={RefreshCcw} title="Restore" onClick={() => setAdminToArchive(item)} className="admin-btn-archive" />
                                 ) : (
                                   <IconButton icon={Archive} title="Archive" onClick={() => setAdminToArchive(item)} className="admin-btn-archive" />
                                 ))}
                            </>
                          )}
                        </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                       <td colSpan={columns.length + 1} style={{ textAlign: 'center', padding: '2rem' }}>
                         No results found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
   
             <PaginationBar
               page={page}
               totalPages={totalPages}
               setPage={setPage}
               onPrev={goPrev}
               onNext={goNext}
             />
             </>
        )}
      </Card>

           {type === 'admin' && adminConfirmMessage && (
             <div className={`admin-toast ${adminConfirmIsError ? 'admin-toast--error' : ''}`} role="status" aria-live="polite">
          <div className="admin-toast__content">
                 {adminConfirmIsError ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
                 {adminConfirmMessage}
          </div>
        </div>
      )}

           {type === 'permission' && permissionActionMessage && (
             <div className={`admin-toast ${permissionActionMessageIsError ? 'admin-toast--error' : ''}`} role="status" aria-live="polite">
               <div className="admin-toast__content">
                 {permissionActionMessageIsError ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
                 {permissionActionMessage}
               </div>
             </div>
           )}
   
           {type === 'admin' && createAdminOpen && (
             <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && closeCreateAdmin()}>
               <div className="admin-modal-dialog admin-modal-dialog--create-admin" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                   <h3 className="admin-modal-title">Create Admin Account</h3>
                   <button type="button" className="admin-modal-close" onClick={closeCreateAdmin} aria-label="Close" disabled={isSubmitting}>
                  <X size={20} />
                </button>
              </div>
                 <div className="admin-modal-body admin-modal-body--create-admin-layout">
                <div className="admin-create-profile-column">
                     <label className="admin-create-profile-label">Profile Picture</label>
                  <div className="admin-profile-upload admin-profile-upload--circle">
                       <input type="file" accept="image/*" onChange={handleProfileImageChange} disabled={profileUploading} className="admin-profile-upload-input" id="admin-create-profile" />
                       <label htmlFor="admin-create-profile" className="admin-profile-upload-label admin-profile-upload-label--circle">
                         {profileUploading ? <Loader2 size={28} className="admin-btn-loading-spinner" /> : profileImageUrl ? <img src={profileImageUrl} alt="Profile" className="admin-profile-upload-preview admin-profile-upload-preview--circle" /> : <ImagePlus size={28} />}
                    </label>
                  </div>
                  <span className="admin-create-profile-hint">Choose image</span>
                </div>
                   <div className="admin-create-fields-column">
                    <div className="admin-modal-field-row">
                       <div className={`admin-modal-field ${createAdminErrors.name ? 'admin-modal-field--error' : ''}`}>
                         <label>Lastname</label>
                         <input type="text" value={createAdminForm.lastname} onChange={(e) => { setCreateAdminForm((f) => ({ ...f, lastname: e.target.value })); setCreateAdminErrors((e2) => ({ ...e2, name: undefined })) }} placeholder="Lastname" />
                       </div>
                       <div className={`admin-modal-field ${createAdminErrors.name ? 'admin-modal-field--error' : ''}`}>
                         <label>Firstname</label>
                         <input type="text" value={createAdminForm.firstname} onChange={(e) => { setCreateAdminForm((f) => ({ ...f, firstname: e.target.value })); setCreateAdminErrors((e2) => ({ ...e2, name: undefined })) }} placeholder="Firstname" />
                       </div>
                     </div>
                      <div className="admin-modal-field">
                       <label>Middlename</label>
                       <input type="text" value={createAdminForm.middlename} onChange={(e) => setCreateAdminForm((f) => ({ ...f, middlename: e.target.value }))} placeholder="Middlename (optional)" />
                     </div>
                     {createAdminErrors.name && <span className="admin-modal-field-error-message">{createAdminErrors.name}</span>}
                     <div className={`admin-modal-field ${createAdminErrors.email ? 'admin-modal-field--error' : ''}`}>
                        <label>Email Address</label>
                       <input type="email" value={createAdminForm.email} onChange={(e) => { setCreateAdminForm((f) => ({ ...f, email: e.target.value })); setCreateAdminErrors((e2) => ({ ...e2, email: undefined })) }} placeholder="email@example.com" />
                       {createAdminErrors.email && <span className="admin-modal-field-error-message">{createAdminErrors.email}</span>}
                      </div>
                    <div className={`admin-modal-field ${createAdminErrors.contactNumber ? 'admin-modal-field--error' : ''}`}>
                        <label>Contact Number</label>
                        <div className="admin-input-with-icon">
                          <Phone size={16} className="admin-input-icon-left" />
                         <input type="tel" inputMode="numeric" maxLength={11} value={(createAdminForm.contactNumber || '').replace(/\D/g, '')} onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 11); setCreateAdminForm((f) => ({ ...f, contactNumber: v })); setCreateAdminErrors((e2) => ({ ...e2, contactNumber: undefined })) }} placeholder="11 digits" />
                        </div>
                       {createAdminErrors.contactNumber && <span className="admin-modal-field-error-message">{createAdminErrors.contactNumber}</span>}
                      </div>
                    </div>
                    </div>
                 <div className="admin-modal-actions">
                   <button type="button" className="admin-btn admin-btn-secondary" onClick={closeCreateAdmin} disabled={isSubmitting}>Cancel</button>
                   <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleCreateAdminSubmit} disabled={isSubmitting}>
                     {isSubmitting ? <><Loader2 size={18} className="admin-btn-loading-spinner" /> Creating...</> : <><Save size={16} /> Create Account</>}
                   </button>
                  </div>
                      </div>
                      </div>
           )}

           {type === 'admin' && editingAdmin && (
             <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && !editAdminSubmitting && closeEditAdmin()}>
               <div className="admin-modal-dialog admin-modal-dialog--create-admin" onClick={(e) => e.stopPropagation()}>
                 <div className="admin-modal-header">
                   <h3 className="admin-modal-title">Edit Admin Account</h3>
                   <button type="button" className="admin-modal-close" onClick={closeEditAdmin} aria-label="Close" disabled={editAdminSubmitting}>
                     <X size={20} />
                   </button>
                      </div>
                 <div className="admin-modal-body admin-modal-body--create-admin-layout">
                   <div className="admin-create-profile-column">
                     <label className="admin-create-profile-label">Profile</label>
                     <div className="admin-profile-upload admin-profile-upload--circle">
                       <div className="admin-profile-upload-label admin-profile-upload-label--circle admin-edit-avatar-initial">
                         {(editingAdmin.name || 'U').charAt(0)}
                      </div>
                    </div>
                     <span className="admin-create-profile-hint">Admin</span>
                  </div>
                   <div className="admin-create-fields-column">
                     <div className="admin-modal-field-row">
                       <div className={`admin-modal-field ${editAdminErrors.lastname ? 'admin-modal-field--error' : ''}`}>
                         <label>Lastname</label>
                         <input type="text" value={editAdminForm.lastname} onChange={(e) => setEditAdminForm((f) => ({ ...f, lastname: e.target.value }))} placeholder="Lastname" />
                         {editAdminErrors.lastname && <span className="admin-modal-field-error-message">{editAdminErrors.lastname}</span>}
                </div>
                       <div className={`admin-modal-field ${editAdminErrors.firstname ? 'admin-modal-field--error' : ''}`}>
                         <label>Firstname</label>
                         <input type="text" value={editAdminForm.firstname} onChange={(e) => setEditAdminForm((f) => ({ ...f, firstname: e.target.value }))} placeholder="Firstname" />
                         {editAdminErrors.firstname && <span className="admin-modal-field-error-message">{editAdminErrors.firstname}</span>}
              </div>
              </div>
                     <div className="admin-modal-field">
                       <label>Middlename</label>
                       <input type="text" value={editAdminForm.middlename} onChange={(e) => setEditAdminForm((f) => ({ ...f, middlename: e.target.value }))} placeholder="Middlename (optional)" />
            </div>
                     <div className={`admin-modal-field ${editAdminErrors.email ? 'admin-modal-field--error' : ''}`}>
                       <label>Email Address</label>
                       <input type="email" value={editAdminForm.email} onChange={(e) => { setEditAdminForm((f) => ({ ...f, email: e.target.value })); setEditAdminErrors((e2) => ({ ...e2, email: undefined })) }} placeholder="email@example.com" />
                       {editAdminErrors.email && <span className="admin-modal-field-error-message">{editAdminErrors.email}</span>}
              </div>
                     <div className={`admin-modal-field ${editAdminErrors.contactNumber ? 'admin-modal-field--error' : ''}`}>
                       <label>Contact Number</label>
                       <div className="admin-input-with-icon">
                         <Phone size={16} className="admin-input-icon-left" />
                         <input type="tel" inputMode="numeric" maxLength={11} value={(editAdminForm.contactNumber || '').replace(/\D/g, '')} onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 11); setEditAdminForm((f) => ({ ...f, contactNumber: v })); setEditAdminErrors((e2) => ({ ...e2, contactNumber: undefined })) }} placeholder="11 digits" />
            </div>
                       {editAdminErrors.contactNumber && <span className="admin-modal-field-error-message">{editAdminErrors.contactNumber}</span>}
              </div>
              </div>
            </div>
                 <div className="admin-modal-actions">
                   <button type="button" className="admin-btn admin-btn-secondary" onClick={closeEditAdmin} disabled={editAdminSubmitting}>Cancel</button>
                   <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleEditAdminSubmit} disabled={editAdminSubmitting}>
                     {editAdminSubmitting ? <><Loader2 size={18} className="admin-btn-loading-spinner" /> Saving...</> : <><Save size={16} /> Save Changes</>}
                </button>
              </div>
              </div>
        </div>
      )}

           {type === 'owner' && editingOwner && (
             <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && !editOwnerSubmitting && closeEditOwner()}>
               <div className="admin-modal-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                   <h3 className="admin-modal-title">Edit Admin Account</h3>
                   <button type="button" className="admin-modal-close" onClick={closeEditOwner} aria-label="Close" disabled={editOwnerSubmitting}>
                  <X size={20} />
                </button>
              </div>
                 <div className="admin-modal-body">
                   <div className="admin-modal-field">
                     <label>Name</label>
                     <input type="text" value={editOwnerForm.name} onChange={(e) => setEditOwnerForm((f) => ({ ...f, name: e.target.value }))} placeholder="Name" />
                </div>
                <div className="admin-modal-field">
                     <label>Email</label>
                     <input type="email" value={editOwnerForm.email} onChange={(e) => setEditOwnerForm((f) => ({ ...f, email: e.target.value }))} placeholder="email@example.com" />
                </div>
                <div className="admin-modal-field">
                     <label>Contact Number</label>
                     <div className="admin-input-with-icon">
                       <Phone size={16} className="admin-input-icon-left" />
                       <input type="tel" inputMode="numeric" maxLength={11} value={(editOwnerForm.contactNumber || '').replace(/\D/g, '')} onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 11); setEditOwnerForm((f) => ({ ...f, contactNumber: v })) }} placeholder="11 digits" />
                     </div>
                </div>
                <div className="admin-modal-field">
                  <label>Status</label>
                     <select value={editOwnerForm.status} onChange={(e) => setEditOwnerForm((f) => ({ ...f, status: e.target.value }))} className="admin-modal-select">
                       <option value="Active">Active</option>
                       <option value="Archived">Archived</option>
                     </select>
                </div>
              </div>
              <div className="admin-modal-actions">
                   <button type="button" className="admin-btn admin-btn-secondary" onClick={closeEditOwner} disabled={editOwnerSubmitting}>Cancel</button>
                   <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleEditOwnerSubmit} disabled={editOwnerSubmitting}>
                     {editOwnerSubmitting ? <><Loader2 size={18} className="admin-btn-loading-spinner" /> Saving...</> : <><Save size={16} /> Save Changes</>}
                   </button>
                 </div>
              </div>
            </div>
          )}

           {type === 'admin' && viewingAdmin && (
             <div className="admin-modal-backdrop" onClick={() => setViewingAdmin(null)}>
               <div className="admin-modal-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                   <h3 className="admin-modal-title">View Super Admin</h3>
                   <button type="button" className="admin-modal-close" onClick={() => setViewingAdmin(null)} aria-label="Close">
                  <X size={20} />
                </button>
              </div>
                 <div className="admin-modal-body">
                   <div className="admin-modal-field"><label>Name</label><div className="admin-modal-select admin-modal-select--readonly">{viewingAdmin.name ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Email</label><div className="admin-modal-select admin-modal-select--readonly">{viewingAdmin.email ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Contact Number</label><div className="admin-modal-select admin-modal-select--readonly">{viewingAdmin.contactNumber ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Role</label><div className="admin-modal-select admin-modal-select--readonly">{viewingAdmin.role ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Status</label><div className="admin-modal-select admin-modal-select--readonly">{viewingAdmin.status ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Date Created</label><div className="admin-modal-select admin-modal-select--readonly">{viewingAdmin.created ?? '—'}</div></div>
                 </div>
                 <div className="admin-modal-actions">
                   <button type="button" className="admin-btn admin-btn-primary" onClick={() => setViewingAdmin(null)}>Close</button>
                 </div>
              </div>
            </div>
          )}

           {type === 'owner' && viewingOwner && (
             <div className="admin-modal-backdrop" onClick={() => setViewingOwner(null)}>
               <div className="admin-modal-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                   <h3 className="admin-modal-title">View Admin Account</h3>
                   <button type="button" className="admin-modal-close" onClick={() => setViewingOwner(null)} aria-label="Close">
                  <X size={20} />
                </button>
              </div>
                 <div className="admin-modal-body">
                   <div className="admin-modal-field"><label>Name</label><div className="admin-modal-select admin-modal-select--readonly">{viewingOwner.name ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Email</label><div className="admin-modal-select admin-modal-select--readonly">{viewingOwner.email ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Contact Number</label><div className="admin-modal-select admin-modal-select--readonly">{viewingOwner.contactNumber ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Role</label><div className="admin-modal-select admin-modal-select--readonly">{(viewingOwner.role || '').toLowerCase() === 'owner' ? 'Admin' : (viewingOwner.role ?? '—')}</div></div>
                   <div className="admin-modal-field"><label>Status</label><div className="admin-modal-select admin-modal-select--readonly">{viewingOwner.status ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Date Created</label><div className="admin-modal-select admin-modal-select--readonly">{viewingOwner.created ?? '—'}</div></div>
              </div>
                 <div className="admin-modal-actions">
                   <button type="button" className="admin-btn admin-btn-primary" onClick={() => setViewingOwner(null)}>Close</button>
            </div>
               </div>
        </div>
      )}

           {type === 'permission' && viewingPermission && (
             <div className="admin-modal-backdrop" onClick={() => setViewingPermission(null)}>
               <div className="admin-modal-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
                 <div className="admin-modal-header">
                   <h3 className="admin-modal-title">View Permission Request</h3>
                   <button type="button" className="admin-modal-close" onClick={() => setViewingPermission(null)} aria-label="Close">
                     <X size={20} />
                   </button>
          </div>
                 <div className="admin-modal-body">
                   <div className="admin-modal-field"><label>Request Type</label><div className="admin-modal-select admin-modal-select--readonly">{viewingPermission.req ?? viewingPermission.requestType ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Requested By</label><div className="admin-modal-select admin-modal-select--readonly">{viewingPermission.user ?? viewingPermission.userName ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Status</label><div className="admin-modal-select admin-modal-select--readonly">{viewingPermission.status ?? '—'}</div></div>
                   <div className="admin-modal-field"><label>Date Submitted</label><div className="admin-modal-select admin-modal-select--readonly">{viewingPermission.date ?? viewingPermission.created ?? '—'}</div></div>
                   {/* Before / After comparison table */}
                   {viewingPermission.currentData && viewingPermission.requestedData && (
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
                   )}
                   {/* Fallback: plain notes if no structured comparison data */}
                   {!(viewingPermission.currentData && viewingPermission.requestedData) && (viewingPermission.notes || viewingPermission.description) && (
                     <div className="admin-modal-field"><label>Notes</label><div className="admin-modal-select admin-modal-select--readonly">{viewingPermission.notes ?? viewingPermission.description ?? '—'}</div></div>
                   )}
                 </div>
                 <div className="admin-modal-actions">
                   <button type="button" className="admin-btn admin-btn-primary" onClick={() => setViewingPermission(null)}>Close</button>
                 </div>
          </div>
        </div>
      )}

           {type === 'admin' && adminToArchive && (
             <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && !archiveConfirmLoading && setAdminToArchive(null)}>
            <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                <h3 className="admin-modal-title">{isArchived ? 'Restore Admin' : 'Archive Admin'}</h3>
                <button type="button" className="admin-modal-close" onClick={() => setAdminToArchive(null)} aria-label="Close" disabled={archiveConfirmLoading}>
                  <X size={20} />
                </button>
              </div>
              <p>
                {isArchived
                  ? `Restore "${adminToArchive.name}"? They will have access to the admin dashboard again.`
                  : `Archive "${adminToArchive.name}"? They will no longer have access to the admin dashboard.`}
              </p>
              <div className="admin-confirm-actions">
                   <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setAdminToArchive(null)} disabled={archiveConfirmLoading}>Cancel</button>
                   <button type="button" className="admin-btn admin-btn--loading-wrap admin-btn-archive" onClick={confirmArchiveAdmin} disabled={archiveConfirmLoading}>
                     {archiveConfirmLoading ? <><Loader2 size={18} className="admin-btn-loading-spinner" /> {isArchived ? 'Restoring...' : 'Archiving...'}</> : isArchived ? <><RefreshCcw size={16} /> Restore</> : <><Archive size={16} /> Archive</>}
                </button>
              </div>
            </div>
              </div>
           )}

           {type === 'owner' && ownerToArchive && (
             <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && setOwnerToArchive(null)}>
               <div className="admin-modal-dialog admin-confirm-dialog admin-modal-dialog--admin-page" onClick={(e) => e.stopPropagation()}>
              <div className="admin-modal-header">
                   <h3 className="admin-modal-title">{isArchived ? 'Restore Admin' : 'Archive Admin'}</h3>
                   <button type="button" className="admin-modal-close" onClick={() => setOwnerToArchive(null)} aria-label="Close">
                  <X size={20} />
                </button>
              </div>
                 <p>
                   {isArchived
                     ? `Restore "${ownerToArchive.name}"? They will have access again.`
                     : `Archive "${ownerToArchive.name}"? They will no longer have access.`}
                 </p>
                 <div className="admin-confirm-actions">
                   <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setOwnerToArchive(null)}>Cancel</button>
                   <button type="button" className="admin-btn admin-btn-archive" onClick={() => confirmArchiveOwner()}>
                     {isArchived ? <><RefreshCcw size={16} /> Restore</> : <><Archive size={16} /> Archive</>}
                </button>
              </div>
            </div>
        </div>
      )}


         </div>
    </div>
  )
}