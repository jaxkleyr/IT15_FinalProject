# Action Plan: Fix CORS Error

## Current Status

✅ **Backend CORS Configuration Updated**
- Added `.AllowCredentials()` to CORS policy in `Program.cs`
- CORS already includes both URLs:
  - `https://posera.runasp.net` (frontend)
  - `https://posera-backend.runasp.net` (backend)

⏳ **Deployment Required**
- Backend needs to be redeployed with CORS fix
- Frontend deployment needs to be verified

## Action Plan

### Phase 1: Verify Current Configuration (5 minutes)

Run the verification script:
```bash
verify-deployment-urls.bat
```

This will check:
- ✅ Frontend environment configuration
- ✅ Backend CORS configuration
- ✅ Deployment checklist

### Phase 2: Deploy Backend with CORS Fix (10 minutes)

1. Run the deployment script:
   ```bash
   deploy-cors-fix.bat
   ```

2. Wait for build and publish to complete

3. Upload files to runasp.net:
   - Source: `IT15_Backend\IT15_Backend\bin\Release\publish\`
   - Destination: **posera-backend** application in runasp.net
   - Upload ALL files

4. Restart the backend application in runasp.net control panel

5. Verify backend is running:
   - Open: https://posera-backend.runasp.net/api/health
   - Should return: 200 OK

### Phase 3: Verify Frontend Deployment (10 minutes)

**Critical**: Check that frontend is in the CORRECT application

1. Log into runasp.net control panel

2. Verify you have TWO applications:
   - ✅ `posera` → https://posera.runasp.net
   - ✅ `posera-backend` → https://posera-backend.runasp.net

3. Check the `posera` application:
   - Should contain: `index.html`, `assets/`, etc.
   - Should NOT contain: `IT15_Backend.dll`, `appsettings.json`, etc.

4. If frontend files are in wrong location:
   ```bash
   cd IT15_POS
   npm run build
   ```
   Then upload `IT15_POS\dist\*` to **posera** application (not posera-backend)

### Phase 4: Clear Browser Cache (2 minutes)

1. Press `Ctrl + Shift + Delete`
2. Select "All time"
3. Check:
   - ✅ Cookies and site data
   - ✅ Cached images and files
4. Click "Clear data"
5. Close browser completely
6. Reopen browser

### Phase 5: Test (5 minutes)

1. Open browser (fresh window)

2. Navigate to: `https://posera.runasp.net`
   - Should show: Login page
   - Should NOT: Redirect to posera-backend.runasp.net
   - Should NOT: Show 404 error

3. Open DevTools (F12) → Network tab

4. Try to login with test credentials

5. Check the login request:
   - **Request URL**: `https://posera-backend.runasp.net/api/auth/login`
   - **Method**: POST
   - **Status**: 200 (or 400 if wrong credentials)
   - **Origin header**: `https://posera.runasp.net`
   - **No CORS errors**

6. Check Response Headers:
   - Should include: `Access-Control-Allow-Origin: https://posera.runasp.net`
   - Should include: `Access-Control-Allow-Credentials: true`

### Phase 6: Verify Fix (3 minutes)

Test these scenarios:

✅ **Login**
- Can successfully login
- No CORS errors
- Redirects to appropriate dashboard

✅ **API Calls**
- Dashboard loads data
- No CORS errors in console
- All API calls return data

✅ **Logout**
- Can logout successfully
- Redirects to login page
- Can login again

## Troubleshooting

### Issue 1: Still Getting CORS Error

**Symptom**: Same CORS error after deployment

**Check**:
1. Did you deploy the backend? (Check file timestamps in runasp.net)
2. Did you restart the backend application?
3. Did you clear browser cache completely?

**Solution**:
- Redeploy backend
- Hard refresh browser (Ctrl + Shift + R)
- Try incognito/private window

### Issue 2: Origin Still Shows posera-backend.runasp.net

**Symptom**: Browser DevTools shows origin as `posera-backend.runasp.net`

**Cause**: Frontend is in wrong application

**Solution**:
1. Check runasp.net control panel
2. Verify frontend files are in **posera** application
3. If not, move them from posera-backend to posera
4. Or rebuild and upload to correct location

### Issue 3: 404 Error on posera.runasp.net

**Symptom**: Accessing `https://posera.runasp.net` shows 404

**Cause**: Frontend files not uploaded or wrong location

**Solution**:
1. Rebuild frontend: `cd IT15_POS && npm run build`
2. Upload ALL files from `IT15_POS\dist\` to posera application
3. Verify `index.html` is in root of posera application

### Issue 4: Login Returns 500 Error

**Symptom**: Login request returns 500 Internal Server Error

**Cause**: Backend error (not CORS related)

**Solution**:
1. Check backend logs in runasp.net control panel
2. Common issues:
   - Database connection string
   - Missing environment variables
   - Cloudinary credentials
3. Verify backend health: https://posera-backend.runasp.net/api/health

## Success Criteria

✅ No CORS errors in browser console
✅ Can access frontend at https://posera.runasp.net
✅ Can successfully login
✅ Dashboard loads without errors
✅ All API calls work correctly
✅ Can logout and login again

## Time Estimate

- **Total Time**: ~35 minutes
- **Critical Path**: Deploy backend → Verify frontend location → Test

## Files Reference

### Documentation
- `CORS_FIX_SUMMARY.md` - Quick summary
- `CORS_ERROR_FIX_GUIDE.md` - Detailed guide
- `CORS_TROUBLESHOOTING_COMPLETE.md` - Complete troubleshooting
- `ACTION_PLAN_CORS_FIX.md` - This file

### Scripts
- `deploy-cors-fix.bat` - Deploy backend with CORS fix
- `verify-deployment-urls.bat` - Verify configuration
- `DEPLOY_FRONTEND_NOW.bat` - Build and prepare frontend

### Code Changes
- `IT15_Backend/IT15_Backend/Program.cs` - Added `.AllowCredentials()`

## Architecture Reminder

```
User Browser
    ↓
    Access: https://posera.runasp.net
    ↓
Frontend (posera application)
    ↓
    API calls with Origin: https://posera.runasp.net
    ↓
Backend (posera-backend application)
    ↓
    CORS check: ✅ posera.runasp.net is allowed
    ↓
    Response with CORS headers
```

## Quick Commands

```bash
# Verify configuration
verify-deployment-urls.bat

# Deploy backend
deploy-cors-fix.bat

# Build frontend
cd IT15_POS
npm run build

# Files to upload
# Backend: IT15_Backend\IT15_Backend\bin\Release\publish\* → posera-backend app
# Frontend: IT15_POS\dist\* → posera app
```

## Next Steps

1. ⏳ Run `verify-deployment-urls.bat` to check configuration
2. ⏳ Run `deploy-cors-fix.bat` to build backend
3. ⏳ Upload backend files to posera-backend application
4. ⏳ Verify frontend files are in posera application (not posera-backend)
5. ⏳ Clear browser cache
6. ⏳ Test at https://posera.runasp.net

---

**Ready to proceed?** Start with Phase 1: Run `verify-deployment-urls.bat`
