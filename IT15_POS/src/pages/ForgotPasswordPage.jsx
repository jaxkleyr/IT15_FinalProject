import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { authService } from '../services/authService'
import { captchaService } from '../services/captchaService'
import './LoginPage.css'

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()

  const tokenFromQuery = (params.get('token') || '').trim()
  const emailFromQuery = (params.get('email') || '').trim()
  const isResetMode = location.pathname.toLowerCase() === '/reset-password'
  const hasResetParams = tokenFromQuery.length > 0 && emailFromQuery.length > 0

  const [email, setEmail] = useState(emailFromQuery)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState('')
  const [isValidatingLink, setIsValidatingLink] = useState(isResetMode)
  const [resetLinkError, setResetLinkError] = useState('')

  useEffect(() => {
    let disposed = false

    if (!isResetMode) {
      setIsValidatingLink(false)
      setResetLinkError('')
      return () => {
        disposed = true
      }
    }

    if (!hasResetParams) {
      setIsValidatingLink(false)
      setResetLinkError('Invalid or missing reset link. Please request a new email link.')
      return () => {
        disposed = true
      }
    }

    setIsValidatingLink(true)
    setResetLinkError('')

    authService
      .validateResetToken({ email: emailFromQuery, token: tokenFromQuery })
      .then(() => {
        if (disposed) return
        setEmail(emailFromQuery)
      })
      .catch((err) => {
        if (disposed) return
        setResetLinkError(err instanceof Error ? err.message : 'Invalid or expired reset link.')
      })
      .finally(() => {
        if (!disposed) setIsValidatingLink(false)
      })

    return () => {
      disposed = true
    }
  }, [isResetMode, hasResetParams, emailFromQuery, tokenFromQuery])



  const emailIsValid = useMemo(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()), [email])
  const passwordIsValid = useMemo(() => newPassword.length >= 12, [newPassword])

  async function onSendResetLink(e) {
    e.preventDefault()
    setMessage('')
    setMessageKind('')

    if (!emailIsValid) {
      setMessage('Enter a valid email address.')
      setMessageKind('danger')
      return
    }

    let captchaToken = ''
    if (captchaService.isEnabled()) {
      try {
        captchaToken = await captchaService.execute('forgot_password')
      } catch {
        // Captcha not available — continue without token
      }
    }

    setBusy(true)
    try {
      const result = await authService.requestPasswordReset({
        email: email.trim(),
        captchaToken,
      })
      setMessage(result?.message || 'Reset link sent. Please check your Gmail inbox.')
      setMessageKind('success')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to send reset link.')
      setMessageKind('danger')
    } finally {
      setBusy(false)
    }
  }

  async function onResetPassword(e) {
    e.preventDefault()
    setMessage('')
    setMessageKind('')

    if (isValidatingLink || resetLinkError) {
      setMessage(resetLinkError || 'Validating reset link. Please wait.')
      setMessageKind('danger')
      return
    }

    if (!emailIsValid) {
      setMessage('Enter a valid email address.')
      setMessageKind('danger')
      return
    }
    if (!passwordIsValid) {
      setMessage('New password must be at least 12 characters.')
      setMessageKind('danger')
      return
    }
    if (newPassword !== confirmPassword) {
      setMessage('Passwords do not match.')
      setMessageKind('danger')
      return
    }

    let captchaToken = ''
    if (captchaService.isEnabled()) {
      try {
        captchaToken = await captchaService.execute('reset_password')
      } catch {
        // Captcha not available — continue without token
      }
    }

    setBusy(true)
    try {
      const result = await authService.resetPassword({
        email: email.trim(),
        token: tokenFromQuery,
        newPassword,
        captchaToken,
      })
      setMessage(result?.message || 'Password reset successful. You can now log in.')
      setMessageKind('success')
      setTimeout(() => {
        navigate('/login', { replace: true })
      }, 1200)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to reset password.')
      setMessageKind('danger')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-shell" role="presentation">
        <main className="login-panel" aria-label="Password reset form">
          <header className="panel-header">
            <h1 className="panel-title">{isResetMode ? 'Reset Password' : 'Forgot Password'}</h1>
            <p className="panel-subtitle">
              {isResetMode
                ? 'Set your new password using the secure link from your email.'
                : 'Enter your email and we will send a reset link.'}
            </p>
          </header>

          {isResetMode && isValidatingLink ? (
            <p className="panel-subtitle" style={{ marginTop: '-4px' }}>
              Validating your reset link...
            </p>
          ) : null}

          {isResetMode && resetLinkError ? (
            <div className="message danger" role="alert" style={{ marginBottom: '10px' }}>
              {resetLinkError}
            </div>
          ) : null}

          <form className="panel-form" onSubmit={isResetMode ? onResetPassword : onSendResetLink} noValidate>
            <label className="field">
              <span className="field-label">Email</span>
              <input
                className="field-input"
                type="email"
                placeholder="e.g. cashier01@store.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                disabled={isResetMode}
                required
              />
            </label>

            {isResetMode ? (
              <>
                <label className="field">
                  <span className="field-label">New Password</span>
                  <input
                    className="field-input"
                    type="password"
                    minLength={12}
                    placeholder="At least 12 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </label>

                <label className="field">
                  <span className="field-label">Confirm New Password</span>
                  <input
                    className="field-input"
                    type="password"
                    minLength={12}
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </label>
              </>
            ) : null}



            <div className="message-slot">
              {message ? (
                <div className={`message ${messageKind}`} role={messageKind === 'danger' ? 'alert' : 'status'}>
                  {message}
                </div>
              ) : null}
            </div>

            <button className="btn-primary" type="submit" disabled={busy || (isResetMode && (isValidatingLink || Boolean(resetLinkError)))}>
              <span className="btn-label">
                {busy ? 'Please wait…' : isResetMode ? 'Reset Password' : 'Send Reset Link'}
              </span>
            </button>

            <p className="register-row">
              Back to{' '}
              <Link className="text-link" to="/login">
                Login
              </Link>
            </p>
          </form>
        </main>
      </div>
    </div>
  )
}
