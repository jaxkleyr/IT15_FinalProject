@echo off
echo ========================================
echo CLOUDINARY CONFIGURATION TEST
echo ========================================
echo.
echo This will test if Cloudinary is configured on your deployed backend
echo.
echo Testing: https://posera-backend.runasp.net/api/cloudinary/test-config
echo.
pause

curl -X GET "https://posera-backend.runasp.net/api/cloudinary/test-config" -H "Accept: application/json"

echo.
echo.
echo ========================================
echo RESULTS INTERPRETATION
echo ========================================
echo.
echo If you see:
echo   "cloudinaryConfigured": true
echo   "message": "Cloudinary is configured and ready!"
echo.
echo   ✅ SUCCESS - Cloudinary is configured correctly!
echo   → Try uploading an image now
echo.
echo If you see:
echo   "cloudinaryConfigured": false
echo   "message": "Cloudinary is NOT configured..."
echo.
echo   ❌ PROBLEM - Configuration not loaded
echo   → Set environment variables on runasp.net
echo   → See: FIX_CLOUDINARY_NOW.md
echo.
echo If you see an error or nothing:
echo   ❌ PROBLEM - Backend not responding or endpoint not deployed
echo   → Run: deploy-cloudinary-fix-now.bat
echo   → Upload the ZIP to runasp.net
echo.
pause
