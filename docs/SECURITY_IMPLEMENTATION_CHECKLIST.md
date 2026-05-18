# Security Implementation Checklist (Criteria 1-10)

This document maps the security criteria to concrete implementation in the current system.

## 1) Secure Coding Practices
- Parameterized EF Core queries are used instead of string-concatenated SQL for normal CRUD flows.
- Raw SQL usage is limited to controlled startup schema checks and parameterized update operations.
- Global exception middleware logs server-side exceptions and returns a sanitized response body.
- Security headers middleware applies baseline browser protections for all responses.

Evidence:
- IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs
- IT15_Backend/IT15_Backend/Middleware/SecurityHeadersMiddleware.cs
- IT15_Backend/IT15_Backend/Controllers/AuthController.cs
- IT15_Backend/IT15_Backend/Program.cs

## 2) Authentication System
- JWT bearer authentication is configured and validated for issuer, audience, signature, and lifetime.
- Passwords are stored and verified with BCrypt (work factor based hashing).
- Google login/token validation flow is implemented.
- Login endpoint is protected by server-side captcha verification and rate limiting.

Evidence:
- IT15_Backend/IT15_Backend/Program.cs
- IT15_Backend/IT15_Backend/Controllers/AuthController.cs
- IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs

## 3) Authorization and Role Management
- Controller-level authorization is enforced via [Authorize] on protected modules.
- JWT fallback authorization policy requires authentication by default.
- User management now enforces role/tenant boundaries (superadmin vs owner/admin vs standard user).
- Subscription module authorization middleware gates module access based on enabled plan modules.

Evidence:
- IT15_Backend/IT15_Backend/Program.cs
- IT15_Backend/IT15_Backend/Controllers/UsersController.cs
- IT15_Backend/IT15_Backend/Middleware/SubscriptionModuleAuthorizationMiddleware.cs

## 4) Data Encryption
- Passwords are one-way hashed via BCrypt.
- Password reset tokens are SHA-256 hashed before database storage.
- JWT tokens are signed with HMAC SHA-256.
- HTTPS redirection and HSTS are enforced in non-development environments.

Evidence:
- IT15_Backend/IT15_Backend/Controllers/AuthController.cs
- IT15_Backend/IT15_Backend/Program.cs

## 5) Input Validation and Sanitization
- DTO validation attributes are used for request shape, length, and format constraints.
- Explicit validation checks are in place for required fields and password policy in critical endpoints.
- Login rate limiter safely parses request body with buffering and does not trust malformed payloads.

Evidence:
- IT15_Backend/IT15_Backend/DTOs/CreateUserRequest.cs
- IT15_Backend/IT15_Backend/DTOs/UpdateUserRequest.cs
- IT15_Backend/IT15_Backend/Controllers/AuthController.cs
- IT15_Backend/IT15_Backend/Controllers/UsersController.cs
- IT15_Backend/IT15_Backend/Middleware/LoginRateLimitMiddleware.cs

## 6) Error Handling and Logging
- Centralized global exception handling returns consistent 500 responses.
- Sensitive exception internals are not exposed to API clients.
- Errors are logged with route context and structured logger placeholders.

Evidence:
- IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs
- IT15_Backend/IT15_Backend/Controllers/AuthController.cs
- IT15_Backend/IT15_Backend/Controllers/HealthController.cs

## 7) Access Control and Data Protection
- JWT context enforcement middleware prevents spoofed X-User-Id/X-Company-Id headers.
- Middleware also blocks cross-tenant query companyId mismatch against JWT claim context.
- User endpoints enforce self-only access for standard users and tenant-bound access for owner/admin.

Evidence:
- IT15_Backend/IT15_Backend/Middleware/JwtContextEnforcementMiddleware.cs
- IT15_Backend/IT15_Backend/Controllers/UsersController.cs

## 8) Code Auditing Tools Implementation
Required recurring checks:

Backend:
- dotnet build
- dotnet list package --vulnerable
- dotnet list package --outdated

Frontend:
- npm run lint
- npm audit --production

Recommended IDE tools:
- SonarLint (for C# and JavaScript/React)
- ESLint (already configured in IT15_POS)

Evidence:
- IT15_POS/package.json
- IT15_Backend/IT15_Backend/IT15_Backend.csproj

## 9) Testing Implementation
Minimum security test set to run for each release:
- Authentication tests: valid/invalid login, locked account, captcha failure, brute-force lockout behavior.
- Authorization tests: role restrictions and tenant boundary checks.
- Input validation tests: invalid payloads, oversized fields, malformed email/contact values.
- Error handling tests: verify sanitized 500 responses and trace ID presence.
- Password reset tests: token creation, token hashing, token expiry, token one-time use.

Suggested execution:
- Add CI pipeline stage to run backend build, dependency audit, frontend lint, and API security regression tests.

## 10) Security Policies and Documentation
- Keep this checklist versioned and updated after each security-related change.
- Maintain incident response notes (detection, containment, recovery, post-incident review).
- Keep threat considerations updated for authentication, tenant isolation, and data exposure risks.

Operational policy baseline:
- Use strong JWT secret management through environment/configuration controls.
- Do not return stack traces or internal exception details to clients.
- Review vulnerable dependencies before deployment.
- Enforce least privilege by role and tenant ownership boundaries.
