@echo off
echo ============================================
echo Publish Error Fix Script
echo ============================================
echo.
echo The error shows: site35593.siteasp.net
echo Your profile has: site55593.siteasp.net
echo.
echo SOLUTION:
echo 1. Close Visual Studio completely
echo 2. Delete this folder if it exists:
echo    %LOCALAPPDATA%\Microsoft\VisualStudio\
echo    (Look for ComponentModelCache folders)
echo.
echo 3. Restart Visual Studio
echo 4. Clean Solution (Build menu)
echo 5. Rebuild Solution
echo 6. Try publishing again with site55593-WebDeploy profile
echo.
echo OR - Download fresh publish profile from RunASP.net:
echo 1. Go to https://runasp.net/Account/Sites
echo 2. Click on your site (posera-backend)
echo 3. Download publish profile
echo 4. In VS: Right-click project - Publish - Import Profile
echo.
pause
