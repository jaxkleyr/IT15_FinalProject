/**
 * Phone number utility functions for Philippine mobile numbers
 * Format: 09XXXXXXXXX (11 digits starting with 09)
 */

/**
 * Format phone number input to only allow digits and limit to 11 characters
 * @param {string} value - The input value
 * @returns {string} - Filtered value with only digits, max 11 characters
 */
export function formatPhoneInput(value) {
  // Remove all non-digit characters
  const digitsOnly = value.replace(/\D/g, '')
  
  // Limit to 11 digits
  return digitsOnly.slice(0, 11)
}

/**
 * Validate Philippine mobile number format
 * @param {string} phone - The phone number to validate
 * @returns {boolean} - True if valid format (09XXXXXXXXX)
 */
export function isValidPhilippinePhone(phone) {
  // Must be exactly 11 digits starting with 09
  const phoneRegex = /^09\d{9}$/
  return phoneRegex.test(phone)
}

/**
 * Get phone validation error message
 * @param {string} phone - The phone number to validate
 * @param {boolean} required - Whether the field is required
 * @returns {string} - Error message or empty string if valid
 */
export function getPhoneError(phone, required = false) {
  const trimmed = phone.trim()
  
  if (!trimmed) {
    return required ? 'Phone number is required.' : ''
  }
  
  if (trimmed.length < 11) {
    return 'Phone number must be 11 digits.'
  }
  
  if (!trimmed.startsWith('09')) {
    return 'Phone number must start with 09.'
  }
  
  if (!isValidPhilippinePhone(trimmed)) {
    return 'Invalid phone number format. Use 09XXXXXXXXX.'
  }
  
  return ''
}

/**
 * Format phone number for display (e.g., 09171234567 -> 0917 123 4567)
 * @param {string} phone - The phone number to format
 * @returns {string} - Formatted phone number
 */
export function formatPhoneDisplay(phone) {
  if (!phone || phone.length !== 11) return phone
  
  return `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`
}
