@echo off
echo ========================================
echo IT15 Backend Deployment Builder
echo ========================================
echo.

cd c:\IT15_FinalProject\IT15_Backend\IT15_Backend

echo [1/3] Cleaning previous build...
dotnet clean -c Release
echo.

echo [2/3] Building project...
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
echo ========================================
echo NEXT STEPS:
echo ========================================
echo.
echo Option 1: FTP Upload (RECOMMENDED)
echo   1. Open FileZilla or WinSCP
echo   2. Connect to RunASP.net FTP
echo   3. Upload all files from: c:\temp\backend-deploy\
echo   4. Upload to: /site/wwwroot or /wwwroot
echo   5. Restart site in RunASP.net control panel
echo.
echo Option 2: ZIP and Upload
echo   1. Go to: c:\temp\backend-deploy\
echo   2. Select all files
echo   3. Right-click - Send to - Compressed folder
echo   4. Upload ZIP to RunASP.net File Manager
echo   5. Extract on server
echo.
echo ========================================
echo.

explorer c:\temp\backend-deploy

pause
