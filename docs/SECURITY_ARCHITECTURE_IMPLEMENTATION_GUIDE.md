# Production Security Architecture and Implementation Guide

## Scope
This document defines security requirements and implementation actions for a production-grade application across backend APIs, frontend clients, data stores, CI/CD, and operations.

Security objectives:
- Prevent unauthorized access and data disclosure.
- Maintain tenant isolation and least privilege.
- Detect and respond to suspicious behavior quickly.
- Embed security controls in development and delivery lifecycle.

---

## Implementation Checklist

### 1) Secure Coding Standards
Requirement:
- No hardcoded credentials or secrets in source code.
- Parameterized queries only.
- Secure coding standards for C# and JavaScript enforced in CI.

Implementation:
- Use environment variables and secret stores for keys, tokens, DB credentials.
- Ban string-concatenated SQL and unsafe deserialization patterns.
- Enforce static analysis gates before merge.

Acceptance criteria:
- No secret findings in repository scans.
- No SQL query assembled from untrusted input.
- SAST checks pass on all pull requests.

Recommended tools:
- Gitleaks, TruffleHog, GitHub Secret Scanning
- CodeQL, SonarQube/SonarCloud, SonarLint

---

### 2) Authentication
Requirement:
- Secure login and registration with bcrypt or Argon2 hashing.
- Secure token/session lifecycle with JWT or OAuth2/OIDC.

Implementation:
- Password hashing: bcrypt cost >= 10 or Argon2id with memory-hard settings.
- JWT hardening: short expiry, issuer/audience validation, signed tokens only.
- Optional refresh token rotation with token revocation list.
- MFA for privileged roles.

Acceptance criteria:
- Plaintext passwords never stored or logged.
- Token validation rejects invalid issuer/audience/signature.
- Failed login lockout and brute-force controls are active.

Recommended tools:
- BCrypt.Net, Argon2 libraries
- ASP.NET JWT Bearer middleware
- OAuth2/OIDC providers: Auth0, Azure AD B2C, Keycloak

---

### 3) Authorization (RBAC)
Requirement:
- RBAC enforced on all protected resources.

Implementation:
- Define role matrix per endpoint/action.
- Enforce authorization in controllers, policies, and middleware.
- Enforce tenant ownership checks for all data access paths.

Acceptance criteria:
- Unauthorized role access returns 403.
- Cross-tenant access attempts are blocked.
- Privileged actions are auditable.

Recommended tools:
- ASP.NET Authorization Policies
- OPA (Open Policy Agent) for policy-as-code (optional)

---

### 4) Data Encryption
Requirement:
- AES-256 for sensitive data at rest.
- TLS 1.3 for data in transit.
- Externalized secret management.

Implementation:
- Encrypt sensitive columns/fields with AES-256 keys from secret manager.
- Force HTTPS, enable HSTS, disable weak TLS ciphers/protocols.
- Store secrets only in Vault/KMS/Key Vault, not in code or plain config.

Acceptance criteria:
- Sensitive fields are encrypted before storage where required.
- TLS is enforced for all external traffic.
- Secret rotation procedure exists and is tested.

Recommended tools:
- HashiCorp Vault, Azure Key Vault, AWS KMS/Secrets Manager
- Nginx/Ingress TLS 1.3 configuration

---

### 5) Input Validation and Sanitization
Requirement:
- Strict allow-list validation and sanitization for all inputs.
- Prevent SQLi, XSS, CSRF.

Implementation:
- Validate DTOs with strict format, length, and enum constraints.
- Canonicalize inputs before validation.
- HTML output encoding in UI; avoid unsafe HTML rendering.
- CSRF protection where cookie-based authentication is used.

Acceptance criteria:
- Invalid payloads are rejected with 400.
- Stored and reflected XSS payloads are neutralized.
- SQLi payloads do not alter query behavior.

Recommended tools:
- DataAnnotations / FluentValidation
- DOMPurify (frontend HTML sanitization)
- Anti-CSRF middleware/tokens for cookie auth

---

### 6) Error Handling and Secure Logging
Requirement:
- No stack traces or internal details exposed to end users.
- Structured logs with sensitive data redaction.

Implementation:
- Centralized exception middleware returns generic errors with trace IDs.
- Apply log redaction for credentials, tokens, PII.
- Use structured logging with severity levels and correlation IDs.

Acceptance criteria:
- Client responses do not expose internals.
- Security events are queryable by trace ID and user/IP context.

Recommended tools:
- Serilog, ELK/OpenSearch, Grafana Loki, Azure Monitor

---

### 7) Access Control and Least Privilege
Requirement:
- Principle of Least Privilege for users, services, and data paths.

Implementation:
- Minimal role permissions by default.
- Service accounts scoped to required actions only.
- Deny-by-default route and data access posture.

Acceptance criteria:
- Every route has explicit authz behavior.
- DB/service identities have minimal grants.

Recommended tools:
- IAM role policies, SQL role grants, policy reviews

---

### 8) Auditing and Security Toolchain
Requirement:
- Integrate SAST/DAST/SCA in CI/CD.

Implementation:
- SAST: CodeQL/Sonar on each PR.
- SCA: npm audit, NuGet vulnerability checks.
- DAST: OWASP ZAP baseline against staging/deployed target.
- Block merge on high-severity findings.

Acceptance criteria:
- Security workflow runs on PR and main branch.
- Findings are triaged with SLA by severity.

