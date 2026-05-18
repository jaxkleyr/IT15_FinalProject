# Security Validation Checklist

This guide provides step-by-step instructions to validate all security controls implemented in the IT15 POS system.

---

## 1. Static Analysis & Code Quality

### 1.1 Frontend Lint Check
```powershell
cd c:\IT15_FinalProject\IT15_POS
npm run lint
```
**Expected Result:** Zero lint errors reported
**Validates:**
- No unused imports (security: prevents accidental code exposure)
- No hardcoded credentials in code
- Proper error handling (prevents sensitive data in catch blocks)

### 1.2 Backend Code Analysis
```powershell
cd c:\IT15_FinalProject\IT15_Backend
dotnet build
```
**Expected Result:** Build succeeds with no compile errors
**Validates:**
- Type safety (prevents injection attacks via unvalidated casting)
- No null reference exceptions
- All security attributes properly applied

### 1.3 Frontend Build Verification
```powershell
cd c:\IT15_FinalProject\IT15_POS
npm run build
```
**Expected Result:** Vite build succeeds, dist/ folder contains optimized assets
**Validates:**
- No embedded secrets in final bundle
- All dependencies compiled correctly
- No console output leaking sensitive info

---

## 2. Dependency Security Scanning

### 2.1 Frontend Dependency Audit
```powershell
cd c:\IT15_FinalProject\IT15_POS
npm audit
```
**Expected Result:** No high/critical vulnerabilities (warnings acceptable)
**Validates:**
- All npm packages are up-to-date
- No known CVEs in dependencies
- DOMPurify, axios, and React versions are secure

### 2.2 Backend Dependency Audit
```powershell
cd c:\IT15_FinalProject\IT15_Backend\IT15_Backend
dotnet list package --vulnerable
```
**Expected Result:** No vulnerable packages listed
**Validates:**
- NuGet packages have no known CVEs
- BCrypt.Net, Serilog, and JWT libraries are secure

### 2.3 Check Specific Critical Packages
```powershell
# Check JWT library version (should be 8.0+)
cd c:\IT15_FinalProject\IT15_Backend\IT15_Backend
dotnet add package System.IdentityModel.Tokens.Jwt --dry-run

# Check BCrypt version (should be 4.0+)
dotnet list package | findstr /I "bcrypt"
```

---

## 3. Authentication & Authorization

