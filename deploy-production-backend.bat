@echo off
echo ========================================
echo DEPLOY PRODUCTION BACKEND
echo ========================================
echo.
echo This will build and prepare the backend for production deployment
echo with SECURE CORS configuration.
echo.
pause

cd IT15_Backend\IT15_Backend

echo.
echo [1/3] Cleaning previous builds...
dotnet clean
if errorlevel 1 (
    echo ERROR: Clean failed
    pause
    exit /b 1
)

echo.
echo [2/3] Building in Release mode...
dotnet build --configuration Release
if errorlevel 1 (
    echo ERROR: Build failed
    pause
    exit /b 1
)

echo.
echo [3/3] Publishing...
dotnet publish --configuration Release --output .\bin\Release\publish
if errorlevel 1 (
    echo ERROR: Publish failed
    pause
    exit /b 1
)

echo.
echo ========================================
echo SUCCESS! Backend Ready for Deployment
echo ========================================
echo.
echo CORS Configuration: SECURE (Production-Ready)
echo - Allows: https://posera.runasp.net
echo - Allows: localhost (any port) for development
echo - Credentials: Enabled
echo - Security: Whitelist only
echo.
echo Published files location:
echo %CD%\bin\Release\publish\
echo.
echo ========================================
echo DEPLOYMENT STEPS
echo ========================================
echo.
echo 1. Go to runasp.net control panel
echo 2. Navigate to: posera-backend application
echo 3. Upload ALL files from: bin\Release\publish\
echo 4. Restart the backend application
echo 5. Clear browser cache (Ctrl + Shift + Delete)
echo 6. Test at: https://posera.runasp.net
echo.
echo ========================================
echo VERIFICATION
echo ========================================
echo.
echo After deployment, verify:
echo.
echo [ ] Backend health check works:
echo     https://posera-backend.runasp.net/api/health
echo.
echo [ ] Can login on deployed frontend:
echo     https://posera.runasp.net
echo.
echo [ ] Can login on local frontend:
echo     http://localhost:5173
echo.
echo [ ] No CORS errors in browser console
echo.
echo [ ] All account types can login:
echo     - Superadmin
echo     - Owner
echo     - Manager
echo     - Cashier
echo     - Accounting
echo.
pause
