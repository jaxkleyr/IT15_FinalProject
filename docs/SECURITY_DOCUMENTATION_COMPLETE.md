# IT15 POS Security Documentation (Comprehensive, Criteria-Aligned)

**Project:** IT15 POS System  
**Date Updated:** 2026-05-04  
**System Scope:** `IT15_Backend` (ASP.NET Core / .NET 8), `IT15_POS` (React + Vite), `tests/IT15_Backend.IntegrationTests`

---

## Documentation Structure Used for Every Topic

Each topic below follows the same format:
1. **Objective**
2. **What Is Implemented in the System**
3. **System Evidence (real code snippets that exist)**
4. **Verification Evidence (tests/scans/docs)**
5. **Screenshots to attach in final submission**

---

## 1. Project Overview

### 1.1 Objective
Provide clear and complete context of project purpose, users, and technology stack.

### 1.2 What Is Implemented in the System
- Multi-role point-of-sale and operations platform with tenant/company separation.
- Core modules: authentication, products, inventory, purchase orders, sales, reports, accounting, subscriptions, audits, notifications.
- Security controls are implemented in backend middleware/policies and frontend route guards.

### 1.3 System Evidence (real code)
**Role-based route entry points (frontend)** from `IT15_POS/src/routes/AppRouter.jsx`:
```jsx
authService.isAdmin() ? (
  <Navigate to="/admin/dashboard" replace />
) : authService.isOwner() ? (
  <Navigate to="/owner/dashboard" replace />
) : authService.isManager() ? (
  <Navigate to="/manager/dashboard" replace />
) : authService.isAccounting() ? (
  <Navigate to="/accounting/dashboard" replace />
) : authService.isCashier() ? (
  <Navigate to="/cashier/dashboard" replace />
)
```

### 1.4 Verification Evidence
- Role matrix integration tests: `tests/IT15_Backend.IntegrationTests/RoleMatrixSmokeTests.cs`
- Security and test run artifacts: `docs/test-results/SECURITY_AND_TEST_EVIDENCE.md`

### 1.5 Screenshots to Attach
- `AppRouter.jsx` role redirects
- Terminal output of test suite pass

---

## 2. Secure Coding Documentation

### 2.1 Objective
Show secure coding practices: no hardcoded credentials, safe configuration, secure middleware pipeline, and defensive API coding.

### 2.2 What Is Implemented in the System
- Secrets are externalized from tracked configuration templates.
- Runtime configuration is validated (JWT key required).
- Controllers return safe status codes/messages and avoid raw internal error exposure.
- Sensitive dependencies (PayMongo, JWT, DB) use config-driven values.
- `.gitignore` prevents accidental commit of environment/secrets/build artifacts.

### 2.3 System Evidence (real code)
**No hardcoded secrets in config template** from `IT15_Backend/IT15_Backend/appsettings.json`:
```json
"ConnectionStrings": { "DefaultConnection": "" },
"Jwt": { "Key": "", "Issuer": "", "Audience": "" },
"Captcha": { "SecretKey": "" },
"CloudinarySettings": { "CloudName": "", "ApiKey": "", "ApiSecret": "" },
"PayMongo": { "SecretKey": "", "BaseUrl": "https://api.paymongo.com/v1", "FrontendBaseUrl": "" }
```

**JWT key must exist** from `IT15_Backend/IT15_Backend/Program.cs`:
```csharp
startupLogger.LogError("CRITICAL: Jwt:Key is not configured.");
throw new InvalidOperationException("Jwt:Key is not configured. Ensure it is set in App Settings or Key Vault (minimum 32 characters).");
```

**PayMongo secret retrieved from config (not hardcoded)** from `IT15_Backend/IT15_Backend/Controllers/PayMongoController.cs`:
```csharp
var secretKey = (_config["PayMongo:SecretKey"] ?? string.Empty).Trim();
if (string.IsNullOrWhiteSpace(secretKey))
    throw new InvalidOperationException("PayMongo:SecretKey is not configured.");
```

### 2.4 Verification Evidence
- Security scan/quality references:
  - `docs/CODE_AUDITING_AND_TOOLS.md`
  - `docs/test-results/SECURITY_AND_TEST_EVIDENCE.md`
- Build/test runs are passing in latest verification.

### 2.5 Screenshots to Attach
- `appsettings.json` blank secrets
- `Program.cs` JWT key enforcement
- `PayMongoController.cs` config-based secret retrieval

---

## 3. Authentication & Authorization Documentation

### 3.1 Objective
Explain secure login/registration flow, password handling, JWT validation, and role restrictions.

### 3.2 What Is Implemented in the System
- Anonymous endpoints for login/register/password recovery are explicitly declared.
- Passwords are verified with bcrypt, and new passwords are stored as bcrypt hashes.
- JWT authentication is configured with issuer/audience/lifetime/signing validation.
- Centralized RBAC policies (`SuperAdminOnly`, `StoreAdmin`, `StoreStaff`, etc.).
- Backend endpoints use policy-based authorization attributes.
- Frontend uses role-specific protected route wrappers.

