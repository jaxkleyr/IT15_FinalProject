# CORS Architecture Diagram

## Current Setup (After Fix)

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                             │
│                                                                  │
│  Address Bar: https://posera.runasp.net                         │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Frontend Application (React/Vite)                      │    │
│  │  - Login Page                                           │    │
│  │  - Dashboard                                            │    │
│  │  - All UI Components                                    │    │
│  └────────────────────────────────────────────────────────┘    │
│                           │                                      │
│                           │ API Request                          │
│                           │ POST /api/auth/login                 │
│                           │                                      │
│                           │ Headers:                             │
│                           │   Origin: https://posera.runasp.net  │
│                           │   Authorization: Bearer <token>      │
│                           │                                      │
└───────────────────────────┼──────────────────────────────────────┘
                            │
                            │ Cross-Origin Request
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│              Backend Server (ASP.NET Core)                       │
│              https://posera-backend.runasp.net                   │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  CORS Middleware (Program.cs)                          │    │
│  │                                                         │    │
│  │  1. Check Origin header                                │    │
│  │     ✅ Is "https://posera.runasp.net" allowed?         │    │
│  │     ✅ YES - It's in the allowlist                     │    │
│  │                                                         │    │
│  │  2. Add CORS headers to response:                      │    │
│  │     Access-Control-Allow-Origin: posera.runasp.net     │    │
│  │     Access-Control-Allow-Credentials: true             │    │
│  │     Access-Control-Allow-Methods: GET, POST, PUT...    │    │
│  │     Access-Control-Allow-Headers: *                    │    │
│  │                                                         │    │
│  │  3. Pass request to controller                         │    │
│  └────────────────────────────────────────────────────────┘    │
│                           │                                      │
│                           ▼                                      │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  AuthController                                         │    │
│  │  - Validate credentials                                 │    │
│  │  - Generate JWT token                                   │    │
│  │  - Return user data                                     │    │
│  └────────────────────────────────────────────────────────┘    │
│                           │                                      │
└───────────────────────────┼──────────────────────────────────────┘
                            │
                            │ Response with CORS headers
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                             │
│                                                                  │
│  ✅ CORS check passed                                           │
│  ✅ Response received                                           │
│  ✅ Token stored in localStorage                                │
│  ✅ Redirect to dashboard                                       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Wrong Setup (Before Fix - Causes CORS Error)

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                             │
│                                                                  │
│  Address Bar: https://posera-backend.runasp.net  ❌ WRONG!      │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Frontend Application (React/Vite)                      │    │
│  │  Loaded from BACKEND URL (wrong location)              │    │
│  └────────────────────────────────────────────────────────┘    │
│                           │                                      │
│                           │ API Request                          │
│                           │ POST /api/auth/login                 │
│                           │                                      │
│                           │ Headers:                             │
│                           │   Origin: posera-backend.runasp.net  │
│                           │           ❌ WRONG ORIGIN!           │
│                           │                                      │
└───────────────────────────┼──────────────────────────────────────┘
                            │
                            │ Same-Origin Request (but wrong!)
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│              Backend Server (ASP.NET Core)                       │
│              https://posera-backend.runasp.net                   │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  CORS Middleware (Program.cs)                          │    │
│  │                                                         │    │
│  │  1. Check Origin header                                │    │
│  │     ❌ Is "posera-backend.runasp.net" allowed?         │    │
│  │     ❌ NO - Not in allowlist for cross-origin          │    │
│  │                                                         │    │
│  │  2. CORS check fails                                   │    │
│  │     ❌ Block the request                               │    │
│  │     ❌ Return CORS error                               │    │
│  │                                                         │    │
│  └────────────────────────────────────────────────────────┘    │
│                           │                                      │
└───────────────────────────┼──────────────────────────────────────┘
                            │
                            │ CORS Error Response
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                             │
│                                                                  │
│  ❌ CORS policy blocked the request                             │
│  ❌ Console error:                                              │
│     "Access to fetch... has been blocked by CORS policy"        │
│  ❌ Login fails                                                 │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## CORS Configuration in Backend

### File: `IT15_Backend/IT15_Backend/Program.cs`

```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp",
        policy =>
        {
            policy.WithOrigins(
                    // ✅ PRODUCTION FRONTEND - This is what we need!
                    "https://posera.runasp.net",
                    
                    // Backend URL (for same-origin calls)
                    "https://posera-backend.runasp.net",
                    
                    // Local development
                    "http://localhost:5173",
                    "http://localhost:3000",
                    // ... other localhost ports
                )
                .SetIsOriginAllowed(origin =>
                {
                    // Allow any localhost for development
                    var uri = new Uri(origin);
                    return uri.Host == "localhost" || uri.Host == "127.0.0.1";
                })
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();  // ✅ NEW: Allow cookies and auth headers
        });
});
```

