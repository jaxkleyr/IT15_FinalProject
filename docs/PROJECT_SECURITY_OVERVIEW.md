# IT15 POS Security Documentation (Rubric Format 1-12)

Document version: 3.0  
Date: April 27, 2026  
Project: IT15 POS (Frontend + Backend)

This document follows the required format from Section 1 to Section 12.  
Each section includes:
- Required explanation
- What is implemented in the system
- Sample secure code
- Exact screenshot targets (what to capture and where)

---

## 1. Project Overview
### 1.1 Purpose Of The System
The IT15 POS system is a multi-role retail management platform designed to handle sales, cashier transactions, inventory, user management, audit logging, and role-based dashboards.

### 1.2 Intended Users
The system serves these user types:
- Superadmin
- Owner/Admin
- Manager
- Cashier
- Accounting

### 1.3 Platform / Language Used
Backend:
- ASP.NET Core (.NET 8), C#
- Entity Framework Core + SQL Server

Frontend:
- React + Vite
- JavaScript / JSX

Evidence locations:
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L1)
- [IT15_Backend/IT15_Backend/IT15_Backend.csproj](../IT15_Backend/IT15_Backend/IT15_Backend.csproj)
- [IT15_POS/package.json](../IT15_POS/package.json)
- [IT15_POS/src/routes/AppRouter.jsx](../IT15_POS/src/routes/AppRouter.jsx#L22)

Screenshot instructions:
1. Open [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L1). Capture imports and startup setup.
2. Open [IT15_POS/package.json](../IT15_POS/package.json). Capture React/Vite dependencies.
3. Open [IT15_POS/src/routes/AppRouter.jsx](../IT15_POS/src/routes/AppRouter.jsx#L22). Capture role-based route usage.

---

## 2. Secure Coding Practices
### 2.1 Secure Practices Applied In This System
Implemented secure practices include:
1. Password hashing using BCrypt (no plaintext password storage)
2. JWT authentication with issuer, audience, and signing key validation
3. Global exception sanitization (no stack trace leakage to clients)
4. Login rate limiting for brute-force mitigation
5. Security headers middleware (CSP, X-Frame-Options, nosniff, etc.)
6. JWT context enforcement middleware to prevent header spoofing
7. Input validation and sanitization in frontend and backend
8. Role and tenant checks before sensitive actions
9. Audit log recording of key security events

Evidence locations:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L112)
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L55)
- [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L24)
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L15)
- [IT15_Backend/IT15_Backend/Middleware/SecurityHeadersMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/SecurityHeadersMiddleware.cs#L13)
- [IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs#L26)
- [IT15_POS/src/services/validationService.js](../IT15_POS/src/services/validationService.js#L25)

### 2.2 Hardcoded Credentials: How Avoided And Current Status
Secure approach used in code:
- JWT settings are read from configuration instead of hardcoding in controller logic.

Current gap that must be acknowledged:
- Some sensitive values are still present in committed configuration/code and need migration to environment secrets.

Evidence of config-based usage:
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L54)

Evidence of hardcoded sensitive values (to remediate):
- [IT15_Backend/IT15_Backend/appsettings.json](../IT15_Backend/IT15_Backend/appsettings.json#L4)
- [IT15_Backend/IT15_Backend/appsettings.json](../IT15_Backend/IT15_Backend/appsettings.json#L7)
- [IT15_Backend/IT15_Backend/appsettings.json](../IT15_Backend/IT15_Backend/appsettings.json#L34)
- [IT15_Backend/IT15_Backend/appsettings.json](../IT15_Backend/IT15_Backend/appsettings.json#L51)
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L211)
- [IT15_POS/src/services/authService.js](../IT15_POS/src/services/authService.js#L21)

### 2.3 Sample Secure Code
```csharp
// Password hash verification during login
if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
    return Unauthorized(new { message = "Invalid email or password." });

// JWT validation setup
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
    };
});
```

Screenshot instructions:
1. Capture BCrypt verify/hash lines:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L112)
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L600)
2. Capture JWT setup in startup:
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L55)
3. Capture anti-spoof middleware logic:
- [IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs#L31)

---

## 3. Authentication And Authorization
### 3.1 Login And Registration Process
Login endpoint:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L86)

Login steps implemented:
1. Validate request body
2. Validate CAPTCHA (if enabled)
3. Find user by email
4. Check active status
5. Verify password hash (BCrypt)
6. Write audit log entry
7. Return signed JWT

Registration endpoint:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L517)

Registration steps implemented:
1. Field validation and length constraints
2. Duplicate checks (user/company email)
3. Transactional create of company and owner account
4. Owner password hashed with BCrypt
5. Audit log insertion

### 3.2 Password Hashing
- BCrypt with work factor 10 is used for password creation/update.

Evidence:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L600)
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L808)