### 3.3 System Evidence (real code)
**Login password verification** from `IT15_Backend/IT15_Backend/Controllers/AuthController.cs`:
```csharp
if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
    return Unauthorized(new { message = "Invalid email or password." });
```

**Registration password hashing** from `IT15_Backend/IT15_Backend/Controllers/AuthController.cs`:
```csharp
var passwordHash = BCrypt.Net.BCrypt.HashPassword(password, workFactor: 10);
```

**JWT validation setup** from `IT15_Backend/IT15_Backend/Program.cs`:
```csharp
options.TokenValidationParameters = new TokenValidationParameters
{
    ValidateIssuer = true,
    ValidateAudience = true,
    ValidateLifetime = true,
    ValidateIssuerSigningKey = true,
    ValidIssuer = builder.Configuration["Jwt:Issuer"],
    ValidAudience = builder.Configuration["Jwt:Audience"],
    IssuerSigningKey = new SymmetricSecurityKey(jwtKeyBytes),
};
```

**Central RBAC policies** from `IT15_Backend/IT15_Backend/Program.cs`:
```csharp
options.AddPolicy("SuperAdminOnly", policy => policy.RequireRole("superadmin"));
options.AddPolicy("StoreAdmin", policy => policy.RequireRole("owner", "admin"));
options.AddPolicy("StoreStaff", policy => policy.RequireRole("owner", "admin", "manager", "cashier", "accounting"));
```

### 3.4 Verification Evidence
- `tests/IT15_Backend.IntegrationTests/RbacTests.cs`
- `tests/IT15_Backend.IntegrationTests/RoleMatrixSmokeTests.cs`
- `tests/IT15_Backend.IntegrationTests/ValidationAndErrorHandlingTests.cs` (auth input failures)

### 3.5 Screenshots to Attach
- AuthController login/register hash/verify lines
- Program JWT + policy block
- Test results for RBAC/auth classes

---

## 4. Data Encryption Documentation

### 4.1 Objective
Document encryption-related protections in storage and transit, with concrete implementation proof.

### 4.2 What Is Implemented in the System
- Password-at-rest protection through bcrypt hash storage.
- Reset-token-at-rest protection via SHA-256 hashing before DB storage.
- JWT integrity/signature through HMAC key in `TokenValidationParameters`.
- Secrets/keys are externalized from source templates.
- HTTPS/TLS expectation is documented in policy and deployment docs.

### 4.3 System Evidence (real code)
**Password hash field model** from `IT15_Backend/IT15_Backend/Models/User.cs`:
```csharp
public string PasswordHash { get; set; } = null!;
```

**Reset token hash model** from `IT15_Backend/IT15_Backend/Models/PasswordResetToken.cs`:
```csharp
public string TokenHash { get; set; } = null!;
```

**Token hashing implementation** from `IT15_Backend/IT15_Backend/Controllers/AuthController.cs`:
```csharp
private static string HashToken(string token)
{
    var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
    return Convert.ToHexString(bytes).ToLowerInvariant();
}
```

### 4.4 Verification Evidence
- Hashing/verification behavior present in auth flow tests and runtime logic.
- Security policy references:
  - `docs/SECURITY_POLICIES_AND_COMPLIANCE_HANDBOOK.md`
  - `docs/AZURE_KEY_VAULT_SETUP.md`
  - `docs/AZURE_APP_SETTINGS.md`

### 4.5 Screenshots to Attach
- DB view showing hashed `PasswordHash` (masked)
- DB view showing hashed `TokenHash` (masked)
- Auth hashing code and JWT validation code

---

## 5. Input Validation & Sanitization Documentation

### 5.1 Objective
Document comprehensive request validation/sanitization and safe rejection behavior.

### 5.2 What Is Implemented in the System
- DTO validation using `DataAnnotations` (`[Required]`, `[EmailAddress]`, `[Range]`, `[MaxLength]`, `[MinLength]`).
- Controller-level business validations for domain rules (e.g., non-zero quantity, positive amounts).
- Invalid payloads return controlled `400`/`415` responses.
- Validation coverage expanded in manager modules and core modules.

### 5.3 System Evidence (real code)
**Auth registration DTO validation** from `IT15_Backend/IT15_Backend/DTOs/RegisterRequest.cs`:
```csharp
[Required]
[EmailAddress]
[MaxLength(80)]
public string BusinessEmail { get; set; } = null!;

[Required]
[MinLength(12)]
public string Password { get; set; } = null!;
```

**Product DTO validation** from `IT15_Backend/IT15_Backend/DTOs/CreateProductRequest.cs`:
```csharp
[Required]
[MaxLength(50)]
public string ProductName { get; set; } = null!;

[Range(0, 9999999)]
public decimal SellingPrice { get; set; }
```

