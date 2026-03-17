/* ============================================================
 * FILE: admin/UserManagement.jsx
 * PURPOSE: Admin user-management hub that routes between views
 *          for platform admins, store admins, and permission
 *          requests. Super Admin accounts load from the API.
 * ============================================================ */

// ── React state + routing helpers ──
import { useState, useEffect, useCallback, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// ── API and table module ──
import { poseraApiService } from '../../services/poseraApiService'
import { UserTableModule } from './AdminModules'

function formatCreatedAt(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function mapUserFromApi(u) {
  return {
    userId: u.userId,
    name: u.fullName || u.email,
    email: u.email,
    role: u.role,
    status: u.isActive ? 'Active' : 'Archived',
    created: formatCreatedAt(u.createdAt),
    contactNumber: u.contactNumber ?? '',
  }
}

function requestTypeDisplay(type) {
  if (type === 'store_update') return 'Store information update'
  if (type === 'profile_update') return 'Profile update'
  return type || '—'
}

function mapPermissionFromApi(p) {
  return {
    requestId: p.requestId,
    req: requestTypeDisplay(p.requestType),
    requestType: p.requestType,
    user: p.userName,
    userName: p.userName,
    userEmail: p.userEmail,
    userRole: p.userRole ?? '',
    status: (p.status || 'pending').charAt(0).toUpperCase() + (p.status || '').slice(1).toLowerCase(),
    date: formatCreatedAt(p.createdAt),
    created: formatCreatedAt(p.createdAt),
    notes: p.notes,
    currentData: p.currentData ?? null,
    requestedData: p.requestedData ?? null,
  }
}

/**
 * UserManagement component.
 * Chooses which data set to show (admins, owners, or permissions)
 * based on the current `/admin/users/...` sub-route and wires up
 * simple local mutation handlers for archiving/updating rows.
 */
export function UserManagement() {
  const location = useLocation()
  const [showArchivedAdmins, setShowArchivedAdmins] = useState(false)
  const [adminsList, setAdminsList] = useState([])
  const [adminsLoading, setAdminsLoading] = useState(false)
  const [adminsError, setAdminsError] = useState('')
  const adminsFetchedOnce = useRef(false)
  const [showArchivedOwners, setShowArchivedOwners] = useState(false)
  const [permissionsList, setPermissionsList] = useState([])
  const [permissionsLoading, setPermissionsLoading] = useState(false)
  const [permissionsError, setPermissionsError] = useState('')
  const [permissionActionMessage, setPermissionActionMessage] = useState('')
  const [permissionActionMessageIsError, setPermissionActionMessageIsError] = useState(false)

  const pathname = (location.pathname || '').replace(/\/$/, '')
  const isAdmins = pathname === '/admin/users/admins' || pathname === '/admin/users'
  const isOwners = pathname === '/admin/users/owners'
  const isPermissions = pathname === '/admin/users/permissions'

  const fetchAdmins = useCallback(async (roleFilter) => {
    setAdminsError('')
    setAdminsLoading(true)
    const url = roleFilter ? `/api/users?role=${encodeURIComponent(roleFilter)}` : '/api/users'
    const res = await poseraApiService.get(url)
    adminsFetchedOnce.current = true
    setAdminsLoading(false)
    if (res.ok) {
      const list = Array.isArray(res.data) ? res.data : []
      setAdminsList(list.map(mapUserFromApi))
      setAdminsError('')
    } else {
      setAdminsError(res.message || 'Failed to load users.')
      setAdminsList([])
    }
  }, [])

  useEffect(() => {
    if (isAdmins) fetchAdmins('superadmin')
  }, [isAdmins, fetchAdmins])

  useEffect(() => {
    if (isOwners) fetchAdmins('admin')
  }, [isOwners, fetchAdmins])

  const fetchPermissions = useCallback(async () => {
    setPermissionsLoading(true)
    setPermissionsError('')
    const res = await poseraApiService.get('/api/permissionrequests?requestorRole=owner')
    setPermissionsLoading(false)
    if (res.ok && Array.isArray(res.data)) {
      setPermissionsList(res.data.map(mapPermissionFromApi))
    } else {
      setPermissionsError(res.message || 'Failed to load permission requests.')
      setPermissionsList([])
    }
  }, [])

  useEffect(() => {
    if (isPermissions) fetchPermissions()
  }, [isPermissions, fetchPermissions])

  if (isAdmins) {
    const data = showArchivedAdmins
      ? adminsList.filter((u) => u.status === 'Archived')
      : adminsList.filter((u) => u.status !== 'Archived')
    return (
      <UserTableModule
        title="Super Admin Accounts"
        subtitle="Create, view, update, and delete super admin accounts."
        columns={['User', 'Role', 'Status', 'Date Created']}
        data={data}
        type="admin"
        showArchiveToggle
        isArchived={showArchivedAdmins}
        onToggleArchive={() => setShowArchivedAdmins(!showArchivedAdmins)}
        loading={adminsLoading}
        error={adminsError}
        onRetry={() => fetchAdmins('superadmin')}
        onArchiveAdmin={async (admin, newStatus) => {
          const res = await poseraApiService.patch(`/api/users/${admin.userId}/status`, { isActive: newStatus === 'Active' })
          if (!res.ok) throw new Error(res.message || 'Failed to update status.')
          await fetchAdmins('superadmin')
        }}
        onCreateAdmin={async (payload) => {
          const res = await poseraApiService.post('/api/users', {
            fullName: payload.fullName,
            email: payload.email,
            contactNumber: payload.contactNumber || '',
            password: payload.password,
            role: payload.role,
          })
          if (!res.ok) throw new Error(res.message || 'Failed to create account.')
          await fetchAdmins('superadmin')
        }}
        onUpdateAdmin={async (original, updated) => {
          const res = await poseraApiService.put(`/api/users/${original.userId}`, {
            fullName: updated.name,
            email: updated.email,
            contactNumber: updated.contactNumber ?? '',
            role: updated.role,
            isActive: updated.status === 'Active',
          })
          if (!res.ok) throw new Error(res.message || 'Failed to update account.')
          await fetchAdmins('superadmin')
        }}
      />
    )
  }

  if (isOwners) {
    const ownerRoleUsers = adminsList.filter((u) => (u.role || '').toLowerCase() === 'owner')
    const data = showArchivedOwners
      ? ownerRoleUsers.filter((o) => o.status === 'Archived')
      : ownerRoleUsers.filter((o) => o.status !== 'Archived')
    return (
      <UserTableModule
        title="Admin Accounts"
        subtitle="View and manage store admin accounts."
        columns={['Admin', 'Role', 'Status', 'Date Created']}
        data={data}
        type="owner"
        showArchiveToggle
        isArchived={showArchivedOwners}
        onToggleArchive={() => setShowArchivedOwners((prev) => !prev)}
        loading={adminsLoading}
        error={adminsError}
        onRetry={() => fetchAdmins('admin')}
        onArchiveOwner={async (owner, newStatus) => {
          const res = await poseraApiService.patch(`/api/users/${owner.userId}/status`, { isActive: newStatus === 'Active' })
          if (!res.ok) throw new Error(res.message || 'Failed to update status.')
          await fetchAdmins('admin')
        }}
        onUpdateOwner={async (original, updated) => {
          const res = await poseraApiService.put(`/api/users/${original.userId}`, {
            fullName: updated.name,
            email: updated.email,
            contactNumber: updated.contactNumber ?? '',
            role: original.role,
            isActive: updated.status === 'Active',
          })
          if (!res.ok) throw new Error(res.message || 'Failed to update account.')
          await fetchAdmins('admin')
        }}
      />
    )
  }

  if (isPermissions) {
    return (
      <UserTableModule
        title="Permission Requests"
        subtitle="Approve or reject store admin requests to change information (e.g. name, address, store name)."
        columns={['Request', 'User', 'Status', 'Date']}
        data={permissionsList}
        type="permission"
        loading={permissionsLoading}
        error={permissionsError}
        onRetry={fetchPermissions}
        permissionActionMessage={permissionActionMessage}
        permissionActionMessageIsError={permissionActionMessageIsError}
        onApprovePermission={async (item) => {
          setPermissionsError('')
          setPermissionActionMessage('')
          const res = await poseraApiService.patch(`/api/permissionrequests/${item.requestId}/status`, { status: 'approved' })
          if (!res.ok) {
            setPermissionsError(res.message || 'Failed to approve.')
            setPermissionActionMessage(res.message || 'Failed to approve.')
            setPermissionActionMessageIsError(true)
            setTimeout(() => setPermissionActionMessage(''), 4000)
            return
          }
          await fetchPermissions()
          setPermissionActionMessage('Request approved.')
          setPermissionActionMessageIsError(false)
          setTimeout(() => setPermissionActionMessage(''), 4000)
        }}
        onRejectPermission={async (item) => {
          setPermissionsError('')
          setPermissionActionMessage('')
          const res = await poseraApiService.patch(`/api/permissionrequests/${item.requestId}/status`, { status: 'rejected' })
          if (!res.ok) {
            setPermissionsError(res.message || 'Failed to reject.')
            setPermissionActionMessage(res.message || 'Failed to reject.')
            setPermissionActionMessageIsError(true)
            setTimeout(() => setPermissionActionMessage(''), 4000)
            return
          }
          await fetchPermissions()
          setPermissionActionMessage('Request rejected.')
          setPermissionActionMessageIsError(false)
          setTimeout(() => setPermissionActionMessage(''), 4000)
        }}
      />
    )
  }

  return null
}
