/**
 * Auth API for frontend connection.
 * POST /api/auth/login validates against users table and returns user + role.
 * Frontend uses this with VITE_POSERA_API_URL=http://localhost:3001.
 */
import { Router } from 'express'
import { getDb } from '../db/database.js'

const router = Router()

function normalizeRole(raw) {
  const r = (raw || '').trim().toLowerCase()
  if (r === 'super admin' || r === 'super_admin' || r === 'superadmin') return 'superadmin'
  if (r === 'owner') return 'admin'
  return r || 'admin'
}

router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body || {}
    const e = (email || '').trim()
    const p = password || ''

    if (!e || !p) {
      return res.status(400).json({ message: 'Email and password are required.' })
    }

    const db = getDb()
    const user = db.prepare(
      'SELECT user_id, company_id, full_name, email, password_hash, role, is_active FROM users WHERE LOWER(TRIM(email)) = LOWER(?)'
    ).get(e)
    db.close()

    if (!user || user.is_active !== 1) {
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    // Dev: accept any non-empty password when DB has placeholder hash
    const hash = user.password_hash || ''
    const valid = hash === 'hash' ? p.length > 0 : hash === p
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    const role = normalizeRole(user.role)
    res.json({
      userId: user.user_id,
      email: user.email,
      fullName: user.full_name || user.email,
      role,
      companyId: user.company_id != null ? user.company_id : null,
    })
  } catch (err) {
    console.error('[Auth] login error:', err && err.message)
    res.status(500).json({ message: err?.message || 'Login failed.' })
  }
})

export default router
