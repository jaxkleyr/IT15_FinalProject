@echo off
echo ============================================
echo Store Manager Permissions Fix - Deployment
echo ============================================
echo.
echo CHANGES MADE:
echo - ReportsController: 12 endpoints now allow Manager role
echo - SubscriptionsController: All endpoints now allow Manager role
echo.
echo FIXED ERRORS:
echo [X] 403 Forbidden on /api/reports/owner/stock-overview
echo [X] 403 Forbidden on /api/reports/owner/expiry
echo [X] 403 Forbidden on /api/subscriptions/current
echo [X] 403 Forbidden on /api/reports/owner/transaction-oversight
echo.
echo ============================================
echo DEPLOYMENT STEPS:
echo ============================================
echo.
echo 1. Build the project
echo    Command: dotnet build --configuration Release
echo.
echo 2. Test locally (optional)
echo    Command: dotnet run --project IT15_Backend\IT15_Backend
echo.
echo 3. Publish to RunASP
echo    - Open Visual Studio
echo    - Right-click IT15_Backend project
echo    - Select Publish
echo    - Choose site55593-WebDeploy profile
echo    - Click Publish button
echo.
echo 4. Test on production
echo    - Login as Store Manager
echo    - Go to Reports section
echo    - Verify all reports load without 403 errors
echo.
echo ============================================
echo FILES MODIFIED:
echo ============================================
echo - IT15_Backend\Controllers\ReportsController.cs
echo - IT15_Backend\Controllers\SubscriptionsController.cs
echo.
echo ============================================
echo QUICK BUILD COMMAND:
echo ============================================
echo.
set /p BUILD="Do you want to build now? (Y/N): "
if /i "%BUILD%"=="Y" (
    echo.
    echo Building project...
    cd IT15_Backend
    dotnet build --configuration Release
    cd ..
    echo.
    echo Build complete!
    echo.
    echo Next: Open Visual Studio and publish to RunASP
) else (
    echo.
    echo Skipped build. Remember to build before publishing!
)
echo.
pause