---

## Frontend Configuration

### File: `IT15_POS/.env.production`

```env
# Backend API URL - where to send requests
VITE_POSERA_API_URL=https://posera-backend.runasp.net

# Google OAuth Client ID
VITE_GOOGLE_CLIENT_ID=423810620363-rr1tl5qpm84e2h619lmq92a6nnmekri9.apps.googleusercontent.com

# reCAPTCHA Site Key
VITE_RECAPTCHA_SITE_KEY=6LchatgsAAAAAKJacp6Va1MWsXUWCXWXsKx-2Xtb
```

---

## Deployment Structure

```
runasp.net Control Panel
│
├── Application: posera
│   ├── URL: https://posera.runasp.net
│   ├── Type: Static Website (Frontend)
│   └── Files:
│       ├── index.html
│       ├── assets/
│       │   ├── index-abc123.js
│       │   ├── index-def456.css
│       │   └── ... (other assets)
│       └── ... (other frontend files)
│
└── Application: posera-backend
    ├── URL: https://posera-backend.runasp.net
    ├── Type: ASP.NET Core API (Backend)
    └── Files:
        ├── IT15_Backend.dll
        ├── IT15_Backend.exe
        ├── appsettings.json
        ├── appsettings.Production.json
        ├── wwwroot/
        ├── runtimes/
        └── ... (other backend files)
```

---

## Request Flow (Correct Setup)

```
Step 1: User Access
   User types: https://posera.runasp.net
   Browser loads: Frontend from posera application
   
Step 2: User Login
   User enters credentials
   Frontend sends: POST https://posera-backend.runasp.net/api/auth/login
   
Step 3: Browser Adds Headers
   Origin: https://posera.runasp.net
   Content-Type: application/json
   
Step 4: Preflight Request (OPTIONS)
   Browser: OPTIONS https://posera-backend.runasp.net/api/auth/login
   Backend: Checks CORS policy
   Backend: ✅ posera.runasp.net is allowed
   Backend: Returns CORS headers
   
Step 5: Actual Request (POST)
   Browser: POST https://posera-backend.runasp.net/api/auth/login
   Backend: Processes login
   Backend: Returns response with CORS headers
   
Step 6: Browser Receives Response
   Browser: ✅ CORS headers match
   Browser: ✅ Allows frontend to read response
   Frontend: Stores token, redirects to dashboard
```

---

## Key Points

### ✅ Correct Setup
- Frontend at: `posera.runasp.net`
- Backend at: `posera-backend.runasp.net`
- Origin header: `posera.runasp.net`
- CORS allows: `posera.runasp.net`
- **Result**: Works! ✅

### ❌ Wrong Setup
- Frontend at: `posera-backend.runasp.net` (wrong!)
- Backend at: `posera-backend.runasp.net`
- Origin header: `posera-backend.runasp.net`
- CORS allows: `posera.runasp.net` (doesn't match!)
- **Result**: CORS error! ❌

---

## Why This Happens

### Same-Origin vs Cross-Origin

**Same-Origin** (No CORS needed):
- Frontend: `https://example.com`
- Backend: `https://example.com/api`
- Same domain, protocol, and port
- Browser allows without CORS

**Cross-Origin** (CORS required):
- Frontend: `https://posera.runasp.net`
- Backend: `https://posera-backend.runasp.net`
- Different domains
- Browser requires CORS headers

### Why Frontend Must Be Separate

If frontend is at `posera-backend.runasp.net`:
- It's technically same-origin
- But backend is configured for cross-origin from `posera.runasp.net`
- CORS policy doesn't match
- Request blocked!

---

## Testing Checklist

### ✅ Correct Behavior
- [ ] Access `https://posera.runasp.net` shows login page
- [ ] DevTools → Network → Origin: `https://posera.runasp.net`
- [ ] Response headers include: `Access-Control-Allow-Origin: https://posera.runasp.net`
- [ ] Response headers include: `Access-Control-Allow-Credentials: true`
- [ ] No CORS errors in console
- [ ] Login succeeds

### ❌ Wrong Behavior (Needs Fix)
- [ ] Access `https://posera-backend.runasp.net` shows frontend
- [ ] DevTools → Network → Origin: `https://posera-backend.runasp.net`
- [ ] CORS error in console
- [ ] Login fails

---

## Summary

**The Fix**:
1. ✅ Backend CORS updated (added `.AllowCredentials()`)
2. ✅ Backend built and published
3. ⏳ Deploy backend to `posera-backend` application
4. ⏳ Verify frontend is in `posera` application (not posera-backend)
5. ⏳ Test at `https://posera.runasp.net`

**Key Insight**: The origin in the error message (`posera-backend.runasp.net`) tells us the frontend is being served from the wrong location. It should be served from `posera.runasp.net`.
