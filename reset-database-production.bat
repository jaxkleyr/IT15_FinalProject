@echo off
echo ========================================
echo PRODUCTION DATABASE RESET
echo ========================================
echo.
echo ⚠️  WARNING: This will DELETE ALL DATA on runasp.net except superadmin!
echo.
echo What will be DELETED:
echo   - All companies
echo   - All users (except superadmin@posera.com)
echo   - All products, sales, inventory
echo   - All transactions, expenses, suppliers
echo   - ALL PRODUCTION DATA except superadmin
echo.
echo This is IRREVERSIBLE!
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
echo STEP 1: Enable Cleanup in Production Config
echo ========================================
echo.

cd IT15_Backend\IT15_Backend

echo Creating backup of appsettings.Production.json...
copy appsettings.Production.json appsettings.Production.json.backup

echo Enabling cleanup flag...
powershell -Command "(Get-Content appsettings.Production.json) -replace '\"RunDataCleanupOnStartup\": false', '\"RunDataCleanupOnStartup\": true' | Set-Content appsettings.Production.json"

echo.
echo ✅ Cleanup flag enabled in production config
echo.
echo ========================================
echo STEP 2: Build and Deploy
echo ========================================
echo.

cd ..\..

echo Cleaning previous builds...
cd IT15_Backend
dotnet clean --configuration Release

echo Building project...
dotnet build --configuration Release
if errorlevel 1 (
    echo ERROR: Build failed
    pause
    exit /b 1
)

echo Publishing...
dotnet publish IT15_Backend\IT15_Backend.csproj -c Release -o ..\publish-reset
if errorlevel 1 (
    echo ERROR: Publish failed
    pause
    exit /b 1
)

echo Creating deployment package...
cd ..\publish-reset
powershell -Command "Compress-Archive -Path * -DestinationPath ..\database-reset-deploy.zip -Force"

cd ..

echo.
echo ✅ Deployment package created: database-reset-deploy.zip
echo.
echo ========================================
echo STEP 3: Upload to runasp.net
echo ========================================
echo.
echo MANUAL STEPS REQUIRED:
echo.
echo 1. Go to https://runasp.net
echo 2. Login to your account
echo 3. Navigate to your backend application
echo 4. Click "Publish" or "Deploy"
echo 5. Upload: database-reset-deploy.zip
echo 6. Wait for deployment to complete (30-60 seconds)
echo 7. The database will be WIPED on first startup
echo.
pause

echo.
echo ========================================
echo STEP 4: Disable Cleanup Flag
echo ========================================
echo.
echo CRITICAL: After deployment completes, we need to disable the cleanup flag
echo to prevent future auto-wipes.
echo.
echo Press any key after you've uploaded and the app has restarted...
pause

cd IT15_Backend\IT15_Backend

echo Disabling cleanup flag...
powershell -Command "(Get-Content appsettings.Production.json) -replace '\"RunDataCleanupOnStartup\": true', '\"RunDataCleanupOnStartup\": false' | Set-Content appsettings.Production.json"

echo.
echo ✅ Cleanup flag disabled
echo.
echo ========================================
echo STEP 5: Deploy Again (Disable Auto-Wipe)
echo ========================================
echo.
echo Now we need to deploy again to disable the auto-wipe feature.
echo.
pause

cd ..\..

echo Building again...
cd IT15_Backend
dotnet publish IT15_Backend\IT15_Backend.csproj -c Release -o ..\publish-final
cd ..\publish-final
powershell -Command "Compress-Archive -Path * -DestinationPath ..\database-reset-final.zip -Force"
cd ..

echo.
echo ✅ Final deployment package created: database-reset-final.zip
echo.
echo MANUAL STEPS:
echo 1. Go back to runasp.net
echo 2. Upload: database-reset-final.zip
echo 3. Wait for deployment to complete
echo.
pause

echo.
echo ========================================
echo DATABASE RESET COMPLETE
echo ========================================
echo.
echo Your PRODUCTION database now contains:
echo   ✅ Superadmin account only
echo   ❌ All other data deleted
echo.
echo Next steps:
echo   1. Login to https://posera.runasp.net
echo   2. Use: superadmin@posera.com
echo   3. Create new companies
echo   4. Add new users
echo   5. Set up fresh production data
echo.
echo Backups saved:
echo   - appsettings.Production.json.backup
echo.
pause
