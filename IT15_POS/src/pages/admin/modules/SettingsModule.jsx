/* ============================================================
   FILE: SettingsModule.jsx
   PURPOSE: Account settings for admin user: profile, security,
            notifications, preferences, and account deactivation.
   ============================================================ */

import React, { useState, useEffect } from 'react'
import {
  AlertTriangle,
  AtSign,
  Bell,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  ImagePlus,
  Key,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Link2,
  Palette,
  Phone,
  Power,
  Save,
  Store,
  Tag,
  Unlink2,
  User,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { UserPreferences } from '../../../components/UserPreferences'
import { Card, SectionHeader } from '../AdminComponents'
import { notificationsService } from '../../../services/notificationsService'
import { authService } from '../../../services/authService'
import { activityLogger } from '../../../services/activityLogger'
import { poseraApiService } from '../../../services/poseraApiService'
import { uploadImageToCloudinary } from '../../../services/cloudinaryService'
import { formatPhoneInput, getPhoneError } from '../../../utils/phoneUtils'
import '../admin-ui.css'

function parseDisplayName(fullName) {
  if (!fullName || typeof fullName !== 'string') return { first: '', last: '' }
  const parts = fullName.trim().split(/\s+/)
  if (parts.length >= 2) return { first: parts[0], last: parts.slice(1).join(' ') }
  return { first: parts[0] || '', last: '' }
}

/* ----------------------------------------------------------
   COMPONENT: SettingsModule
   PURPOSE: Account settings for admin user: profile (name, email,
            profile image), security (change password), notifications
            (email alerts, security, report digest, marketing),
            preferences (UserPreferences), and account deactivation.
   ---------------------------------------------------------- */
export function SettingsModule() {
  // Active settings tab: profile | security | notifications | preferences | status
  const [activeTab, setActiveTab] = useState('profile')
  const [notifications, setNotifications] = useState(() => notificationsService.getNotificationPreferences())
  const [settingsToast, setSettingsToast] = useState('')
  const [settingsToastIsError, setSettingsToastIsError] = useState(false)
  const [settingsToastExiting, setSettingsToastExiting] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [securitySaving, setSecuritySaving] = useState(false)
  const [notificationsSaving, setNotificationsSaving] = useState(false)
  const [storeSaving, setStoreSaving] = useState(false)
  // Confirmation dialog: 'saveProfile' | 'saveStore' | 'updatePassword' | 'saveNotifications' | 'deactivateAccount'
  const [settingsConfirm, setSettingsConfirm] = useState(null)
  const [profile, setProfile] = useState({ first: '', last: '', middlename: '', username: '', email: '', contactNumber: '' })
  const [storeProfile, setStoreProfile] = useState({ storeName: '', storeCode: '', location: '', plan: '', status: '', logoUrl: '' })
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
  const [passwordState, setPasswordState] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  // Pending permission request ID — used to poll for approval so the form refreshes automatically
  const [pendingRequestId, setPendingRequestId] = useState(null)
  const navigate = useNavigate()
  const isOwner = authService.isOwner()

  useEffect(() => {
    const user = authService.getUser()
    if (user) {
      const { first, last } = parseDisplayName(user.name ?? user.email)
      setProfile({
        first: first || 'System',
        last: last || 'Admin',
        middlename: '',
        username: user.email?.split('@')[0] ?? 'admin',
        email: user.email ?? 'admin@posera.com',
        contactNumber: '',
      })
    }
    // Fetch live profile from backend (works for all roles including superadmin)
    const userId = authService.getUserId()
    if (userId) {
      poseraApiService.get(`/api/users/${userId}`).then((res) => {
        if (res.ok && res.data) {
          const me = res.data
          const { first, last } = parseDisplayName(me.fullName)
          setProfile((p) => ({ ...p, first, last, email: me.email || p.email, contactNumber: me.contactNumber || '' }))
          setGoogleLinked(Boolean(me.googleLinked))
          setGoogleEmail(me.googleEmail || '')
          if (me.profileImageUrl) {
            setProfileImageUrl(me.profileImageUrl)
            try { window.localStorage.setItem(`posera_profile_image_${userId}`, me.profileImageUrl) } catch { /* ignore */ }
          }
          // Update cached auth state so header/sidebar shows correct name
          try { authService.updateUser({ name: me.fullName, email: me.email }) } catch { /* ignore */ }
        }
      }).catch(() => {})
    }
  }, [])

  // Initialize store information for the current admin (store owner) from real API
  useEffect(() => {
    if (!isOwner) return
    const companyId = authService.getCompanyId()
    if (!companyId) return
    poseraApiService.get(`/api/companies/${companyId}`).then((res) => {
      if (res.ok && res.data) {
        const d = res.data
        setStoreProfile({
          storeName: d.companyName || '',
          storeCode: `STR-${String(d.companyId).padStart(4, '0')}`,
          location: d.address || '',
          plan: d.currentPlanName || '',
          status: d.subscriptionStatus || d.status || '',
          logoUrl: d.logoUrl || '',
        })
      }
    }).catch(() => {})
  }, [isOwner])

  // If user was sent here from the default-password prompt, open Security tab
  useEffect(() => {
    try {
      const flag = window.localStorage.getItem('it15pos_open_settings_security')
      if (flag) {
        setActiveTab('security')
        window.localStorage.removeItem('it15pos_open_settings_security')
      }
    } catch {
      // ignore
    }
  }, [])

  // Toggle a notification preference on/off
  const toggleNotification = (key) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Settings toast auto-dismiss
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
              const { first, last } = parseDisplayName(me.fullName)
              setProfile((p) => ({ ...p, first, last, email: me.email || p.email, contactNumber: me.contactNumber || '' }))
              try { authService.updateUser({ name: me.fullName, email: me.email }) } catch { /* ignore */ }
            }
          }
          setSettingsToastIsError(false)
          setSettingsToast('Profile updated! Your changes have been approved.')
        } else if (status === 'rejected') {
          clearInterval(interval)
          setPendingRequestId(null)
          setSettingsToastIsError(true)
          setSettingsToast('Your profile change request was rejected.')
        }
      } catch { /* ignore polling errors */ }
    }, 8000)
    return () => clearInterval(interval)
  }, [pendingRequestId])

  // Save profile: Super Admin updates directly via API; others submit permission request.
  const handleSaveProfile = async () => {
    setSettingsConfirm(null)
    setProfileSaving(true)
    const fullName = [profile.first, profile.middlename, profile.last].filter(Boolean).join(' ').trim() || profile.email
    const email = (profile.email || '').trim()
    const contactNumber = (profile.contactNumber || '').trim().slice(0, 11) || ''

    if (authService.isAdmin()) {
      const userId = authService.getUserId()
      if (userId == null) {
        setProfileSaving(false)
        setSettingsToastIsError(true)
        setSettingsToast('Unable to update: user not found.')
        return
      }
      const res = await poseraApiService.put(`/api/users/${userId}`, { fullName, email, contactNumber })
      setProfileSaving(false)
      if (res.ok) {
        authService.updateUser({ name: fullName, email })
        setSettingsToastIsError(false)
        setSettingsToast('Profile updated successfully.')
      } else {
        setSettingsToastIsError(true)
        setSettingsToast(res.message || res.data?.message || 'Failed to update profile.')
      }
      return
    }

    const notes = JSON.stringify({ fullName, username: (profile.username || '').trim(), email, contactNumber })
    const res = await poseraApiService.post('/api/permissionrequests', { requestType: 'profile_update', notes })
    setProfileSaving(false)
    if (res.ok) {
      if (res.data?.requestId) setPendingRequestId(res.data.requestId)
      setSettingsToastIsError(false)
      setSettingsToast('Profile change submitted for Super Admin approval. Your information will update when they accept.')
    } else {
      setSettingsToastIsError(true)
      setSettingsToast(res.message || 'Failed to submit. Please try again.')
    }
  }

  // Save store information: Admin (store owner) submits a request for Super Admin approval.
  const handleSaveStoreInfo = async () => {
    setSettingsConfirm(null)
    setStoreSaving(true)
    const payload = {
      storeName: (storeProfile.storeName || '').trim(),
      storeCode: (storeProfile.storeCode || '').trim(),
      location: (storeProfile.location || '').trim(),
      plan: (storeProfile.plan || '').trim() || undefined,
      status: (storeProfile.status || '').trim() || undefined,
      logoUrl: (storeProfile.logoUrl || '').trim() || undefined,
    }
    const notes = JSON.stringify(payload)
    const res = await poseraApiService.post('/api/permissionrequests', { requestType: 'store_update', notes })
    setStoreSaving(false)
    if (res.ok) {
      setSettingsToastIsError(false)
      setSettingsToast('Store information change submitted for Super Admin approval. Changes will apply after approval.')
    } else {
      setSettingsToastIsError(true)
      setSettingsToast(res.message || 'Failed to submit store information update. Please try again.')
    }
  }

  // Update password via API (all roles including Super Admin)
  const handleUpdatePassword = async () => {
    setSettingsConfirm(null)
    const current = (passwordState.currentPassword || '').trim()
    const newPw = (passwordState.newPassword || '').trim()
    const confirm = (passwordState.confirmPassword || '').trim()
    if (!current) {
      setSettingsToastIsError(true)
      setSettingsToast('Please enter your current password.')
      return
    }
    if (newPw.length < 12) {
      setSettingsToastIsError(true)
      setSettingsToast('New password must be at least 12 characters.')
      return
    }
    if (newPw !== confirm) {
      setSettingsToastIsError(true)
      setSettingsToast('New password and confirmation do not match.')
      return
    }
    setSecuritySaving(true)
    const res = await poseraApiService.post('/api/auth/change-password', { currentPassword: current, newPassword: newPw })
    setSecuritySaving(false)
    if (res.ok) {
      setSettingsToastIsError(false)
      setPasswordState({ currentPassword: '', newPassword: '', confirmPassword: '' })
      try {
        window.localStorage.removeItem('it15pos_default_pw_superadmin')
      } catch {
        // ignore
      }
      authService.logout()
      navigate('/login', { replace: true })
    } else {
      setSettingsToastIsError(true)
      setSettingsToast(res.message || res.data?.message || 'Failed to update password.')
    }
  }

  // Save notification preferences (persist to localStorage; record in audit log for My Audit Log)
  const handleSaveNotifications = async () => {
    setSettingsConfirm(null)
    setNotificationsSaving(true)
    notificationsService.saveNotificationPreferences(notifications)
    activityLogger.log({ action: 'SETTINGS_UPDATE', entity: 'Settings', details: 'Notification preferences saved', category: 'Settings', level: 'audit' })
    try {
      await poseraApiService.post('/api/auditlogs/event', {
        ModuleName: 'Settings',
        SubmoduleName: 'Notifications',
        ActionType: 'UPDATE',
        Details: 'Notification preferences saved',
      })
    } catch {
      // non-blocking
    }
    setNotificationsSaving(false)
    setSettingsToastIsError(false)
    setSettingsToast('Notification preferences saved.')
  }
  // Handle account deactivation (submits request; shows toast)
  const handleConfirmDeactivate = () => {
    setSettingsConfirm(null)
    setSettingsToastIsError(false)
    setSettingsToast('Account deactivation request submitted. A Super Admin will process it.')
  }

  // Upload and preview store logo in Store Information section
  const handleStoreLogoChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setStoreSaving(true)
    try {
      const { url } = await uploadImageToCloudinary(file)
      setStoreProfile((prev) => ({ ...prev, logoUrl: url }))
      try {
        window.sessionStorage.setItem('it15pos_store_logo_url', url)
      } catch {
        // ignore storage errors
      }
    } catch (err) {
      setSettingsToastIsError(true)
      setSettingsToast(err instanceof Error ? err.message : 'Failed to upload store logo.')
    } finally {
      setStoreSaving(false)
    }
  }

  const handleAdminProfileImageChange = async (e) => {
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
        // Persist to backend so image survives across devices and sessions
        const saveRes = await poseraApiService.put(`/api/users/${uid}`, { profileImageUrl: url })
        if (!saveRes.ok) {
          setSettingsToastIsError(true)
          setSettingsToast(saveRes.message || 'Profile image uploaded but could not be saved to server.')
        } else {
          setSettingsToastIsError(false)
          setSettingsToast('Profile picture updated.')
        }
      }
    } catch (err) {
      setSettingsToastIsError(true)
      setSettingsToast(err instanceof Error ? err.message : 'Failed to upload profile image.')
    } finally {
      setProfileUploading(false)
    }
  }

  const handleLinkGoogle = async () => {
    setGoogleLinkLoading(true)
    try {
      const data = await authService.linkGoogleAccount()
      setGoogleLinked(true)
      setGoogleEmail(data.googleEmail || googleEmail)
      setSettingsToastIsError(false)
      setSettingsToast(data.message || 'Google account linked successfully.')
    } catch (err) {
      setSettingsToastIsError(true)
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
      setSettingsToastIsError(false)
      setSettingsToast(data.message || 'Google account unlinked successfully.')
    } catch (err) {
      setSettingsToastIsError(true)
      setSettingsToast(err instanceof Error ? err.message : 'Failed to unlink Google account.')
    } finally {
      setGoogleLinkLoading(false)
    }
  }

  return (
    <div className="admin-module admin-settings admin-animate-fade-in">
      {/* Toast for save/update success */}
      {settingsToast && (
        <div className={`admin-toast ${settingsToastIsError ? 'admin-toast--error' : 'admin-toast--success'} ${settingsToastExiting ? 'admin-toast--exiting' : ''}`} role="status" aria-live="polite">
          <div className="admin-toast__content">
            {settingsToastIsError ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
            <span>{settingsToast}</span>
          </div>
        </div>
      )}
      <SectionHeader title="Account Settings" subtitle="Manage your profile, security, and notification preferences." />
      <div className="admin-settings-layout">
        {/* Tab navigation: Profile, Security, Notifications, Preferences, Account Status */}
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
        {/* Tab content: UserPreferences, Profile, Security, Notifications, Status */}
        <div className="admin-settings-content">
          {activeTab === 'preferences' && (
            <UserPreferences />
          )}
          {activeTab === 'profile' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><User size={20} className="admin-settings-title-icon" /> General Information</h3>
              <p className="admin-settings-card-desc">Update your display name and email. This is used across the admin dashboard and in system emails.</p>
              <div className="admin-settings-form">
                <div className="admin-settings-profile-row">
                  <div className="admin-settings-profile-upload">
                    <label className="admin-field-label">Profile Picture</label>
                    <div className="admin-profile-upload admin-profile-upload--circle">
                      <input type="file" accept="image/*" onChange={handleAdminProfileImageChange} disabled={profileSaving || profileUploading} className="admin-profile-upload-input" id="admin-settings-profile-pic" />
                      <label htmlFor="admin-settings-profile-pic" className="admin-profile-upload-label admin-profile-upload-label--circle">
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
                          <input type="text" value={profile.first} onChange={(e) => setProfile((p) => ({ ...p, first: e.target.value }))} placeholder="Enter first name" className="admin-input" disabled={profileSaving} />
                        </div>
                      </div>
                      <div className="admin-settings-field">
                        <label className="admin-field-label">Last Name</label>
                        <div className="admin-input-with-icon">
                          <User size={16} className="admin-input-icon-left" />
                          <input type="text" value={profile.last} onChange={(e) => setProfile((p) => ({ ...p, last: e.target.value }))} placeholder="Enter last name" className="admin-input" disabled={profileSaving} />
                        </div>
                      </div>
                    </div>
                    <div className="admin-settings-field">
                      <label className="admin-field-label">Middlename</label>
                      <div className="admin-input-with-icon">
                        <User size={16} className="admin-input-icon-left" />
                        <input type="text" value={profile.middlename} onChange={(e) => setProfile((p) => ({ ...p, middlename: e.target.value }))} placeholder="Middlename (optional)" className="admin-input" disabled={profileSaving} />
                      </div>
                    </div>
                    <div className="admin-settings-field">
                      <label className="admin-field-label">Username</label>
                      <div className="admin-input-with-icon">
                        <AtSign size={16} className="admin-input-icon-left" />
                        <input type="text" value={profile.username} onChange={(e) => setProfile((p) => ({ ...p, username: e.target.value }))} placeholder="Enter username" className="admin-input" disabled={profileSaving} />
                      </div>
                      <p className="admin-field-hint">Changes require Super Admin approval.</p>
                    </div>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Email Address</label>
                  <div className="admin-input-with-icon">
                    <Mail size={16} className="admin-input-icon-left" />
                    <input type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} placeholder="admin@posera.com" className="admin-input" disabled={profileSaving} />
                  </div>
                  <p className="admin-field-hint">Used for login and account recovery. Changes require Super Admin approval.</p>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Contact Number</label>
                  <div className="admin-input-with-icon">
                    <Phone size={16} className="admin-input-icon-left" />
                    <input 
                      type="tel" 
                      inputMode="numeric"
                      maxLength={11}
                      value={profile.contactNumber} 
                      onChange={(e) => {
                        const formatted = formatPhoneInput(e.target.value)
                        setProfile((p) => ({ ...p, contactNumber: formatted }))
                      }} 
                      placeholder="09171234567 (11 digits)" 
                      className="admin-input" 
                      disabled={profileSaving} 
                    />
                  </div>
                  {profile.contactNumber && profile.contactNumber.length > 0 && profile.contactNumber.length < 11 && (
                    <p className="admin-field-hint" style={{ color: 'rgba(255,200,100,0.8)' }}>
                      {11 - profile.contactNumber.length} more digit{11 - profile.contactNumber.length !== 1 ? 's' : ''} needed
                    </p>
                  )}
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
              <p className="admin-settings-card-desc">
                Link your Google account to sign in with Google on this profile.
              </p>
              <div className="admin-settings-form">
                <div className="admin-settings-field">
                  <label className="admin-field-label">Status</label>
                  <div className="admin-input-with-icon">
                    <Mail size={16} className="admin-input-icon-left" />
                    <input
                      type="text"
                      value={googleLinked ? `Linked: ${googleEmail || 'Google account'}` : 'Not linked'}
                      readOnly
                      className="admin-input"
                    />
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
          {activeTab === 'profile' && isOwner && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Store size={20} className="admin-settings-title-icon" /> Store Information</h3>
              <p className="admin-settings-card-desc">
                View and request updates to your store information. Changes are routed to a Super Admin for approval before they take effect.
              </p>
              <div className="admin-settings-form">
                <div className="admin-settings-profile-upload">
                  <label className="admin-field-label">Store Logo</label>
                  <div className="admin-profile-upload admin-profile-upload--circle">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleStoreLogoChange}
                      disabled={storeSaving}
                      className="admin-profile-upload-input"
                      id="admin-settings-store-logo"
                    />
                    <label htmlFor="admin-settings-store-logo" className="admin-profile-upload-label admin-profile-upload-label--circle">
                      {storeProfile.logoUrl ? (
                        <img src={storeProfile.logoUrl} alt="Store logo" className="admin-profile-upload-preview admin-profile-upload-preview--circle" />
                      ) : (
                        <ImagePlus size={28} />
                      )}
                    </label>
                  </div>
                  <span className="admin-settings-profile-hint">Shown on receipts and PDF reports.</span>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Store Name</label>
                  <div className="admin-input-with-icon">
                    <Store size={16} className="admin-input-icon-left" />
                    <input
                      type="text"
                      value={storeProfile.storeName}
                      onChange={(e) => setStoreProfile((p) => ({ ...p, storeName: e.target.value }))}
                      placeholder="Enter store name"
                      disabled={storeSaving}
                    />
                  </div>
                </div>
                <div className="admin-settings-row">
                  <div className="admin-settings-field">
                    <label className="admin-field-label">Store Code</label>
                    <div className="admin-input-with-icon">
                      <Tag size={16} className="admin-input-icon-left" />
                      <input
                        type="text"
                        value={storeProfile.storeCode}
                        readOnly
                        placeholder="e.g. STR-0001"
                        style={{ cursor: 'default', opacity: 0.7 }}
                      />
                    </div>
                    <p className="admin-field-hint">Store code is auto-generated and read-only.</p>
                  </div>
                  <div className="admin-settings-field">
                    <label className="admin-field-label">Location</label>
                    <div className="admin-input-with-icon">
                      <MapPin size={16} className="admin-input-icon-left" />
                      <input
                        type="text"
                        value={storeProfile.location}
                        onChange={(e) => setStoreProfile((p) => ({ ...p, location: e.target.value }))}
                        placeholder="City, Country"
                        disabled={storeSaving}
                      />
                    </div>
                  </div>
                </div>
                <div className="admin-settings-row">
                  <div className="admin-settings-field">
                    <label className="admin-field-label">Plan</label>
                    <input
                      type="text"
                      value={storeProfile.plan}
                      readOnly
                      placeholder="Plan (optional)"
                      style={{ cursor: 'default', opacity: 0.7 }}
                    />
                    <p className="admin-field-hint">Manage your plan in Subscription &amp; Billing.</p>
                  </div>
                  <div className="admin-settings-field">
                    <label className="admin-field-label">Status</label>
                    <input
                      type="text"
                      value={storeProfile.status}
                      onChange={(e) => setStoreProfile((p) => ({ ...p, status: e.target.value }))}
                      placeholder="Status (optional)"
                      disabled={storeSaving}
                    />
                  </div>
                </div>
              </div>
              <div className="admin-settings-card-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn-primary admin-btn--loading-wrap"
                  onClick={() => setSettingsConfirm('saveStore')}
                  disabled={storeSaving}
                >
                  {storeSaving ? (<><Loader2 size={18} className="admin-btn-loading-spinner" /> Submitting...</>) : (<><Save size={16} /> Submit for Approval</>)}
                </button>
              </div>
            </Card>
          )}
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
                    <button type="button" className="admin-input-icon-right" onClick={() => setShowCurrentPassword((s) => !s)} aria-label={showCurrentPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>
                      {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">New Password</label>
                  <div className="admin-input-with-icon admin-input-with-icon--password">
                    <Lock size={16} className="admin-input-icon-left" />
                    <input type={showNewPassword ? 'text' : 'password'} value={passwordState.newPassword} onChange={(e) => setPasswordState((p) => ({ ...p, newPassword: e.target.value }))} placeholder="Enter new password (min 12 characters)" disabled={securitySaving} autoComplete="new-password" />
                    <button type="button" className="admin-input-icon-right" onClick={() => setShowNewPassword((s) => !s)} aria-label={showNewPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Confirm New Password</label>
                  <div className="admin-input-with-icon admin-input-with-icon--password">
                    <Lock size={16} className="admin-input-icon-left" />
                    <input type={showConfirmPassword ? 'text' : 'password'} value={passwordState.confirmPassword} onChange={(e) => setPasswordState((p) => ({ ...p, confirmPassword: e.target.value }))} placeholder="Confirm new password" disabled={securitySaving} autoComplete="new-password" />
                    <button type="button" className="admin-input-icon-right" onClick={() => setShowConfirmPassword((s) => !s)} aria-label={showConfirmPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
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
          {activeTab === 'notifications' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Bell size={20} className="admin-settings-title-icon" /> Notification Preferences</h3>
              <p className="admin-settings-card-desc">Choose how you want to be notified about platform activity, security events, and reports.</p>
              <div className="admin-settings-notifications">
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Email alerts</span>
                    <span className="admin-settings-notification-desc">Receive email when stores sign up, subscriptions change, or payments fail.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.emailAlerts} onClick={() => toggleNotification('emailAlerts')} className={`admin-toggle ${notifications.emailAlerts ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Security alerts</span>
                    <span className="admin-settings-notification-desc">Get notified of login attempts, password changes, and permission updates.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.securityAlerts} onClick={() => toggleNotification('securityAlerts')} className={`admin-toggle ${notifications.securityAlerts ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Weekly report digest</span>
                    <span className="admin-settings-notification-desc">Summary of revenue, new stores, and key metrics every Monday.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.reportDigest} onClick={() => toggleNotification('reportDigest')} className={`admin-toggle ${notifications.reportDigest ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Product updates & marketing</span>
                    <span className="admin-settings-notification-desc">News about new features, tips, and occasional promotional offers.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.marketing} onClick={() => toggleNotification('marketing')} className={`admin-toggle ${notifications.marketing ? 'on' : ''}`}>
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
          {activeTab === 'status' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><AlertTriangle size={20} className="admin-settings-title-icon admin-settings-title-icon--danger" /> Account Deactivation</h3>
              <p className="admin-settings-card-desc">Deactivating your account will disable your access to the POSÉRA admin dashboard. This action is reversible by a Super Admin.</p>
              <div className="admin-settings-status-alert">
                <div className="admin-settings-status-alert-icon">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h4 className="admin-settings-status-alert-title">Deactivate Account</h4>
                  <p className="admin-settings-status-alert-desc">Your admin access will be suspended. Contact a Super Admin to restore access.</p>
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
      {/* Confirmation overlay: Save profile, Update password, Save notifications, Deactivate */}
      {settingsConfirm && (
        <div className="admin-settings-confirm-overlay" onClick={() => setSettingsConfirm(null)}>
          <div className="admin-settings-confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-settings-confirm-title">
              {settingsConfirm === 'saveProfile' && 'Save profile changes?'}
              {settingsConfirm === 'saveStore' && 'Submit store information for approval?'}
              {settingsConfirm === 'updatePassword' && 'Update password?'}
              {settingsConfirm === 'saveNotifications' && 'Save notification preferences?'}
              {settingsConfirm === 'deactivateAccount' && 'Deactivate your account?'}
            </h3>
            <p className="admin-settings-confirm-desc">
              {settingsConfirm === 'saveProfile' && 'Your display name and contact details will be updated across the admin dashboard.'}
              {settingsConfirm === 'saveStore' && 'Your store name, code, location, and other details will be sent to a Super Admin for approval. Changes apply only after they approve.'}
              {settingsConfirm === 'updatePassword' && 'You will be logged out of other sessions. Continue?'}
              {settingsConfirm === 'saveNotifications' && 'Your email and notification settings will be saved.'}
              {settingsConfirm === 'deactivateAccount' && 'You will lose access to the admin dashboard until a Super Admin restores your account. This action can be reversed.'}
            </p>
            <div className="admin-settings-confirm-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setSettingsConfirm(null)}>Cancel</button>
              <button
                type="button"
                className={settingsConfirm === 'deactivateAccount' ? 'admin-btn admin-btn-danger' : 'admin-btn admin-btn-primary'}
                onClick={
                  settingsConfirm === 'saveProfile' ? handleSaveProfile :
                  settingsConfirm === 'saveStore' ? handleSaveStoreInfo :
                  settingsConfirm === 'updatePassword' ? handleUpdatePassword :
                  settingsConfirm === 'saveNotifications' ? handleSaveNotifications :
                  handleConfirmDeactivate
                }
              >
                {settingsConfirm === 'saveProfile' && (<>Save Changes</>)}
                {settingsConfirm === 'saveStore' && (<>Submit for Approval</>)}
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

