import { Navigate } from 'react-router-dom'
import { authService } from '../services/authService'

export function CashierProtectedRoute({ children }) {
  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace />
  }
  if (!authService.isCashier()) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
