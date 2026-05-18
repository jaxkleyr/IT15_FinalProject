@echo off
echo ========================================
echo DEPLOYING GOOGLE OAUTH FIX
echo ========================================
echo.
echo This will:
echo 1. Clean previous builds
echo 2. Rebuild with correct Google Client ID
echo 3. Publish to runasp.net
echo.
pause

cd IT15_Backend\IT15_Backend

echo.
echo [1/3] Cleaning previous builds...
dotnet clean --configuration Release
if errorlevel 1 (
    echo ERROR: Clean failed
    pause
    exit /b 1
)

echo.
echo [2/3] Building with correct Google OAuth Client ID...
dotnet build --configuration Release
if errorlevel 1 (
    echo ERROR: Build failed
    pause
    exit /b 1
)

echo.
echo [3/3] Publishing to runasp.net...
dotnet publish --configuration Release --output publish
if errorlevel 1 (
    echo ERROR: Publish failed
    pause
    exit /b 1
)

echo.
echo ========================================
echo SUCCESS! Google OAuth Fix Deployed
echo ========================================
echo.
echo Next Steps:
echo 1. Upload the 'publish' folder to runasp.net
echo 2. OR use FTP to sync the files
echo 3. Restart your application on runasp.net
echo 4. Test Google login at https://posera.runasp.net
echo.
echo The correct Client ID is now configured:
echo 423810620363-rr1l5gpm84e2h619lmq92a6nnmekr9.apps.googleusercontent.com
echo.
pause
