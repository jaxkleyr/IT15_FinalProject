@echo off
REM Publish IT15_Backend to a local folder (no Web Deploy).
REM Output: IT15_Backend\bin\Release\net8.0\publish
REM Upload that folder to your host (RunASP.net) via File Manager or FTP.

cd /d "%~dp0"
echo Building and publishing to folder...
dotnet publish -c Release -p:PublishProfile=FolderProfile
if %ERRORLEVEL% neq 0 (
  echo.
  echo Publish failed. Check errors above.
  exit /b 1
)
echo.
echo Publish succeeded.
echo Output folder: %CD%\bin\Release\net8.0\publish
echo.
explorer "bin\Release\net8.0\publish"
exit /b 0
