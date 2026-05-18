@echo off
echo ========================================
echo REDEPLOY Backend with Production Config
echo ========================================
echo.

cd c:\IT15_FinalProject\IT15_Backend\IT15_Backend

echo [1/3] Cleaning previous build...
dotnet clean -c Release
echo.

echo [2/3] Building with Production configuration...
dotnet build -c Release
if %errorlevel% neq 0 (
    echo.
    echo ❌ BUILD FAILED!
    echo Check the errors above.
    pause
    exit /b 1
)
echo.

echo [3/3] Publishing to deployment folder...
dotnet publish -c Release -o c:\temp\backend-deploy
if %errorlevel% neq 0 (
    echo.
    echo ❌ PUBLISH FAILED!
    echo Check the errors above.
    pause
    exit /b 1
)

echo.
echo ========================================
echo ✅ BUILD SUCCESSFUL!
echo ========================================
echo.
echo Deployment files are ready in:
echo c:\temp\backend-deploy\
echo.
echo ⚠️ IMPORTANT: appsettings.Production.json is included
echo Make sure you updated the connection string!
echo.
echo ========================================
echo NEXT STEPS:
echo ========================================
echo.
echo 1. Verify connection string in appsettings.Production.json
echo 2. Upload all files via FTP to posera-backend.runasp.net
echo 3. Restart site in RunASP.net control panel
echo 4. Test: https://posera-backend.runasp.net/
echo.
echo ========================================
echo.

explorer c:\temp\backend-deploy

pause