Recommended tools:
- CodeQL, SonarQube/SonarCloud, Snyk, Dependabot, OWASP ZAP, Bandit (for Python services)

---

### 9) Testing Strategy
Requirement:
- Unit, API, and security tests documented and executed regularly.

Implementation:
- Unit tests for validation, authorization policies, token handling.
- API integration tests for authn/authz and tenant boundaries.
- Security regression tests for lockout, headers, input attacks.

Acceptance criteria:
- Security test suite is part of CI required checks.
- Test coverage includes critical authentication and authorization paths.

Recommended tools:
- xUnit/NUnit, Postman/Newman, k6, ZAP automation

---

### 10) Documentation, Threat Modeling, Incident Response
Requirement:
- Maintain complete security policy, threat model, and IR plan.

Implementation:
- STRIDE-based threat modeling for core modules.
- Incident response playbook with roles, escalation, timelines.
- Data classification and retention policy.

Acceptance criteria:
- Updated threat model for each major release.
- Incident runbook tested via tabletop exercises.

Recommended tools:
- Microsoft Threat Modeling Tool, Miro/Lucidchart, PagerDuty/Opsgenie

---

## Enhanced Security Requirements (Operational Plan)

### Security Headers
- Enforce CSP, HSTS, X-Content-Type-Options, frame and referrer policies.
- Validate header presence using automated API tests.

### Rate Limiting and DoS Protection
- Apply IP and account-aware login throttling.
- Add edge/API gateway rate limits per route class.

### Dependency Management (SCA)
- Automate vulnerability scans for frontend and backend dependencies.
- Require patching or documented exception with risk acceptance.

### Monitoring and Alerting
- Alert on suspicious behavior: repeated failed logins, lockouts, anomaly spikes, token validation failures.
- Forward security logs to SIEM with alert rules.

### Zero-Trust Architecture
- Treat every network boundary as untrusted.
- Authenticate and authorize every internal API/service call.
- Use service identities (mTLS or signed service tokens), short-lived credentials, and policy-based access checks.

---

## How-To: Top 3 Critical Vulnerabilities

### A) SQL Injection (SQLi)
1. Never concatenate user input into SQL strings.
2. Use ORM parameterization or explicit parameters for raw SQL.
3. Validate and allow-list dynamic fields (for sort/filter keys).
4. Add tests using classic SQLi payloads.

C# secure pattern:
```csharp
var user = await db.Users
    .FirstOrDefaultAsync(u => u.Email == inputEmail, cancellationToken);

await db.Database.ExecuteSqlRawAsync(
    "UPDATE Users SET FullName = @name WHERE UserId = @id",
    new SqlParameter("@name", fullName),
    new SqlParameter("@id", userId));
```

Validation checklist:
- No interpolated SQL for untrusted data.
- DB account has least privileges.
- Security tests include SQLi payload corpus.

---

### B) Cross-Site Scripting (XSS)
1. Encode output by default in templates/components.
2. Avoid raw HTML rendering; if required, sanitize with strict allow-list.
3. Enforce CSP to reduce script injection impact.
4. Validate/sanitize rich text at ingestion and output.

Frontend secure pattern:
```javascript
// Avoid dangerouslySetInnerHTML unless sanitized.
import DOMPurify from 'dompurify';

const safeHtml = DOMPurify.sanitize(untrustedHtml, {
  ALLOWED_TAGS: ['b', 'i', 'u', 'p', 'br'],
  ALLOWED_ATTR: []
});
```

Validation checklist:
- Stored/reflected payloads do not execute.
- CSP blocks unauthorized inline/remote script execution where possible.
- Content rendering paths are covered by tests.

---

### C) Authentication Weaknesses
1. Hash passwords with bcrypt/Argon2; no reversible encryption.
2. Enforce strong password policy and lockout after repeated failures.
3. Keep JWT expiry short and validate issuer/audience/signature.
4. Add MFA for admin/superadmin roles.
5. Monitor failed logins and issue alerts.

C# secure pattern:
```csharp
if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
    return Unauthorized(new { message = "Invalid credentials." });
```

Validation checklist:
- Credential stuffing and brute-force attempts are rate-limited.
- Token replay and invalid token scenarios are rejected.
- Security logs include user/IP/trace context without sensitive data.

---

## Category-to-Tool Mapping (Quick Reference)
- Secure Coding: CodeQL, SonarLint/SonarQube, Gitleaks
- Authentication: ASP.NET JWT Bearer, BCrypt.Net, OAuth2/OIDC provider
- Authorization: ASP.NET policies, OPA
- Encryption/Secrets: AES-256 libraries, Vault/Key Vault/KMS
- Input Validation: DataAnnotations, FluentValidation, DOMPurify
- Error Handling/Logging: Serilog + SIEM
- Access Control: IAM least-privilege policies + tenant checks
- Auditing (SAST/DAST/SCA): CodeQL, OWASP ZAP, Snyk, npm audit, dotnet list package --vulnerable
- Testing: xUnit/NUnit, Newman, ZAP automation
- Documentation/IR: Threat model artifacts + incident playbooks

---

## CI/CD Security Gate Baseline
The repository should run a security workflow that includes:
- SAST: CodeQL for C# and JavaScript.
- SCA: npm audit + NuGet vulnerability checks.
- DAST: ZAP baseline scan against staging target URL.
- Build and lint checks as merge prerequisites.

Release policy:
- Block release for critical findings.
- Time-bound SLA for high/medium findings.
- Approved exceptions require documented risk acceptance and compensating controls.
