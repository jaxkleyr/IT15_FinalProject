@echo off
echo ========================================
echo CLOUDINARY FIX DEPLOYMENT
echo ========================================
echo.
echo This will deploy the Cloudinary configuration fix to runasp.net
echo.
echo Cloudinary Settings:
echo - Cloud Name: dlgzd98u0
echo - API Key: 216963399733843
echo - API Secret: [CONFIGURED]
echo.
pause

cd IT15_Backend

echo.
echo [1/4] Cleaning previous builds...
dotnet clean --configuration Release
if errorlevel 1 (
    echo ERROR: Clean failed
    pause
    exit /b 1
)

echo.
echo [2/4] Building project...
dotnet build --configuration Release
if errorlevel 1 (
    echo ERROR: Build failed
    pause
    exit /b 1
)

echo.
echo [3/4] Publishing to runasp.net folder...
dotnet publish IT15_Backend\IT15_Backend.csproj -c Release -o ..\publish-cloudinary-fix
if errorlevel 1 (
    echo ERROR: Publish failed
    pause
    exit /b 1
)

echo.
echo [4/4] Creating deployment package...
cd ..\publish-cloudinary-fix
powershell -Command "Compress-Archive -Path * -DestinationPath ..\cloudinary-fix-deploy.zip -Force"
if errorlevel 1 (
    echo ERROR: Zip creation failed
    pause
    exit /b 1
)

cd ..

echo.
echo ========================================
echo BUILD SUCCESSFUL!
echo ========================================
echo.
echo Deployment package created: cloudinary-fix-deploy.zip
echo.
echo NEXT STEPS:
echo 1. Go to https://runasp.net
echo 2. Login to your account
echo 3. Go to your backend application
echo 4. Click "Publish" or "Deploy"
echo 5. Upload: cloudinary-fix-deploy.zip
echo 6. Wait for deployment to complete
echo 7. Test image upload in your application
echo.
echo After deployment, test by:
echo - Login to your app
echo - Go to Settings or Profile
echo - Try uploading an image
echo - Verify "Image upload failed" error is gone
echo.
pause
