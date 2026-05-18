@echo off
echo Clearing Visual Studio cache...
echo.

REM Clear VS component model cache
if exist "%LOCALAPPDATA%\Microsoft\VisualStudio\17.0_*\ComponentModelCache" (
    echo Deleting ComponentModelCache...
    rd /s /q "%LOCALAPPDATA%\Microsoft\VisualStudio\17.0_*\ComponentModelCache"
)

REM Clear temp publish files
if exist "%TEMP%\PublishTemp" (
    echo Deleting PublishTemp...
    rd /s /q "%TEMP%\PublishTemp"
)

REM Clear MSBuild cache
if exist "%LOCALAPPDATA%\Microsoft\MSBuild" (
    echo Clearing MSBuild cache...
    del /s /q "%LOCALAPPDATA%\Microsoft\MSBuild\*.cache" 2>nul
)

echo.
echo Cache cleared!
echo.
echo Next steps:
echo 1. Restart Visual Studio
echo 2. Open your solution
echo 3. Build ^> Clean Solution
echo 4. Build ^> Rebuild Solution
echo 5. Right-click project ^> Publish
echo 6. Select site55593-WebDeploy profile
echo 7. Click Publish
echo.
pause