### 3.1 Verify JWT Configuration
**File to Check:** [IT15_Backend/Program.cs](IT15_Backend/Program.cs#L70-L90)
```csharp
// Verify these lines exist:
- builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
- jwt:key length >= 32 characters
- jwt:issuer set correctly
- jwt:audience set correctly
```
**Manual Verification:**
```powershell
# Check appsettings.json for secure JWT configuration
cat c:\IT15_FinalProject\IT15_Backend\IT15_Backend\appsettings.json | findstr /A:2 "jwt"
```

### 3.2 Verify JWT Context Enforcement
**File to Check:** [IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs](IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs)
**Validation Points:**
- [ ] Line 50-61: JWT claim validation prevents spoofed X-User-Id headers
- [ ] Constructor has ILogger<JwtContextEnforcementMiddleware> injected
- [ ] Middleware registered as first middleware in Program.cs (line 280)

**Test Step - Simulate Spoofed Headers:**
```bash
# Should be rejected (no JWT token, so no valid claims)
curl -X GET http://localhost:5000/api/users \
  -H "X-User-Id: 999" \
  -H "X-Company-Id: 999"

# Should succeed (valid JWT token)
curl -X GET http://localhost:5000/api/users \
  -H "Authorization: Bearer {valid_jwt_token}"
```

### 3.3 Verify RBAC in User Management
**File to Check:** [IT15_Backend/Controllers/UsersController.cs](IT15_Backend/Controllers/UsersController.cs)
**Validation Points:**
- [ ] Line 68: Tenant-safe filtering applied (`where x.CompanyId == userCompanyId`)
- [ ] Line 154: CreateUser checks user role (Admin-only restriction)
- [ ] Line 253: UpdateUser verifies ownership before modifying
- [ ] Line 353: SetUserStatus restricted to Admin/Manager roles

---

## 4. Input Validation & Data Protection

### 4.1 SQL Injection Prevention Check
**File to Check:** [IT15_Backend/Controllers/*Controller.cs](IT15_Backend/Controllers/UsersController.cs#L70)
```csharp
// Verify all database queries use parameterized queries:
- var user = await _context.Users.FromSqlInterpolated($"SELECT * FROM Users WHERE Id = {id}").FirstOrDefaultAsync();
- LINQ queries (safe by default)
- Never use string concatenation in SQL
```

**Manual Test:**
```powershell
# Look for dangerous SQL patterns
cd c:\IT15_FinalProject\IT15_Backend
findstr /R /I "\".*\+ \|ExecuteSqlRaw\|ExecuteSqlAsync" IT15_Backend/Controllers/*.cs
# Result should be empty or only in safe contexts
```

### 4.2 XSS Prevention Check
**File to Check:** [IT15_POS/src/pages/*](IT15_POS/src/pages)
```javascript
// Verify DOMPurify usage in all user-controlled display:
- import DOMPurify from 'dompurify';
- const cleanHtml = DOMPurify.sanitize(userInput);
- Never use dangerouslySetInnerHTML without sanitization
```

**Manual Search:**
```powershell
cd c:\IT15_FinalProject\IT15_POS
findstr /R "dangerouslySetInnerHTML" src/**/*.jsx
# Should return zero results or only sanitized cases
```

### 4.3 Verify Input Type Validation
**File to Check:** [IT15_Backend/Models/*](IT15_Backend/Models)
```csharp
// Check for DataAnnotations or FluentValidation:
- [Required], [StringLength], [Range], [EmailAddress]
- [Regex] for format validation
- Custom validators for business rules
```

---

## 5. Error Handling & Sensitive Data Protection

### 5.1 Verify Exception Sanitization
**File to Check:** [IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](IT15_Backend/Middleware/GlobalExceptionMiddleware.cs)
**Validation Points:**
- [ ] Line ~40: Stack traces NOT returned to client
- [ ] Line ~45: Trace ID included for audit correlation
- [ ] Line ~50: Generic error messages ("An error occurred") in production
- [ ] Line ~55: Actual error logged to structured logs (Serilog)

**Test Step:**
```bash
# Trigger an error and verify response doesn't leak stack trace
curl -X POST http://localhost:5000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name": null}'

# Response should be: {"message": "An error occurred", "traceId": "..."}
# NOT: {"message": "...NullReferenceException at line 123..."}
```

### 5.2 Verify Logging Sanitization
**Check these files:**
- [IT15_Backend/Controllers/AuthController.cs](IT15_Backend/Controllers/AuthController.cs) - No password logging
- [IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L85) - Logs brute-force attempts without passwords

**Manual Verification:**
```powershell
cd c:\IT15_FinalProject\IT15_Backend
findstr /I "password" IT15_Backend/Controllers/*.cs
# Should only show hashing/comparison, never logging raw passwords
```

---

## 6. Authentication - Brute Force Protection

### 6.1 Verify Login Rate Limiting
**File to Check:** [IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](IT15_Backend/Middleware/LoginRateLimitMiddleware.cs)
**Validation Points:**
- [ ] Line 50: Tracks failed attempts per IP + email
- [ ] Line 85: Locks account after 5 failed attempts
- [ ] Line 85: Alert logged for brute-force detection (ILogger)
- [ ] Line 95: Enforces 5-minute lockout window
- [ ] Line ~100: Returns HTTP 429 (Too Many Requests)

**Middleware Registration Check:**
```powershell
cat c:\IT15_FinalProject\IT15_Backend\IT15_Backend\Program.cs | findstr "LoginRateLimitMiddleware"
# Should show: app.UseMiddleware<LoginRateLimitMiddleware>();
```

**Test Step:**
```bash
# Attempt 5 failed logins from same IP
for i in {1..5}; do
  curl -X POST http://localhost:5000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email": "user@example.com", "password": "wrong"}'
done

# 6th attempt should return 429 Too Many Requests
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "password": "correct"}'
```

### 6.2 Verify Password Hashing
**File to Check:** [IT15_Backend/Controllers/AuthController.cs](IT15_Backend/Controllers/AuthController.cs)
**Validation Points:**
- [ ] Uses BCrypt.Net (Argon2 optional upgrade)
- [ ] Never stores plaintext passwords
- [ ] Never logs passwords in any form

```powershell
cd c:\IT15_FinalProject\IT15_Backend
findstr "BCrypt\|Argon2" IT15_Backend/Controllers/AuthController.cs
# Should find password hashing library
```

---

## 7. Session & Token Security

### 7.1 Verify JWT Token Configuration
**File to Check:** [appsettings.json](IT15_Backend/IT15_Backend/appsettings.json)
```json
// Verify these settings:
{
  "jwt": {
    "key": "your-very-long-secret-key-at-least-32-chars",
    "issuer": "IT15-POS",
    "audience": "IT15-POS-Client",
    "expiration": 3600  // Check token expiry (1 hour reasonable)
  }
}
```

**Validation:**
```powershell
# Check JWT key length
$config = Get-Content c:\IT15_FinalProject\IT15_Backend\IT15_Backend\appsettings.json | ConvertFrom-Json
Write-Host "JWT Key Length: $($config.jwt.key.Length) (should be >= 32)"
```

### 7.2 Test Token Expiration
```bash
# Get a valid token
$response = curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@example.com", "password": "AdminPassword123"}'

$token = $response | jq -r '.token'

# Wait for token to expire (check expiration setting)
# Then attempt to use expired token
curl -X GET http://localhost:5000/api/users \
  -H "Authorization: Bearer $token"

# Should return 401 Unauthorized
```

---

## 8. Network & Transport Security

### 8.1 Verify HTTPS Configuration
**File to Check:** [IT15_Backend/Program.cs](IT15_Backend/Program.cs#L272)
```csharp
// Verify HSTS is enabled:
if (!builder.Environment.IsDevelopment())
{
    app.UseHsts();  // Should exist at line ~272
}
```

**Test:**
```bash
# Check for HTTP Strict-Transport-Security header
curl -i https://your-app-domain.com/api/health

# Response should include:
# Strict-Transport-Security: max-age=31536000; includeSubDomains
```

### 8.2 Verify Security Headers
**File to Check:** [IT15_Backend/Middleware/SecurityHeadersMiddleware.cs](IT15_Backend/Middleware/SecurityHeadersMiddleware.cs)
**Validation Points:**
- [ ] Content-Security-Policy header set
- [ ] X-Content-Type-Options: nosniff
- [ ] X-Frame-Options: DENY
- [ ] X-XSS-Protection header configured

**Test:**
```bash
curl -i http://localhost:5000/api/health

# Response should include:
# Strict-Transport-Security: max-age=31536000
# Content-Security-Policy: default-src 'self'
# X-Content-Type-Options: nosniff
# X-Frame-Options: DENY
```

---

## 9. Access Control & Authorization

### 9.1 Verify Role-Based Access Control
**Test different user roles:**

```bash
# Test as Admin
curl -X POST http://localhost:5000/api/users \
  -H "Authorization: Bearer {admin_token}" \
  -H "Content-Type: application/json" \
  -d '{"name": "Test", "email": "test@example.com", "role": "Admin"}'
# Should succeed (200)

# Test as Cashier
curl -X POST http://localhost:5000/api/users \
  -H "Authorization: Bearer {cashier_token}" \
  -H "Content-Type: application/json" \
  -d '{"name": "Test", "email": "test@example.com", "role": "Admin"}'
# Should fail (403 Forbidden)
```

### 9.2 Verify Tenant Isolation
**Test cross-tenant access prevention:**

```bash
# User from Company A tries to access Company B's data
curl -X GET "http://localhost:5000/api/users?companyId=2" \
  -H "Authorization: Bearer {company_a_user_token}"

# Should return empty or 403 Forbidden, never Company B's users
```

---

## 10. Audit & Monitoring

### 10.1 Verify Audit Logging Middleware
**File to Check:** [IT15_Backend/Controllers/AuditLogsController.cs](IT15_Backend/Controllers/AuditLogsController.cs)
**Check:**
- [ ] All create/update/delete operations logged
- [ ] Logs include: actor, action, resource, timestamp, IP address
- [ ] Logs stored securely in database

**Test:**
```bash
# Perform an action
curl -X PUT http://localhost:5000/api/users/1 \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{"name": "Updated Name"}'

# Verify audit log created
curl -X GET http://localhost:5000/api/audit-logs \
  -H "Authorization: Bearer {admin_token}"

# Response should show the update action with actor details
```

### 10.2 Verify Login Event Tracking
**File to Check:** [IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L85)
**Check:**
- [ ] Successful logins logged
- [ ] Failed login attempts logged with IP
- [ ] Brute-force alerts logged with high priority

**Verify in logs:**
```powershell
# Check application logs (Serilog output)
Get-Content c:\IT15_FinalProject\IT15_Backend\logs\*.log | 
  Select-String "BruteForce|Login|Failed" | 
  Tail -20
```

---

## 11. Automated Security Scanning

### 11.1 Run GitHub Actions Locally (Optional)
```powershell
# Install act (GitHub Actions runner)
# https://github.com/nektos/act

act -j codeql
act -j backend-security
act -j frontend-security
```

**Expected Results:**
- CodeQL: No high/critical findings
- Backend Security: npm/NuGet audits pass
- Frontend Security: lint and npm audit pass

### 11.2 Manual SAST Analysis
```bash
# C# code analysis (if Roslyn analyzers configured)
dotnet build /p:TreatWarningsAsErrors=true

# JavaScript analysis via existing ESLint
npm run lint -- --max-warnings 0
```

---

## 12. Penetration Testing Checklist

### 12.1 Authentication Testing
- [ ] Test with no credentials → Should return 401
- [ ] Test with invalid token format → Should return 401
- [ ] Test with expired token → Should return 401
- [ ] Test with modified token (tampered) → Should return 401

### 12.2 Authorization Testing
- [ ] User cannot access other users' data
- [ ] Admin endpoints blocked for non-admin users
- [ ] Tenant data isolation verified (cross-tenant access blocked)
- [ ] Role-based endpoints tested for each role

### 12.3 Input Validation Testing
- [ ] SQL injection attempt in search: `' OR '1'='1`
- [ ] XSS payload in name field: `<script>alert('xss')</script>`
- [ ] CSRF token present and validated
- [ ] File upload type restriction verified

### 12.4 Rate Limiting Testing
- [ ] Login brute-force blocked after 5 attempts
- [ ] API rate limiting (if configured) triggered appropriately
- [ ] Response codes correct (429 for rate limit, 401 for auth, 403 for authz)

---

## 13. Configuration Validation

### 13.1 Environment-Specific Settings
```powershell
# Development should NOT have:
# - Debug enabled in responses
# - Swagger exposed without auth
# - SQL query logging on all queries
# - Verbose error details

# Production MUST have:
# - HTTPS only
# - HSTS enabled
# - Secure cookie flags
# - Rate limiting active
# - Comprehensive audit logging
```

### 13.2 Database Security
```sql
-- Verify in SQL Server:
-- [ ] All user accounts use least privilege (not SA)
-- [ ] Transparent Data Encryption (TDE) enabled on sensitive tables
-- [ ] Row-Level Security (RLS) configured for multi-tenant data
-- [ ] Regular backups encrypted and stored off-site

SELECT name, is_encrypted FROM sys.databases;
```

---

## 14. Documentation Review

### 14.1 Verify Security Documentation
- [ ] [docs/SECURITY_ARCHITECTURE_IMPLEMENTATION_GUIDE.md](docs/SECURITY_ARCHITECTURE_IMPLEMENTATION_GUIDE.md) exists and is current
- [ ] [docs/SECURITY_IMPLEMENTATION_CHECKLIST.md](docs/SECURITY_IMPLEMENTATION_CHECKLIST.md) maps all 10 criteria with evidence
- [ ] API documentation notes authentication/authorization requirements
- [ ] README.md includes security setup instructions

### 14.2 Review Threat Model
```markdown
Document these threats:
- [ ] SQL Injection: Parameterized queries + input validation
- [ ] XSS: Content Security Policy + DOMPurify
- [ ] CSRF: Token-based verification (if applicable)
- [ ] Authentication Bypass: JWT validation + brute-force protection
- [ ] Authorization Bypass: RBAC + tenant isolation
- [ ] Data Breach: Encryption at rest + HTTPS
- [ ] Insider Threat: Audit logging + separation of duties
- [ ] DoS: Rate limiting + input size validation
```

---

## 15. Post-Deployment Checklist

### 15.1 Production Readiness
- [ ] All secrets stored in secure vault (not in code/config files)
- [ ] Database connection strings encrypted
- [ ] API keys rotated regularly
- [ ] Logging configured to secure location (not local filesystem)
- [ ] Backup and disaster recovery tested
- [ ] CDN/WAF configured (if applicable)

### 15.2 Monitoring & Alerting
- [ ] Alert on brute-force attempts (LoginRateLimitMiddleware logs)
- [ ] Alert on SQL errors (potential injection attacks)
- [ ] Alert on high error rates (potential DoS)
- [ ] Dashboard showing security events
- [ ] Incident response playbook prepared

### 15.3 Compliance
- [ ] Data privacy policy updated (GDPR/CCPA if applicable)
- [ ] User consent mechanisms in place
- [ ] Data retention policies implemented
- [ ] Security audit scheduled annually
- [ ] Penetration testing commissioned

---

## Quick Reference: Security Commands

```powershell
# Frontend Security Check
cd c:\IT15_FinalProject\IT15_POS
npm run lint
npm audit
npm run build

# Backend Security Check
cd c:\IT15_FinalProject\IT15_Backend\IT15_Backend
dotnet build
dotnet list package --vulnerable

# View Security Middleware
cat IT15_Backend\Middleware\JwtContextEnforcementMiddleware.cs
cat IT15_Backend\Middleware\LoginRateLimitMiddleware.cs
cat IT15_Backend\Middleware\SecurityHeadersMiddleware.cs
cat IT15_Backend\Middleware\GlobalExceptionMiddleware.cs

# View Security Configuration
cat IT15_Backend\Program.cs | grep -i "middleware\|jwt\|auth"
cat IT15_Backend\appsettings.json | grep -i "jwt\|security"

# Test Security Headers
$response = Invoke-WebRequest -Uri "http://localhost:5000/api/health" -PassThru
$response.Headers
```

---

## Security Validation Score

After completing all checks above, tally results:

- [ ] All lint checks pass (0 errors)
- [ ] All dependency audits pass (0 critical)
- [ ] JWT enforcement active
- [ ] RBAC properly configured
- [ ] Input validation comprehensive
- [ ] Exception sanitization verified
- [ ] Rate limiting functional
- [ ] Security headers present
- [ ] Audit logging active
- [ ] HTTPS/HSTS enabled

**Score: ___ / 10** ✓ = 8-10 (Excellent), ⚠ = 5-7 (Good, needs improvement), ✗ = 0-4 (Critical issues)

If you score less than 8, review the failed items above and reference the implementation files for corrections.

---

## Getting Help

If any validation fails:
1. Check the referenced file in the "File to Check" section
2. Review the security architecture documentation: [docs/SECURITY_ARCHITECTURE_IMPLEMENTATION_GUIDE.md](docs/SECURITY_ARCHITECTURE_IMPLEMENTATION_GUIDE.md)
3. Verify middleware is wired in [Program.cs](IT15_Backend/Program.cs)
4. Check logs for runtime errors

