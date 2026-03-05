/* ============================================================
 * FILE: cloudinaryService.js
 * PURPOSE: Helper for uploading images to the backend Cloudinary
 *          controller and returning the hosted URL/publicId.
 *          Used by profile/store logo modals across all roles.
 * ============================================================ */

import { poseraApiService } from './poseraApiService'
import { authService } from './authService'

/**
 * Upload an image file to the backend Cloudinary endpoint.
 * Returns { url, publicId } from the API.
 */
export async function uploadImageToCloudinary(file) {
  if (!file) throw new Error('No file selected.')

  const baseUrl = poseraApiService.getBaseUrl().replace(/\/$/, '')
  const url = `${baseUrl}/api/cloudinary/upload`
  const formData = new FormData()
  formData.append('file', file)

  const headers = {}
  try {
    const token = authService.getAccessToken()
    if (token) headers['Authorization'] = `Bearer ${token}`
    const companyId = authService.getCompanyId()
    if (companyId != null && Number.isFinite(companyId)) headers['X-Company-Id'] = String(companyId)
    const userId = authService.getUserId()
    if (userId != null && Number.isFinite(userId)) headers['X-User-Id'] = String(userId)
  } catch {
    // best-effort only
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  })

  let data = null
  try {
    data = await response.json()
  } catch {
    // ignore parse error; handled below
  }

  if (!response.ok) {
    const msg = data?.message || data?.error || `Image upload failed (${response.status}).`
    throw new Error(msg)
  }

  if (!data || !data.url) {
    throw new Error('Image upload failed. Response did not contain a URL.')
  }

  return { url: data.url, publicId: data.publicId }
}

