@echo off
echo ========================================
echo DEPLOY FRONTEND WITH GOOGLE FIX
echo ========================================
echo.
echo This will rebuild the frontend with the correct Google Client ID
echo.
pause

cd IT15_POS

echo.
echo [1/2] Building frontend with correct Google Client ID...
call npm run build
if errorlevel 1 (
    echo ERROR: Build failed
    pause
    exit /b 1
)

echo.
echo ========================================
echo SUCCESS! Frontend Built
echo ========================================
echo.
echo Next Steps:
echo 1. Upload the 'dist' folder to posera.runasp.net
echo 2. Go to runasp.net control panel
echo 3. Navigate to your frontend application (posera.runasp.net)
echo 4. Upload ALL files from: IT15_POS\dist\
echo 5. Clear browser cache (Ctrl + Shift + Delete)
echo 6. Test at: https://posera.runasp.net
echo.
echo The correct Google Client ID is now in the build:
echo 423810620363-rr1l5gpm84e2h619lmq92a6nnmekr9.apps.googleusercontent.com
echo.
echo Location: C:\IT15_FinalProject\IT15_POS\dist\
echo.
pause
