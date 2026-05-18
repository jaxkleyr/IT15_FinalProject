@echo off
echo ========================================
echo PHONE NUMBER VALIDATION FIX - DEPLOYMENT
echo ========================================
echo.
echo This will fix phone number inputs across all user types:
echo   - Only accept digits (0-9)
echo   - Limit to 11 characters
echo   - Validate Philippine format (09XXXXXXXXX)
echo   - Show real-time feedback
echo.
echo Locations fixed:
echo   1. Registration page (2 inputs)
echo   2. GCash payment - Owner
echo   3. GCash payment - Cashier
echo   4. Settings - Superadmin
echo   5. Settings - Owner
echo   6. Settings - Manager
echo   7. Settings - Cashier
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
powershell -Command "Compress-Archive -Path * -DestinationPath ..\..\phone-validation-fix.zip -Force"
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
echo Deployment package: phone-validation-fix.zip
echo.
echo FILES CHANGED:
echo   - phoneUtils.js (NEW utility file)
echo   - RegisterPage.jsx (2 phone inputs)
echo   - SubscriptionBilling.jsx (GCash)
echo   - POSModule.jsx (GCash)
echo   - OwnerSettings.jsx
echo   - ManagerSettingsModule.jsx
echo   - CashierSettingsModule.jsx
echo   - SettingsModule.jsx (Superadmin)
echo.
echo NEXT STEPS:
echo 1. Go to https://runasp.net
echo 2. Login to your account
echo 3. Navigate to your FRONTEND application
echo 4. Click "Publish" or "Deploy"
echo 5. Upload: phone-validation-fix.zip
echo 6. Wait for deployment to complete
echo.
echo TESTING:
echo After deployment, test:
echo   - Registration: Try entering letters (should be blocked)
echo   - GCash payment: Enter 11-digit number starting with 09
echo   - Settings: All user types should validate phone numbers
echo   - Mobile: Numeric keyboard should appear
echo.
pause
