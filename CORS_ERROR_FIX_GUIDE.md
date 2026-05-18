# CORS Error Fix Guide

## Problem Analysis

### Error Observed
```
Access to fetch at 'https://posera-backend.runasp.net/api/auth/login' 
from origin 'https://posera-backend.runasp.net' has been blocked by CORS policy
```

### Root Cause
The error shows that the **origin** is `posera-backend.runasp.net` instead of `posera.runasp.net`. This means:

1. **Frontend should be deployed at**: `https://posera.runasp.net`
2. **Backend is at**: `https://posera-backend.runasp.net`
3. **But the browser is showing origin as**: `posera-backend.runasp.net`

This indicates one of these issues:
- Frontend is deployed at the wrong URL (backend URL instead of frontend URL)
- There's a redirect from `posera.runasp.net` to `posera-backend.runasp.net`
- The frontend files were uploaded to the wrong application in runasp.net

## Solution

### Step 1: Verify Deployment URLs

**Frontend should be at**: `https://posera.runasp.net`
**Backend should be at**: `https://posera-backend.runasp.net`

### Step 2: Check runasp.net Control Panel

1. Log into runasp.net
2. Verify you have TWO separate applications:
   - **Application 1**: `posera` (for frontend) → https://posera.runasp.net
   - **Application 2**: `posera-backend` (for backend) → https://posera-backend.runasp.net

3. Make sure frontend files (from `IT15_POS/dist/`) are uploaded to `posera` application
4. Make sure backend files are uploaded to `posera-backend` application

### Step 3: Rebuild and Redeploy Frontend

The frontend is already configured correctly:
- `.env.production` has: `VITE_POSERA_API_URL=https://posera-backend.runasp.net`
- This means frontend at `posera.runasp.net` will call backend at `posera-backend.runasp.net`

Run the deployment script:
```bash
DEPLOY_FRONTEND_NOW.bat
```

Then upload the `dist` folder contents to the **posera** application (NOT posera-backend).

### Step 4: Verify CORS Configuration

Backend CORS is already configured correctly in `Program.cs`:
```csharp
policy.WithOrigins(
    "https://posera.runasp.net",           // ✅ Frontend URL
    "https://posera-backend.runasp.net",   // ✅ Backend URL (for same-origin)
    // ... other origins
)
```

### Step 5: Clear Browser Cache

After redeploying:
1. Press `Ctrl + Shift + Delete`
2. Clear cached images and files
3. Clear cookies and site data
4. Close and reopen browser

### Step 6: Test

1. Go to `https://posera.runasp.net` (NOT posera-backend.runasp.net)
2. Try to login
3. Check browser console for errors

## Common Mistakes

### ❌ Wrong: Frontend uploaded to backend URL
- Frontend files in `posera-backend` application
- Users access `https://posera-backend.runasp.net` and see frontend
- CORS fails because origin is `posera-backend.runasp.net` (not in CORS list for cross-origin)

### ✅ Correct: Frontend and backend separate
- Frontend files in `posera` application
- Backend files in `posera-backend` application
- Users access `https://posera.runasp.net` (frontend)
- Frontend calls `https://posera-backend.runasp.net` (backend)
- CORS works because `posera.runasp.net` is in CORS allowlist

## Verification Checklist

- [ ] Two separate applications in runasp.net control panel
- [ ] Frontend files uploaded to `posera` application
- [ ] Backend files uploaded to `posera-backend` application
- [ ] Can access frontend at `https://posera.runasp.net`
- [ ] Frontend shows login page (not 404)
- [ ] Browser console shows no CORS errors
- [ ] Can successfully login

## If Still Not Working

### Check 1: Verify Frontend URL in Browser
Open `https://posera.runasp.net` and check:
- Does it show the login page?
- Or does it redirect to `posera-backend.runasp.net`?
- Or does it show 404?

### Check 2: Verify API Calls
Open browser DevTools → Network tab:
- What is the **Request URL**? (should be `https://posera-backend.runasp.net/api/...`)
- What is the **Origin** header? (should be `https://posera.runasp.net`)

### Check 3: Backend Logs
Check backend logs in runasp.net for CORS-related errors.

## Additional CORS Configuration (If Needed)

If the issue persists, we can add more permissive CORS for testing:

```csharp
// In Program.cs, temporarily add:
.SetIsOriginAllowed(origin => true)  // Allow all origins (TESTING ONLY)
.AllowCredentials()
```

**⚠️ WARNING**: Only use this for testing. Remove before production.

## Contact Information

If you continue to have issues, provide:
1. Screenshot of runasp.net control panel showing both applications
2. Screenshot of browser DevTools → Network tab showing the failed request
3. The exact URL you're accessing in the browser
4. Browser console errors (full text)
