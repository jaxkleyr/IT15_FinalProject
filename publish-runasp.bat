@echo off
REM ============================================================
REM  IT15_Backend Deployment Script for runasp.net
REM  This script publishes as self-contained for runasp.net
REM ============================================================

setlocal enabledelayedexpansion
cd /d "%~dp0"

echo.
echo ============================================================
echo  IT15_Backend - Self-Contained Deployment
echo ============================================================
echo.

REM Navigate to backend project
cd IT15_Backend\IT15_Backend
if errorlevel 1 (
  echo ERROR: Cannot navigate to IT15_Backend\IT15_Backend
  exit /b 1
)

REM Clean previous builds
echo [1/5] Cleaning previous builds...
dotnet clean -c Release >nul 2>&1

REM Restore dependencies
echo [2/5] Restoring NuGet packages...
dotnet restore
if errorlevel 1 (
  echo ERROR: NuGet restore failed
  exit /b 1
)

REM Build the project
echo [3/5] Building project...
dotnet build -c Release
if errorlevel 1 (
  echo ERROR: Build failed - check error list above
  exit /b 1
)

REM Publish as self-contained (includes .NET runtime)
echo [4/5] Publishing as self-contained...
echo.
echo Publishing for Windows x64 (includes .NET 8 runtime - ~150MB)
echo.
dotnet publish -c Release -r win-x64 --self-contained
if errorlevel 1 (
  echo ERROR: Publish failed
  exit /b 1
)

REM Verify output
echo [5/5] Verifying publish output...
set PUBLISH_DIR=bin\Release\net8.0\win-x64\publish
if not exist "%PUBLISH_DIR%\IT15_Backend.dll" (
  echo ERROR: IT15_Backend.dll not found in publish folder
  exit /b 1
)

REM Create logs folder in publish output
if not exist "%PUBLISH_DIR%\logs" (
  mkdir "%PUBLISH_DIR%\logs"
  echo Created logs folder
)

echo.
echo ============================================================
echo  SUCCESS - Deployment package ready!
echo ============================================================
echo.
echo Output folder: %CD%\%PUBLISH_DIR%
echo.
echo Next steps:
echo   1. Upload entire contents of the folder above to runasp.net via FTP
echo   2. Set all App Settings in runasp.net control panel:
echo      - ConnectionStrings:DefaultConnection
echo      - Jwt:Key (32+ character secret)
echo      - Jwt:Issuer = PoseraBackend
echo      - Jwt:Audience = PoseraFrontend
echo      - ASPNETCORE_ENVIRONMENT = Production
echo   3. Enable logging in runasp.net control panel
echo   4. Restart the application
echo   5. Test: https://your-domain.runasp.net/
echo.
echo For troubleshooting, see: docs\TROUBLESHOOT_500_30_ERROR.md
echo.

REM Open folder in Explorer
explorer "%PUBLISH_DIR%"
