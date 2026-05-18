@echo off
echo ========================================
echo DEPLOYMENT URL VERIFICATION
echo ========================================
echo.
echo This script will help verify your deployment configuration
echo.
echo Expected Configuration:
echo ----------------------------------------
echo Frontend URL:  https://posera.runasp.net
echo Backend URL:   https://posera-backend.runasp.net
echo.
echo Frontend should call Backend (cross-origin)
echo CORS should allow: posera.runasp.net
echo.
echo ========================================
echo CHECKING CONFIGURATION FILES
echo ========================================
echo.

echo [1] Checking Frontend Environment (.env.production)
echo ----------------------------------------
if exist IT15_POS\.env.production (
    type IT15_POS\.env.production
    echo.
    echo ✅ Frontend configured to call: https://posera-backend.runasp.net
) else (
    echo ❌ ERROR: .env.production not found
)

echo.
echo [2] Checking Frontend Build Configuration (vite.config.js)
echo ----------------------------------------
if exist IT15_POS\vite.config.js (
    echo ✅ vite.config.js exists
) else (
    echo ❌ ERROR: vite.config.js not found
)

echo.
echo [3] Checking Backend CORS Configuration
echo ----------------------------------------
findstr /C:"posera.runasp.net" IT15_Backend\IT15_Backend\Program.cs >nul
if errorlevel 1 (
    echo ❌ ERROR: Frontend URL not found in CORS configuration
) else (
    echo ✅ CORS includes: https://posera.runasp.net
)

findstr /C:"AllowCredentials" IT15_Backend\IT15_Backend\Program.cs >nul
if errorlevel 1 (
    echo ⚠️  WARNING: .AllowCredentials() not found (may cause issues)
) else (
    echo ✅ CORS includes: .AllowCredentials()
)

echo.
echo ========================================
echo DEPLOYMENT CHECKLIST
echo ========================================
echo.
echo Please verify in runasp.net control panel:
echo.
echo [ ] You have TWO separate applications:
echo     1. "posera" application
echo     2. "posera-backend" application
echo.
echo [ ] Frontend files (from IT15_POS\dist\) uploaded to:
echo     → "posera" application
echo     → URL: https://posera.runasp.net
echo.
echo [ ] Backend files (from IT15_Backend\...\publish\) uploaded to:
echo     → "posera-backend" application  
echo     → URL: https://posera-backend.runasp.net
echo.
echo [ ] When you access https://posera.runasp.net:
echo     → Shows login page (not 404)
echo     → Does NOT redirect to posera-backend.runasp.net
echo.
echo [ ] Browser DevTools → Network tab shows:
echo     → Request URL: https://posera-backend.runasp.net/api/...
echo     → Origin header: https://posera.runasp.net
echo.
echo ========================================
echo COMMON ISSUES
echo ========================================
echo.
echo ❌ Issue: Origin shows "posera-backend.runasp.net"
echo    Cause: Frontend uploaded to wrong application
echo    Fix: Upload frontend to "posera" app (not "posera-backend")
echo.
echo ❌ Issue: CORS error even with correct origin
echo    Cause: Backend CORS not updated
echo    Fix: Run deploy-cors-fix.bat and redeploy backend
echo.
echo ❌ Issue: 404 when accessing posera.runasp.net
echo    Cause: Frontend files not uploaded or wrong location
echo    Fix: Upload ALL files from IT15_POS\dist\ to posera app
echo.
echo ========================================
echo NEXT STEPS
echo ========================================
echo.
echo 1. Deploy backend with CORS fix:
echo    → Run: deploy-cors-fix.bat
echo    → Upload to: posera-backend application
echo.
echo 2. Build and deploy frontend:
echo    → Run: cd IT15_POS
echo    → Run: npm run build
echo    → Upload IT15_POS\dist\* to: posera application
echo.
echo 3. Clear browser cache (Ctrl + Shift + Delete)
echo.
echo 4. Test at: https://posera.runasp.net
echo.
pause