**Manager business validation checks** from `IT15_Backend/IT15_Backend/Controllers/ManagerController.cs`:
```csharp
if (request.ProductId <= 0) return BadRequest(new { message = "ProductId is required." });
if (request.QuantityChange == 0) return BadRequest(new { message = "Quantity change must not be zero." });
if (request.RequestedPrice <= 0) return BadRequest(new { message = "Requested price must be greater than zero." });
if (request.Amount <= 0) return BadRequest(new { message = "Refund amount must be greater than zero." });
```

### 5.4 Verification Evidence
**Input rejection tests** from `tests/IT15_Backend.IntegrationTests/ModuleInputValidationSmokeTests.cs`:
```csharp
Assert.Equal(HttpStatusCode.BadRequest, invBad.StatusCode);
Assert.Equal(HttpStatusCode.BadRequest, priceBad.StatusCode);
Assert.Equal(HttpStatusCode.BadRequest, discountBad.StatusCode);
Assert.Equal(HttpStatusCode.BadRequest, supplierBad.StatusCode);
Assert.Equal(HttpStatusCode.BadRequest, refundBad.StatusCode);
```

- Additional validation/error tests:
  - `tests/IT15_Backend.IntegrationTests/ValidationAndErrorHandlingTests.cs`

### 5.5 Screenshots to Attach
- DTO annotation blocks
- Controller `BadRequest(...)` checks
- Failed request test assertions and results

---

## 6. Error Handling & Logging Documentation

### 6.1 Objective
Demonstrate secure error responses, internal logging, and no sensitive leak in client errors.

### 6.2 What Is Implemented in the System
- Global exception middleware catches unhandled exceptions.
- Client receives sanitized error body.
- Error details are logged with structured logger.
- Login lockout warnings are logged.
- Controller-level safe failure responses are implemented (no raw upstream/internal details in responses for sensitive flows).

### 6.3 System Evidence (real code)
**Global exception protection** from `IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs`:
```csharp
_logger.LogError(ex, "Unhandled exception for {Path}", context.Request.Path);
context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
var body = JsonSerializer.Serialize(new
{
    message = "An error occurred. Please try again later.",
    traceId = context.TraceIdentifier,
});
```

**Rate-limit logging** from `IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs`:
```csharp
_logger.LogWarning(
    "Blocked login attempt due to active lockout. Path={Path} Ip={Ip} Key={Key} RemainingSeconds={RemainingSeconds}",
    path, ip, key, remaining);
```

### 6.4 Verification Evidence
- `tests/IT15_Backend.IntegrationTests/ValidationAndErrorHandlingTests.cs` includes:
  - `GlobalException_DoesNotLeak_ExceptionDetails`
  - `PayMongo_ErrorResponses_DoNotInclude_Details`

### 6.5 Screenshots to Attach
- Middleware error handling code
- Sanitized error response sample
- Test assertions proving no sensitive detail leak

---

## 7. Testing & Auditing Documentation

### 7.1 Objective
Provide complete evidence of security testing and code/dependency auditing.

### 7.2 What Is Implemented in the System
- Automated integration testing suite for RBAC, rate-limiting, validation, and tenant scoping.
- Frontend code quality and dependency scan tooling documented.
- Backend package vulnerability scan documented.
- Security evidence markdown maintained.

### 7.3 System Evidence (real code/results)
**Evidence file** `docs/test-results/SECURITY_AND_TEST_EVIDENCE.md` contains:
```text
npm run lint
npm audit --audit-level=high
dotnet list package --vulnerable
dotnet test tests\IT15_Backend.IntegrationTests\IT15_Backend.IntegrationTests.csproj
Passed!  - Failed: 0, Passed: 18, Skipped: 0, Total: 18
```

**Test coverage classes present**
- `RbacTests.cs`
- `RoleMatrixSmokeTests.cs`
- `RateLimitTests.cs`
- `ValidationAndErrorHandlingTests.cs`
- `ModuleInputValidationSmokeTests.cs`

### 7.4 Verification Evidence
- Latest run status: full integration suite passed (18/18).
- Auditing and tools detail file: `docs/CODE_AUDITING_AND_TOOLS.md`.

### 7.5 Screenshots to Attach
- Terminal output for each scan command
- `dotnet test` pass summary
- Open test files showing security assertions

---

## 8. Security Policies & Compliance Handbook

### 8.1 Objective
Present complete security policies and standards aligned to system controls.

### 8.2 What Is Implemented in the System
- Dedicated handbook document exists with full policy sections.
- Policies include password rules, login attempts, data handling, access control, encryption, logging/monitoring, backup/recovery, compliance declaration.

### 8.3 System Evidence (document proof)
Source document: `docs/SECURITY_POLICIES_AND_COMPLIANCE_HANDBOOK.md`  
Contains sections:
- Password Policy
- Login Attempt Policy
- Data Handling Policy
- Access Control Policy
- Logging & Monitoring Policy
- Backup & Recovery Policy
- Compliance Declaration

