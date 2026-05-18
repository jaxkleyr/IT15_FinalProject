# 🚀 DEPLOY NOW - Step by Step Instructions

## ✅ COMPLETED

### Backend Build with CORS Fix
- ✅ Backend cleaned
- ✅ Backend built in Release mode
- ✅ Backend published successfully
- ✅ CORS configuration includes `.AllowCredentials()`
- ✅ Files ready at: `IT15_Backend\IT15_Backend\bin\Release\publish\`

### Configuration Verified
- ✅ Frontend configured to call: `https://posera-backend.runasp.net`
- ✅ Backend CORS allows: `https://posera.runasp.net`
- ✅ All configuration files correct

---

## 📋 DEPLOYMENT STEPS

### Step 1: Deploy Backend (10 minutes)

#### 1.1 Locate Published Files
```
Location: C:\IT15_FinalProject\IT15_Backend\IT15_Backend\bin\Release\publish\
```

Files include:
- `IT15_Backend.dll` (main application)
- `IT15_Backend.exe`
- `appsettings.json`
- `appsettings.Production.json`
- All dependency DLLs
- `wwwroot` folder
- `runtimes` folder

#### 1.2 Upload to runasp.net

1. **Log into runasp.net control panel**
   - Go to: https://runasp.net

2. **Navigate to posera-backend application**
   - Find: `posera-backend` (NOT `posera`)
   - This should map to: `https://posera-backend.runasp.net`

3. **Delete old files** (optional but recommended)
   - Backup first if needed
   - Delete all files in posera-backend application

4. **Upload ALL files from publish folder**
   - Source: `C:\IT15_FinalProject\IT15_Backend\IT15_Backend\bin\Release\publish\`
   - Destination: Root of posera-backend application
   - Include ALL files and folders
   - Maintain folder structure

5. **Restart the application**
   - In runasp.net control panel
   - Find restart/recycle option
   - Click to restart posera-backend

6. **Verify backend is running**
   - Open: https://posera-backend.runasp.net/api/health
   - Should return: `{"status":"Healthy"}` or similar
   - Status code: 200 OK

---

### Step 2: Verify Frontend Deployment (5 minutes)

#### 2.1 Check Frontend Location

**CRITICAL**: Frontend must be in the CORRECT application

1. **Log into runasp.net control panel**

2. **Check you have TWO applications**:
   
   | Application | URL | Contains |
   |------------|-----|----------|
   | `posera` | https://posera.runasp.net | Frontend files (HTML, JS, CSS) |
   | `posera-backend` | https://posera-backend.runasp.net | Backend files (DLLs, appsettings) |

3. **Verify posera application contents**:
   - Should have: `index.html`, `assets/` folder
   - Should NOT have: `IT15_Backend.dll`, `appsettings.json`

#### 2.2 If Frontend is in Wrong Location

If frontend files are in `posera-backend` instead of `posera`:

1. **Build frontend**:
   ```bash
   cd C:\IT15_FinalProject\IT15_POS
   npm run build
   ```

2. **Upload to correct location**:
   - Source: `C:\IT15_FinalProject\IT15_POS\dist\`
   - Destination: `posera` application (NOT posera-backend)
   - Upload ALL files from dist folder
   - Maintain folder structure

3. **Verify index.html is in root**:
   - `posera` application root should have `index.html`

---

### Step 3: Clear Browser Cache (2 minutes)

**Important**: Old cached files can cause issues

1. **Open your browser**

2. **Clear cache**:
   - Press: `Ctrl + Shift + Delete`
   - Select: "All time"
   - Check:
     - ✅ Cookies and other site data
     - ✅ Cached images and files
   - Click: "Clear data"

3. **Close browser completely**
   - Close ALL browser windows
   - Wait 5 seconds

4. **Reopen browser**
   - Open fresh browser window

---

### Step 4: Test the Fix (5 minutes)

#### 4.1 Access Frontend

1. **Open browser**

2. **Navigate to**: `https://posera.runasp.net`
   - Should show: Login page
   - Should NOT: Redirect to posera-backend.runasp.net
   - Should NOT: Show 404 error

#### 4.2 Open DevTools

1. **Press F12** to open DevTools

2. **Go to Network tab**

3. **Keep DevTools open** for next steps

#### 4.3 Test Login

1. **Enter test credentials**:
   - Email: `superadmin@posera.com`
   - Password: (your superadmin password)

2. **Click Login**

3. **Check Network tab**:
   - Find the `login` request
   - Click on it

4. **Verify Request Headers**:
   ```
   Request URL: https://posera-backend.runasp.net/api/auth/login
   Request Method: POST
   Origin: https://posera.runasp.net  ← IMPORTANT: Should be posera.runasp.net
   ```

5. **Verify Response Headers**:
   ```
   Access-Control-Allow-Origin: https://posera.runasp.net
   Access-Control-Allow-Credentials: true  ← NEW: Should be present
   ```

6. **Check Status**:
   - Status: 200 (success) or 400 (wrong credentials)
   - Should NOT be: 404 or CORS error

#### 4.4 Verify No CORS Errors

1. **Check Console tab** in DevTools

2. **Should NOT see**:
   ```
   ❌ Access to fetch... has been blocked by CORS policy
   ```

3. **Should see**:
   - Login successful (if credentials correct)
   - Or "Invalid credentials" (if credentials wrong)
   - But NO CORS errors

#### 4.5 Test Dashboard

1. **After successful login**:
   - Should redirect to dashboard
   - Dashboard should load data
   - No errors in console

