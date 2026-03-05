/* ============================================================
 * FILE: validationService.js
 * PURPOSE: Central hub for input validation, sanitization, and
 *          form-rule helpers used across registration, login,
 *          and admin modules to guard against bad or unsafe data.
 * ============================================================ */

// ============================================================
// 1. XSS / HTML SANITIZATION
// ============================================================

// Dangerous HTML tags that should be stripped
const DANGEROUS_TAGS = /(<script[\s\S]*?>[\s\S]*?<\/script>|<iframe[\s\S]*?>[\s\S]*?<\/iframe>|<object[\s\S]*?>[\s\S]*?<\/object>|<embed[\s\S]*?>[\s\S]*?<\/embed>|<link[\s\S]*?>|<meta[\s\S]*?>|<style[\s\S]*?>[\s\S]*?<\/style>|<base[\s\S]*?>)/gi

// Dangerous attributes
const DANGEROUS_ATTRS = /(on\w+\s*=|javascript\s*:|data\s*:\s*text\/html|vbscript\s*:|expression\s*\()/gi

// Dangerous URL protocols
const DANGEROUS_PROTOCOLS = /^\s*(javascript|vbscript|data)\s*:/i

/**
 * Sanitize a string to prevent XSS attacks.
 * Removes dangerous HTML tags, attributes, and JavaScript.
 */
export function sanitizeHTML(input) {
  if (input === null || input === undefined) return ''
  let str = String(input)

  // Remove dangerous tags entirely
  str = str.replace(DANGEROUS_TAGS, '')

  // Remove dangerous attributes
  str = str.replace(DANGEROUS_ATTRS, '')

  // Encode remaining HTML entities
  str = str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')

  return str
}

/**
 * Sanitize text input (strips HTML entirely, trims whitespace).
 * Use for plain text inputs like names, descriptions, etc.
 */
export function sanitizeText(input) {
  if (input === null || input === undefined) return ''
  return String(input)
    .replace(/<[^>]*>/g, '')  // Strip all HTML tags
    .replace(/[<>'"]/g, '')    // Remove remaining angle brackets and quotes
    .trim()
}

/**
 * Sanitize and validate a URL.
 */
export function sanitizeURL(input) {
  if (!input) return ''
  const trimmed = String(input).trim()
  if (DANGEROUS_PROTOCOLS.test(trimmed)) return ''
  try {
    new URL(trimmed)
    return trimmed
  } catch {
    return ''
  }
}

/**
 * Sanitize a number input — strips non-numeric characters.
 */
export function sanitizeNumber(input) {
  if (input === null || input === undefined) return ''
  return String(input).replace(/[^0-9.-]/g, '')
}

/**
 * Deep sanitize an object — recursively sanitize all string values.
 */
export function sanitizeObject(obj) {
  if (typeof obj === 'string') return sanitizeText(obj)
  if (typeof obj !== 'object' || obj === null) return obj
  if (Array.isArray(obj)) return obj.map(sanitizeObject)

  const result = {}
  for (const [key, value] of Object.entries(obj)) {
    result[sanitizeText(key)] = sanitizeObject(value)
  }
  return result
}

// ============================================================
// 2. SQL INJECTION DETECTION
// ============================================================

const SQL_PATTERNS = [
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|EXEC|EXECUTE|UNION)\b)/i,
  /(--|;|\/\*|\*\/|'.*OR.*'|".*OR.*")/i,
  /(\bOR\b\s+\b\d+\s*=\s*\d+)/i,
  /(\bAND\b\s+\b\d+\s*=\s*\d+)/i,
  /(WAITFOR\s+DELAY|BENCHMARK\s*\(|SLEEP\s*\()/i,
]

/**
 * Check if input contains potential SQL injection patterns.
 */
export function detectSQLInjection(input) {
  if (!input) return false
  const str = String(input)
  return SQL_PATTERNS.some((pattern) => pattern.test(str))
}

// ============================================================
// 3. FIELD VALIDATORS
// ============================================================

/**
 * Validate email format.
 */
export function isValidEmail(email) {
  if (!email) return false
  const trimmed = String(email).trim()
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed)
}

/**
 * Validate phone number (Philippine format or international).
 */
export function isValidPhone(phone) {
  if (!phone) return false
  const cleaned = String(phone).replace(/[\s\-().]/g, '')
  // PH: 09XXXXXXXXX, +639XXXXXXXXX, or international +XXXXXXXXXXXX
  return /^(\+?63|0)?9\d{9}$/.test(cleaned) || /^\+?\d{10,15}$/.test(cleaned)
}

/**
 * Validate password strength.
 * Returns { valid, errors[] }
 */
export function validatePassword(password) {
  const errors = []
  if (!password || password.length < 12) errors.push('Password must be at least 12 characters.')
  if (!/[A-Z]/.test(password)) errors.push('Must include at least one uppercase letter.')
  if (!/[a-z]/.test(password)) errors.push('Must include at least one lowercase letter.')
  if (!/\d/.test(password)) errors.push('Must include at least one number.')
  if (!/[^A-Za-z0-9]/.test(password)) errors.push('Must include at least one special character.')
  if (/(.)\1{3,}/.test(password)) errors.push('Must not contain 4+ repeated characters.')
  if (/^(password|123456|qwerty)/i.test(password)) errors.push('Password is too common.')
  return { valid: errors.length === 0, errors }
}

/**
 * Validate currency amount.
 */
export function isValidCurrency(amount) {
  if (amount === null || amount === undefined || amount === '') return false
  const num = typeof amount === 'string' ? parseFloat(amount.replace(/,/g, '')) : Number(amount)
  return !isNaN(num) && isFinite(num) && num >= 0
}

/**
 * Validate string length.
 */
export function isValidLength(value, min = 0, max = Infinity) {
  if (value === null || value === undefined) return min === 0
  const len = String(value).trim().length
  return len >= min && len <= max
}

/**
 * Validate store code format (e.g., STR-0001).
 */
export function isValidStoreCode(code) {
  return /^STR-\d{4}$/.test(code)
}

/**
 * Validate date string (ISO or common format).
 */
export function isValidDate(dateStr) {
  if (!dateStr) return false
  const d = new Date(dateStr)
  return !isNaN(d.getTime())
}

/**
 * Validate numeric range.
 */
export function isInRange(value, min, max) {
  const num = Number(value)
  return !isNaN(num) && num >= min && num <= max
}

// ============================================================
// 4. FORM VALIDATION
// ============================================================

/**
 * Validate a form object against a rules map.
 * Returns { valid, errors: { fieldName: errorMessage } }
 *
 * Example:
 *   validateForm(
 *     { email: 'bad', name: '' },
 *     { email: [required(), email()], name: [required(), minLength(2)] }
 *   )
 */
export function validateForm(data, rules) {
  const errors = {}

  for (const [field, fieldRules] of Object.entries(rules)) {
    for (const rule of fieldRules) {
      const error = rule(data[field], data)
      if (error) {
        errors[field] = error
        break // Stop at first error per field
      }
    }
  }

  return { valid: Object.keys(errors).length === 0, errors }
}

// --- Rule factories ---
export const rules = {
  required(message = 'This field is required.') {
    return (value) => {
      if (value === null || value === undefined || String(value).trim() === '') return message
      return null
    }
  },

  email(message = 'Please enter a valid email address.') {
    return (value) => {
      if (!value) return null // Let required() handle empty
      if (!isValidEmail(value)) return message
      return null
    }
  },

  phone(message = 'Please enter a valid phone number.') {
    return (value) => {
      if (!value) return null
      if (!isValidPhone(value)) return message
      return null
    }
  },

  minLength(min, message) {
    return (value) => {
      if (!value) return null
      if (String(value).trim().length < min) return message || `Must be at least ${min} characters.`
      return null
    }
  },

  maxLength(max, message) {
    return (value) => {
      if (!value) return null
      if (String(value).trim().length > max) return message || `Must be no more than ${max} characters.`
      return null
    }
  },

  pattern(regex, message = 'Invalid format.') {
    return (value) => {
      if (!value) return null
      if (!regex.test(String(value))) return message
      return null
    }
  },

  currency(message = 'Please enter a valid amount.') {
    return (value) => {
      if (!value && value !== 0) return null
      if (!isValidCurrency(value)) return message
      return null
    }
  },

  passwordStrength() {
    return (value) => {
      if (!value) return null
      const result = validatePassword(value)
      return result.valid ? null : result.errors[0]
    }
  },

  match(fieldName, message) {
    return (value, formData) => {
      if (!value) return null
      if (value !== formData[fieldName]) return message || `Must match ${fieldName}.`
      return null
    }
  },

  noSQLInjection(message = 'Input contains suspicious characters.') {
    return (value) => {
      if (!value) return null
      if (detectSQLInjection(value)) return message
      return null
    }
  },

  noXSS(message = 'Input contains disallowed characters.') {
    return (value) => {
      if (!value) return null
      if (/<script|<iframe|javascript:|onerror|onload/i.test(String(value))) return message
      return null
    }
  },
}

// ============================================================
// 5. EXPORT SERVICE
// ============================================================

export const validationService = {
  // Sanitizers
  sanitizeHTML,
  sanitizeText,
  sanitizeURL,
  sanitizeNumber,
  sanitizeObject,

  // Detectors
  detectSQLInjection,

  // Validators
  isValidEmail,
  isValidPhone,
  validatePassword,
  isValidCurrency,
  isValidLength,
  isValidStoreCode,
  isValidDate,
  isInRange,

  // Form validation
  validateForm,
  rules,
}
