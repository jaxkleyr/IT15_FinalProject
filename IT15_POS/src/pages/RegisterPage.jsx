/* ============================================================
 * FILE: RegisterPage.jsx
 * PURPOSE: Multi-step onboarding flow for new store owners that
 *          collects account, admin, store, branding, and consent
 *          details with rich client-side validation.
 * ============================================================ */

// ── React + routing primitives ──
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

// ── Shared services: validation + audit logging ──
import { validationService } from '../services/validationService'
import { activityLogger } from '../services/activityLogger'
import { poseraApiService } from '../services/poseraApiService'
import { uploadImageToCloudinary } from '../services/cloudinaryService'

// ── Reuse login page visual styles for layout/inputs ──
import './LoginPage.css'

const TOTAL_STEPS = 4

/**
 * RegisterPage component.
 * Implements a wizard-style registration process broken into four
 * logical steps so that complex store data can be entered without
 * overwhelming the user.
 */
export function RegisterPage() {
  const navigate = useNavigate()

  const panelRef = useRef(null)

  // Core account + owner
  const [storeName, setStoreName] = useState('')
  const [businessEmail, setBusinessEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Store address
  const [street, setStreet] = useState('')
  const [barangay, setBarangay] = useState('')
  const [city, setCity] = useState('')
  const [province, setProvince] = useState('')
  const [country, setCountry] = useState('')
  const [zipCode, setZipCode] = useState('')

  // Business contact details
  const [storeContactNumber, setStoreContactNumber] = useState('')
  const [storeEmail, setStoreEmail] = useState('')

  // Branding
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('')
  const [storeLogoUrl, setStoreLogoUrl] = useState('')
  const [storeLogoUploading, setStoreLogoUploading] = useState(false)
  const [storeLogoError, setStoreLogoError] = useState('')
  const [receiptDisplayName, setReceiptDisplayName] = useState('')

  // Subscription selection
  const [subscriptionPlan, setSubscriptionPlan] = useState('trial')

  // Legal & consent
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [acceptPrivacy, setAcceptPrivacy] = useState(false)
  const [marketingConsent, setMarketingConsent] = useState(false)

  const [step, setStep] = useState(1)

  const [touched, setTouched] = useState({
    storeName: false,
    businessEmail: false,
    phone: false,
    ownerName: false,
    password: false,
    confirmPassword: false,
    agree: false,
  })

  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const emailTrimmed = useMemo(() => businessEmail.trim(), [businessEmail])
  const emailIsValid = useMemo(
    () => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed) ? true : false),
    [emailTrimmed],
  )

  const passwordTooShort = password.length < 12
  const passwordMissingCase = !(/[A-Z]/.test(password) && /[a-z]/.test(password))
  const passwordMissingNumber = !/\d/.test(password)
  const passwordMissingSpecial = !/[^A-Za-z0-9]/.test(password)

  const passwordIsValid = useMemo(
    () =>
      !passwordTooShort &&
      !passwordMissingCase &&
      !passwordMissingNumber &&
      !passwordMissingSpecial,
    [passwordTooShort, passwordMissingCase, passwordMissingNumber, passwordMissingSpecial],
  )
  const passwordsMatch = useMemo(
    () => password.length > 0 && password === confirmPassword,
    [password, confirmPassword],
  )

  const storeNameError =
    !touched.storeName || storeName.trim().length > 0 ? '' : 'Store name is required.'

  const businessEmailError =
    !touched.businessEmail || emailTrimmed.length === 0
      ? !touched.businessEmail
        ? ''
        : 'Business email is required.'
      : !emailIsValid
        ? 'Enter a valid business email address.'
        : ''

  // Phone is optional, so we don't show an error for it
  const phoneError = ''

  const ownerNameError =
    !touched.ownerName || ownerName.trim().length > 0 ? '' : 'Contact person is required.'

  const passwordError =
    !touched.password || passwordIsValid
      ? ''
      : 'Password must be at least 12 characters and include upper & lowercase letters, a number, and a special character.'

  const confirmPasswordError =
    !touched.confirmPassword || passwordsMatch ? '' : 'Passwords do not match.'

  const agreeError =
    !touched.agree || (acceptTerms && acceptPrivacy)
      ? ''
      : 'You must agree to the Terms & Privacy Policy.'

  const canSubmit = useMemo(() => {
    return (
      storeName.trim().length > 0 &&
      emailIsValid &&
      ownerName.trim().length > 0 &&
      passwordIsValid &&
      passwordsMatch &&
      acceptTerms &&
      acceptPrivacy &&
      !isSubmitting
    )
  }, [
    storeName,
    emailIsValid,
    ownerName,
    passwordIsValid,
    passwordsMatch,
    acceptTerms,
    acceptPrivacy,
    isSubmitting,
  ])

  const canGoNextFromStep1 = emailIsValid && passwordIsValid && passwordsMatch
  const canGoNextFromStep2 = ownerName.trim().length > 0
  const canGoNextFromStep3 = storeName.trim().length > 0

  const trialStart = useMemo(() => {
    const d = new Date()
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    })
  }, [])

  const trialEnd = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 13) // inclusive 14 days
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    })
  }, [])

  async function handleStoreLogoChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setStoreLogoError('')
    setStoreLogoUploading(true)
    try {
      const { url } = await uploadImageToCloudinary(file)
      setStoreLogoUrl(url)
    } catch (err) {
      setStoreLogoError(err instanceof Error ? err.message : 'Failed to upload logo. Please try again.')
      setStoreLogoUrl('')
    } finally {
      setStoreLogoUploading(false)
    }
  }

  const passwordScore = useMemo(() => {
    let score = 0
    if (password.length >= 8) score += 1
    if (password.length >= 12) score += 1
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
    if (/\d/.test(password)) score += 1
    if (/[^A-Za-z0-9]/.test(password)) score += 1
    return score
  }, [password])

  const passwordStrengthLabel =
    passwordScore === 0
      ? 'Password strength'
      : passwordScore <= 2
        ? 'Weak password'
        : passwordScore <= 4
          ? 'Good password'
          : 'Strong password'

  const passwordStrengthPercent = (passwordScore / 5) * 100

  useEffect(() => {
    const el = panelRef.current
    if (el) {
      el.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [step])

  async function onSubmit(e) {
    e.preventDefault()
    setMessage('')
    setMessageKind('')

    setTouched({
      storeName: true,
      businessEmail: true,
      phone: true,
      ownerName: true,
      password: true,
      confirmPassword: true,
      agree: true,
    })

    if (!canSubmit) {
      setMessage('Please complete all required fields before continuing.')
      setMessageKind('danger')
      return
    }

    setIsSubmitting(true)

    try {
      // Sanitize all inputs before submission
      const sanitizedData = {
        storeName: validationService.sanitizeText(storeName),
        businessEmail: validationService.sanitizeText(businessEmail),
        phone: validationService.sanitizeText(phone),
        ownerName: validationService.sanitizeText(ownerName),
        street: validationService.sanitizeText(street),
        barangay: validationService.sanitizeText(barangay),
        city: validationService.sanitizeText(city),
        province: validationService.sanitizeText(province),
        country: validationService.sanitizeText(country),
        zipCode: validationService.sanitizeText(zipCode),
        storeContactNumber: validationService.sanitizeText(storeContactNumber),
        storeEmail: validationService.sanitizeText(storeEmail),
        receiptDisplayName: validationService.sanitizeText(receiptDisplayName),
        subscriptionPlan,
      }

      // Detect XSS/injection in all text fields
      const allTextValues = Object.values(sanitizedData).filter(v => typeof v === 'string')
      const hasSQLInjection = allTextValues.some(v => validationService.detectSQLInjection(v))
      if (hasSQLInjection) {
        setMessage('Invalid characters detected in your input. Please remove any special SQL characters and try again.')
        setMessageKind('danger')
        setIsSubmitting(false)
        return
      }

      const payload = {
        storeName: sanitizedData.storeName,
        businessEmail: sanitizedData.businessEmail,
        phone: sanitizedData.phone || null,
        ownerName: sanitizedData.ownerName,
        password,
        street: sanitizedData.street || null,
        barangay: sanitizedData.barangay || null,
        city: sanitizedData.city || null,
        province: sanitizedData.province || null,
        country: sanitizedData.country || null,
        zipCode: sanitizedData.zipCode || null,
        storeContactNumber: sanitizedData.storeContactNumber || null,
        storeEmail: sanitizedData.storeEmail || null,
        receiptDisplayName: sanitizedData.receiptDisplayName || null,
        subscriptionPlan: sanitizedData.subscriptionPlan || 'trial',
        logoUrl: storeLogoUrl || null,
      }

      const res = await poseraApiService.post('/api/auth/register', payload, { skipAuth: true, timeout: 20000 })
      if (!isMountedRef.current) return

      if (res.ok) {
        if (storeLogoUrl) {
          try {
            window.sessionStorage.setItem('it15pos_store_logo_url', storeLogoUrl)
          } catch {
            // non-fatal; logo will still be saved in DB
          }
        }
        activityLogger.logAuth('REGISTRATION_SUCCESS', `New account registered: ${sanitizedData.storeName} (${sanitizedData.businessEmail})`)
        setMessage(res.data?.message || 'Your POSÉRA account has been created successfully.')
        setMessageKind('success')
        setTimeout(() => {
          if (isMountedRef.current) navigate('/login', { replace: true })
        }, 1200)
      } else {
        const isNetworkError = res.status === 0
        const apiMsg = isNetworkError
          ? 'Cannot reach the server (connection reset or network error). Check your internet connection and that the backend is running, then try again.'
          : (res.data?.message || res.message || 'Registration failed. Please try again.')
        setMessage(apiMsg)
        setMessageKind('danger')
        activityLogger.logAuth('REGISTRATION_FAILED', `Registration failed for ${sanitizedData.businessEmail}: ${apiMsg}`)
      }
    } catch (err) {
      const msg = err?.message?.includes('fetch') || err?.message?.includes('network') || err?.message?.includes('Failed')
        ? 'Cannot reach the server. Check your connection and try again.'
        : (err instanceof Error ? err.message : 'Registration failed. Please try again.')
      setMessage(msg)
      setMessageKind('danger')
      activityLogger.logAuth('REGISTRATION_FAILED', `Registration failed for ${validationService.sanitizeText(businessEmail)}`)
    } finally {
      if (isMountedRef.current) setIsSubmitting(false)
    }
  }

  function onBackToLogin(e) {
    e.preventDefault()
    navigate('/login')
  }

  function goNext() {
    // simple "auto-save" style UX: keep values in memory and move to next step
    setStep((s) => Math.min(TOTAL_STEPS, s + 1))
  }

  function goPrev() {
    setStep((s) => Math.max(1, s - 1))
  }

  const stepName =
    step === 1
      ? 'Account'
      : step === 2
        ? 'Admin'
        : step === 3
          ? 'Store'
          : 'Finish'

  const progressPercent =
    TOTAL_STEPS === 1 ? 100 : ((step - 1) / (TOTAL_STEPS - 1)) * 100

  return (
    <div className="login-page register-page">
      <div className="login-shell" role="presentation">
        <main className="login-panel" aria-label="Registration form" ref={panelRef}>
          <header className="panel-header">
            <h1 className="panel-title">Register your store and admin</h1>
            <p className="panel-subtitle">
              This will create a new company record and an Owner/Admin user in the database. The Superadmin
              can see this under Store Management and Admin Accounts as soon as you finish registration.
            </p>
          </header>

          <form className="panel-form" onSubmit={onSubmit} noValidate>
            <div className="stepper" aria-label="Onboarding steps">
              <div
                className={`stepper-item ${
                  step === 1 ? 'stepper-item--active' : step > 1 ? 'stepper-item--done' : ''
                }`}
              >
                <span className="stepper-item-dot" />
                <span className="stepper-item-label">Account</span>
              </div>
              <div
                className={`stepper-item ${
                  step === 2 ? 'stepper-item--active' : step > 2 ? 'stepper-item--done' : ''
                }`}
              >
                <span className="stepper-item-dot" />
                <span className="stepper-item-label">Admin</span>
              </div>
              <div
                className={`stepper-item ${
                  step === 3 ? 'stepper-item--active' : step > 3 ? 'stepper-item--done' : ''
                }`}
              >
                <span className="stepper-item-dot" />
                <span className="stepper-item-label">Store</span>
              </div>
              <div className={`stepper-item ${step === 4 ? 'stepper-item--active' : ''}`}>
                <span className="stepper-item-dot" />
                <span className="stepper-item-label">Finish</span>
              </div>
            </div>

            <section className="panel-progress" aria-label="Registration progress">
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={TOTAL_STEPS}
              >
                <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
              </div>
              <div className="progress-label-row">
                <span className="progress-step-label">
                  {stepName} · Takes about 2 minutes — you can update this later.
                </span>
                <span className="progress-step-count">
                  Step {step} of {TOTAL_STEPS}
                </span>
              </div>
            </section>

            {step === 1 && (
              <>
                {/* 1️⃣ Account credentials */}
                <h2 className="panel-section-title">Account setup</h2>
                <p className="panel-section-caption">
                  Create the primary Owner/Admin login for this store. These credentials are saved to the
                  Users table and will appear in the Superadmin&apos;s Admin Accounts list.
                </p>
                <div className="panel-section">
            <label className="field">
                    <span className="field-label">Email address</span>
              <input
                className={`field-input ${
                  touched.businessEmail && businessEmailError
                    ? 'invalid'
                    : touched.businessEmail && emailIsValid
                      ? 'valid'
                      : ''
                }`}
                type="email"
                autoComplete="email"
                inputMode="email"
                      placeholder="e.g. admin@yourstore.com"
                value={businessEmail}
                onChange={(e) => {
                  setBusinessEmail(e.target.value)
                  setMessage('')
                  setMessageKind('')
                }}
                onBlur={() => setTouched((t) => ({ ...t, businessEmail: true }))}
              />
              {businessEmailError && <div className="field-error">{businessEmailError}</div>}
            </label>

            <label className="field">
              <span className="field-label">Password</span>
                    <div className="input-with-icon has-icon">
              <input
                        className={`field-input ${
                          touched.password && passwordError ? 'invalid' : ''
                        }`}
                        type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={12}
                        placeholder="e.g. MyStore@2024Secure!"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setMessage('')
                  setMessageKind('')
                }}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              />
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        👁
                      </button>
                    </div>
              {passwordError && <div className="field-error">{passwordError}</div>}
            </label>

            <label className="field">
              <span className="field-label">Confirm password</span>
                    <div className="input-with-icon has-icon">
              <input
                className={`field-input ${
                  touched.confirmPassword && confirmPasswordError ? 'invalid' : ''
                }`}
                        type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={12}
                placeholder="e.g. MyStore@2024Secure!"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  setMessage('')
                  setMessageKind('')
                }}
                onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
              />
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        👁
                      </button>
                    </div>
                    {confirmPasswordError && (
                      <div className="field-error">{confirmPasswordError}</div>
                    )}
                  </label>

                  <div className="password-strength" aria-hidden="true">
                    <span>{passwordStrengthLabel}</span>
                    <div className="password-strength-bar">
                      <div
                        className="password-strength-fill"
                        style={{ width: `${passwordStrengthPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                {/* 2️⃣ Admin profile */}
                <h2 className="panel-section-title">Admin profile</h2>
                <p className="panel-section-caption">
                  This contact person will be the default administrator for this company and will show as
                  the main admin account linked to the new store.
                </p>
                <div className="panel-section">
                  <label className="field">
                    <span className="field-label">Admin / contact person</span>
                    <input
                      className={`field-input ${
                        touched.ownerName && ownerNameError ? 'invalid' : ''
                      }`}
                      type="text"
                      placeholder="e.g. Jane Dela Cruz"
                      value={ownerName}
                      onChange={(e) => {
                        setOwnerName(e.target.value)
                        setMessage('')
                        setMessageKind('')
                      }}
                      onBlur={() => setTouched((t) => ({ ...t, ownerName: true }))}
                    />
                    {ownerNameError && <div className="field-error">{ownerNameError}</div>}
                  </label>

                  <label className="field">
                    <span className="field-label">Contact number (optional)</span>
                    <input
                      className={`field-input ${touched.phone && phoneError ? 'invalid' : ''}`}
                      type="tel"
                      inputMode="tel"
                      placeholder="e.g. +63 917 123 4567"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value)
                        setMessage('')
                        setMessageKind('')
                      }}
                    />
                  </label>

                  <label className="field">
                    <span className="field-label">Profile photo URL (optional)</span>
                    <input
                      className="field-input"
                      type="url"
                      placeholder="https://cdn.yourstore.com/admin-photo.jpg"
                      value={profilePhotoUrl}
                      onChange={(e) => {
                        setProfilePhotoUrl(e.target.value)
                        setMessage('')
                        setMessageKind('')
                      }}
                    />
                  </label>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                {/* 3️⃣ Company / store information */}
                <h2 className="panel-section-title">Company / store information</h2>
                <div className="panel-section">
                  <label className="field">
                    <span className="field-label">Store / business name</span>
                    <input
                      className={`field-input ${
                        touched.storeName && storeNameError ? 'invalid' : ''
                      }`}
                      type="text"
                      placeholder="e.g. Glow Studio – Uptown Branch"
                      value={storeName}
                      onChange={(e) => {
                        setStoreName(e.target.value)
                        setMessage('')
                        setMessageKind('')
                      }}
                      onBlur={() => setTouched((t) => ({ ...t, storeName: true }))}
                    />
                    {storeNameError && <div className="field-error">{storeNameError}</div>}
                  </label>
                </div>

                {/* 4️⃣ Store address */}
                <h2 className="panel-section-title">Store address</h2>
                <p className="panel-section-caption">
                  Used on receipts, reports, and tax documents.
                </p>
                <div className="panel-section">
                  <label className="field">
                    <span className="field-label">Street</span>
                    <input
                      className="field-input"
                      type="text"
                      placeholder="Street / Building / Unit"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Barangay</span>
                    <input
                      className="field-input"
                      type="text"
                      placeholder="e.g. Brgy. San Isidro"
                      value={barangay}
                      onChange={(e) => setBarangay(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">City / Municipality</span>
                    <input
                      className="field-input"
                      type="text"
                      placeholder="e.g. Quezon City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Province</span>
                    <input
                      className="field-input"
                      type="text"
                      placeholder="e.g. Metro Manila"
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Country</span>
                    <input
                      className="field-input"
                      type="text"
                      placeholder="e.g. Philippines"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">ZIP code</span>
                    <input
                      className="field-input"
                      type="text"
                      placeholder="e.g. 1100"
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                    />
                  </label>
                </div>

                {/* 5️⃣ Business contact details */}
                <h2 className="panel-section-title">Business contact details</h2>
                <p className="panel-section-caption">
                  Used for receipts, customer notifications, and support communication.
                </p>
                <div className="panel-section">
                  <label className="field">
                    <span className="field-label">Store contact number</span>
                    <input
                      className="field-input"
                      type="tel"
                      inputMode="tel"
                      placeholder="e.g. +63 2 8123 4567"
                      value={storeContactNumber}
                      onChange={(e) => setStoreContactNumber(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Store email</span>
                    <input
                      className="field-input"
                      type="email"
                      inputMode="email"
                      placeholder="Defaults to account email if left blank"
                      value={storeEmail}
                      onChange={(e) => setStoreEmail(e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}

            {step === 4 && (
              <>
                {/* 6️⃣ Branding */}
                <h2 className="panel-section-title">Branding (optional)</h2>
                <p className="panel-section-caption">
                  Used on receipts, PDF reports, and financial documents. Upload will be stored securely and optimized for size.
                </p>
                <div className="panel-section">
                  <label className="field">
                    <span className="field-label">Store logo</span>
                    <div className="field-upload">
                      <input
                        id="register-store-logo"
                        type="file"
                        accept="image/*"
                        onChange={handleStoreLogoChange}
                        disabled={storeLogoUploading || isSubmitting}
                      />
                      {storeLogoUploading ? (
                        <span className="field-hint">Uploading logo…</span>
                      ) : storeLogoUrl ? (
                        <div className="field-logo-preview">
                          <img src={storeLogoUrl} alt="Store logo" />
                        </div>
                      ) : (
                        <span className="field-hint">Choose an image file (PNG/JPG)</span>
                      )}
                      {storeLogoError && <p className="field-error">{storeLogoError}</p>}
                    </div>
                  </label>
                  <label className="field">
                    <span className="field-label">Receipt display name (optional)</span>
                    <input
                      className="field-input"
                      type="text"
                      placeholder="Overrides store name on receipts"
                      value={receiptDisplayName}
                      onChange={(e) => setReceiptDisplayName(e.target.value)}
                    />
                  </label>
                </div>

                {/* 7️⃣ Subscription selection */}
                <h2 className="panel-section-title">Subscription plan</h2>
                <p className="panel-section-caption">
                  No payment yet. Subscription will start in PENDING status and modules remain
                  locked until payment is confirmed.
                </p>
                <div className="panel-section">
                  <div className="row-between">
                    <label className="checkbox">
                      <input
                        type="radio"
                        name="plan"
                        value="trial"
                        checked={subscriptionPlan === 'trial'}
                        onChange={() => setSubscriptionPlan('trial')}
                      />
                      <span>
                        Trial — 14 days (recommended)
                      </span>
                    </label>
                  </div>
                  <div className="row-between">
                    <label className="checkbox">
                      <input
                        type="radio"
                        name="plan"
                        value="basic"
                        checked={subscriptionPlan === 'basic'}
                        onChange={() => setSubscriptionPlan('basic')}
                      />
                      <span>Basic</span>
                    </label>
                  </div>
                  <div className="row-between">
                    <label className="checkbox">
                      <input
                        type="radio"
                        name="plan"
                        value="premium"
                        checked={subscriptionPlan === 'premium'}
                        onChange={() => setSubscriptionPlan('premium')}
                      />
                      <span>Premium</span>
                    </label>
                  </div>

                  {subscriptionPlan === 'trial' && (
                    <p className="panel-section-caption">
                      Trial starts on <strong>{trialStart}</strong> and ends on{' '}
                      <strong>{trialEnd}</strong>. You&apos;ll get 14 days of full access before
                      choosing a paid plan.
                    </p>
                  )}
                </div>

                {/* 8️⃣ Legal & consent */}
                <h2 className="panel-section-title">Legal & consent</h2>
                <div className="panel-section">
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => {
                        setAcceptTerms(e.target.checked)
                        setTouched((t) => ({ ...t, agree: true }))
                        setMessage('')
                        setMessageKind('')
                      }}
                    />
                    <span>
                      I agree to the{' '}
                      <a
                        className="text-link"
                        href="/terms"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Terms of Service
                      </a>
                      .
                    </span>
            </label>

            <label className="checkbox">
              <input
                type="checkbox"
                      checked={acceptPrivacy}
                onChange={(e) => {
                        setAcceptPrivacy(e.target.checked)
                  setTouched((t) => ({ ...t, agree: true }))
                  setMessage('')
                  setMessageKind('')
                }}
              />
              <span>
                      I agree to the{' '}
                      <a
                        className="text-link"
                        href="/privacy"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Privacy Policy
                      </a>
                      .
              </span>
            </label>

            {agreeError && <div className="field-error">{agreeError}</div>}
                </div>
              </>
            )}

            <div className="message-slot">
              {message && (
                <div
                  className={`message ${messageKind}`}
                  role={messageKind === 'danger' ? 'alert' : 'status'}
                  aria-live="polite"
                >
                  {message}
                </div>
              )}
            </div>

            <div className="panel-section">
              <div className="row-between">
                {step > 1 ? (
                  <button type="button" className="btn-social" onClick={goPrev}>
                    <span className="btn-label">Back</span>
                  </button>
                ) : (
                  <span />
                )}
                {step < TOTAL_STEPS ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={goNext}
                    disabled={
                      (step === 1 && !canGoNextFromStep1) ||
                      (step === 2 && !canGoNextFromStep2) ||
                      (step === 3 && !canGoNextFromStep3)
                    }
                  >
                    <span className="btn-label">Continue</span>
                  </button>
                ) : (
                  <button
                    className="btn-primary"
                    type="submit"
                    disabled={!canSubmit || isSubmitting}
                    aria-busy={isSubmitting ? 'true' : undefined}
                  >
                    {isSubmitting && <span className="btn-spinner" aria-hidden="true" />}
                    <span className="btn-label">
                      {isSubmitting
                        ? 'Creating your account…'
                        : 'Create account & finish setup'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <p className="trust-row">
              <span className="trust-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M10 2.5a3.25 3.25 0 0 0-3.25 3.25V8H5.5A1.5 1.5 0 0 0 4 9.5v5A1.5 1.5 0 0 0 5.5 16h9a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 14.5 8H13.25V5.75A3.25 3.25 0 0 0 10 2.5Zm-1.75 3.25A1.75 1.75 0 0 1 10 4a1.75 1.75 0 0 1 1.75 1.75V8h-3.5V5.75Z"
                    fill="currentColor"
                  />
                </svg>
              </span>
              <span className="trust-text">Secure onboarding • Encrypted account details</span>
            </p>

            <p className="register-row">
              Already have an account?{' '}
              <a className="text-link" href="#" onClick={onBackToLogin}>
                Login
              </a>
            </p>
          </form>
        </main>
      </div>
    </div>
  )
}

