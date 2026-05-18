/* ============================================================
   FILE: OwnerSettings.jsx
   PURPOSE: Owner-facing account settings page, allowing updates
            to profile info, security (password), notifications,
            preferences, and account status/deactivation.
   ============================================================ */

// Core React hooks for state and side‑effects
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
// Icons used throughout the settings navigation and forms
import { NavLink } from 'react-router-dom'
import {
  User, Key, Bell, AlertTriangle, Mail, Phone, Lock, Save, Loader2,
  ImagePlus, Power, AtSign, CheckCircle2, XCircle, Palette, Eye, EyeOff, ScrollText,
  Link2, Unlink2,
  Store, MapPin, Tag,
} from 'lucide-react'
// Reusable user preference component (theme, layout, etc.)
import { UserPreferences } from '../../components/UserPreferences'
import { formatPhoneInput, getPhoneError } from '../../utils/phoneUtils'
// Shared admin UI components
import { Card, SectionHeader } from '../admin/AdminComponents'
// Auth service used to obtain current user metadata
import { authService } from '../../services/authService'
import { poseraApiService } from '../../services/poseraApiService'
import { tenantService } from '../../services/tenantService'
import { uploadImageToCloudinary } from '../../services/cloudinaryService'
// Base admin styles for consistent layout and components
import '../admin/admin-ui.css'

function parseDisplayName(fullName) {
  if (!fullName || typeof fullName !== 'string') return { first: '', last: '' }
  const parts = fullName.trim().split(/\s+/)
  if (parts.length >= 2) return { first: parts[0], last: parts.slice(1).join(' ') }
  return { first: parts[0] || '', last: '' }
}

