/* ============================================================
 * FILE: LoginPage.jsx
 * PURPOSE: Interactive login screen for all POS roles that
 *          validates credentials, calls the auth service, and
 *          applies per-user theme + font preferences on success.
 * ============================================================ */

// ── React + router primitives ──
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

// ── Domain services: auth, validation, logging, theming ──
import { authService } from '../services/authService'
import { validationService } from '../services/validationService'
import { activityLogger } from '../services/activityLogger'
import { themeService } from '../services/themeService'
import { captchaService } from '../services/captchaService'

// ── Page-specific styles ──
import './LoginPage.css'

// Admin dashboard route: same path used by AdminApp → AdminLayout → AdminDashboard
const ADMIN_DASHBOARD_PATH = '/admin/dashboard'

// REMOVED: formatLockoutCountdown function - no longer needed

/**
 * LoginPage component.
 * Handles form state, inline validation, login submission, and
 * post-login routing based on the authenticated user's role.
 */
export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const captchaRuntime = captchaService.getRuntimeInfo()
  const captchaConfigured = captchaRuntime.enabled

  // Show registration success message when redirected from register page
  useEffect(() => {
    const state = location.state
    if (state?.registrationSuccess && state?.message) {
      setMessage(state.message)
      setMessageKind('success')
      // Clear state so the message does not reappear on refresh
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [location.state, location.pathname, navigate])

  const [email, setEmail] = useState(() => {
    try {
      const remember = localStorage.getItem('it15pos_remember_me') === 'true'
      const saved = remember ? (localStorage.getItem('it15pos_remembered_email') || '') : ''
      return saved.trim() || ''
    } catch {
      return ''
    }
  })
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return localStorage.getItem('it15pos_remember_me') === 'true'
    } catch {
      return false
    }
  })
  const [showPassword, setShowPassword] = useState(false)
  const [emailTouched, setEmailTouched] = useState(false)
  const [passwordTouched, setPasswordTouched] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isModalSubmitting, setIsModalSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState('') // 'danger' | 'success' | ''
  const [hardLocked, setHardLocked] = useState(false)
  const [unlockCodeSent, setUnlockCodeSent] = useState(false)
  const [unlockCode, setUnlockCode] = useState('')
  const [showUnlockModal, setShowUnlockModal] = useState(false)
  const [unlockEmail, setUnlockEmail] = useState('')
  const [captchaReady, setCaptchaReady] = useState(!captchaConfigured)
  const [captchaInitError, setCaptchaInitError] = useState('')
  const [lockoutSeconds, setLockoutSeconds] = useState(0) // Countdown timer for temporary lockout

  const isMountedRef = useRef(true)

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  // Countdown timer for temporary lockout
  useEffect(() => {
    if (lockoutSeconds <= 0) return

    const interval = setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          setMessage('')
          setMessageKind('')
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [lockoutSeconds])

  useEffect(() => {
    let cancelled = false
    if (!captchaConfigured) {
      setCaptchaReady(true)
      setCaptchaInitError('')
      return () => { cancelled = true }
    }
    captchaService.preload()
      .then(() => {
        if (cancelled) return
        setCaptchaReady(true)
        setCaptchaInitError('')
      })
      .catch(() => {
        if (cancelled) return
        setCaptchaReady(false)
        setCaptchaInitError('Security check is unavailable right now. Please disable blockers/VPN and refresh.')
      })
    return () => { cancelled = true }
  }, [captchaConfigured])

  const emailTrimmed = useMemo(() => email.trim(), [email])
  const emailIsValid = useMemo(() => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)
  }, [emailTrimmed])

  const passwordIsValid = useMemo(() => password.length >= 12, [password])
  const emailError =
    !emailTouched
      ? ''
      : emailTrimmed.length === 0
        ? 'Email is required.'
        : !emailIsValid
          ? 'Enter a valid email address (example: name@domain.com).'
          : ''

  const passwordError =
    !passwordTouched
      ? ''
      : password.length === 0
        ? 'Password is required.'
        : !passwordIsValid
          ? 'Password must be at least 12 characters.'
          : ''

  const showEmailError = Boolean(emailError)
  const showPasswordError = Boolean(passwordError)

  // REMOVED: lockStatus and loginLocked - no more client-side rate limiting

  const canSubmit = useMemo(() => {
    return emailIsValid && passwordIsValid && !isSubmitting && captchaReady && lockoutSeconds === 0 && !hardLocked
  }, [emailIsValid, passwordIsValid, isSubmitting, captchaReady, lockoutSeconds, hardLocked])

  const canUseGoogleLogin = useMemo(() => {
    return !isSubmitting && !hardLocked && captchaReady
  }, [isSubmitting, hardLocked, captchaReady])

  // REMOVED: lockoutTick interval - no more countdown timer

  async function onSubmit(e) {
    e.preventDefault()
    setMessage('')
    setMessageKind('')
    setEmailTouched(true)
    setPasswordTouched(true)

    // Prevent login submission when hard locked
    if (hardLocked) {
      return
    }

    if (!emailIsValid || !passwordIsValid) {
      setMessage('Please fix the highlighted fields and try again.')
      setMessageKind('danger')
      return
    }

    setIsSubmitting(true)

    try {
      // Get reCAPTCHA v3 token invisibly right before submission.
      // If captcha fails (e.g. domain not whitelisted), proceed with empty token
      // and let the backend decide whether to accept or reject.
      let captchaToken = ''
      if (captchaService.isEnabled()) {
        try {
          captchaToken = await captchaService.execute('login')
        } catch {
          setCaptchaReady(false)
          setCaptchaInitError('Security check failed to initialize. Please refresh and try again.')
          setMessage('Security check failed to initialize. Please refresh and try again.')
          setMessageKind('danger')
          setIsSubmitting(false)
          return
        }
      }

      // Sanitize inputs before submission
      const sanitizedEmail = validationService.sanitizeText(email)
      const result = await authService.login({ email: sanitizedEmail, password, rememberMe, captchaToken })
      setHardLocked(false)
      setUnlockCode('')
      setUnlockCodeSent(false)
      setLockoutSeconds(0)

      // Save or clear "Remember Me" preference and email in localStorage
      if (rememberMe) {
        localStorage.setItem('it15pos_remember_me', 'true')
        localStorage.setItem('it15pos_remembered_email', sanitizedEmail)
      } else {
        localStorage.removeItem('it15pos_remember_me')
        localStorage.removeItem('it15pos_remembered_email')
      }

      // Apply this user's personal theme and font size preferences
      themeService.setUser(sanitizedEmail)
      try {
        const fsKey = 'it15pos_fontsize_' + sanitizedEmail.toLowerCase().trim()
        const fs = localStorage.getItem(fsKey) || 'default'
        const fsMap = { small: '14px', default: '16px', large: '18px' }
        document.documentElement.style.fontSize = fsMap[fs] || fsMap.default
      } catch { /* ignore */ }

      activityLogger.logAuth('LOGIN_SUCCESS', `Logged in as ${result.role}`)

      // Role routing (canonical names):
      // - superadmin → system admin dashboard
      // - admin      → store admin dashboard
      if (result?.role === 'superadmin') {
        navigate(ADMIN_DASHBOARD_PATH, { replace: true })
      } else if (result?.role === 'admin') {
        navigate('/owner/dashboard', { replace: true })
      } else if (result?.role === 'manager') {
        navigate('/manager/dashboard', { replace: true })
      } else if (result?.role === 'accounting') {
        navigate('/accounting/dashboard', { replace: true })
      } else if (result?.role === 'cashier') {
        navigate('/cashier/dashboard', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed.'
      
      // Handle rate limiting errors
      if (err?.hardLocked) {
        setHardLocked(true)
        setUnlockCodeSent(false)
        setUnlockCode('')
        setLockoutSeconds(0)
        setMessage(msg)
        setMessageKind('danger')
      } else if (err?.retryAfterSeconds) {
        setLockoutSeconds(err.retryAfterSeconds)
        setHardLocked(false)
        setMessage(msg)
        setMessageKind('danger')
      } else {
        // Regular login error
        setMessage(msg)
        setMessageKind('danger')
      }
      
      setPassword('')
      activityLogger.logAuth('LOGIN_FAILED', `Failed login attempt for ${validationService.sanitizeText(email)}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function onUnlockAction() {
    // Open modal when user clicks "Unlock Account" button
    setShowUnlockModal(true)
    setUnlockEmail(emailTrimmed)
  }

  async function onSendUnlockCode() {
    setMessage('')
    setMessageKind('')
    
    const emailToUse = unlockEmail.trim()
    if (!emailToUse || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailToUse)) {
      setMessage('Please enter a valid email address.')
      setMessageKind('danger')
      return
    }

    setIsModalSubmitting(true)
    try {
      await authService.requestUnlockCode(emailToUse)
      setUnlockCodeSent(true)
      setMessage('Verification code sent. Check your email.')
      setMessageKind('success')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to send unlock code.')
      setMessageKind('danger')
    } finally {
      setIsModalSubmitting(false)
    }
  }

  async function onVerifyUnlockCode() {
    setMessage('')
    setMessageKind('')
    
    const emailToUse = unlockEmail.trim()
    const codeToUse = unlockCode.trim()
    
    if (!codeToUse || codeToUse.length !== 6) {
      setMessage('Please enter the 6-digit code.')
      setMessageKind('danger')
      return
    }

    setIsModalSubmitting(true)
    try {
      await authService.validateUnlockCode(emailToUse, codeToUse)
      setHardLocked(false)
      setUnlockCodeSent(false)
      setUnlockCode('')
      setUnlockEmail('')
      setShowUnlockModal(false)
      setLockoutSeconds(0)
      setIsSubmitting(false) // Reset main form submitting state
      setMessage('Account unlocked. You can now sign in.')
      setMessageKind('success')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Invalid unlock code.')
      setMessageKind('danger')
    } finally {
      setIsModalSubmitting(false)
    }
  }

  function onCloseUnlockModal() {
    setShowUnlockModal(false)
    setUnlockCodeSent(false)
    setUnlockCode('')
    setMessage('')
    setMessageKind('')
    setIsSubmitting(false) // Reset main form submitting state
    setIsModalSubmitting(false) // Reset modal submitting state
  }

  function onForgotPassword(e) {
    e.preventDefault()
    navigate('/forgot-password')
  }

  function onRegister(e) {
    e.preventDefault()
    navigate('/register')
  }

  async function onGoogleLogin() {
    setMessage('')
    setMessageKind('')
    setIsSubmitting(true)
    try {
      // Get reCAPTCHA v3 token invisibly — non-blocking
      let captchaToken = ''
      if (captchaService.isEnabled()) {
        try {
          captchaToken = await captchaService.execute('google_login')
        } catch {
          setCaptchaReady(false)
          setCaptchaInitError('Security check failed to initialize. Please refresh and try again.')
          setMessage('Security check failed to initialize. Please refresh and try again.')
          setMessageKind('danger')
          setIsSubmitting(false)
          return
        }
      }

      // Real Google Sign-In flow via GIS + backend token verification
      const result = await authService.loginWithGoogle({ rememberMe: true, captchaToken })

      // Persist "remember me" and email for the authenticated Google account
      try {
        const user = authService.getUser()
        const emailForRemember = user?.email || email || ''
        localStorage.setItem('it15pos_remember_me', 'true')
        localStorage.setItem('it15pos_remembered_email', emailForRemember)
        themeService.setUser(emailForRemember)
      } catch {
        // ignore storage/theming errors
      }

      activityLogger.logAuth('LOGIN_SUCCESS', `Google login as ${result.role}`)

      if (result?.role === 'superadmin') {
        navigate(ADMIN_DASHBOARD_PATH, { replace: true })
      } else if (result?.role === 'admin') {
        navigate('/owner/dashboard', { replace: true })
      } else if (result?.role === 'manager') {
        navigate('/manager/dashboard', { replace: true })
      } else if (result?.role === 'accounting') {
        navigate('/accounting/dashboard', { replace: true })
      } else if (result?.role === 'cashier') {
        navigate('/cashier/dashboard', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google login failed.'
      setMessage(msg)
      setMessageKind('danger')
      setPassword('')
      setEmail('')
      setEmailTouched(false)
      setPasswordTouched(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  const hasPassword = password.length > 0

  return (
    <div className="login-page">
      <div className="login-shell" role="presentation">
        <aside className="login-hero" aria-label="POSÉRA branding">
          <div className="hero-center" aria-hidden="true">
            <div className="hero-logo" aria-label="POSÉRA – Beauty Retail POS & ERP">
              <span className="hero-dot" aria-hidden="true" />
              POSÉRA
            </div>

            <h2 className="hero-title">
              Welcome back! <span className="hero-title-accent"></span>
            </h2>
            <p className="hero-subtitle">
              Intelligent POS &amp; ERP for modern beauty retail.
            </p>

            <div className="hero-badges">
              <span className="hero-badge">Effortless checkouts</span>
              <span className="hero-badge">Inventory in control</span>
              <span className="hero-badge">Rewards &amp; loyalty</span>
            </div>
          </div>


        </aside>

        <main className="login-panel" aria-label="Login form">
          <header className="panel-header">
            <h1 className="panel-title">Login</h1>
            <p className="panel-subtitle">Access your beauty retail control center</p>
          </header>

          <form className="panel-form" onSubmit={onSubmit} noValidate autoComplete="off">
            <label className="field">
              <span className="field-label">Email</span>
              <input
                className={`field-input ${
                  showEmailError ? 'invalid' : emailTouched && emailIsValid ? 'valid' : ''
                }`}
                type="email"
                autoComplete="nope"
                name="posera-email-field"
                inputMode="email"
                placeholder="e.g. cashier01@store.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setMessage('')
                  setMessageKind('')
                }}
                onBlur={() => setEmailTouched(true)}
                disabled={hardLocked}
                aria-invalid={showEmailError ? 'true' : undefined}
                aria-describedby={showEmailError ? 'email-error' : undefined}
              />
              {showEmailError ? (
                <div className="field-error" id="email-error">
                  {emailError}
                </div>
              ) : null}
            </label>

            <label className="field">
              <span className="field-label">Password</span>
              <div className={`input-with-icon ${hasPassword ? 'has-icon' : ''}`}>
                <input
                  className={`field-input ${
                    showPasswordError ? 'invalid' : passwordTouched && passwordIsValid ? 'valid' : ''
                  }`}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  name="posera-password-field"
                  minLength={12}
                  placeholder="e.g. YourSecurePass123!"
                  value={password}
                  onChange={(e) => {
                    const next = e.target.value
                    setPassword(next)
                    if (next.length === 0) setShowPassword(false)
                    setMessage('')
                    setMessageKind('')
                  }}
                  onBlur={() => setPasswordTouched(true)}
                  disabled={hardLocked}
                  aria-invalid={showPasswordError ? 'true' : undefined}
                  aria-describedby={showPasswordError ? 'password-error' : undefined}
                />
                {hasPassword ? (
                  <button
                    className="icon-btn"
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                    >
                      <path
                        d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                      <path
                        d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </button>
                ) : null}
              </div>
              {showPasswordError ? (
                <div className="field-error" id="password-error">
                  {passwordError}
                </div>
              ) : null}
            </label>



            <div className="row-between">
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember Me</span>
              </label>
              <a className="text-link" href="#" onClick={onForgotPassword}>
                Forgot Password?
              </a>
            </div>

            <div className="message-slot">
              {lockoutSeconds > 0 ? (
                <div className="message danger" role="alert" aria-live="polite">
                  Too many failed attempts. Try again in {Math.floor(lockoutSeconds / 60)}:{String(lockoutSeconds % 60).padStart(2, '0')}
                </div>
              ) : captchaInitError ? (
                <div className="message danger" role="alert" aria-live="polite">
                  {captchaInitError}
                </div>
              ) : message ? (
                <div
                  className={`message ${messageKind}`}
                  role={messageKind === 'danger' ? 'alert' : 'status'}
                  aria-live="polite"
                >
                  {message}
                </div>
              ) : null}
            </div>

            <button
              className="btn-primary"
              type={hardLocked ? 'button' : 'submit'}
              onClick={hardLocked ? onUnlockAction : undefined}
              disabled={hardLocked ? false : (!canSubmit || isSubmitting)}
              aria-busy={isSubmitting ? 'true' : undefined}
            >
              {isSubmitting && !hardLocked && <span className="btn-spinner" aria-hidden="true" />}
              <span className="btn-label">
                {hardLocked
                  ? 'Unlock Account'
                  : (isSubmitting ? 'Signing you in…' : lockoutSeconds > 0 ? 'Locked' : 'Sign In')}
              </span>
            </button>

            <p className="trust-row">
              <span className="trust-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M10 2.5a3.25 3.25 0 0 0-3.25 3.25V8H5.5A1.5 1.5 0 0 0 4 9.5v5A1.5 1.5 0 0 0 5.5 16h9a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 14.5 8H13.25V5.75A3.25 3.25 0 0 0 10 2.5Zm-1.75 3.25A1.75 1.75 0 0 1 10 4a1.75 1.75 0 0 1 1.75 1.75V8h-3.5V5.75Z"
                    fill="currentColor"
                  />
                </svg>
              </span>
              <span className="trust-text">Secure login • Your data is encrypted</span>
            </p>

            <div className="divider">
              <span>Or sign in with</span>
            </div>

            <div className="social-grid">
              <button
                type="button"
                className="btn-social"
                onClick={onGoogleLogin}
                disabled={!canUseGoogleLogin}
                aria-disabled={!canUseGoogleLogin ? 'true' : undefined}
              >
                <span className="social-icon" aria-hidden="true">
                  <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
                    <path
                      fill="#FFC107"
                      d="M43.6 20.5H42V20H24v8h11.3C33.7 32.6 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.1-.1-2.2-.4-3.5Z"
                    />
                    <path
                      fill="#FF3D00"
                      d="M6.3 14.7 12.9 19.5C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6 29.6 4 24 4 16.3 4 9.6 8.3 6.3 14.7Z"
                    />
                    <path
                      fill="#4CAF50"
                      d="M24 44c5.2 0 10.1-2 13.7-5.2l-6.3-5.3C29.5 35.4 26.9 36 24 36c-5.3 0-9.7-3.4-11.3-8.1l-6.5 5C9.4 39.6 16.1 44 24 44Z"
                    />
                    <path
                      fill="#1976D2"
                      d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.4 4.2-4.4 5.5l6.3 5.3C39 36.6 44 32 44 24c0-1.1-.1-2.2-.4-3.5Z"
                    />
                  </svg>
                </span>
                Continue with Google
              </button>
            </div>

            <p className="register-row">
              Don&apos;t have any account?{' '}
              <a className="text-link" href="#" onClick={onRegister}>
                Sign Up
              </a>
            </p>
          </form>
        </main>
      </div>

      {/* Unlock Account Modal */}
      {showUnlockModal && (
        <div className="modal-overlay" onClick={onCloseUnlockModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Unlock Account</h2>
              <button className="modal-close" onClick={onCloseUnlockModal} aria-label="Close modal">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="modal-body">
              {!unlockCodeSent ? (
                <>
                  <p className="modal-description">
                    Your account has been locked due to multiple failed login attempts. 
                    Enter your email address to receive a verification code.
                  </p>
                  
                  <label className="field">
                    <span className="field-label">Email Address</span>
                    <input
                      className="field-input"
                      type="email"
                      inputMode="email"
                      placeholder="e.g. user@example.com"
                      value={unlockEmail}
                      onChange={(e) => setUnlockEmail(e.target.value)}
                      autoFocus
                    />
                  </label>

                  {message && (
                    <div className={`message ${messageKind}`} role="alert">
                      {message}
                    </div>
                  )}

                  <button
                    className="btn-primary"
                    type="button"
                    onClick={onSendUnlockCode}
                    disabled={isModalSubmitting}
                  >
                    {isModalSubmitting && <span className="btn-spinner" aria-hidden="true" />}
                    <span className="btn-label">
                      {isModalSubmitting ? 'Sending...' : 'Send Verification Code'}
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <p className="modal-description">
                    A 6-digit verification code has been sent to <strong>{unlockEmail}</strong>. 
                    Please check your email and enter the code below.
                  </p>
                  
                  <label className="field">
                    <span className="field-label">Verification Code</span>
                    <input
                      className="field-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Enter 6-digit code"
                      value={unlockCode}
                      onChange={(e) => setUnlockCode(e.target.value.replace(/\D/g, ''))}
                      autoFocus
                      style={{ fontSize: '24px', letterSpacing: '8px', textAlign: 'center' }}
                    />
                  </label>

                  {message && (
                    <div className={`message ${messageKind}`} role="alert">
                      {message}
                    </div>
                  )}

                  <button
                    className="btn-primary"
                    type="button"
                    onClick={onVerifyUnlockCode}
                    disabled={isModalSubmitting || unlockCode.length !== 6}
                  >
                    {isModalSubmitting && <span className="btn-spinner" aria-hidden="true" />}
                    <span className="btn-label">
                      {isModalSubmitting ? 'Verifying...' : 'Verify Code'}
                    </span>
                  </button>

                  <button
                    className="btn-secondary"
                    type="button"
                    onClick={() => {
                      setUnlockCodeSent(false)
                      setUnlockCode('')
                      setMessage('')
                      setMessageKind('')
                    }}
                    disabled={isModalSubmitting}
                    style={{ marginTop: '10px' }}
                  >
                    Resend Code
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
