# CORS Error Complete Troubleshooting Guide

## Problem Summary

**Error**: CORS policy blocking requests when both frontend and backend are deployed
**Works**: Local frontend + deployed backend ✅
**Fails**: Deployed frontend + deployed backend ❌

## Root Cause Analysis

The error message shows:
```
Access to fetch at 'https://posera-backend.runasp.net/api/auth/login' 
from origin 'https://posera-backend.runasp.net' has been blocked by CORS policy
```

**Key Issue**: Origin shows `posera-backend.runasp.net` instead of `posera.runasp.net`

This means the frontend is being accessed from the wrong URL.

## Solution Overview

### 1. Backend CORS Fix (COMPLETED ✅)

**File**: `IT15_Backend/IT15_Backend/Program.cs`

**Changes Made**:
- Added `.AllowCredentials()` to CORS policy
- Added comment clarifying production frontend URL
- CORS already includes both URLs:
  - `https://posera.runasp.net` (frontend)
  - `https://posera-backend.runasp.net` (backend)

**Deploy Backend**:
```bash
deploy-cors-fix.bat
```

### 2. Frontend Deployment Verification (ACTION REQUIRED)

**Critical**: Verify frontend is deployed to the CORRECT application

#### Check Your runasp.net Control Panel

You should have **TWO separate applications**:

| Application Name | URL | Purpose | Files to Upload |
|-----------------|-----|---------|-----------------|
| `posera` | https://posera.runasp.net | Frontend | `IT15_POS/dist/*` |
| `posera-backend` | https://posera-backend.runasp.net | Backend | `IT15_Backend/.../publish/*` |

#### Common Mistake ❌

**Wrong**: Uploading frontend files to `posera-backend` application
- Users access: `https://posera-backend.runasp.net`
- Browser sees origin: `posera-backend.runasp.net`
- CORS fails: Origin not in allowlist for cross-origin calls

**Correct** ✅: Uploading frontend files to `posera` application
- Users access: `https://posera.runasp.net`
- Browser sees origin: `posera.runasp.net`
- CORS works: Origin is in allowlist

## Step-by-Step Fix

### Step 1: Rebuild Frontend

```bash
cd IT15_POS
npm run build
```

This creates the `dist` folder with production build.

### Step 2: Verify Frontend Configuration

Check that `.env.production` has:
```env
VITE_POSERA_API_URL=https://posera-backend.runasp.net
```

✅ Already configured correctly.

### Step 3: Deploy Frontend to Correct Application

1. Log into runasp.net control panel
2. Find the **posera** application (NOT posera-backend)
3. Delete old files in posera application
4. Upload ALL files from `IT15_POS/dist/` to posera application
5. Make sure `index.html` is in the root of posera application

### Step 4: Deploy Backend with CORS Fix

```bash
deploy-cors-fix.bat
```

Then upload files from `IT15_Backend/IT15_Backend/bin/Release/publish/` to **posera-backend** application.

### Step 5: Clear Browser Cache

1. Press `Ctrl + Shift + Delete`
2. Select "All time"
3. Check:
   - ✅ Cookies and site data
   - ✅ Cached images and files
4. Click "Clear data"
5. Close and reopen browser

### Step 6: Test

1. Go to `https://posera.runasp.net` (frontend URL)
2. Open browser DevTools (F12)
3. Go to Network tab
4. Try to login
5. Check the request:
   - **Request URL**: Should be `https://posera-backend.runasp.net/api/auth/login`
   - **Origin header**: Should be `https://posera.runasp.net`
   - **Status**: Should be 200 (not 404 or CORS error)

## Verification Checklist

### Before Testing
- [ ] Backend deployed with CORS fix
- [ ] Frontend built with `npm run build`
- [ ] Frontend files uploaded to **posera** application (not posera-backend)
- [ ] Backend files uploaded to **posera-backend** application
- [ ] Browser cache cleared

### During Testing
- [ ] Access `https://posera.runasp.net` (shows login page)
- [ ] No redirect to `posera-backend.runasp.net`
- [ ] No 404 errors
- [ ] No CORS errors in console
- [ ] Can successfully login

## Debugging Steps

