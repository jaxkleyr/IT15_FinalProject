@echo off
echo ========================================
echo   BACKEND HEALTH CHECK
echo ========================================
echo.

set BACKEND_URL=https://posera-backend.runasp.net

echo Testing backend connectivity...
echo.

echo [1/3] Testing Swagger UI...
curl -s -o nul -w "Status: %%{http_code}\n" %BACKEND_URL%/swagger/index.html
if %ERRORLEVEL% EQU 0 (
    echo [OK] Swagger UI is accessible
) else (
    echo [ERROR] Cannot reach Swagger UI
)
echo.

echo [2/3] Testing Rate Limit Status Endpoint...
curl -s %BACKEND_URL%/api/auth/check-rate-limit-status
echo.
echo.

echo [3/3] Testing Login Endpoint (will fail but shows if endpoint is reachable)...
curl -s -X POST %BACKEND_URL%/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"test@test.com\",\"password\":\"test\"}"
echo.
echo.

echo ========================================
echo   HEALTH CHECK COMPLETE
echo ========================================
echo.
echo If you see JSON responses above, backend is running.
echo If you see HTML or errors, backend might be down.
echo.
pause