### 8.4 Verification Evidence
- Policy document is present and linked to implementation references.
- Technical controls in code (RBAC, lockout, hashing, validation) align with these policy sections.

### 8.5 Screenshots to Attach
- Handbook table of contents
- Each policy heading page
- Compliance declaration block

---

## 9. Incident Response Plan

### 9.1 Objective
Provide formal incident lifecycle process from detection through recovery and post-incident closure.

### 9.2 What Is Implemented in the System
- Full incident response document exists.
- Covers severity classification, team structure, reporting procedures, containment actions, eradication, recovery, post-incident review.
- Includes appendices and checklist.

### 9.3 System Evidence (document proof)
Source document: `docs/INCIDENT_RESPONSE_PLAN.md`  
Contains sections:
- Detection & Reporting
- Analysis & Assessment
- Containment
- Eradication
- Recovery
- Post-Incident Activities

### 9.4 Verification Evidence
- Incident process is documented with actionable steps and templates.
- System logging/rate-limit/auth controls support early detection and response workflow.

### 9.5 Screenshots to Attach
- Incident response table of contents
- Severity matrix section
- Detection/reporting flow
- Containment and recovery checklists

---

## 10. Writing Quality & Technical Presentation

### 10.1 Objective
Ensure documentation quality is professional, structured, and technically accurate.

### 10.2 What Is Implemented in the System
- Security documentation files are organized under `docs/`.
- Technical topics are separated into dedicated files (overview, auditing, policy, incident response, checklist, rubric mapping).
- This document uses uniform section formatting and direct code-based proof.

### 10.3 System Evidence
Documentation files include (non-exhaustive):
- `docs/SECURITY_DOCUMENTATION_COMPLETE.md`
- `docs/SECURITY_RUBRIC_MAPPING.md`
- `docs/SECURITY_POLICIES_AND_COMPLIANCE_HANDBOOK.md`
- `docs/INCIDENT_RESPONSE_PLAN.md`
- `docs/CODE_AUDITING_AND_TOOLS.md`
- `docs/test-results/SECURITY_AND_TEST_EVIDENCE.md`

### 10.4 Verification Evidence
- Documentation cross-references real files and tests in the repository.
- Code snippets used in this report are taken from existing paths.

### 10.5 Screenshots to Attach
- `docs/` folder showing structured documentation set
- Opening pages of each major security document

---

## 11. Security Compliance Handbook (System Rules & Standards)

### 11.1 Objective
Define mandatory operational security rules for all users and administrators.

### 11.2 What Is Implemented in the System
The handbook policy set is already present in `docs/SECURITY_POLICIES_AND_COMPLIANCE_HANDBOOK.md` and includes:
- Password policy
- Login attempt policy
- Data handling policy
- Access control policy
- Logging and monitoring policy
- Backup and recovery policy
- Compliance declaration

Below is implementation mapping for each required policy group.

### 11.3 System Evidence (policy-to-code mapping)

#### PASSWORD POLICY
- **Policy doc evidence:** password section in handbook.
- **Code evidence:** password hash + minimum length validation.
```csharp
[MinLength(12)]
public string Password { get; set; } = null!;
var passwordHash = BCrypt.Net.BCrypt.HashPassword(password, workFactor: 10);
```

#### LOGIN ATTEMPT POLICY
- **Policy doc evidence:** lockout policy in handbook.
- **Code evidence:** lockout threshold and duration.
```csharp
private const int MaxAttempts = 5;
private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);
context.Response.StatusCode = (int)HttpStatusCode.TooManyRequests;
```

#### DATA HANDLING POLICY
- **Policy doc evidence:** data handling and encryption sections in handbook.
- **Code evidence:** hash-only sensitive fields and tenant-bound data access.
```csharp
public string PasswordHash { get; set; } = null!;
public string TokenHash { get; set; } = null!;
```

#### ACCESS CONTROL POLICY
- **Policy doc evidence:** access control section in handbook.
- **Code evidence:** policy-based authorization and role guards.
```csharp
[Authorize(Policy = "StoreOrSuperAdmin")]
[Authorize(Policy = "SuperAdminOnly")]
```

#### LOGGING & MONITORING POLICY
- **Policy doc evidence:** logging policy section in handbook.
- **Code evidence:** middleware logging and exception logging.
```csharp
_logger.LogError(ex, "Unhandled exception for {Path}", context.Request.Path);
_logger.LogWarning("Blocked login attempt due to active lockout...");
```

#### BACKUP & RECOVERY POLICY
- **Policy doc evidence:** backup/recovery section in handbook and incident response recovery section.
- **Reference docs:** `docs/SECURITY_POLICIES_AND_COMPLIANCE_HANDBOOK.md`, `docs/INCIDENT_RESPONSE_PLAN.md`

### 11.4 Verification Evidence
- RBAC, lockout, input validation, and error-handling tests are present and passing.
- Compliance documentation exists and maps to live controls.

### 11.5 Screenshots to Attach
- Each policy heading in handbook
- Mapped code snippet per policy

