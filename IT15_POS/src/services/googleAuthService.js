const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '423810620363-rr1l5gpm84e2h619lmq92a6nnmekr9.apps.googleusercontent.com'

let scriptPromise = null
let isInitialized = false
let pendingResolver = null
let pendingRejecter = null
let activeTokenPromise = null
let activeAccessTokenPromise = null

function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-google-identity="true"]')
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script.')), { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.dataset.googleIdentity = 'true'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Google Sign-In script.'))
    document.head.appendChild(script)
  })

  return scriptPromise
}

function clearPending() {
  pendingResolver = null
  pendingRejecter = null
}

function ensureInitialized() {
  if (isInitialized) return

  window.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (response) => {
      const resolve = pendingResolver
      const reject = pendingRejecter
      clearPending()

      const credential = response?.credential
      if (!credential) {
        if (reject) reject(new Error('Google did not return an ID token.'))
        return
      }

      if (resolve) resolve(credential)
    },
  })

  isInitialized = true
}

function mapPromptReasonToMessage(reason) {
  if (!reason) return 'Google Sign-In was canceled or unavailable. Please try again.'
  if (reason === 'unregistered_origin' || reason === 'invalid_client') {
    return 'Google Sign-In is blocked: this site origin is not authorized for the configured Google client ID.'
  }
  if (reason === 'browser_not_supported' || reason === 'secure_http_required') {
    return `Google Sign-In unavailable: ${reason}.`
  }
  if (reason === 'suppressed_by_user' || reason === 'tap_outside' || reason === 'issuing_failed') {
    return `Google Sign-In was dismissed: ${reason}.`
  }
  return `Google Sign-In unavailable: ${reason}.`
}

export const googleAuthService = {
  async getIdToken() {
    if (!GOOGLE_CLIENT_ID) {
      throw new Error('Google Sign-In is not configured (missing client ID).')
    }

    await loadGoogleIdentityScript()

    // Prevent multiple concurrent prompt/initialize cycles.
    if (activeTokenPromise) {
      return activeTokenPromise
    }

    ensureInitialized()

    activeTokenPromise = new Promise((resolve, reject) => {
      let settled = false

      const finalizeReject = (message) => {
        if (settled) return
        settled = true
        clearPending()
        reject(new Error(message))
      }

      const finalizeResolve = (token) => {
        if (settled) return
        settled = true
        clearPending()
        resolve(token)
      }

      const timer = window.setTimeout(() => {
        finalizeReject('Google Sign-In timed out. Please try again.')
      }, 30000)

      pendingResolver = (token) => {
        window.clearTimeout(timer)
        finalizeResolve(token)
      }

      pendingRejecter = (error) => {
        window.clearTimeout(timer)
        finalizeReject(error?.message || 'Google Sign-In failed.')
      }

      try {
        // Ensure only one prompt flow is active.
        window.google.accounts.id.cancel()
      } catch {
        // Ignore cancel errors and continue prompting.
      }

      window.google.accounts.id.prompt((notification) => {
        if (settled) return

        if (notification.isNotDisplayed() || notification.isSkippedMoment() || notification.isDismissedMoment()) {
          window.clearTimeout(timer)
          const reason =
            (typeof notification.getNotDisplayedReason === 'function' && notification.getNotDisplayedReason()) ||
            (typeof notification.getSkippedReason === 'function' && notification.getSkippedReason()) ||
            (typeof notification.getDismissedReason === 'function' && notification.getDismissedReason()) ||
            ''

          finalizeReject(mapPromptReasonToMessage(reason))
        }
      })
    })

    try {
      return await activeTokenPromise
    } finally {
      activeTokenPromise = null
    }
  },

  async getAccessTokenWithAccountSelection() {
    if (!GOOGLE_CLIENT_ID) {
      throw new Error('Google Sign-In is not configured (missing client ID).')
    }

    await loadGoogleIdentityScript()

    if (!window.google?.accounts?.oauth2?.initTokenClient) {
      throw new Error('Google OAuth client is unavailable. Please refresh and try again.')
    }

    if (activeAccessTokenPromise) {
      return activeAccessTokenPromise
    }

    activeAccessTokenPromise = new Promise((resolve, reject) => {
      let settled = false

      const finishResolve = (token) => {
        if (settled) return
        settled = true
        resolve(token)
      }

      const finishReject = (message) => {
        if (settled) return
        settled = true
        reject(new Error(message))
      }

      const timer = window.setTimeout(() => {
        finishReject('Google account selection timed out. Please try again.')
      }, 60000) // Increase to 60 seconds for slower networks

      try {
        // Initialize token client with callback in config
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: 'openid email profile',
          callback: (response) => {
            window.clearTimeout(timer)

            if (response?.error) {
              finishReject(`Google sign-in failed: ${response.error}`)
              return
            }

            const accessToken = response?.access_token
            if (!accessToken) {
              finishReject('Google did not return an access token.')
              return
            }

            finishResolve(accessToken)
          },
        })

        // Request access token (callback from config will be invoked)
        tokenClient.requestAccessToken({ prompt: 'consent' })
      } catch (err) {
        window.clearTimeout(timer)
        finishReject(err?.message || 'Unable to open Google account selection.')
      }
    })

    try {
      return await activeAccessTokenPromise
    } finally {
      activeAccessTokenPromise = null
    }
  },
}