// Main Owner settings component: exposes profile, security,
// notifications, preferences, and account status sections.
export function OwnerSettings() {
  // Active tab in the left settings navigation
  const [activeTab, setActiveTab] = useState('profile')
  const [profile, setProfile] = useState({ first: '', last: '', middlename: '', username: '', email: '', contactNumber: '' })
  const [passwordState, setPasswordState] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const navigate = useNavigate()

  // If user was sent here from the change-password prompt, open Security tab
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

  useEffect(() => {
    // Seed from cached auth so fields are never blank while the API call loads
    const user = authService.getUser()
    if (user) {
      const { first, last } = parseDisplayName(user.name ?? user.email)
      setProfile({
        first: first || 'Store',
        last: last || 'Owner',
        middlename: '',
        username: user.email?.split('@')[0] ?? 'owner',
        email: user.email || 'owner@store.com',
        contactNumber: '',
      })
    }
    // Fetch live profile from backend so we always show up-to-date data
    const userId = authService.getUserId()
    if (userId) {
      poseraApiService.get(`/api/users/${userId}`).then((res) => {
        if (res.ok && res.data) {
          const me = res.data
          const { first, last } = parseDisplayName(me.fullName)
          setProfile({ first, last, middlename: '', username: me.email?.split('@')[0] ?? 'owner', email: me.email || '', contactNumber: me.contactNumber || '' })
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

  // Load store information from the backend (real company record)
  useEffect(() => {
    const companyId = authService.getCompanyId()
    if (!companyId) {
      // fall back to hardcoded tenant registry if no companyId in auth state
      const tenant = tenantService.getCurrentTenant()
      if (tenant) {
        setStoreProfile({ storeName: tenant.name || '', storeCode: tenant.storeCode || '', location: tenant.location || '', plan: tenant.plan || '', status: tenant.status || '', logoUrl: tenant.logoUrl || '' })
      }
      return
    }
    poseraApiService.get(`/api/companies/${companyId}`).then((res) => {
      if (res.ok && res.data) {
        const c = res.data
        setStoreProfile({
          storeName: c.companyName || '',
          storeCode: '',          // Company table has no storeCode column
          location: c.address || '',
          plan: c.currentPlanName || '',
          status: c.status || '',
          logoUrl: c.logoUrl || '',
        })
      }
    })
  }, [])

  // Notification preference toggles grouped in a single object
  const [notifications, setNotifications] = useState({
    emailAlerts: true,
    securityAlerts: true,
    reportDigest: false,
    marketing: false,
  })
  // Global feedback toast for settings operations
  const [settingsToast, setSettingsToast] = useState('')
  const [settingsToastIsError, setSettingsToastIsError] = useState(false)
  const [settingsToastExiting, setSettingsToastExiting] = useState(false)

  // Loading flags for individual save operations
  const [profileSaving, setProfileSaving] = useState(false)
  const [storeSaving, setStoreSaving] = useState(false)
  const [securitySaving, setSecuritySaving] = useState(false)
  const [notificationsSaving, setNotificationsSaving] = useState(false)

  // Store information (connected to this admin's company) — editable, requires Super Admin approval
  const [storeProfile, setStoreProfile] = useState({ storeName: '', storeCode: '', location: '', plan: '', status: '', logoUrl: '' })

  // Generic confirmation modal type for the current pending action
  const [settingsConfirm, setSettingsConfirm] = useState(null)

  // Store logo upload state
  const [storeLogoUploading, setStoreLogoUploading] = useState(false)

  // Pending permission request ID — used to poll for approval so the form refreshes automatically
  const [pendingRequestId, setPendingRequestId] = useState(null)

  // Poll the backend every 8 seconds when a profile_update request is pending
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
          // Re-fetch the updated profile from the backend
          const userId = authService.getUserId()
          if (userId) {
            const userRes = await poseraApiService.get(`/api/users/${userId}`)
            if (userRes.ok && userRes.data) {
              const me = userRes.data
              const { first, last } = parseDisplayName(me.fullName)
              setProfile({ first, last, middlename: '', username: me.email?.split('@')[0] ?? 'owner', email: me.email || '', contactNumber: me.contactNumber || '' })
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

  // Profile picture upload state (personal profile, not store logo)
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

  const handleProfileImageChange = async (e) => {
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
        // Persist to backend so the image survives across devices/sessions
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

  // Handler: toggle an individual notification setting flag
  const toggleNotification = (key) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Auto‑dismiss settings toast after a short delay with exit animation
  useEffect(() => {
    if (!settingsToast) return
    const t1 = setTimeout(() => setSettingsToastExiting(true), 4500)
    const t2 = setTimeout(() => {
      setSettingsToast('')
      setSettingsToastExiting(false)
    }, 5000)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [settingsToast])

  // Submit profile change as permission request for Super Admin approval; when accepted, profile updates automatically.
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
      setSettingsToastIsError(false)
      setSettingsToast('Profile change submitted for Super Admin approval. Your information will update when they accept.')
    } else {
      setSettingsToastIsError(true)
      setSettingsToast(res.message || 'Failed to submit. Please try again.')
    }
  }
  const handleUpdatePassword = async () => {
    setSettingsConfirm(null)
    const current = (passwordState.currentPassword || '').trim()
    const newPw = (passwordState.newPassword || '').trim()
    const confirm = (passwordState.confirmPassword || '').trim()
    if (!current) { setSettingsToastIsError(true); setSettingsToast('Please enter your current password.'); return }
    if (newPw.length < 12) { setSettingsToastIsError(true); setSettingsToast('New password must be at least 12 characters.'); return }
    if (newPw !== confirm) { setSettingsToastIsError(true); setSettingsToast('New password and confirmation do not match.'); return }
    setSecuritySaving(true)
    const res = await poseraApiService.post('/api/auth/change-password', { currentPassword: current, newPassword: newPw })
    setSecuritySaving(false)
    if (res.ok) {
      setPasswordState({ currentPassword: '', newPassword: '', confirmPassword: '' })
      try { window.localStorage.removeItem('it15pos_default_pw_superadmin') } catch { /* ignore */ }
      authService.logout()
      navigate('/login', { replace: true })
    } else {
      setSettingsToastIsError(true)
      setSettingsToast(res.message || res.data?.message || 'Failed to update password.')
    }
  }
  // Simulated save for notification preferences (email, security, etc.)
  const handleSaveNotifications = async () => {
    setSettingsConfirm(null)
    setNotificationsSaving(true)
    await new Promise((r) => setTimeout(r, 700))
    setNotificationsSaving(false)
    setSettingsToastIsError(false)
    setSettingsToast('Notification preferences saved.')
  }
  // Simulated account deactivation request trigger
  const handleConfirmDeactivate = () => {
    setSettingsConfirm(null)
    setSettingsToastIsError(false)
    setSettingsToast('Account deactivation request submitted. A Super Admin will process it.')
  }

  // Submit store information change for Super Admin approval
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

  // Upload and preview store logo in Store Information section
  const handleStoreLogoChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setStoreLogoUploading(true)
    try {
      const { url } = await uploadImageToCloudinary(file)
      setStoreProfile((prev) => ({ ...prev, logoUrl: url }))
      try { window.sessionStorage.setItem('it15pos_store_logo_url', url) } catch { /* ignore */ }
      // Persist logo URL immediately to the backend database
      const companyId = authService.getCompanyId()
      if (companyId) {
        poseraApiService.patch(`/api/companies/${companyId}/logo`, { logoUrl: url })
      }
    } catch (err) {
      setSettingsToastIsError(true)
      setSettingsToast(err instanceof Error ? err.message : 'Failed to upload store logo.')
    } finally {
      setStoreLogoUploading(false)
    }
  }

  // Main settings layout: nav on the left, tab content on the right
  return (
    <div className="admin-module admin-settings admin-animate-fade-in">
      {/* Global confirmation toast for settings changes */}
      {settingsToast && (
        <div className={`admin-toast ${settingsToastIsError ? 'admin-toast--error' : 'admin-toast--success'} ${settingsToastExiting ? 'admin-toast--exiting' : ''}`} role="status" aria-live="polite">
          <div className="admin-toast__content">
            {settingsToastIsError ? <XCircle size={20} /> : <CheckCircle2 size={20} />}
            <span>{settingsToast}</span>
          </div>
        </div>
      )}
      {/* Section header for the Owner account settings page */}
      <SectionHeader title="Account Settings" subtitle="Manage your profile, security, and notification preferences." />
      <div className="admin-settings-layout">
        {/* Left-hand settings navigation for switching between tabs */}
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
        {/* Right-hand content area for the active tab */}
        <div className="admin-settings-content">
          {activeTab === 'preferences' && (
            <UserPreferences />
          )}
          {activeTab === 'profile' && (
            // Profile information form: personal details, contact
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><User size={20} className="admin-settings-title-icon" /> General Information</h3>
              <p className="admin-settings-card-desc">Update your display name and email. This is used across the owner dashboard and in system emails.</p>
              <div className="admin-settings-form">
                <div className="admin-settings-profile-row">
                  <div className="admin-settings-profile-upload">
                    <label className="admin-field-label">Profile Picture</label>
                    <div className="admin-profile-upload admin-profile-upload--circle">
                      <input type="file" accept="image/*" onChange={handleProfileImageChange} disabled={profileSaving || profileUploading} className="admin-profile-upload-input" id="owner-settings-profile-pic" />
                      <label htmlFor="owner-settings-profile-pic" className="admin-profile-upload-label admin-profile-upload-label--circle">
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
                      <p className="admin-field-hint">Changes require Super Admin approval.</p>
                    </div>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Email Address</label>
                  <div className="admin-input-with-icon">
                    <Mail size={16} className="admin-input-icon-left" />
                    <input type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} placeholder="owner@store.com" disabled={profileSaving} />
                  </div>
                  <p className="admin-field-hint">Changes require Super Admin approval.</p>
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
              <p className="admin-settings-card-desc">Link your Google account to sign in with Google on this owner profile.</p>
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
          {activeTab === 'profile' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Store size={20} className="admin-settings-title-icon" /> Store Information</h3>
              <p className="admin-settings-card-desc">
                View and request updates to your store information. Changes are sent to a Super Admin for approval before they take effect.
              </p>
              <div className="admin-settings-form">
                <div className="admin-settings-profile-upload">
                  <label className="admin-field-label">Store Logo</label>
                  <div className="admin-profile-upload admin-profile-upload--circle">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleStoreLogoChange}
                      disabled={storeLogoUploading || storeSaving}
                      className="admin-profile-upload-input"
                      id="owner-settings-store-logo"
                    />
                    <label htmlFor="owner-settings-store-logo" className="admin-profile-upload-label admin-profile-upload-label--circle">
                      {storeLogoUploading ? (
                        <Loader2 size={28} className="admin-btn-loading-spinner" />
                      ) : storeProfile.logoUrl ? (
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
                        onChange={(e) => setStoreProfile((p) => ({ ...p, storeCode: e.target.value }))}
                        placeholder="e.g. STR-0001"
                        disabled={storeSaving}
                      />
                    </div>
                    <p className="admin-field-hint">Used on receipts and reports.</p>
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
                      onChange={(e) => setStoreProfile((p) => ({ ...p, plan: e.target.value }))}
                      placeholder="Plan (optional)"
                      disabled={storeSaving}
                      className="admin-input"
                    />
                  </div>
                  <div className="admin-settings-field">
                    <label className="admin-field-label">Status</label>
                    <input
                      type="text"
                      value={storeProfile.status}
                      onChange={(e) => setStoreProfile((p) => ({ ...p, status: e.target.value }))}
                      placeholder="Status (optional)"
                      disabled={storeSaving}
                      className="admin-input"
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
            // Security tab: password change form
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
          {activeTab === 'notifications' && (
            // Notifications tab: toggles for different email/alert types
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Bell size={20} className="admin-settings-title-icon" /> Notification Preferences</h3>
              <p className="admin-settings-card-desc">Choose how you want to be notified about store activity, security events, and reports.</p>
              <div className="admin-settings-notifications">
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Email alerts</span>
                    <span className="admin-settings-notification-desc">Receive email for low stock alerts, employee requests, and daily summaries.</span>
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
                    <span className="admin-settings-notification-desc">Summary of revenue, inventory health, and key metrics every Monday.</span>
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
            // Account status tab: deactivation explanation and action
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><AlertTriangle size={20} className="admin-settings-title-icon admin-settings-title-icon--danger" /> Account Deactivation</h3>
              <p className="admin-settings-card-desc">Deactivating your account will disable your access to the POSÉRA owner dashboard. This action is reversible by a Super Admin.</p>
              <div className="admin-settings-status-alert">
                <div className="admin-settings-status-alert-icon">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h4 className="admin-settings-status-alert-title">Deactivate Account</h4>
                  <p className="admin-settings-status-alert-desc">Your owner access will be suspended. Contact a Super Admin to restore access.</p>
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
      {/* Generic confirmation overlay for save/update/deactivation actions */}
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
              {settingsConfirm === 'saveProfile' && 'Your display name and contact details will be submitted for Super Admin approval.'}
              {settingsConfirm === 'saveStore' && 'Your store name, code, location, and other details will be sent to a Super Admin for approval. Changes apply only after they approve.'}
              {settingsConfirm === 'updatePassword' && 'You will be logged out of other sessions. Continue?'}
              {settingsConfirm === 'saveNotifications' && 'Your email and notification settings will be saved.'}
              {settingsConfirm === 'deactivateAccount' && 'You will lose access to the owner dashboard until a Super Admin restores your account. This action can be reversed.'}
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