2. **Check Network tab**:
   - All API calls should succeed
   - All should have Origin: `https://posera.runasp.net`
   - No CORS errors

---

## ✅ SUCCESS CRITERIA

Your deployment is successful if:

- ✅ Can access `https://posera.runasp.net` (shows login page)
- ✅ No CORS errors in browser console
- ✅ Can successfully login
- ✅ Dashboard loads without errors
- ✅ All API calls work (check Network tab)
- ✅ Origin header shows: `https://posera.runasp.net`
- ✅ Response includes: `Access-Control-Allow-Credentials: true`

---

## ❌ TROUBLESHOOTING

### Issue 1: Origin Still Shows posera-backend.runasp.net

**Symptom**: DevTools shows Origin as `posera-backend.runasp.net`

**Cause**: Frontend is in wrong application

**Fix**:
1. Frontend files are in `posera-backend` application
2. Move them to `posera` application
3. Or rebuild and upload to correct location:
   ```bash
   cd C:\IT15_FinalProject\IT15_POS
   npm run build
   ```
   Upload `dist\*` to `posera` application

### Issue 2: Still Getting CORS Error

**Symptom**: CORS error persists after deployment

**Check**:
1. Did you upload backend files? (Check timestamps in runasp.net)
2. Did you restart backend application?
3. Did you clear browser cache completely?
4. Are you accessing the correct URL? (posera.runasp.net, not posera-backend)

**Fix**:
- Verify backend files uploaded (check `IT15_Backend.dll` timestamp)
- Restart backend in runasp.net control panel
- Clear cache again (Ctrl + Shift + Delete)
- Try incognito/private window

### Issue 3: 404 on posera.runasp.net

**Symptom**: Accessing frontend URL shows 404

**Cause**: Frontend files not uploaded or wrong location

**Fix**:
1. Check `posera` application in runasp.net
2. Verify `index.html` exists in root
3. If missing, rebuild and upload:
   ```bash
   cd C:\IT15_FinalProject\IT15_POS
   npm run build
   ```
   Upload all files from `dist\` to `posera` application

### Issue 4: Backend Health Check Fails

**Symptom**: `https://posera-backend.runasp.net/api/health` returns error

**Cause**: Backend not running or not deployed correctly

**Fix**:
1. Check backend files uploaded correctly
2. Restart backend application
3. Check backend logs in runasp.net control panel
4. Verify database connection string in Azure App Settings

### Issue 5: Login Returns 500 Error

**Symptom**: Login request returns 500 Internal Server Error

**Cause**: Backend error (not CORS related)

**Fix**:
1. Check backend logs in runasp.net
2. Common issues:
   - Database connection string incorrect
   - Missing environment variables
   - Cloudinary credentials missing
3. Verify all Azure App Settings are configured

---

## 📊 DEPLOYMENT CHECKLIST

### Pre-Deployment
- [x] Backend built with CORS fix
- [x] Backend published successfully
- [x] Configuration verified

### Backend Deployment
- [ ] Logged into runasp.net
- [ ] Located posera-backend application
- [ ] Uploaded all files from `bin\Release\publish\`
- [ ] Restarted backend application
- [ ] Verified health check: https://posera-backend.runasp.net/api/health

### Frontend Verification
- [ ] Verified frontend is in `posera` application (not posera-backend)
- [ ] Verified `index.html` exists in root
- [ ] If needed, rebuilt and uploaded frontend

### Testing
- [ ] Cleared browser cache completely
- [ ] Closed and reopened browser
- [ ] Accessed https://posera.runasp.net
- [ ] Login page loads without errors
- [ ] Opened DevTools → Network tab
- [ ] Attempted login
- [ ] Verified Origin header: `https://posera.runasp.net`
- [ ] Verified no CORS errors
- [ ] Successfully logged in
- [ ] Dashboard loads correctly

---

## 🎯 QUICK REFERENCE

### URLs
- **Frontend**: https://posera.runasp.net
- **Backend**: https://posera-backend.runasp.net
- **Health Check**: https://posera-backend.runasp.net/api/health

### File Locations
- **Backend publish**: `C:\IT15_FinalProject\IT15_Backend\IT15_Backend\bin\Release\publish\`
- **Frontend build**: `C:\IT15_FinalProject\IT15_POS\dist\`

### Upload Destinations
- **Backend files** → `posera-backend` application
- **Frontend files** → `posera` application

### Test Credentials
- **Email**: `superadmin@posera.com`
- **Password**: (your superadmin password)

---

## 📞 NEED HELP?

If you're still experiencing issues, provide:

1. **Screenshot of runasp.net control panel**
   - Show both applications (posera and posera-backend)
   - Show file list in each application

2. **Screenshot of browser DevTools**
   - Network tab
   - Failed request
   - Headers section (Request and Response)

3. **Console errors**
   - Full text from browser console

4. **URLs you're accessing**
   - Exact URL in browser address bar

5. **Backend health check result**
   - Response from: https://posera-backend.runasp.net/api/health

---

## 🎉 WHAT'S FIXED

### Backend Changes
- ✅ Added `.AllowCredentials()` to CORS policy
- ✅ Allows authorization headers and cookies
- ✅ Properly configured for cross-origin requests

### Configuration
- ✅ Frontend points to correct backend URL
- ✅ Backend allows correct frontend origin
- ✅ All environment variables configured

### Expected Result
- ✅ No more CORS errors
- ✅ Login works correctly
- ✅ All API calls succeed
- ✅ Full system functionality restored

---

**Ready to deploy?** Start with Step 1: Deploy Backend

**Current Status**: Backend built and ready ✅ | Deployment pending ⏳
