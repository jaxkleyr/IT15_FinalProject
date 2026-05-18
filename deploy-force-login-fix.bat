@echo off
echo ============================================
echo  FORCE LOGIN PAGE FIX - DEPLOYMENT
echo ============================================
echo.
echo This script will deploy the fix that forces
echo the app to always start at the login page.
echo.
echo Fix Applied:
echo   - Root path (/) now always redirects to /login
echo   - No more auto-login on app start
echo   - LoginPage handles authenticated users
echo.
echo Press any key to continue or Ctrl+C to cancel...
pause >nul

echo.
echo [1/2] Building frontend...
cd IT15_POS
call npm run build
if errorlevel 1 (
    echo ERROR: Frontend build failed!
    pause
    exit /b 1
)

echo.
echo [2/2] Frontend build complete!
echo.
echo ============================================
echo  DEPLOYMENT INSTRUCTIONS
echo ============================================
echo.
echo FRONTEND (IT15_POS):
echo   1. Upload the 'dist' folder contents to your hosting
echo   2. Clear browser cache after deployment
echo   3. Test by opening the app
echo.
echo TESTING CHECKLIST:
echo   [ ] Open app - should show login page
echo   [ ] Login as Owner - redirects to owner dashboard
echo   [ ] Refresh page - shows login page again
echo   [ ] Login as Superadmin - redirects to admin dashboard
echo   [ ] Login as Manager - redirects to manager dashboard
echo   [ ] Login as Cashier - redirects to cashier dashboard
echo   [ ] Login as Accounting - redirects to accounting dashboard
echo   [ ] Logout - returns to login page
echo   [ ] Try direct URL access - redirects to login if not authenticated
echo.
echo ============================================
echo  DEPLOYMENT READY
echo ============================================
echo.
echo The dist folder is ready at:
echo   IT15_POS\dist
echo.
echo Upload this folder to your hosting.
echo.
echo IMPORTANT: Clear browser cache after deployment!
echo   - Chrome: Ctrl+Shift+Delete
echo   - Firefox: Ctrl+Shift+Delete
echo   - Edge: Ctrl+Shift+Delete
echo.
pause
