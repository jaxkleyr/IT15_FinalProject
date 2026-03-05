import { Navigate } from 'react-router-dom'
import { authService } from '../services/authService'

export function ManagerProtectedRoute({ children }) {
  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace />
  }
  if (!authService.isManager()) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
