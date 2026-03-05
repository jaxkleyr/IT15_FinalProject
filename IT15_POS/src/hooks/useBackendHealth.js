/**
 * Shared hook for backend connectivity (same backend for all roles).
 * Uses GET /api/health via poseraApiService.
 */
import { useState, useCallback, useEffect } from 'react'
import { checkBackendHealth } from '../services/apiConfig'

export function useBackendHealth() {
  const [serverUnavailable, setServerUnavailable] = useState(false)

  const retryHealth = useCallback(async () => {
    const ok = await checkBackendHealth()
    setServerUnavailable(!ok)
    return ok
  }, [])

  useEffect(() => {
    let isMounted = true
    checkBackendHealth().then((ok) => {
      if (isMounted) setServerUnavailable(!ok)
    })
    return () => { isMounted = false }
  }, [])

  return { serverUnavailable, retryHealth }
}
