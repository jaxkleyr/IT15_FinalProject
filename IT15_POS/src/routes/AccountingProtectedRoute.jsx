import { Navigate } from 'react-router-dom'
import { authService } from '../services/authService'

export function AccountingProtectedRoute({ children }) {
  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace />
  }
  if (!authService.isAccounting()) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
