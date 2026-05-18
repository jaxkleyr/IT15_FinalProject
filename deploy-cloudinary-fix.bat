@echo off
echo ========================================
echo Deploying Cloudinary Configuration Fix
echo ========================================
echo.

cd IT15_Backend\IT15_Backend

echo [1/3] Cleaning previous builds...
dotnet clean
echo.

echo [2/3] Publishing application for production...
dotnet publish -c Release -o ./publish
echo.

echo [3/3] Deployment package ready!
echo.
echo ========================================
echo NEXT STEPS:
echo ========================================
echo 1. Upload the 'publish' folder to runasp.net
echo 2. Restart your application on runasp.net
echo 3. Test image upload at https://posera.runasp.net
echo.
echo The publish folder is located at:
echo %CD%\publish
echo.
echo ========================================
echo Cloudinary Configuration:
echo ========================================
echo Cloud Name: Root
echo API Key: 216963399733843
echo API Secret: H3u3oesxBJsCrLR-XkuflZC1RXc
echo ========================================
echo.
pause