### 3.3 User Roles And Access Restrictions
Backend role/tenant restrictions:
- [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L24)
- [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L68)
- [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L199)

Frontend role route guards:
- [IT15_POS/src/routes/AdminProtectedRoute.jsx](../IT15_POS/src/routes/AdminProtectedRoute.jsx#L4)
- [IT15_POS/src/routes/OwnerProtectedRoute.jsx](../IT15_POS/src/routes/OwnerProtectedRoute.jsx#L4)
- [IT15_POS/src/routes/ManagerProtectedRoute.jsx](../IT15_POS/src/routes/ManagerProtectedRoute.jsx#L4)
- [IT15_POS/src/routes/CashierProtectedRoute.jsx](../IT15_POS/src/routes/CashierProtectedRoute.jsx#L4)
- [IT15_POS/src/routes/AccountingProtectedRoute.jsx](../IT15_POS/src/routes/AccountingProtectedRoute.jsx#L4)

Sample secure code:
```csharp
if (!actor.IsSuperAdmin)
{
    if (actor.IsOwnerOrAdmin)
    {
        if (!actor.CompanyId.HasValue || user.CompanyId != actor.CompanyId.Value)
            return Forbid();
    }
    else if (!isSelf)
    {
        return Forbid();
    }
}
```

Screenshot instructions:
1. Capture login endpoint and hash verification:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L90)
2. Capture role guard in backend:
- [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L253)
3. Capture frontend protected route behavior:
- [IT15_POS/src/routes/AppRouter.jsx](../IT15_POS/src/routes/AppRouter.jsx#L77)

---

## 4. Data Encryption
### 4.1 What Data Is Encrypted / Hashed
Implemented:
- User passwords are hashed using BCrypt
- Password reset tokens are hashed using SHA-256 before storing
- JWT tokens are signed and validated with configured signing key
- HTTPS redirection + HSTS applied in non-development environment

Evidence:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L600)
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L889)
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L70)
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L272)

### 4.2 Encryption Method / Library Used
- BCrypt.Net: password hashing
- System.Security.Cryptography SHA256: reset token hashing
- Microsoft JWT stack: token signing/validation

Sample secure code:
```csharp
private static string HashToken(string token)
{
    var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
    return Convert.ToHexString(bytes).ToLowerInvariant();
}
```

### 4.3 Screenshots Of Encrypted Data In Database
What to capture:
1. Password hash column mapping in model:
- [IT15_Backend/IT15_Backend/Data/AppDbContext.cs](../IT15_Backend/IT15_Backend/Data/AppDbContext.cs#L920)
2. Reset token hash column mapping:
- [IT15_Backend/IT15_Backend/Data/AppDbContext.cs](../IT15_Backend/IT15_Backend/Data/AppDbContext.cs#L431)
3. Database query results showing hashed values:
- `SELECT TOP 20 user_id, email, password_hash FROM Users;`
- `SELECT TOP 20 password_reset_token_id, user_id, token_hash FROM Password_Reset_Tokens;`

Important accuracy note:
- Current connection string contains `Encrypt=False` and should be corrected for full transport security.
- Evidence: [IT15_Backend/IT15_Backend/appsettings.json](../IT15_Backend/IT15_Backend/appsettings.json#L4)

---

## 5. Input Validation And Sanitization
### 5.1 What Inputs Are Validated
Frontend validates/sanitizes:
- Email format and password length on login
- Registration text inputs (sanitized)
- SQL injection pattern detection before submit
- HTML sanitization for display-safe output

Backend validates:
- Required request fields
- Password length
- Email format in reset flows
- Contact number and length constraints in registration

Evidence:
- [IT15_POS/src/pages/LoginPage.jsx](../IT15_POS/src/pages/LoginPage.jsx#L101)
- [IT15_POS/src/pages/RegisterPage.jsx](../IT15_POS/src/pages/RegisterPage.jsx#L443)
- [IT15_POS/src/services/validationService.js](../IT15_POS/src/services/validationService.js#L25)
- [IT15_POS/src/services/validationService.js](../IT15_POS/src/services/validationService.js#L104)
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L526)
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L692)

### 5.2 Tools / Libraries Used
- Custom validation service (`validationService.js`)
- Regex validation in backend and frontend
- Sanitization helpers (`sanitizeHTML`, `sanitizeText`, `sanitizeObject`)

### 5.3 Sample Secure Code
```javascript
export function sanitizeText(input) {
  if (input === null || input === undefined) return ''
  return String(input)
    .replace(/<[^>]*>/g, '')
    .replace(/[<>'"]/g, '')
    .trim()
}
```

Screenshot instructions:
1. Capture validation rules and sanitizers:
- [IT15_POS/src/services/validationService.js](../IT15_POS/src/services/validationService.js#L25)
2. Capture registration sanitization before API call:
- [IT15_POS/src/pages/RegisterPage.jsx](../IT15_POS/src/pages/RegisterPage.jsx#L443)
3. Capture backend invalid-input rejections:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L534)
4. Capture rejected invalid input screen by entering bad email/password in UI.

---

## 6. Error Handling And Logging
### 6.1 Error Handling Strategy
- Global exception middleware catches unhandled exceptions.
- Client receives sanitized JSON error and traceId.
- Internal error details go to logs.

Evidence:
- [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L24)

### 6.2 Logs Recorded
Observed logs include:
- Unhandled exceptions
- Brute-force lockout warnings
- Authentication events
- Audit log records in database

Evidence:
- [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L30)
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L54)
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L116)
- [IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs](../IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs#L41)

Sample secure code:
```csharp
catch (Exception ex)
{
    _logger.LogError(ex, "Unhandled exception for {Path}", context.Request.Path);
    context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
    await context.Response.WriteAsync(JsonSerializer.Serialize(new
    {
        message = "An error occurred. Please try again later.",
        traceId = context.TraceIdentifier,
    }));
}
```

Screenshot instructions:
1. Capture middleware error response structure:
- [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L30)
2. Trigger failed logins and capture warning logs:
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L84)
3. Capture audit log API output:
- [IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs](../IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs#L62)

---

## 7. Access Control
### 7.1 What Pages Are Protected
Frontend protected areas:
- `/admin/*`
- `/owner/*`
- `/manager/*`
- `/cashier/*`
- `/accounting/*`

Evidence:
- [IT15_POS/src/routes/AppRouter.jsx](../IT15_POS/src/routes/AppRouter.jsx#L77)

Backend protected APIs:
- Controllers marked with `[Authorize]`
- Global fallback authorization policy

Evidence:
- [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L12)
- [IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs](../IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs#L8)
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L74)

### 7.2 How Unauthorized Access Is Prevented
1. Frontend checks authentication before rendering protected pages
2. Frontend checks role-specific access and redirects mismatch
3. Backend enforces auth and validates JWT claims
4. Backend verifies tenant/company ownership for restricted actions

Sample secure code:
```csharp
if (!actor.IsSuperAdmin)
{
    if (!actor.CompanyId.HasValue || user.CompanyId != actor.CompanyId.Value)
        return Forbid();
}
```

Screenshot instructions:
1. Open admin route as non-admin and capture redirect result.
2. Call protected API without token and capture denied response.
3. Capture code proofs:
- [IT15_POS/src/routes/AdminProtectedRoute.jsx](../IT15_POS/src/routes/AdminProtectedRoute.jsx#L8)
- [IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs#L31)

---

## 8. Code Auditing Tools
### 8.1 Auditing Tools Used
Used in this system:
- ESLint (frontend static analysis)
- npm audit (frontend dependency vulnerability scanning)
- dotnet build (build/compile checks)
- dotnet list package --vulnerable --include-transitive (backend dependency scan)
- GitHub CodeQL workflow (SAST)
- OWASP ZAP baseline job in CI (optional)

Not currently used in this repository:
- SonarLint
- Bandit (Python-focused; backend is C#)

Evidence:
- [IT15_POS/eslint.config.js](../IT15_POS/eslint.config.js#L1)
- [.github/workflows/security-ci.yml](../.github/workflows/security-ci.yml#L1)

### 8.2 Vulnerabilities Detected
Current frontend npm audit findings:
- 1 critical
- 3 high
- 3 moderate

Examples detected:
- jspdf (critical)
- flatted, minimatch, picomatch (high)
- dompurify, brace-expansion, postcss (moderate)

Current backend NuGet vulnerability scan:
- No vulnerable packages found

### 8.3 Screenshot Instructions For Scan Results
Capture terminal output of these commands:
1. `Set-Location c:\IT15_FinalProject\IT15_POS; npm run lint; Write-Host "LINT_EXIT=$LASTEXITCODE"`
2. `Set-Location c:\IT15_FinalProject\IT15_POS; npm audit --audit-level=high; Write-Host "AUDIT_EXIT=$LASTEXITCODE"`
3. `Set-Location c:\IT15_FinalProject\IT15_Backend\IT15_Backend; dotnet build`
4. `Set-Location c:\IT15_FinalProject\IT15_Backend\IT15_Backend; dotnet list package --vulnerable --include-transitive`

---

## 9. Testing
### 9.1 What Tests Were Conducted
Currently verifiable testing in this project:
1. Frontend lint/static quality test
2. Frontend dependency vulnerability test
3. Backend build verification
4. Backend dependency vulnerability test
5. Manual authentication and protected-route/API checks

### 9.2 Tools Used
Used:
- ESLint
- npm audit
- dotnet build
- dotnet list package --vulnerable
- Postman/manual API calls (recommended for endpoint proof)

Not found as committed automated suites:
- Jest test files
- PyTest files

### 9.3 Sample Test Evidence Steps
Postman/manual cases to execute:
1. Login success (valid credentials)
2. Login failure (invalid credentials)
3. Protected API without token (unauthorized)
4. Role-restricted page access attempt (redirect/deny)

Screenshot instructions:
1. Capture successful login API response from Postman.
2. Capture failed login response from Postman.
3. Capture unauthorized response for protected endpoint.
4. Capture terminal outputs of lint/build/vulnerability commands.

---

## 10. Security Policies
### 10.1 Password Policy
Policy standard (target):
- Minimum 10 or 12 characters (must be consistent everywhere)
- At least one uppercase, one lowercase, one number, one special character
- No username/name in password
- Rotation policy defined (ex: every 90 days)

Implementation evidence:
- Frontend password strength helper:
  - [IT15_POS/src/services/validationService.js](../IT15_POS/src/services/validationService.js#L133)
- Backend minimum checks:
  - [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L165)
  - [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L534)

Note:
- Current minimum-length enforcement is inconsistent (8 and 12). Must be unified.

### 10.2 Login Attempt Policy
Implemented policy in code:
- Maximum failed attempts: 5
- Lockout duration: 5 minutes
- Tracking window: 10 minutes
- Retry-After header sent when locked

Evidence:
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L15)
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L56)

### 10.3 Data Handling Policy
Current enforced controls:
- Auth required by default for API endpoints
- Role + tenant checks in sensitive operations
- Audit logs for important actions
- Security headers on responses

Evidence:
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L74)
- [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L68)
- [IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs](../IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs#L62)
- [IT15_Backend/IT15_Backend/Middleware/SecurityHeadersMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/SecurityHeadersMiddleware.cs#L13)

Screenshot instructions:
1. Capture password policy logic in validation and backend checks.
2. Capture rate-limit lockout constants and response handling.
3. Capture tenant restriction logic in UsersController.

---

## 11. Incident Response Plan
### 11.1 Detection
Detection signals available in implementation:
- Brute-force lockout warnings
- Unhandled exception logs
- Audit log event creation

Evidence:
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L84)
- [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L30)
- [IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs](../IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs#L41)

### 11.2 Reporting
Reporting workflow:
1. Security event logged by middleware/controller
2. Event visible through logs and audit endpoints
3. Team reviews and escalates based on severity

### 11.3 Containment
Containment mechanisms:
- Reject spoofed header/company context mismatch
- Lock account attempt flow temporarily after repeated failures
- Keep protected API behind authentication and role checks

Evidence:
- [IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs#L31)
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L44)
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L74)

### 11.4 Recovery
Recovery-related controls:
- Sanitized error responses with traceId for diagnosis
- Password reset flow with token hashing, expiry, and one-time usage

Evidence:
- [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L30)
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L704)
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L808)

Screenshot instructions:
1. Capture lockout response after repeated login failures.
2. Capture traceId-based error response.
3. Capture password-reset token handling code and DB hash mapping.

---

## 12. Security Compliance Handbook (System Rules And Standards)
This section defines official security rules users must follow when using the system.

### 12.1 Password Policy
Rules:
1. Password must be at least 12 characters.
2. Must include uppercase, lowercase, number, and special character.
3. Must not contain username or personal name.
4. Password reuse is discouraged; last 5 passwords should be blocked (recommended enhancement).
5. Password should be rotated periodically (recommended policy: 90 days).

Implementation references:
- [IT15_POS/src/services/validationService.js](../IT15_POS/src/services/validationService.js#L133)
- [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L165)

### 12.2 Login Attempt Policy
Rules:
1. Maximum 5 failed attempts.
2. Temporary lockout is enforced after threshold.
3. Failed attempts are logged.
4. Retry timing is communicated to clients.

Implementation references:
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L15)
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L58)

### 12.3 Data Handling Policy
Rules:
1. Sensitive credentials and secrets must not be hardcoded in source.
2. Passwords and reset tokens must be stored hashed.
3. Data access must be role- and tenant-scoped.
4. API access must require authentication by default.
5. Security-relevant actions must be logged/audited.

Implementation references:
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L600)
- [IT15_Backend/IT15_Backend/Controllers/UsersController.cs](../IT15_Backend/IT15_Backend/Controllers/UsersController.cs#L68)
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L74)
- [IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs](../IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs#L62)

### 12.4 Access Control Policy
Rules:
1. Route access must match authenticated role.
2. Backend operations must verify role and company context.
3. Unauthorized access attempts must be denied.

Implementation references:
- [IT15_POS/src/routes/AppRouter.jsx](../IT15_POS/src/routes/AppRouter.jsx#L77)
- [IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs#L31)

### 12.5 Logging And Monitoring Policy
Rules:
1. Authentication, security warnings, and errors must be logged.
2. Audit trail must capture critical user actions.
3. Logs should be reviewed and escalated based on severity.

Implementation references:
- [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L30)
- [IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs#L84)
- [IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs](../IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs#L41)

### 12.6 Backup And Recovery Policy
Required operations policy (to be enforced by deployment/ops):
1. Weekly full backups and periodic restore tests
2. Backup encryption and controlled access
3. Recovery runbook with responsibilities and escalation path

Note:
- Backup automation evidence is not directly present in this code repository and should be documented from deployment/operations artifacts.

### 12.7 Compliance Declaration
By using and submitting this system, stakeholders acknowledge that all listed security policies are required, and any open gaps (for example secret management and dependency vulnerabilities) must be remediated before final production sign-off.

Screenshot instructions:
1. Capture each policy enforcement point in referenced files.
2. Capture command outputs proving active monitoring checks:
- `npm run lint`
- `npm audit --audit-level=high`
- `dotnet build`
- `dotnet list package --vulnerable --include-transitive`

---

## Appendix A: Master Screenshot Map
Use this quick map for your final report screenshots.

1. Project overview and platform
- [IT15_Backend/IT15_Backend/Program.cs](../IT15_Backend/IT15_Backend/Program.cs#L1)
- [IT15_POS/package.json](../IT15_POS/package.json)

2. Secure coding implementation
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L112)
- [IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs#L31)
- [IT15_Backend/IT15_Backend/Middleware/SecurityHeadersMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/SecurityHeadersMiddleware.cs#L13)

3. Authentication and role restrictions
- [IT15_Backend/IT15_Backend/Controllers/AuthController.cs](../IT15_Backend/IT15_Backend/Controllers/AuthController.cs#L86)
- [IT15_POS/src/routes/AppRouter.jsx](../IT15_POS/src/routes/AppRouter.jsx#L77)

4. Encryption and hashing evidence
- [IT15_Backend/IT15_Backend/Data/AppDbContext.cs](../IT15_Backend/IT15_Backend/Data/AppDbContext.cs#L920)
- [IT15_Backend/IT15_Backend/Data/AppDbContext.cs](../IT15_Backend/IT15_Backend/Data/AppDbContext.cs#L431)

5. Validation and sanitization
- [IT15_POS/src/services/validationService.js](../IT15_POS/src/services/validationService.js#L25)
- [IT15_POS/src/pages/RegisterPage.jsx](../IT15_POS/src/pages/RegisterPage.jsx#L443)

6. Error handling and logs
- [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](../IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L24)
- [IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs](../IT15_Backend/IT15_Backend/Controllers/AuditLogsController.cs#L62)

7. Audit tools and test outputs
- Terminal output for lint/audit/build/vulnerability scan commands listed in Sections 8 and 9
