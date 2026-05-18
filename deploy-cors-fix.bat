@echo off
echo ========================================
echo DEPLOY CORS FIX TO BACKEND
echo ========================================
echo.
echo This will deploy the backend with improved CORS configuration
echo Added: .AllowCredentials() for better cross-origin support
echo.
pause

cd IT15_Backend\IT15_Backend

echo.
echo [1/3] Cleaning previous builds...
if exist bin\Release rmdir /s /q bin\Release
if exist obj rmdir /s /q obj

echo.
echo [2/3] Building backend in Release mode...
dotnet build --configuration Release
if errorlevel 1 (
    echo ERROR: Build failed
    pause
    exit /b 1
)

echo.
echo [3/3] Publishing backend...
dotnet publish --configuration Release --output .\bin\Release\publish
if errorlevel 1 (
    echo ERROR: Publish failed
    pause
    exit /b 1
)

echo.
echo ========================================
echo SUCCESS! Backend Built and Published
echo ========================================
echo.
echo CORS Configuration Updated:
echo - Added .AllowCredentials() for authorization headers
echo - Frontend URL: https://posera.runasp.net
echo - Backend URL: https://posera-backend.runasp.net
echo.
echo Next Steps:
echo 1. Go to runasp.net control panel
echo 2. Navigate to posera-backend application
echo 3. Upload files from: IT15_Backend\IT15_Backend\bin\Release\publish\
echo 4. Restart the backend application
echo 5. Test at: https://posera.runasp.net
echo.
echo Published files location:
echo %CD%\bin\Release\publish\
echo.
pause
