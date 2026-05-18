const RECAPTCHA_SITE_KEY =
  globalThis.__POSERA_RECAPTCHA_SITE_KEY__ ||
  import.meta.env.VITE_RECAPTCHA_SITE_KEY ||
  ''

let scriptLoadPromise = null

/**
 * Load the reCAPTCHA v3 script with the site key baked into the URL.
 * v3 uses `render=<siteKey>` (not `render=explicit`).
 */
function loadRecaptchaScript() {
  if (!RECAPTCHA_SITE_KEY) return Promise.resolve(null)
  if (window.grecaptcha && typeof window.grecaptcha.execute === 'function') {
    return Promise.resolve(window.grecaptcha)
  }
  if (scriptLoadPromise) return scriptLoadPromise

  scriptLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-recaptcha="true"]')
    if (existing) {
      if (window.grecaptcha && typeof window.grecaptcha.execute === 'function') {
        resolve(window.grecaptcha)
        return
      }
      existing.addEventListener('load', () => resolve(window.grecaptcha), { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load captcha script.')), { once: true })
      return
    }

    const script = document.createElement('script')
    // v3 uses render=<siteKey> so it auto-initializes invisibly
    script.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`
    script.async = true
    script.defer = true
    script.dataset.recaptcha = 'true'
    script.onload = () => resolve(window.grecaptcha)
    script.onerror = () => reject(new Error('Failed to load captcha script.'))
    document.head.appendChild(script)
  })

  return scriptLoadPromise
}

export const captchaService = {
  getRuntimeInfo() {
    return {
      enabled: Boolean(RECAPTCHA_SITE_KEY),
      keyLength: RECAPTCHA_SITE_KEY ? String(RECAPTCHA_SITE_KEY).length : 0,
    }
  },

  /**
   * Preload reCAPTCHA on page load so the v3 badge can appear immediately.
   */
  async preload() {
    if (!RECAPTCHA_SITE_KEY) return false
    await loadRecaptchaScript()
    if (!window.grecaptcha || typeof window.grecaptcha.ready !== 'function') {
      throw new Error('Captcha script loaded but is not ready.')
    }
    await new Promise((resolve) => {
      window.grecaptcha.ready(resolve)
    })
    return true
  },

  /**
   * Execute reCAPTCHA v3 invisibly and return a token.
   * This is the ONLY method pages need to call — no widget, no checkbox.
   * Call this right before form submission.
   *
   * @param {string} action - descriptive action name (e.g. 'login', 'forgot_password')
   * @returns {Promise<string>} reCAPTCHA token (or empty string if disabled)
   */
  async execute(action = 'submit') {
    if (!RECAPTCHA_SITE_KEY) return ''

    await loadRecaptchaScript()

    if (!window.grecaptcha || typeof window.grecaptcha.execute !== 'function') {
      throw new Error('Captcha is not available right now. Please refresh and try again.')
    }

    await new Promise((resolve) => {
      window.grecaptcha.ready(resolve)
    })

    return window.grecaptcha.execute(RECAPTCHA_SITE_KEY, { action })
  },

  /**
   * Whether reCAPTCHA is configured (site key present).
   */
  isEnabled() {
    return Boolean(RECAPTCHA_SITE_KEY)
  },
}
