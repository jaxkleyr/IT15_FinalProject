@echo off
echo ========================================
echo FIX AUTO-LOGIN ISSUE - DEPLOYMENT
echo ========================================
echo.
echo This will fix the issue where the system automatically
echo logs in as superadmin instead of showing the login page.
echo.
echo Changes:
echo   - LoginPage: Redirect authenticated users to dashboard
echo   - AppRouter: Check authentication on /login route
echo.
pause

cd IT15_POS

echo.
echo [1/4] Installing dependencies...
call npm install
if errorlevel 1 (
    echo ERROR: npm install failed
    pause
    exit /b 1
)

echo.
echo [2/4] Building frontend...
call npm run build
if errorlevel 1 (
    echo ERROR: Build failed
    pause
    exit /b 1
)

echo.
echo [3/4] Creating deployment package...
cd dist
powershell -Command "Compress-Archive -Path * -DestinationPath ..\..\fix-auto-login-deploy.zip -Force"
if errorlevel 1 (
    echo ERROR: Zip creation failed
    pause
    exit /b 1
)

cd ..\..

echo.
echo [4/4] Deployment package created!
echo.
echo ========================================
echo BUILD SUCCESSFUL!
echo ========================================
echo.
echo Deployment package: fix-auto-login-deploy.zip
echo.
echo NEXT STEPS:
echo 1. Go to https://runasp.net
echo 2. Login to your account
echo 3. Navigate to your FRONTEND application
echo 4. Click "Publish" or "Deploy"
echo 5. Upload: fix-auto-login-deploy.zip
echo 6. Wait for deployment to complete
echo.
echo IMPORTANT: After deployment, clear your browser storage!
echo   - Press F12
echo   - Go to Application tab
echo   - Click "Clear site data"
echo   - Refresh the page
echo.
echo Then test:
echo   - Visit your site
echo   - Should show login page (not auto-login)
echo   - Login should work normally
echo.
pause
