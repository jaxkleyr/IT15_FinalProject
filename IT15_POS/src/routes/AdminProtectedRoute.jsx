import { Navigate } from 'react-router-dom'
import { authService } from '../services/authService'

export function AdminProtectedRoute({ children }) {
  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace />
  }
  if (!authService.isAdmin()) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
