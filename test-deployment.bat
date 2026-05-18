@echo off
echo ========================================
echo DEPLOYMENT DIAGNOSTIC TEST
echo ========================================
echo.
echo This will test if your backend is deployed correctly
echo.
pause

echo.
echo [1/3] Testing Backend Health Check...
echo URL: https://posera-backend.runasp.net/api/health
echo.
curl -i https://posera-backend.runasp.net/api/health
echo.
echo.

echo [2/3] Testing Backend Rate Limit Status...
echo URL: https://posera-backend.runasp.net/api/auth/check-rate-limit-status
echo.
curl -i https://posera-backend.runasp.net/api/auth/check-rate-limit-status
echo.
echo.

echo [3/3] Testing Backend Root...
echo URL: https://posera-backend.runasp.net
echo.
curl -i https://posera-backend.runasp.net
echo.
echo.

echo ========================================
echo TEST COMPLETE
echo ========================================
echo.
echo If you see "200 OK" responses above, backend is working.
echo If you see "404 Not Found", backend is not deployed correctly.
echo If you see "CORS" errors, that's a different issue.
echo.
echo Next: Open DIAGNOSE_ISSUE_NOW.md for detailed diagnosis
echo.
pause
