@echo off
echo ============================================
echo Google OAuth Client ID Fix - FRONTEND
echo ============================================
echo.
echo FIXED: Updated Client ID in .env files
echo.
echo Old: 423810620363-rr1l5gpm84e2h619lmq92a6nnmekr9
echo New: 423810620363-rr1tl5qpm84e2h619lmq92a6nnmekri9
echo.
echo ============================================
echo REBUILDING FRONTEND...
echo ============================================
echo.

cd IT15_POS

echo Cleaning old build...
if exist dist rmdir /s /q dist

echo Installing dependencies (if needed)...
call npm install

echo Building production frontend...
call npm run build

echo.
echo ============================================
echo BUILD COMPLETE!
echo ============================================
echo.
echo Next steps:
echo 1. Upload the 'IT15_POS\dist' folder to your frontend hosting
echo 2. Clear browser cache or use Incognito mode
echo 3. Test Google login at https://posera.runasp.net
echo.
echo The dist folder is ready at:
echo %CD%\dist
echo.
pause