---

## 12. Complete Topic-Wide Evidence Index (All Related Artifacts)

### 12.1 Objective
Provide one consolidated index so reviewers can verify every claim directly in-system.

### 12.2 Backend Security Core Files
- `IT15_Backend/IT15_Backend/Program.cs`
- `IT15_Backend/IT15_Backend/appsettings.json`
- `IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs`
- `IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs`
- `IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs`
- `IT15_Backend/IT15_Backend/Middleware/SubscriptionModuleAuthorizationMiddleware.cs`
- `IT15_Backend/IT15_Backend/Controllers/AuthController.cs`
- `IT15_Backend/IT15_Backend/Controllers/ManagerController.cs`
- `IT15_Backend/IT15_Backend/Controllers/PayMongoController.cs`
- `IT15_Backend/IT15_Backend/DTOs/*.cs` (validation attributes)
- `IT15_Backend/IT15_Backend/Models/User.cs`
- `IT15_Backend/IT15_Backend/Models/PasswordResetToken.cs`

### 12.3 Frontend Security Files
- `IT15_POS/src/routes/AppRouter.jsx`
- `IT15_POS/src/routes/ProtectedRoute.jsx`
- `IT15_POS/src/routes/AdminProtectedRoute.jsx`
- `IT15_POS/src/routes/OwnerProtectedRoute.jsx`
- `IT15_POS/src/routes/ManagerProtectedRoute.jsx`
- `IT15_POS/src/routes/CashierProtectedRoute.jsx`
- `IT15_POS/src/routes/AccountingProtectedRoute.jsx`

### 12.4 Security Test Files
- `tests/IT15_Backend.IntegrationTests/RbacTests.cs`
- `tests/IT15_Backend.IntegrationTests/RoleMatrixSmokeTests.cs`
- `tests/IT15_Backend.IntegrationTests/RateLimitTests.cs`
- `tests/IT15_Backend.IntegrationTests/ValidationAndErrorHandlingTests.cs`
- `tests/IT15_Backend.IntegrationTests/ModuleInputValidationSmokeTests.cs`

### 12.5 Security Documentation Files
- `docs/test-results/SECURITY_AND_TEST_EVIDENCE.md`
- `docs/CODE_AUDITING_AND_TOOLS.md`
- `docs/SECURITY_POLICIES_AND_COMPLIANCE_HANDBOOK.md`
- `docs/INCIDENT_RESPONSE_PLAN.md`
- `docs/SECURITY_RUBRIC_MAPPING.md`
- `docs/SECURITY_VALIDATION_CHECKLIST.md`

### 12.6 Final Compliance Statement
This document is intentionally exhaustive and cross-linked. All sections are backed by files currently present in the repository, with direct code snippets from those files and matching test/document evidence.

---

## Submission Screenshot Master Checklist

1. `Program.cs` auth + RBAC + middleware pipeline
2. `appsettings.json` blank secrets
3. `AuthController.cs` hash/verify and reset token hash
4. `LoginRateLimitMiddleware.cs` 5 attempts / 15 minutes
5. `GlobalExceptionMiddleware.cs` sanitized 500 response
6. `JwtContextEnforcementMiddleware.cs` tenant mismatch rejection
7. `AppRouter.jsx` and each `*ProtectedRoute.jsx`
8. DTO annotation files (`RegisterRequest`, `CreateProductRequest`, others)
9. `ManagerController.cs` validation and scoped checks
10. Integration tests: RBAC, role matrix, rate limit, validation, module smoke
11. Evidence doc showing scans and `dotnet test` pass
12. Handbook and Incident Response plan key sections
# IT15 POS Security Documentation (Complete Format)

**Project:** IT15 POS System  
**Prepared on:** 2026-05-04  
**Scope:** `IT15_Backend` (.NET 8 / ASP.NET Core), `IT15_POS` (React + Vite), integration tests in `tests/IT15_Backend.IntegrationTests`

---

## 1. Project Overview

### Purpose of the system
IT15 POS is a multi-role point-of-sale and store management system for retail operations. It supports sales, inventory, purchase orders, accounting workflows, reports, subscriptions, and audit logging.

### Intended users
- `superadmin`: platform-level administration and cross-tenant oversight
- `owner/admin`: store-level administration
- `manager`: operational workflows (inventory, approvals, requests)
- `cashier`: transaction-facing POS operations
- `accounting`: accounting and finance-related workflows

