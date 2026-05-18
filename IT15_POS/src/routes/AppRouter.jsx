import { Navigate, Route, Routes } from 'react-router-dom'
import { DashboardPage } from '../pages/DashboardPage'
import { LoginPage } from '../pages/LoginPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { RegisterPage } from '../pages/RegisterPage'
import { AdminApp } from '../pages/admin/AdminApp'
import { CashierApp } from '../pages/cashier/CashierApp'
import { ManagerApp } from '../pages/manager/ManagerApp'
import { OwnerApp } from '../pages/owner/OwnerApp'
import { AccountingApp } from '../pages/accounting/AccountingApp'
import { authService } from '../services/authService'
import { ProtectedRoute } from './ProtectedRoute'
import { AdminProtectedRoute } from './AdminProtectedRoute'
import { CashierProtectedRoute } from './CashierProtectedRoute'
import { ManagerProtectedRoute } from './ManagerProtectedRoute'
import { OwnerProtectedRoute } from './OwnerProtectedRoute'
import { AccountingProtectedRoute } from './AccountingProtectedRoute'

export function AppRouter() {
  // Check if this is a fresh app load (not a navigation within the app)
  const isInitialLoad = !window.sessionStorage.getItem('app_initialized')
  
  // Mark app as initialized for this browser session
  if (isInitialLoad) {
    window.sessionStorage.setItem('app_initialized', 'true')
    // Clear any stale auth data on fresh app load
    authService.logout()
  }

  return (
    <Routes>
      {/* Root: always redirect to login page */}
      <Route path="/" element={<Navigate to="/login" replace />} />

      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ForgotPasswordPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* /dashboard: redirect each role to their own dashboard so all roles stay connected to the right app */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            {authService.isAdmin() ? (
              <Navigate to="/admin/dashboard" replace />
            ) : authService.isOwner() ? (
              <Navigate to="/owner/dashboard" replace />
            ) : authService.isManager() ? (
              <Navigate to="/manager/dashboard" replace />
            ) : authService.isAccounting() ? (
              <Navigate to="/accounting/dashboard" replace />
            ) : authService.isCashier() ? (
              <Navigate to="/cashier/dashboard" replace />
            ) : (
              <DashboardPage />
            )}
          </ProtectedRoute>
        }
      />

      {/* /admin and /admin/ → redirect to dashboard; all admin UI under /admin/* */}
      <Route
        path="/admin"
        element={
          <AdminProtectedRoute>
            <Navigate to="/admin/dashboard" replace />
          </AdminProtectedRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <AdminProtectedRoute>
            <AdminApp />
          </AdminProtectedRoute>
        }
      />

      <Route
        path="/cashier"
        element={
          <CashierProtectedRoute>
            <Navigate to="/cashier/dashboard" replace />
          </CashierProtectedRoute>
        }
      />
      <Route
        path="/cashier/*"
        element={
          <CashierProtectedRoute>
            <CashierApp />
          </CashierProtectedRoute>
        }
      />

      <Route
        path="/manager"
        element={
          <ManagerProtectedRoute>
            <Navigate to="/manager/dashboard" replace />
          </ManagerProtectedRoute>
        }
      />
      <Route
        path="/manager/*"
        element={
          <ManagerProtectedRoute>
            <ManagerApp />
          </ManagerProtectedRoute>
        }
      />

      <Route
        path="/owner"
        element={
          <OwnerProtectedRoute>
            <Navigate to="/owner/dashboard" replace />
          </OwnerProtectedRoute>
        }
      />
      <Route
        path="/owner/*"
        element={
          <OwnerProtectedRoute>
            <OwnerApp />
          </OwnerProtectedRoute>
        }
      />

      <Route
        path="/accounting"
        element={
          <AccountingProtectedRoute>
            <Navigate to="/accounting/dashboard" replace />
          </AccountingProtectedRoute>
        }
      />
      <Route
        path="/accounting/*"
        element={
          <AccountingProtectedRoute>
            <AccountingApp />
          </AccountingProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

