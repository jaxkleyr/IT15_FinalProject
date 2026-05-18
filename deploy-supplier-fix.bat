@echo off
echo ============================================
echo  SUPPLIER 500 ERROR FIX - DEPLOYMENT
echo ============================================
echo.
echo This script will deploy the fix for the supplier
echo creation 500 error.
echo.
echo Fix Applied:
echo   - Address field now defaults to "N/A" if empty
echo   - Added better error handling and logging
echo.
echo Press any key to continue or Ctrl+C to cancel...
pause >nul

echo.
echo [1/2] Building backend...
cd IT15_Backend\IT15_Backend
dotnet publish -c Release -o publish
if errorlevel 1 (
    echo ERROR: Backend build failed!
    pause
    exit /b 1
)

echo.
echo [2/2] Backend build complete!
echo.
echo ============================================
echo  DEPLOYMENT INSTRUCTIONS
echo ============================================
echo.
echo BACKEND (IT15_Backend):
echo   1. Go to runasp.net dashboard
echo   2. Stop your application
echo   3. Upload contents of IT15_Backend\IT15_Backend\publish folder
echo   4. Start your application
echo.
echo TESTING:
echo   1. Log in as Owner/Admin
echo   2. Go to Supplier Management
echo   3. Click "Add Supplier"
echo   4. Test Case 1: Create supplier WITH address
echo      - Should work normally
echo   5. Test Case 2: Create supplier WITHOUT address
echo      - Should save with Address = "N/A"
echo   6. Verify no 500 errors occur
echo.
echo Sample Test Data (from BEAUTY_RETAIL_SAMPLE_DATA.md):
echo   Supplier Name: Beauty Essentials Corp.
echo   Contact Person: Maria Santos
echo   Email: maria.santos@beautyessentials.ph
echo   Phone: 09171234567
echo   Address: Unit 301, BGC Corporate Center, BGC, Taguig
echo.
echo ============================================
echo  DEPLOYMENT READY
echo ============================================
echo.
echo The publish folder is ready at:
echo   IT15_Backend\IT15_Backend\publish
echo.
echo Upload this folder to runasp.net and restart your app.
echo.
pause
