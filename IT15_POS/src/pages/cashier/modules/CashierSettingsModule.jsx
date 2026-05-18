/* ============================================================
   FILE: CashierSettingsModule.jsx
   PURPOSE: Cashier-scoped settings for profile, security,
            notifications, and UI preferences.
   ============================================================ */
import React, { useState, useEffect } from 'react'
import {
  User,
  Key,
  Bell,
  Palette,
  AlertTriangle,
  Power,
  Loader2,
  Save,
  Mail,
  Lock,
  CheckCircle2,
  Phone,
  Eye,
  EyeOff,
  AtSign,
  ImagePlus,
  Link2,
  Unlink2,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { UserPreferences } from '../../../components/UserPreferences'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { notificationsService } from '../../../services/notificationsService'
import { authService } from '../../../services/authService'
import { poseraApiService } from '../../../services/poseraApiService'
import { uploadImageToCloudinary } from '../../../services/cloudinaryService'
import { formatPhoneInput, getPhoneError } from '../../../utils/phoneUtils'
import '../../admin/admin-ui.css'

function parseDisplayName(fullName) {
  if (!fullName || typeof fullName !== 'string') return { first: '', last: '' }
  const parts = fullName.trim().split(/\s+/)
  if (parts.length >= 2) return { first: parts[0], last: parts.slice(1).join(' ') }
  return { first: parts[0] || '', last: '' }
}

/* ----------------------------------------------------------
   COMPONENT: CashierSettingsModule
   PURPOSE: Provides a cashier-scoped settings experience for
            managing profile, security, notification, and UI
            preferences, using the shared admin settings layout.
   ---------------------------------------------------------- */
export function CashierSettingsModule() {
  /* State:
     - activeTab: which settings section is currently visible
     - notifications: boolean flags for different notification types
     - settingsToast/settingsToastExiting: global settings toast message
     - profileSaving/securitySaving/notificationsSaving: async save flags
     - settingsConfirm: which confirmation dialog (if any) is open */
  const [activeTab, setActiveTab] = useState('profile')
  const [notifications, setNotifications] = useState(() => notificationsService.getNotificationPreferences())
  const [passwordState, setPasswordState] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  // Pending permission request ID — used to poll for approval so the form refreshes automatically
  const [pendingRequestId, setPendingRequestId] = useState(null)
  const navigate = useNavigate()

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
  const [settingsToast, setSettingsToast] = useState('')
  const [settingsToastExiting, setSettingsToastExiting] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [securitySaving, setSecuritySaving] = useState(false)
  const [notificationsSaving, setNotificationsSaving] = useState(false)
  const [settingsConfirm, setSettingsConfirm] = useState(null)
  const [profile, setProfile] = useState({ first: '', last: '', middlename: '', email: '', contactNumber: '', username: '' })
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

  useEffect(() => {
    const user = authService.getUser()
    if (user) {
      const { first, last } = parseDisplayName(user.name ?? user.email)
      setProfile({
        first: first || 'Jane',
        last: last || 'Cooper',
        middlename: '',
        email: user.email || 'jane.cooper@posera.com',
        contactNumber: '',
        username: user.email?.split('@')[0] ?? 'cashier',
      })
    }
    // Load live profile from backend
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
          try { authService.updateUser({ name: me.fullName, email: me.email }) } catch { /* ignore */ }
        }
      }).catch(() => {})
    }
  }, [])

  // Upload cashier profile picture to Cloudinary and store hosted URL for preview.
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

  // Toggle helper for the notifications object keyed by setting name
  const toggleNotification = (key) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Auto-hide toast after a short delay whenever a new one is shown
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
              const first = parts[0] || 'Cashier'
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
  // Simulates saving notification preferences and persists to localStorage
  const handleSaveNotifications = async () => {
    setSettingsConfirm(null)
    setNotificationsSaving(true)
    notificationsService.saveNotificationPreferences(notifications)
    await new Promise((r) => setTimeout(r, 400))
    setNotificationsSaving(false)
    setSettingsToast('Notification preferences saved.')
  }
  // Handles confirmation of the account deactivation request flow
  const handleConfirmDeactivate = () => {
    setSettingsConfirm(null)
    setSettingsToast('Account deactivation request submitted. An Admin will process it.')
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
        <div className="admin-settings-content">
          {activeTab === 'preferences' && (
            <UserPreferences />
          )}
          {activeTab === 'profile' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><User size={20} className="admin-settings-title-icon" /> General Information</h3>
              <p className="admin-settings-card-desc">Update your display name and email. This is used across the cashier terminal and in system emails.</p>
              <div className="admin-settings-form">
                <div className="admin-settings-profile-row">
                  <div className="admin-settings-profile-upload">
                    <label className="admin-field-label">Profile Picture</label>
                    <div className="admin-profile-upload admin-profile-upload--circle">
                      <input
                        type="file"
                        accept="image/*"
                        className="admin-profile-upload-input"
                        id="cashier-settings-profile-pic"
                        onChange={handleProfileImageChange}
                        disabled={profileSaving || profileUploading}
                      />
                      <label htmlFor="cashier-settings-profile-pic" className="admin-profile-upload-label admin-profile-upload-label--circle">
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
                          <input type="text" value={profile.first} onChange={(e) => setProfile((p) => ({ ...p, first: e.target.value }))} className="admin-input" disabled={profileSaving} />
                        </div>
                      </div>
                      <div className="admin-settings-field">
                        <label className="admin-field-label">Last Name</label>
                        <div className="admin-input-with-icon">
                          <User size={16} className="admin-input-icon-left" />
                          <input type="text" value={profile.last} onChange={(e) => setProfile((p) => ({ ...p, last: e.target.value }))} className="admin-input" disabled={profileSaving} />
                        </div>
                      </div>
                    </div>
                    <div className="admin-settings-field">
                      <label className="admin-field-label">Middlename</label>
                      <div className="admin-input-with-icon">
                        <User size={16} className="admin-input-icon-left" />
                        <input type="text" value={profile.middlename} onChange={(e) => setProfile((p) => ({ ...p, middlename: e.target.value }))} className="admin-input" placeholder="Middlename (optional)" disabled={profileSaving} />
                      </div>
                    </div>
                    <div className="admin-settings-field">
                      <label className="admin-field-label">Username</label>
                      <div className="admin-input-with-icon">
                        <AtSign size={16} className="admin-input-icon-left" />
                        <input type="text" value={profile.username} onChange={(e) => setProfile((p) => ({ ...p, username: e.target.value }))} className="admin-input" placeholder="Enter username" disabled={profileSaving} />
                      </div>
                      <p className="admin-field-hint">Changes require Admin approval.</p>
                    </div>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Email Address</label>
                  <div className="admin-input-with-icon">
                    <Mail size={16} className="admin-input-icon-left" />
                    <input type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} className="admin-input" disabled={profileSaving} />
                  </div>
                  <p className="admin-field-hint">Changes require Admin approval.</p>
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
                      className="admin-input" 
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
              <p className="admin-settings-card-desc">Link your Google account to sign in with Google on this cashier profile.</p>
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
          {activeTab === 'security' && (
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Key size={20} className="admin-settings-title-icon" /> Change Password</h3>
              <p className="admin-settings-card-desc">Use a strong password with at least 12 characters. Changing your password will log you out of other sessions.</p>
              <div className="admin-settings-form admin-settings-form--narrow">
                <div className="admin-settings-field">
                  <label className="admin-field-label">Current Password</label>
                  <div className="admin-input-with-icon admin-input-with-icon--password">
                    <Lock size={16} className="admin-input-icon-left" />
                    <input type={showCurrentPassword ? 'text' : 'password'} value={passwordState.currentPassword} onChange={(e) => setPasswordState((p) => ({ ...p, currentPassword: e.target.value }))} placeholder="Enter current password" className="admin-input" disabled={securitySaving} autoComplete="current-password" />
                    <button type="button" className="admin-input-icon-right" onClick={() => setShowCurrentPassword((s) => !s)} aria-label={showCurrentPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>{showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">New Password</label>
                  <div className="admin-input-with-icon admin-input-with-icon--password">
                    <Lock size={16} className="admin-input-icon-left" />
                    <input type={showNewPassword ? 'text' : 'password'} value={passwordState.newPassword} onChange={(e) => setPasswordState((p) => ({ ...p, newPassword: e.target.value }))} placeholder="Enter new password (min 12 characters)" className="admin-input" disabled={securitySaving} autoComplete="new-password" />
                    <button type="button" className="admin-input-icon-right" onClick={() => setShowNewPassword((s) => !s)} aria-label={showNewPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>{showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                </div>
                <div className="admin-settings-field">
                  <label className="admin-field-label">Confirm New Password</label>
                  <div className="admin-input-with-icon admin-input-with-icon--password">
                    <Lock size={16} className="admin-input-icon-left" />
                    <input type={showConfirmPassword ? 'text' : 'password'} value={passwordState.confirmPassword} onChange={(e) => setPasswordState((p) => ({ ...p, confirmPassword: e.target.value }))} placeholder="Confirm new password" className="admin-input" disabled={securitySaving} autoComplete="new-password" />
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
            <Card className="admin-settings-card">
              <h3 className="admin-settings-card-title"><Bell size={20} className="admin-settings-title-icon" /> Notification Preferences</h3>
              <p className="admin-settings-card-desc">Choose how you want to be notified about activity, security events, and shift reminders.</p>
              <div className="admin-settings-notifications">
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Email alerts</span>
                    <span className="admin-settings-notification-desc">Receive email when there are important updates or announcements.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.emailAlerts} onClick={() => toggleNotification('emailAlerts')} className={`admin-toggle ${notifications.emailAlerts ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Security alerts</span>
                    <span className="admin-settings-notification-desc">Get notified of login attempts and password changes.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.securityAlerts} onClick={() => toggleNotification('securityAlerts')} className={`admin-toggle ${notifications.securityAlerts ? 'on' : ''}`}>
                    <span className="admin-toggle-thumb" />
                  </button>
                </div>
                <div className="admin-settings-notification-row">
                  <div>
                    <span className="admin-settings-notification-label">Shift reminders</span>
                    <span className="admin-settings-notification-desc">Receive reminders before your scheduled shifts.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={notifications.shiftReminders} onClick={() => toggleNotification('shiftReminders')} className={`admin-toggle ${notifications.shiftReminders ? 'on' : ''}`}>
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
              <p className="admin-settings-card-desc">Deactivating your account will disable your access to the POSÉRA cashier terminal. This action is reversible by a Manager.</p>
              <div className="admin-settings-status-alert">
                <div className="admin-settings-status-alert-icon">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h4 className="admin-settings-status-alert-title">Deactivate Account</h4>
                  <p className="admin-settings-status-alert-desc">Your cashier access will be suspended. Contact a Manager to restore access.</p>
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
              {settingsConfirm === 'saveProfile' && 'Your display name and contact details will be updated.'}
              {settingsConfirm === 'updatePassword' && 'You will be logged out of other sessions. Continue?'}
              {settingsConfirm === 'saveNotifications' && 'Your notification settings will be saved.'}
              {settingsConfirm === 'deactivateAccount' && 'You will lose access to the cashier terminal until a Manager restores your account. This action can be reversed.'}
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

