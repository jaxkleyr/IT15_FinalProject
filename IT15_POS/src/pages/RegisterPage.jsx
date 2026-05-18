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
import { formatPhoneInput, getPhoneError } from '../utils/phoneUtils'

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
  const [region, setRegion] = useState('')
  const [country, setCountry] = useState('')
  const [zipCode, setZipCode] = useState('')

  // Business contact details
  const [storeContactNumber, setStoreContactNumber] = useState('')
  const [storeEmail, setStoreEmail] = useState('')

  // PSGC location catalogues (cascading: region → province → city → barangay)
  // Calls https://psgc.cloud/api/v2 directly (public API, CORS enabled, no auth)
  const PSGC = 'https://psgc.cloud/api/v2'
  const [regions, setRegions] = useState([])
  const [regionsLoading, setRegionsLoading] = useState(false)
  const [regionsError, setRegionsError] = useState('')

  const [provinces, setProvinces] = useState([])
  const [provincesLoading, setProvincesLoading] = useState(false)

  const [cities, setCities] = useState([])
  const [citiesLoading, setCitiesLoading] = useState(false)

  // Barangay catalogue (per province / city)
  const [barangayOptions, setBarangayOptions] = useState([])
  const [barangaysLoading, setBarangaysLoading] = useState(false)
  const [barangaysError, setBarangaysError] = useState('')

  // Branding
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('')
  const [storeLogoUrl, setStoreLogoUrl] = useState('')
  const [storeLogoUploading, setStoreLogoUploading] = useState(false)
  const [storeLogoError, setStoreLogoError] = useState('')
  const [receiptDisplayName, setReceiptDisplayName] = useState('')

  // Subscription selection
  const [subscriptionPlan, setSubscriptionPlan] = useState('')
  const [availablePlans, setAvailablePlans] = useState([])
  const [plansLoading, setPlansLoading] = useState(false)
  const [plansError, setPlansError] = useState('')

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
    province: false,
    city: false,
    password: false,
    confirmPassword: false,
    agree: false,
  })

  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    if (!country) {
      setCountry('Philippines')
    }
    return () => {
      isMountedRef.current = false
    }
  }, [])

  // Load subscription plans (managed by Superadmin)

  useEffect(() => {
    let cancelled = false
    async function loadPlans() {
      setPlansError('')
      setPlansLoading(true)
      // Fallback plans used when backend subscriptionplans endpoint fails.
      const FALLBACK_PLANS = [
        { planId: -1, planName: 'Free', price: 0, durationDays: 14, enabledModules: null, isActive: true },
        { planId: -2, planName: 'Basic', price: 29, durationDays: 30, enabledModules: null, isActive: true },
        { planId: -3, planName: 'Premium', price: 79, durationDays: 30, enabledModules: null, isActive: true },
        { planId: -4, planName: 'Enterprise', price: 199, durationDays: 30, enabledModules: null, isActive: true },
      ]

      try {
        // Fetch all subscription plans from backend (same endpoint Superadmin uses).
        // We filter to active plans on the frontend so registration sees exactly
        // what Superadmin has configured.
        const response = await poseraApiService.get('/api/subscriptionplans', { skipAuth: true })
        if (cancelled || !isMountedRef.current) return
        if (!response.ok) {
          // Backend failed (e.g. 500). Use fallback plans so registration still works.
          setAvailablePlans(FALLBACK_PLANS)
          setPlansError('')
        } else {
          const data = response.data
          const list = Array.isArray(data) ? data : (data?.items ?? [])
          // Only show active plans (same behavior as ?activeOnly=true on backend)
          const activePlans = list.filter((p) => p.isActive !== false)
          const source = activePlans.length > 0 ? activePlans : FALLBACK_PLANS
          setAvailablePlans(source)
          const freePlan = source.find((p) => typeof p.planName === 'string' && p.planName.toLowerCase() === 'free')
          const firstPlanName = source[0]?.planName
          setSubscriptionPlan((prev) => prev || (freePlan?.planName || firstPlanName || ''))
        }
      } catch (err) {
        if (cancelled || !isMountedRef.current) return
        // Network/other error – fall back to built-in plans.
        setAvailablePlans(FALLBACK_PLANS)
        setPlansError('')
      } finally {
        if (!cancelled && isMountedRef.current) setPlansLoading(false)
      }
    }
    loadPlans()
    return () => {
      cancelled = true
    }
  }, [])

  // Helper: fetch from PSGC Cloud API (returns the data array, or [] on error)
  async function psgcFetch(path) {
    const resp = await fetch(`${PSGC}${path}`, { headers: { Accept: 'application/json' } })
    if (!resp.ok) return []
    const json = await resp.json()
    return Array.isArray(json?.data) ? json.data : []
  }

  // Load PSGC regions on mount
  useEffect(() => {
    let cancelled = false
    setRegionsLoading(true)
    setRegionsError('')
    psgcFetch('/regions')
      .then((data) => {
        if (cancelled) return
        if (data.length > 0) {
          setRegions(data.sort((a, b) => a.name.localeCompare(b.name)))
        } else {
          setRegionsError('Unable to load regions.')
        }
      })
      .catch(() => { if (!cancelled) setRegionsError('Unable to load regions.') })
      .finally(() => { if (!cancelled) setRegionsLoading(false) })
    return () => { cancelled = true }
  }, [])

  // Load provinces when region changes (NCR has none → load cities directly)
  useEffect(() => {
    let cancelled = false
    if (!region) { setProvinces([]); setCities([]); setBarangayOptions([]); return }

    setProvincesLoading(true)
    setCities([])
    setBarangayOptions([])

    psgcFetch(`/regions/${encodeURIComponent(region)}/provinces`)
      .then((provs) => {
        if (cancelled) return
        if (provs.length > 0) {
          setProvinces(provs.sort((a, b) => a.name.localeCompare(b.name)))
          setProvincesLoading(false)
        } else {
          // Region has no provinces (e.g. NCR) — load cities directly
          setProvinces([])
          setProvincesLoading(false)
          setCitiesLoading(true)
          return psgcFetch(`/regions/${encodeURIComponent(region)}/cities-municipalities`)
            .then((c) => { if (!cancelled) setCities(c.sort((a, b) => a.name.localeCompare(b.name))) })
            .finally(() => { if (!cancelled) setCitiesLoading(false) })
        }
      })
      .catch(() => { if (!cancelled) { setProvinces([]); setProvincesLoading(false) } })
    return () => { cancelled = true }
  }, [region])

  // Load cities when province changes
  useEffect(() => {
    let cancelled = false
    if (!province) {
      if (provinces.length > 0) setCities([])
      setBarangayOptions([])
      return
    }
    setCitiesLoading(true)
    setBarangayOptions([])
    psgcFetch(`/provinces/${encodeURIComponent(province)}/cities-municipalities`)
      .then((c) => { if (!cancelled) setCities(c.sort((a, b) => a.name.localeCompare(b.name))) })
      .catch(() => { if (!cancelled) setCities([]) })
      .finally(() => { if (!cancelled) setCitiesLoading(false) })
    return () => { cancelled = true }
  }, [province])

  // Load barangays when city changes
  useEffect(() => {
    let cancelled = false
    if (!city) { setBarangayOptions([]); setBarangaysError(''); return }

    setBarangaysLoading(true)
    setBarangaysError('')
    psgcFetch(`/cities-municipalities/${encodeURIComponent(city)}/barangays`)
      .then((b) => {
        if (cancelled) return
        setBarangayOptions(b.sort((a, b2) => a.name.localeCompare(b2.name)))
        if (!b.some((x) => x.name === barangay)) setBarangay('')
      })
      .catch(() => { if (!cancelled) { setBarangayOptions([]); setBarangaysError('Unable to load barangays.') } })
      .finally(() => { if (!cancelled) setBarangaysLoading(false) })
    return () => { cancelled = true }
  }, [city])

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

  // Phone is optional, but if provided must be valid
  const phoneError = !touched.phone || !phone.trim() 
    ? '' 
    : getPhoneError(phone, false)

  const ownerNameError =
    !touched.ownerName || ownerName.trim().length > 0 ? '' : 'Contact person is required.'

  const provinceError =
    !touched.province || province.trim().length > 0 ? '' : 'Province is required.'

  const cityError =
    !touched.city || city.trim().length > 0 ? '' : 'City / municipality is required.'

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
      province.trim().length > 0 &&
      city.trim().length > 0 &&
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
    province,
    city,
    passwordIsValid,
    passwordsMatch,
    acceptTerms,
    acceptPrivacy,
    isSubmitting,
  ])

  const canGoNextFromStep1 = emailIsValid && passwordIsValid && passwordsMatch
  const canGoNextFromStep2 = ownerName.trim().length > 0
  const canGoNextFromStep3 = storeName.trim().length > 0 && province.trim().length > 0 && city.trim().length > 0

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
      province: true,
      city: true,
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
        region: validationService.sanitizeText(region),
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
        region: sanitizedData.region || null,
        street: sanitizedData.street || null,
        barangay: sanitizedData.barangay || null,
        city: sanitizedData.city || null,
        province: sanitizedData.province || null,
        country: sanitizedData.country || null,
        zipCode: sanitizedData.zipCode || null,
        storeContactNumber: sanitizedData.storeContactNumber || null,
        storeEmail: sanitizedData.storeEmail || null,
        receiptDisplayName: sanitizedData.receiptDisplayName || null,
        subscriptionPlan: sanitizedData.subscriptionPlan || null,
        logoUrl: storeLogoUrl || null,
      }

      const res = await poseraApiService.post('/api/auth/register', payload, { skipAuth: true, timeout: 30000 })

      if (res.ok) {
        setIsSubmitting(false)
        if (storeLogoUrl) {
          try { window.sessionStorage.setItem('it15pos_store_logo_url', storeLogoUrl) } catch { /* non-fatal */ }
        }
        try { activityLogger.logAuth('REGISTRATION_SUCCESS', `New account registered: ${sanitizedData.storeName} (${sanitizedData.businessEmail})`) } catch { /* non-fatal */ }
        const successMsg = res.data?.message || 'Your POSÉRA account has been created successfully.'
        navigate('/login', { replace: true, state: { registrationSuccess: true, message: successMsg } })
        return
      } else {
        const isNetworkError = res.status === 0
        const apiMsg = isNetworkError
          ? 'Cannot reach the server (connection reset or network error). Check your internet connection and that the backend is running, then try again.'
          : (res.data?.message || res.message || 'Registration failed. Please try again.')
        setMessage(apiMsg)
        setMessageKind('danger')
        try { activityLogger.logAuth('REGISTRATION_FAILED', `Registration failed for ${sanitizedData.businessEmail}: ${apiMsg}`) } catch { /* non-fatal */ }
      }
    } catch (err) {
      const msg = err?.message?.includes('fetch') || err?.message?.includes('network') || err?.message?.includes('Failed')
        ? 'Cannot reach the server. Check your connection and try again.'
        : (err instanceof Error ? err.message : 'Registration failed. Please try again.')
      setMessage(msg)
      setMessageKind('danger')
      try { activityLogger.logAuth('REGISTRATION_FAILED', `Registration failed for ${validationService.sanitizeText(businessEmail)}`) } catch { /* non-fatal */ }
    } finally {
      setIsSubmitting(false)
    }
  }

  function onBackToLogin(e) {
    e.preventDefault()
    navigate('/login')
  }

  function goNext() {
    // simple "auto-save" style UX: keep values in memory and move to next step
    if (step === 3) {
      setTouched((t) => ({ ...t, storeName: true, province: true, city: true }))
      if (!canGoNextFromStep3) {
        setMessage('Please complete the required store details before continuing.')
        setMessageKind('danger')
        return
      }
    }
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
        <main className="login-panel" aria-label="Company registration form" ref={panelRef}>
          <header className="panel-header">
            <h1 className="panel-title">Register company and owner account</h1>
            <p className="panel-subtitle">
              This creates a new company record and an Owner (admin) user in the database. The Superadmin
              will immediately see this under Store Management and Admin Accounts after successful registration.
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
                <h2 className="panel-section-title">Account login (database user)</h2>
                <p className="panel-section-caption">
                  Specify the business email and password for the Owner account. These values map to the
                  Users table (Email, PasswordHash) and will appear in the Superadmin&apos;s Admin Accounts list.
                </p>
                <div className="panel-section">
                  <label className="field">
                    <span className="field-label">Business email (used for login)</span>
                    <input
                      id="register-business-email"
                      name="businessEmail"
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
                      maxLength={80}
                      placeholder="e.g. owner@company.com"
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
                    <span className="field-label">Password for admin account</span>
                    <div className="input-with-icon has-icon">
                      <input
                        id="register-password"
                        name="password"
                        className={`field-input ${
                          touched.password && passwordError ? 'invalid' : ''
                        }`}
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={12}
                        placeholder="At least 8 characters, mixed case, number & symbol"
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
                        id="register-confirm-password"
                        name="confirmPassword"
                        className={`field-input ${
                          touched.confirmPassword && confirmPasswordError ? 'invalid' : ''
                        }`}
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={12}
                        placeholder="Re-enter password exactly as above"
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
                <h2 className="panel-section-title">Owner / admin details</h2>
                <p className="panel-section-caption">
                  Enter the full name and contact details of the Owner. The full name maps to the Users
                  table (FullName) and is what the Superadmin will see in the Admin Accounts submodule.
                </p>
                <div className="panel-section">
                  <label className="field">
                    <span className="field-label">Owner / admin full name</span>
                    <input
                      id="register-owner-name"
                      name="ownerName"
                      className={`field-input ${
                        touched.ownerName && ownerNameError ? 'invalid' : ''
                      }`}
                      type="text"
                      autoComplete="name"
                      maxLength={60}
                      placeholder="e.g. Jane Dela Cruz"
                      value={ownerName}
                      onChange={(e) => {
                        // Only allow letters, spaces, hyphens, and periods
                        const value = e.target.value
                        const filtered = value.replace(/[^a-zA-Z\s\-\.]/g, '')
                        // Auto-capitalize first letter of each word
                        const capitalized = filtered.replace(/\b\w/g, (char) => char.toUpperCase())
                        setOwnerName(capitalized)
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
                      id="register-phone"
                      name="phone"
                      className={`field-input ${touched.phone && phoneError ? 'invalid' : ''}`}
                      type="tel"
                      autoComplete="tel"
                      inputMode="numeric"
                      maxLength={11}
                      placeholder="09171234567 (11 digits)"
                      value={phone}
                      onChange={(e) => {
                        // Only allow digits, max 11 characters
                        const formatted = formatPhoneInput(e.target.value)
                        setPhone(formatted)
                        setMessage('')
                        setMessageKind('')
                      }}
                      onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                    />
                    {phoneError && <div className="field-error">{phoneError}</div>}
                    {!phoneError && phone.length > 0 && phone.length < 11 && (
                      <div className="field-hint">{11 - phone.length} more digit{11 - phone.length !== 1 ? 's' : ''} needed</div>
                    )}
                  </label>

                  <label className="field">
                    <span className="field-label">Profile photo URL (optional)</span>
                    <input
                      id="register-profile-photo-url"
                      name="profilePhotoUrl"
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
                <h2 className="panel-section-title">Company / store profile (database)</h2>
                <div className="panel-section">
                  <label className="field">
                    <span className="field-label">Store / business name (CompanyName)</span>
                    <input
                      id="register-store-name"
                      name="storeName"
                      className={`field-input ${
                        touched.storeName && storeNameError ? 'invalid' : ''
                      }`}
                      type="text"
                      autoComplete="organization"
                      maxLength={50}
                      placeholder="Registered business name as it should appear in reports"
                      value={storeName}
                      onChange={(e) => {
                        const value = e.target.value
                        // Auto-capitalize first letter
                        const capitalized = value.charAt(0).toUpperCase() + value.slice(1)
                        setStoreName(capitalized)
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
                  {regionsError && (
                    <p className="field-error">
                      {regionsError} You can type your address manually below.
                    </p>
                  )}

                  <label className="field">
                    <span className="field-label">Street</span>
                    <input
                      id="register-street"
                      name="street"
                      className="field-input"
                      type="text"
                      autoComplete="street-address"
                      maxLength={60}
                      placeholder="Street / Building / Unit"
                      value={street}
                      onChange={(e) => {
                        const value = e.target.value
                        // Auto-capitalize first letter
                        const capitalized = value.charAt(0).toUpperCase() + value.slice(1)
                        setStreet(capitalized)
                      }}
                    />
                  </label>

                  {/* ── Region ── */}
                  <label className="field">
                    <span className="field-label">Region</span>
                    <select
                      id="register-region"
                      name="region"
                      className="field-input select-input"
                      value={region}
                      onChange={(e) => {
                        const v = e.target.value
                        setRegion(v)
                        setProvince('')
                        setCity('')
                        setBarangay('')
                        setZipCode('')
                        setMessage('')
                        setMessageKind('')
                        if (!country) setCountry('Philippines')
                      }}
                      disabled={regionsLoading || isSubmitting}
                    >
                      <option value="">{regionsLoading ? 'Loading regions…' : 'Select region…'}</option>
                      {regions.map((r) => (
                        <option key={r.code} value={r.name}>{r.name}</option>
                      ))}
                    </select>
                  </label>

                  {/* ── Province (hidden for NCR / regions with no provinces) ── */}
                  {region && (provinces.length > 0 || provincesLoading) && (
                    <label className="field">
                      <span className="field-label">Province</span>
                      {provinces.length > 0 ? (
                        <select
                          id="register-province"
                          name="province"
                          className={`field-input select-input ${touched.province && provinceError ? 'invalid' : ''}`}
                          value={province}
                          onChange={(e) => {
                            const v = e.target.value
                            setProvince(v)
                            setCity('')
                            setBarangay('')
                            setZipCode('')
                            setTouched((t) => ({ ...t, province: true }))
                            setMessage('')
                            setMessageKind('')
                            if (!country) setCountry('Philippines')
                          }}
                          onBlur={() => setTouched((t) => ({ ...t, province: true }))}
                          disabled={provincesLoading || isSubmitting}
                        >
                          <option value="">Select province…</option>
                          {provinces.map((p) => (
                            <option key={p.code} value={p.name}>{p.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="panel-section-caption">Loading provinces…</span>
                      )}
                      {provinceError && <div className="field-error">{provinceError}</div>}
                    </label>
                  )}

                  {/* ── City / Municipality ── */}
                  <label className="field">
                    <span className="field-label">City / Municipality</span>
                    <select
                      id="register-city"
                      name="city"
                      className={`field-input select-input ${touched.city && cityError ? 'invalid' : ''}`}
                      value={city}
                      onChange={(e) => {
                        const v = e.target.value
                        setCity(v)
                        setBarangay('')
                        setTouched((t) => ({ ...t, city: true }))
                        setMessage('')
                        setMessageKind('')
                        // Auto-fill ZIP from PSGC data
                        const match = cities.find((c) => c.name === v)
                        if (match?.zip_code) setZipCode(match.zip_code)
                      }}
                      onBlur={() => setTouched((t) => ({ ...t, city: true }))}
                      disabled={citiesLoading || isSubmitting}
                    >
                      <option value="">{citiesLoading ? 'Loading cities…' : 'Select city / municipality…'}</option>
                      {cities.map((c) => (
                        <option key={c.code} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                    {cityError && <div className="field-error">{cityError}</div>}
                  </label>

                  {/* ── Barangay ── */}
                  <label className="field">
                    <span className="field-label">Barangay</span>
                    <select
                      id="register-barangay"
                      name="barangay"
                      className="field-input select-input"
                      value={barangay}
                      onChange={(e) => {
                        const v = e.target.value
                        setBarangay(v)
                        setMessage('')
                        setMessageKind('')
                        const match = barangayOptions.find((b) => b?.name === v)
                        if (match?.zip_code) setZipCode(match.zip_code)
                        if (!country) setCountry('Philippines')
                      }}
                      disabled={barangaysLoading || isSubmitting}
                    >
                      <option value="">{barangaysLoading ? 'Loading barangays…' : 'Select barangay…'}</option>
                      {barangayOptions.map((b) => (
                        <option key={b.code || b.name} value={b.name}>{b.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Country</span>
                    <select
                      id="register-country"
                      name="country"
                      className="field-input select-input"
                      value={country || 'Philippines'}
                      onChange={(e) => setCountry(e.target.value)}
                      autoComplete="country-name"
                      disabled={isSubmitting}
                    >
                      <option value="Philippines">Philippines</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">ZIP code</span>
                    <input
                      id="register-zip-code"
                      name="zipCode"
                      className="field-input"
                      type="text"
                      autoComplete="postal-code"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="e.g. 1100"
                      value={zipCode}
                      onChange={(e) => {
                        // Only allow numbers
                        const value = e.target.value
                        const filtered = value.replace(/[^0-9]/g, '')
                        setZipCode(filtered)
                      }}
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
                    <span className="field-label">Store contact number (optional)</span>
                    <input
                      id="register-store-contact-number"
                      name="storeContactNumber"
                      className="field-input"
                      type="tel"
                      autoComplete="off"
                      inputMode="numeric"
                      maxLength={11}
                      placeholder="09171234567 (11 digits)"
                      value={storeContactNumber}
                      onChange={(e) => {
                        // Only allow digits, max 11 characters
                        const formatted = formatPhoneInput(e.target.value)
                        setStoreContactNumber(formatted)
                      }}
                    />
                    {storeContactNumber.length > 0 && storeContactNumber.length < 11 && (
                      <div className="field-hint">{11 - storeContactNumber.length} more digit{11 - storeContactNumber.length !== 1 ? 's' : ''} needed</div>
                    )}
                  </label>
                  <label className="field">
                    <span className="field-label">Store email</span>
                    <input
                      id="register-store-email"
                      name="storeEmail"
                      className="field-input"
                      type="email"
                      autoComplete="off"
                      inputMode="email"
                      maxLength={80}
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
                        name="storeLogo"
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
                      id="register-receipt-display-name"
                      name="receiptDisplayName"
                      className="field-input"
                      type="text"
                      placeholder="Overrides store name on receipts"
                      value={receiptDisplayName}
                      onChange={(e) => {
                        const value = e.target.value
                        // Auto-capitalize first letter
                        const capitalized = value.charAt(0).toUpperCase() + value.slice(1)
                        setReceiptDisplayName(capitalized)
                      }}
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
                  {plansError && <p className="field-error">{plansError}</p>}
                  {availablePlans.length > 0 ? (
                    availablePlans.map((p) => (
                      <div className="row-between" key={p.planId}>
                        <label className="checkbox">
                          <input
                            id={`register-plan-${p.planId}`}
                            type="radio"
                            name="plan"
                            value={p.planName}
                            checked={subscriptionPlan === p.planName}
                            onChange={() => setSubscriptionPlan(p.planName)}
                          />
                          <span>
                            {p.planName} — {Number(p.price).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} / {p.durationDays} days
                          </span>
                        </label>
                      </div>
                    ))
                  ) : (
                    <p className="panel-section-caption">No active plans found. Ask the Superadmin to create at least one plan.</p>
                  )}

                  {subscriptionPlan && subscriptionPlan.toLowerCase() === 'free' && (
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
                      id="register-accept-terms"
                      name="acceptTerms"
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
                      I confirm that I have read and agree to the{' '}
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => {
                          const el = document.getElementById('register-terms')
                          if (el) {
                            el.open = !el.open
                            el.scrollIntoView({ behavior: 'smooth', block: 'start' })
                          }
                        }}
                      >
                        Terms of Service (tap to expand/close)
                      </button>
                      .
                    </span>
                  </label>

                  <label className="checkbox">
                    <input
                      id="register-accept-privacy"
                      name="acceptPrivacy"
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
                      I confirm that I have read and agree to the{' '}
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => {
                          const el = document.getElementById('register-privacy')
                          if (el) {
                            el.open = !el.open
                            el.scrollIntoView({ behavior: 'smooth', block: 'start' })
                          }
                        }}
                      >
                        Privacy Policy (tap to expand/close)
                      </button>
                      .
                    </span>
                  </label>

                  {agreeError && <div className="field-error">{agreeError}</div>}
                </div>

                {/* 9️⃣ Terms of Service summary */}
                <details id="register-terms" className="panel-section legal-section" aria-label="Summary of the Terms of Service">
                  <summary className="legal-summary">Key points – Terms of Service</summary>
                  <div className="legal-box">
                    <ul className="legal-list">
                      <li>You are responsible for keeping your login credentials confidential and controlling who can access this POSÉRA account.</li>
                      <li>The system is intended for lawful business use only. You must not use it to store or process illegal content.</li>
                      <li>Superadmins and owners can change or remove access for users in your company at any time.</li>
                      <li>We may perform maintenance and updates that can cause temporary downtime; we aim to schedule these outside of peak hours where possible.</li>
                      <li>You are responsible for the accuracy of all business data you enter (products, prices, taxes, discounts, and financial reports).</li>
                    </ul>
                    <p className="legal-note">
                      This is a human‑readable summary to help you understand the main rules. Your institution or deployment owner may provide a longer, legally binding Terms of Service document based on this system.
                    </p>
                  </div>
                </details>

                {/* 🔟 Privacy Policy summary */}
                <details id="register-privacy" className="panel-section legal-section" aria-label="Summary of the Privacy Policy">
                  <summary className="legal-summary">Key points – Privacy Policy</summary>
                  <div className="legal-box">
                    <ul className="legal-list">
                      <li>We store business and account information (such as company name, contact details, and transaction data) in the POSÉRA database.</li>
                      <li>Access to your data is role‑based: Superadmins can see all tenants; owners and their staff only see data for their own company.</li>
                      <li>Passwords are never stored in plain text; they are saved as secure password hashes.</li>
                      <li>Operational logs (such as logins, configuration changes, and critical actions) are recorded to support auditing and security investigations.</li>
                      <li>You can request that your data be reviewed, corrected, or removed according to your organization’s data‑retention policies.</li>
                    </ul>
                    <p className="legal-note">
                      This summary explains how your information is handled in this system. For deployment‑specific details (such as retention periods and backup policies), please refer to your organization&apos;s full privacy policy.
                    </p>
                  </div>
                </details>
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
                      (step === 2 && !canGoNextFromStep2)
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

