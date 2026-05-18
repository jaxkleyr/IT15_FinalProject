@echo off
echo ========================================
echo   VERIFY PUBLISH FOLDER IS READY
echo ========================================
echo.

set PUBLISH_DIR=IT15_Backend\IT15_Backend\publish

echo Checking if publish folder exists...
if not exist "%PUBLISH_DIR%" (
    echo [ERROR] Publish folder not found!
    echo Expected location: %PUBLISH_DIR%
    echo.
    pause
    exit /b 1
)
echo [OK] Publish folder exists
echo.

echo Checking critical files...
set ALL_OK=1

if exist "%PUBLISH_DIR%\IT15_Backend.dll" (
    echo [OK] IT15_Backend.dll found
) else (
    echo [ERROR] IT15_Backend.dll NOT found
    set ALL_OK=0
)

if exist "%PUBLISH_DIR%\IT15_Backend.exe" (
    echo [OK] IT15_Backend.exe found
) else (
    echo [ERROR] IT15_Backend.exe NOT found
    set ALL_OK=0
)

if exist "%PUBLISH_DIR%\appsettings.json" (
    echo [OK] appsettings.json found
) else (
    echo [ERROR] appsettings.json NOT found
    set ALL_OK=0
)

if exist "%PUBLISH_DIR%\appsettings.Production.json" (
    echo [OK] appsettings.Production.json found
) else (
    echo [ERROR] appsettings.Production.json NOT found
    set ALL_OK=0
)

if exist "%PUBLISH_DIR%\wwwroot" (
    echo [OK] wwwroot folder found
) else (
    echo [ERROR] wwwroot folder NOT found
    set ALL_OK=0
)

if exist "%PUBLISH_DIR%\runtimes" (
    echo [OK] runtimes folder found
) else (
    echo [ERROR] runtimes folder NOT found
    set ALL_OK=0
)

if exist "%PUBLISH_DIR%\web.config" (
    echo [OK] web.config found
) else (
    echo [ERROR] web.config NOT found
    set ALL_OK=0
)

echo.
echo Checking IT15_Backend.dll timestamp...
forfiles /P "%PUBLISH_DIR%" /M IT15_Backend.dll /C "cmd /c echo Last Modified: @fdate @ftime"
echo.

echo Checking appsettings.json for Google ClientId...
findstr /C:"GoogleAuth" "%PUBLISH_DIR%\appsettings.json" >nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] GoogleAuth section found in appsettings.json
) else (
    echo [WARNING] GoogleAuth section NOT found in appsettings.json
)

findstr /C:"423810620363" "%PUBLISH_DIR%\appsettings.json" >nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] Google ClientId found in appsettings.json
) else (
    echo [WARNING] Google ClientId NOT found in appsettings.json
)

echo.
echo Checking appsettings.Production.json for Google ClientId...
findstr /C:"GoogleAuth" "%PUBLISH_DIR%\appsettings.Production.json" >nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] GoogleAuth section found in appsettings.Production.json
) else (
    echo [WARNING] GoogleAuth section NOT found in appsettings.Production.json
)

findstr /C:"423810620363" "%PUBLISH_DIR%\appsettings.Production.json" >nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] Google ClientId found in appsettings.Production.json
) else (
    echo [WARNING] Google ClientId NOT found in appsettings.Production.json
)

echo.
echo Checking for Cloudinary configuration...
findstr /C:"CloudinarySettings" "%PUBLISH_DIR%\appsettings.json" >nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] CloudinarySettings found in appsettings.json
) else (
    echo [WARNING] CloudinarySettings NOT found in appsettings.json
)

echo.
echo Checking for PayMongo configuration...
findstr /C:"PayMongo" "%PUBLISH_DIR%\appsettings.json" >nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] PayMongo section found in appsettings.json
) else (
    echo [WARNING] PayMongo section NOT found in appsettings.json
)

echo.
echo ========================================
if %ALL_OK% EQU 1 (
    echo   RESULT: READY TO DEPLOY!
    echo ========================================
    echo.
    echo All critical files are present.
    echo You can now upload the publish folder to runasp.net.
    echo.
    echo Next steps:
    echo   1. Upload all files from: %PUBLISH_DIR%
    echo   2. Restart backend on runasp.net
    echo   3. Test login
    echo.
) else (
    echo   RESULT: NOT READY - MISSING FILES
    echo ========================================
    echo.
    echo Some critical files are missing.
    echo Please rebuild the project before deploying.
    echo.
)

pause