### If Frontend Shows 404

**Problem**: Frontend files not uploaded correctly

**Solution**:
1. Check runasp.net control panel
2. Verify `index.html` exists in root of posera application
3. Re-upload all files from `IT15_POS/dist/`

### If Still Getting CORS Error

**Check 1**: Verify the origin in browser DevTools
1. Open DevTools (F12)
2. Go to Network tab
3. Click the failed request
4. Check "Request Headers" section
5. Find "Origin:" header
6. **Should be**: `https://posera.runasp.net`
7. **If it shows**: `https://posera-backend.runasp.net` → Frontend uploaded to wrong application

**Check 2**: Verify CORS headers in response
1. In Network tab, click the failed request
2. Check "Response Headers" section
3. Look for `Access-Control-Allow-Origin`
4. **Should be**: `https://posera.runasp.net` or `*`
5. **If missing**: Backend CORS not configured correctly

### If Login Returns 404

**Problem**: Backend routes not working

**Solution**:
1. Check backend is running in runasp.net
2. Test backend directly: `https://posera-backend.runasp.net/api/health`
3. Should return 200 OK
4. If 404: Backend not deployed correctly

### If Login Returns 500

**Problem**: Backend error (not CORS related)

**Solution**:
1. Check backend logs in runasp.net control panel
2. Look for error messages
3. Common issues:
   - Database connection string incorrect
   - Missing environment variables
   - Cloudinary credentials missing

## Environment Configuration Summary

### Frontend (.env.production)
```env
VITE_POSERA_API_URL=https://posera-backend.runasp.net
VITE_GOOGLE_CLIENT_ID=423810620363-rr1tl5qpm84e2h619lmq92a6nnmekri9.apps.googleusercontent.com
VITE_RECAPTCHA_SITE_KEY=6LchatgsAAAAAKJacp6Va1MWsXUWCXWXsKx-2Xtb
```

### Backend (Program.cs CORS)
```csharp
policy.WithOrigins(
    "https://posera.runasp.net",         // ✅ PRODUCTION FRONTEND
    "https://posera-backend.runasp.net", // ✅ Backend (same-origin)
    // ... localhost origins for development
)
.AllowAnyHeader()
.AllowAnyMethod()
.AllowCredentials();  // ✅ NEW: Allow authorization headers
```

## Architecture Diagram

```
User Browser
    ↓
    | Access: https://posera.runasp.net
    ↓
Frontend (posera application)
    ↓
    | API calls to: https://posera-backend.runasp.net
    | Origin header: https://posera.runasp.net
    ↓
Backend (posera-backend application)
    ↓
    | CORS check: Is origin allowed?
    | ✅ Yes: posera.runasp.net is in allowlist
    ↓
Response with CORS headers
```

## Quick Reference

### Deployment URLs
- **Frontend**: https://posera.runasp.net
- **Backend**: https://posera-backend.runasp.net

### File Locations
- **Frontend build**: `IT15_POS/dist/`
- **Backend publish**: `IT15_Backend/IT15_Backend/bin/Release/publish/`

### Deployment Scripts
- **Backend CORS fix**: `deploy-cors-fix.bat`
- **Frontend build**: `DEPLOY_FRONTEND_NOW.bat`

### Testing URLs
- **Frontend**: https://posera.runasp.net
- **Backend health**: https://posera-backend.runasp.net/api/health
- **Backend login**: https://posera-backend.runasp.net/api/auth/login

## Still Having Issues?

Provide the following information:

1. **Screenshot of runasp.net control panel** showing both applications
2. **Browser DevTools screenshot** (Network tab, failed request, Headers section)
3. **Exact URL** you're accessing in browser
4. **Console errors** (full text from browser console)
5. **Response from**: https://posera-backend.runasp.net/api/health

## Summary

✅ **Backend CORS fix applied** - Added `.AllowCredentials()`
✅ **Frontend configuration correct** - Points to backend URL
⚠️ **Action required** - Verify frontend deployed to correct application (posera, not posera-backend)

The most likely issue is that frontend files are uploaded to the wrong application in runasp.net. Make sure frontend is in the **posera** application, not posera-backend.
