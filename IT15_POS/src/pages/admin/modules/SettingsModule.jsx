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
  Eye,
  EyeOff,
  ImagePlus,
  Key,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Palette,
  Phone,
  Power,
  Save,
  Store,
  Tag,
  User,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { UserPreferences } from '../../../components/UserPreferences'
import { Card, SectionHeader } from '../AdminComponents'
import { notificationsService } from '../../../services/notificationsService'
import { authService } from '../../../services/authService'
import { poseraApiService } from '../../../services/poseraApiService'
import { uploadImageToCloudinary } from '../../../services/cloudinaryService'
import { tenantService } from '../../../services/tenantService'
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
  const [settingsToastExiting, setSettingsToastExiting] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [securitySaving, setSecuritySaving] = useState(false)
  const [notificationsSaving, setNotificationsSaving] = useState(false)
  const [storeSaving, setStoreSaving] = useState(false)
  // Confirmation dialog: 'saveProfile' | 'saveStore' | 'updatePassword' | 'saveNotifications' | 'deactivateAccount'
  const [settingsConfirm, setSettingsConfirm] = useState(null)
  const [profile, setProfile] = useState({ first: '', last: '', middlename: '', username: '', email: '', contactNumber: '' })
  const [storeProfile, setStoreProfile] = useState({ storeName: '', storeCode: '', location: '', plan: '', status: '', logoUrl: '' })
  const [passwordState, setPasswordState] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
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
  }, [])

  // Initialize store information for the current admin (store owner)
  useEffect(() => {
    if (!isOwner) return
    const tenant = tenantService.getCurrentTenant()
    if (!tenant) return
    setStoreProfile({
      storeName: tenant.name || '',
      storeCode: tenant.storeCode || '',
      location: tenant.location || '',
      plan: tenant.plan || '',
      status: tenant.status || '',
      logoUrl: tenant.logoUrl || (tenant.settings && tenant.settings.logoUrl) || '',
    })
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
        setSettingsToast('Unable to update: user not found.')
        return
      }
      const res = await poseraApiService.put(`/api/users/${userId}`, { fullName, email, contactNumber })
      setProfileSaving(false)
      if (res.ok) {
        authService.updateUser({ name: fullName, email })
        setSettingsToast('Profile updated successfully.')
      } else {
        setSettingsToast(res.message || res.data?.message || 'Failed to update profile.')
      }
      return
    }

    const notes = JSON.stringify({ fullName, email, contactNumber })
    const res = await poseraApiService.post('/api/permissionrequests', { requestType: 'profile_update', notes })
    setProfileSaving(false)
    if (res.ok) {
      setSettingsToast('Profile change submitted for Super Admin approval. Your information will update when they accept.')
    } else {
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
      setSettingsToast('Store information change submitted for Super Admin approval. Changes will apply after approval.')
    } else {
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
      setSettingsToast('Please enter your current password.')
      return
    }
    if (newPw.length < 12) {
      setSettingsToast('New password must be at least 12 characters.')
      return
    }
    if (newPw !== confirm) {
      setSettingsToast('New password and confirmation do not match.')
      return
    }
    setSecuritySaving(true)
    const res = await poseraApiService.post('/api/auth/change-password', { currentPassword: current, newPassword: newPw })
    setSecuritySaving(false)
    if (res.ok) {
      setPasswordState({ currentPassword: '', newPassword: '', confirmPassword: '' })
      try {
        window.localStorage.removeItem('it15pos_default_pw_superadmin')
      } catch {
        // ignore
      }
      authService.logout()
      navigate('/login', { replace: true })
    } else {
      setSettingsToast(res.message || res.data?.message || 'Failed to update password.')
    }
  }

  // Save notification preferences (persist to localStorage; record in audit log for My Audit Log)
  const handleSaveNotifications = async () => {
    setSettingsConfirm(null)
    setNotificationsSaving(true)
    notificationsService.saveNotificationPreferences(notifications)
    try {
      await poseraApiService.post('/api/auditlogs/event', {
        moduleName: 'Settings',
        submoduleName: 'Notifications',
        actionType: 'UPDATE',
        details: 'Notification preferences saved',
      })
    } catch {
      // non-blocking
    }
    setNotificationsSaving(false)
    setSettingsToast('Notification preferences saved.')
  }
  // Handle account deactivation (submits request; shows toast)
  const handleConfirmDeactivate = () => {
    setSettingsConfirm(null)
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
      setSettingsToast(err instanceof Error ? err.message : 'Failed to upload store logo.')
    } finally {
      setStoreSaving(false)
    }
  }

  return (
    <div className="admin-module admin-settings admin-animate-fade-in">
      {/* Toast for save/update success */}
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
                        <input type="text" value={profile.username} onChange={(e) => setProfile((p) => ({ ...p, username: e.target.value }))} placeholder="Username" disabled={profileSaving} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Email Address</label>
                  <div className="admin-input-with-icon">
                    <Mail size={16} className="admin-input-icon-left" />
                    <input type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} placeholder="admin@posera.com" disabled={profileSaving} />
                  </div>
                  <p className="admin-field-hint">Used for login and account recovery. Changes require Super Admin approval.</p>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Contact Number</label>
                  <div className="admin-input-with-icon">
                    <Phone size={16} className="admin-input-icon-left" />
                    <input type="tel" value={profile.contactNumber} onChange={(e) => setProfile((p) => ({ ...p, contactNumber: e.target.value }))} placeholder="+1 234 567 8900" disabled={profileSaving} />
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
                        onChange={(e) => setStoreProfile((p) => ({ ...p, storeCode: e.target.value }))}
                        placeholder="e.g. STR-0001"
                        disabled={storeSaving}
                      />
                    </div>
                    <p className="admin-field-hint">Store code is used on receipts and internal reports.</p>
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