### Platform/language used
- Backend: ASP.NET Core Web API (.NET 8, C#), EF Core
- Frontend: React + Vite (JavaScript/JSX)
- Database: SQL Server in non-testing environments, EF Core InMemory for integration tests

---

## 2. Secure Coding Practices Documentation

### How hardcoded credentials were avoided
Sensitive keys/secrets are not committed in plaintext in configuration templates, and runtime secret retrieval is done from configuration providers.

**Proof snippet (`IT15_Backend/IT15_Backend/appsettings.json`):**
```json
{
  "ConnectionStrings": {
    "DefaultConnection": ""
  },
  "Jwt": {
    "Key": "",
    "Issuer": "",
    "Audience": ""
  },
  "Captcha": {
    "SecretKey": ""
  },
  "PayMongo": {
    "SecretKey": "",
    "BaseUrl": "https://api.paymongo.com/v1",
    "FrontendBaseUrl": ""
  }
}
```

**Proof snippet (`IT15_Backend/IT15_Backend/Controllers/PayMongoController.cs`):**
```csharp
private string GetAuthHeader()
{
    var secretKey = (_config["PayMongo:SecretKey"] ?? string.Empty).Trim();
    if (string.IsNullOrWhiteSpace(secretKey))
        throw new InvalidOperationException("PayMongo:SecretKey is not configured.");

    var raw = $"{secretKey}:";
    return Convert.ToBase64String(Encoding.ASCII.GetBytes(raw));
}
```

Additional repository hygiene exists in `.gitignore` (`**/.env`, `**/.env.*`, `**/node_modules/`, `**/bin/`, `**/obj/`).

### Screenshot evidence to attach
- VS Code/Cursor view of `appsettings.json` with blank secret fields
- `PayMongoController.cs` showing `_config["PayMongo:SecretKey"]` lookup

---

## 3. Authentication and Authorization Documentation

### Login/registration process
- Anonymous login/register endpoints are explicitly declared.
- Login validates user existence, active state, and bcrypt password verification.
- Registration hashes the password before persistence.

**Proof snippet (`IT15_Backend/IT15_Backend/Controllers/AuthController.cs`):**
```csharp
[AllowAnonymous]
public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request, CancellationToken cancellationToken = default)
{
    // ...
    if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        return Unauthorized(new { message = "Invalid email or password." });
    // ...
}
```

```csharp
[AllowAnonymous]
public async Task<ActionResult<object>> Register([FromBody] RegisterRequest req, CancellationToken cancellationToken = default)
{
    // ...
    var passwordHash = BCrypt.Net.BCrypt.HashPassword(password, workFactor: 10);
    owner = new User
    {
        PasswordHash = passwordHash,
        Role = "owner",
    };
    // ...
}
```

### Password hashing method
- BCrypt (`BCrypt.Net.BCrypt`) with `workFactor: 10`.

### Roles and access restrictions
- Centralized policy configuration in `Program.cs`.
- Controllers use `[Authorize(Policy = "...")]`.
- Frontend route guards enforce role-specific pages.

**Proof snippet (`IT15_Backend/IT15_Backend/Program.cs`):**
```csharp
builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build();

    options.AddPolicy("SuperAdminOnly", policy => policy.RequireRole("superadmin"));
    options.AddPolicy("StoreAdmin", policy => policy.RequireRole("owner", "admin"));
    options.AddPolicy("StoreStaff", policy => policy.RequireRole("owner", "admin", "manager", "cashier", "accounting"));
    options.AddPolicy("StoreOrSuperAdmin", policy => policy.RequireRole("superadmin", "owner", "admin", "manager", "cashier", "accounting"));
    options.AddPolicy("StoreAdminOrSuperAdmin", policy => policy.RequireRole("superadmin", "owner", "admin"));
});
```

**Proof snippet (`IT15_POS/src/routes/AppRouter.jsx`):**
```jsx
<Route
  path="/admin/*"
  element={
    <AdminProtectedRoute>
      <AdminApp />
    </AdminProtectedRoute>
  }
/>
```

---

## 4. Data Encryption Documentation

### What data is encrypted
- Passwords are hashed (not plaintext) in `User.PasswordHash`.
- Password reset tokens are hashed in `PasswordResetToken.TokenHash`.
- JWTs are signed using HMAC SHA-256 with configured signing key.
- Sensitive transport is configured for HTTPS use and secure token validation.

**Proof snippet (`IT15_Backend/IT15_Backend/Models/User.cs`):**
```csharp
public string PasswordHash { get; set; } = null!;
```

**Proof snippet (`IT15_Backend/IT15_Backend/Models/PasswordResetToken.cs`):**
```csharp
public string TokenHash { get; set; } = null!;
```

**Proof snippet (`IT15_Backend/IT15_Backend/Controllers/AuthController.cs`):**
```csharp
private static string HashToken(string token)
{
    var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
    return Convert.ToHexString(bytes).ToLowerInvariant();
}
```

**Proof snippet (`IT15_Backend/IT15_Backend/Program.cs`):**
```csharp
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
        IssuerSigningKey = new SymmetricSecurityKey(jwtKeyBytes),
    };
});
```

### Screenshots to attach
- Database row (masked) showing bcrypt hash in `Users.PasswordHash`
- Database row (masked) showing hashed value in `PasswordResetTokens.TokenHash`
- JWT config in `Program.cs`

---

## 5. Input Validation and Sanitization Documentation

### What inputs are validated
- Auth and registration DTOs
- Product creation DTOs
- Manager workflow request payloads (inventory adjustment, pricing, discount, supplier requests, refund requests)

### Tools/libraries used
- ASP.NET Core model validation
- `System.ComponentModel.DataAnnotations`
- Explicit business-rule checks in controller actions

**Proof snippet (`IT15_Backend/IT15_Backend/DTOs/RegisterRequest.cs`):**
```csharp
[Required]
[EmailAddress]
[MaxLength(80)]
public string BusinessEmail { get; set; } = null!;

[Required]
[MinLength(12)]
public string Password { get; set; } = null!;
```

**Proof snippet (`IT15_Backend/IT15_Backend/DTOs/CreateProductRequest.cs`):**
```csharp
[Required]
[MaxLength(50)]
public string ProductName { get; set; } = null!;

[Range(0, 9999999)]
public decimal SellingPrice { get; set; }
```

**Proof snippet (`IT15_Backend/IT15_Backend/Controllers/ManagerController.cs`):**
```csharp
if (request.ProductId <= 0) return BadRequest(new { message = "ProductId is required." });
if (request.QuantityChange == 0) return BadRequest(new { message = "Quantity change must not be zero." });
if (string.IsNullOrWhiteSpace(request.ProductName)) return BadRequest(new { message = "Product name is required." });
if (request.RequestedPrice <= 0) return BadRequest(new { message = "Requested price must be greater than zero." });
if (request.Amount <= 0) return BadRequest(new { message = "Refund amount must be greater than zero." });
```

### Proof of rejected invalid inputs
**Proof snippet (`tests/IT15_Backend.IntegrationTests/ModuleInputValidationSmokeTests.cs`):**
```csharp
var invBad = await client.PostAsJsonAsync("/api/manager/inventory/adjustments", new { productId = 0, quantityChange = 0 });
Assert.Equal(HttpStatusCode.BadRequest, invBad.StatusCode);

var priceBad = await client.PostAsJsonAsync("/api/manager/price-requests", new { product_name = "", current_price = -1, requested_price = 0, reason = "x" });
Assert.Equal(HttpStatusCode.BadRequest, priceBad.StatusCode);
```

---

## 6. Error Handling and Logging Documentation

### Error handling strategy
- Global exception middleware catches unhandled exceptions.
- Client receives sanitized response (`message`, `traceId`) without stack traces.
- Internal details are logged server-side.

**Proof snippet (`IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs`):**
```csharp
catch (Exception ex)
{
    _logger.LogError(ex, "Unhandled exception for {Path}", context.Request.Path);
    context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
    context.Response.ContentType = "application/json";
    var body = JsonSerializer.Serialize(new
    {
        message = "An error occurred. Please try again later.",
        traceId = context.TraceIdentifier,
    });
    await context.Response.WriteAsync(body).ConfigureAwait(false);
}
```

### What logs are recorded
- Login failures and lockouts (rate-limit middleware warning logs)
- Unhandled exceptions
- Audit actions from auth and management modules

**Proof snippet (`IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs`):**
```csharp
private const int MaxAttempts = 5;
private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);
// ...
_logger.LogWarning(
    "Blocked login attempt due to active lockout. Path={Path} Ip={Ip} Key={Key} RemainingSeconds={RemainingSeconds}",
    path, ip, key, remaining);
```

### Screenshot evidence to attach
- Terminal/app log output for `Unhandled exception for {Path}`
- Lockout warning log with `TooManyRequests` response

---

## 7. Access Control Documentation

### What pages/routes are protected
- Backend protected by fallback auth policy + endpoint policy attributes.
- Frontend protected routes per role (`AdminProtectedRoute`, `OwnerProtectedRoute`, etc.).

### How unauthorized access is prevented
- Role policy checks via `[Authorize(Policy=...)]`
- Tenant-bound context enforcement via `JwtContextEnforcementMiddleware`
- Cross-company requests rejected with `403`/`404` depending on endpoint logic

**Proof snippet (`IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs`):**
```csharp
if (tokenCompanyId.HasValue &&
    context.Request.Query.TryGetValue("companyId", out var queryCompanyIdRaw) &&
    int.TryParse(queryCompanyIdRaw.ToString(), out var queryCompanyId) &&
    queryCompanyId > 0 &&
    queryCompanyId != tokenCompanyId.Value)
{
    context.Response.StatusCode = StatusCodes.Status403Forbidden;
    await context.Response.WriteAsJsonAsync(new { message = "Company access denied for requested companyId." }).ConfigureAwait(false);
    return;
}
```

**Proof snippet (`tests/IT15_Backend.IntegrationTests/RoleMatrixSmokeTests.cs`):**
```csharp
await AssertStatus(superadmin, "/api/companies", HttpStatusCode.OK);
await AssertStatus(owner, "/api/companies", HttpStatusCode.Forbidden);
await AssertStatus(owner, "/api/products?companyId=2", HttpStatusCode.Forbidden);
```

**Proof snippet (`tests/IT15_Backend.IntegrationTests/ModuleInputValidationSmokeTests.cs`):**
```csharp
var pApprove = await client.PatchAsync($"/api/manager/price-requests/{otherCompanyPriceReq.RequestId}/approve", null);
Assert.Equal(HttpStatusCode.NotFound, pApprove.StatusCode);
```

---

## 8. Code Auditing Tools Documentation

### Tools used
- ESLint (`IT15_POS`)
- npm audit (frontend dependency scan)
- `dotnet list package --vulnerable` (backend dependency scan)
- .NET analyzers during build
- Integration tests as behavior/security verification

### Vulnerabilities detected
- Current documented result: no high/critical vulnerabilities in frontend/backend dependency scans.

### Existing evidence references
- `docs/test-results/SECURITY_AND_TEST_EVIDENCE.md`
- `docs/CODE_AUDITING_AND_TOOLS.md`

### Screenshot evidence to attach
- ESLint run output (`npm run lint`)
- `npm audit --audit-level=high` output
- `dotnet list package --vulnerable` output

---

## 9. Testing Documentation

### Tests conducted
- RBAC and role matrix tests
- Tenant/company access mismatch tests
- Rate limiting tests for repeated login attempts
- Input validation and error handling tests
- Module-level invalid input tests

### Tools used
- xUnit + `WebApplicationFactory<Program>` integration testing
- `dotnet test` for automated suite execution

**Proof snippet (`tests/IT15_Backend.IntegrationTests/RateLimitTests.cs`):**
```csharp
for (int i = 0; i < 8; i++)
{
    var resp = await client.PostAsJsonAsync("/api/auth/login", new { email = "rate@test.com", password = "wrong-password", captchaToken = "" });
    if (resp.StatusCode == HttpStatusCode.TooManyRequests)
    {
        saw429 = true;
        break;
    }
}
Assert.True(saw429, "Expected to observe a 429 Too Many Requests after repeated attempts.");
```

**Recent execution status (verified):**
- `dotnet test tests\IT15_Backend.IntegrationTests\IT15_Backend.IntegrationTests.csproj`
- Result: `Passed!  - Failed: 0, Passed: 18, Skipped: 0, Total: 18`

### Screenshot evidence to attach
- Full `dotnet test` pass output
- Selected test class output for `RoleMatrixSmokeTests` and `ModuleInputValidationSmokeTests`

---

## 10. Security Policies

### Password Policy
- DTO-level minimum password length in registration (`[MinLength(12)]`).
- Passwords stored as bcrypt hash (`workFactor: 10`).

### Login Attempt Policy
- Maximum failed attempts: `5`
- Lockout duration: `15 minutes`
- Lockout and brute-force warnings logged

### Data Handling Policy
- No plaintext password storage (hash-only model)
- Password reset tokens are stored hashed
- Tenant-based data access controls enforced by middleware and policies

**Policy source document:** `docs/SECURITY_POLICIES_AND_COMPLIANCE_HANDBOOK.md`

---

## 11. Incident Response Plan

The incident lifecycle is formally documented and aligned to Detection, Reporting, Containment, and Recovery phases.

### Detection
- Monitoring and security-event detection process defined

### Reporting
- Severity-based response expectations and reporting flow defined

### Containment
- Immediate/short-term/extended containment steps documented

### Recovery
- Backup restore and system recovery procedures defined

**Plan source document:** `docs/INCIDENT_RESPONSE_PLAN.md`

---

## 12. Security Compliance Handbook (System Rules and Standards)

This project already includes a dedicated compliance handbook with rules for:
- Password policy
- Login attempt/lockout policy
- Data handling policy
- Access control policy
- Logging and monitoring policy
- Backup and recovery policy
- Compliance declaration/sign-off

**Handbook source:** `docs/SECURITY_POLICIES_AND_COMPLIANCE_HANDBOOK.md`

### Compliance Declaration
By submitting the project with the above controls and documentation, the team confirms that the listed security policies are implemented and enforced in the current IT15 POS system baseline.

---

## Appendix A - Screenshot Checklist (Attach During Final Submission)

1. `appsettings.json` showing blank secrets and externalized configuration
2. `Program.cs` JWT validation + RBAC policy block
3. `AuthController.cs` bcrypt hash and verify lines
4. `GlobalExceptionMiddleware.cs` sanitized error response block
5. `LoginRateLimitMiddleware.cs` (`MaxAttempts = 5`, lockout logic)
6. `JwtContextEnforcementMiddleware.cs` company mismatch rejection
7. `AppRouter.jsx` role-protected route blocks
8. `ModuleInputValidationSmokeTests.cs` invalid-input assertions
9. `RoleMatrixSmokeTests.cs` RBAC access matrix assertions
10. Terminal outputs for:
   - `npm run lint`
   - `npm audit --audit-level=high`
   - `dotnet list package --vulnerable`
   - `dotnet test ...IntegrationTests.csproj` (18/18 passed)
