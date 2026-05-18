@echo off
echo ============================================
echo  SEQUENTIAL NUMBERING FIX - DEPLOYMENT
echo ============================================
echo.
echo This script will deploy the sequential numbering fix
echo to all table displays across the system.
echo.
echo Files to be deployed:
echo   - SupplierManagement.jsx
echo   - EmployeeManagement.jsx
echo   - UserTableModule.jsx
echo   - OwnerReports.jsx
echo   - OwnerAuditLogs.jsx
echo   - PermissionApproval.jsx
echo.
echo Press any key to continue or Ctrl+C to cancel...
pause >nul

echo.
echo [1/3] Building frontend...
cd IT15_POS
call npm run build
if errorlevel 1 (
    echo ERROR: Frontend build failed!
    pause
    exit /b 1
)

echo.
echo [2/3] Frontend build complete!
echo.
echo [3/3] Deployment instructions:
echo.
echo FRONTEND (IT15_POS):
echo   1. Upload the 'dist' folder contents to your hosting
echo   2. Clear browser cache after deployment
echo   3. Test all tables with pagination
echo.
echo TESTING CHECKLIST:
echo   Owner Account:
echo     - Product Management (Categories, Brands)
echo     - Supplier Management
echo     - Employee Management (all tabs)
echo     - Reports (all sub-tabs)
echo     - Audit Logs
echo     - Permission Approval
echo.
echo   Superadmin Account:
echo     - User Management (all tabs)
echo.
echo ============================================
echo  DEPLOYMENT READY
echo ============================================
echo.
echo Next steps:
echo 1. Upload frontend dist folder to hosting
echo 2. Test pagination on all tables
echo 3. Verify sequential numbering (#1, #2, #3...)
echo.
pause
