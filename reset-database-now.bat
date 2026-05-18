@echo off
echo ========================================
echo DATABASE RESET - KEEP SUPERADMIN ONLY
echo ========================================
echo.
echo ⚠️  WARNING: This will DELETE ALL DATA except superadmin!
echo.
echo What will be DELETED:
echo   - All companies
echo   - All users (except superadmin@posera.com)
echo   - All products, sales, inventory
echo   - All transactions, expenses, suppliers
echo   - All subscriptions and plans
echo   - ALL DATA except the superadmin account
echo.
echo What will be KEPT:
echo   ✅ Superadmin account (superadmin@posera.com)
echo.
echo This is IRREVERSIBLE! Make sure you have a backup if needed.
echo.
set /p confirm="Type YES to continue: "
if /i not "%confirm%"=="YES" (
    echo.
    echo Cancelled. No changes made.
    pause
    exit /b 0
)

echo.
echo ========================================
echo STEP 1: Enable Cleanup Flag
echo ========================================
echo.
echo I will now enable RunDataCleanupOnStartup in appsettings.json
echo.
pause

cd IT15_Backend\IT15_Backend

echo Creating backup of appsettings.json...
copy appsettings.json appsettings.json.backup

echo Enabling cleanup flag...
powershell -Command "(Get-Content appsettings.json) -replace '\"RunDataCleanupOnStartup\": false', '\"RunDataCleanupOnStartup\": true' | Set-Content appsettings.json"

echo.
echo ✅ Cleanup flag enabled
echo.
echo ========================================
echo STEP 2: Run Backend (This will wipe data)
echo ========================================
echo.
echo The backend will now start and DELETE ALL DATA except superadmin.
echo Watch the console output for confirmation.
echo.
echo Press Ctrl+C to stop the backend after you see "Application started"
echo.
pause

dotnet run

echo.
echo ========================================
echo STEP 3: Disable Cleanup Flag
echo ========================================
echo.
echo IMPORTANT: Disabling cleanup flag to prevent future auto-wipes
echo.
pause

powershell -Command "(Get-Content appsettings.json) -replace '\"RunDataCleanupOnStartup\": true', '\"RunDataCleanupOnStartup\": false' | Set-Content appsettings.json"

echo.
echo ✅ Cleanup flag disabled
echo.
echo ========================================
echo DATABASE RESET COMPLETE
echo ========================================
echo.
echo Your database now contains:
echo   ✅ Superadmin account only
echo   ❌ All other data deleted
echo.
echo Next steps:
echo   1. Login as superadmin@posera.com
echo   2. Create new companies
echo   3. Add new users
echo   4. Set up fresh data
echo.
echo Backup of original appsettings.json saved as:
echo   appsettings.json.backup
echo.
pause
