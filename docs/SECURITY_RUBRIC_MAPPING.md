# Security Rubric Mapping

This document maps the requested rubric criteria to where they are implemented (or planned) in the repository, with evidence and the specific "Excellent" requirement addressed.

1) Secure Coding
- Section: 1
- Requirement: Uses parameterized queries/prepared statements; no hardcoded credentials.
- Where it lives: Backend uses Entity Framework Core which issues parameterized queries. See [IT15_Backend/IT15_Backend/Program.cs](IT15_Backend/IT15_Backend/Program.cs#L1) for DB context registration and [IT15_Backend/IT15_Backend/Data](IT15_Backend/IT15_Backend/Data) for `AppDbContext` usage.
- Status: Implemented (EF Core prevents SQL injection when used correctly). Hardcoded credential placeholders exist in `appsettings.json` and MUST be replaced by App Settings/Key Vault in production. See [IT15_Backend/IT15_Backend/appsettings.json](IT15_Backend/IT15_Backend/appsettings.json#L1).
- Excellent evidence: All DB access uses EF Core `DbContext` patterns; no raw concatenated SQL in controllers (spot-check controllers in [IT15_Backend/IT15_Backend/Controllers](IT15_Backend/IT15_Backend/Controllers#L1)).

2) Auth System
- Section: 2
- Requirement: Secure login/registration; proper password hashing (Argon2/bcrypt).
- Where it lives: Passwords are hashed with BCrypt in seeding code in `Program.cs` and user management logic in `IT15_Backend/IT15_Backend/Models` and services. See usage: [IT15_Backend/IT15_Backend/Program.cs](IT15_Backend/IT15_Backend/Program.cs#L1) (calls to `BCrypt.Net.BCrypt.HashPassword`).
- Status: Implemented (bcrypt). To reach "Excellent", consider migrating to Argon2 via `Konscious.Security.Cryptography` for new systems.

3) Auth & Roles
- Section: 2 & 3
- Requirement: RBAC enforced across all resources.
- Where it lives: `Program.cs` registers authentication and a fallback authorization policy which requires authenticated users by default. See [IT15_Backend/IT15_Backend/Program.cs](IT15_Backend/IT15_Backend/Program.cs#L1). Individual controllers contain `[Authorize]` attributes and role checks in business logic.
- Status: Partially implemented. Action: Add explicit role-based policies and examples (see docs/IMPLEMENT_RBAC.md).
- Excellent evidence: Fallback policy exists; to be excellent, add centralized role policies and unit tests validating role restrictions for each sensitive endpoint.

4) Data Encryption
- Section: 3
- Requirement: Encryption in transit (TLS) and storage (AES-256); keys managed outside code.
- Where it lives: TLS termination is expected at App Service / front-door (see docs/AZURE_APP_SETTINGS.md). Secrets placeholders exist in `appsettings.json` and guidance recommends Key Vault usage.
- Status: Partially implemented. Action: Use Azure Key Vault references in App Settings and enable Transparent Data Encryption on the SQL DB; encrypt sensitive fields at rest using application-level AES-256 with keys stored in Key Vault.

5) Input Validation
- Section: 1
- Requirement: Mitigation of XSS and SQLi through comprehensive sanitization.
- Where it lives: EF Core prevents SQLi in general; controllers should validate inputs. Frontend has ESLint and input handling in `IT15_POS/src`.
- Status: Needs audit. Action: Add centralized model validation attributes (`[Required]`, `[StringLength]`), use `IInputFormatter`/model binders, and implement output encoding for views. Add tests in `tests/`.

6) Error & Logging
- Section: 4
- Requirement: Secure error handling (no data leaks in errors); proper monitoring.
- Where it lives: `GlobalExceptionMiddleware` exists: [IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs](IT15_Backend/IT15_Backend/Middleware/GlobalExceptionMiddleware.cs#L1). App Service logging instructions: [docs/AZURE_APP_SETTINGS.md](docs/AZURE_APP_SETTINGS.md#L1). Rate-limit logging guidance added in [docs/RATE_LIMIT_MONITORING.md](docs/RATE_LIMIT_MONITORING.md#L1).
- Status: Implemented; ensure production logging redacts PII. Action: Configure structured logging to Log Analytics and set retention/PII redaction.

7) Access Control
- Section: 3
- Requirement: Protection of all sensitive routes/pages; users only access authorized data.
- Where it lives: Controllers decorated with `[Authorize]`; JWT authentication configured in `Program.cs`. See [IT15_Backend/IT15_Backend/Program.cs](IT15_Backend/IT15_Backend/Program.cs#L1).
- Status: Partially implemented. Action: Add policy-based authorization, document per-endpoint required roles in API docs, and add tests to verify unauthorized access is denied.

8) Code Auditing
- Section: 1
- Requirement: Explicit mention of SonarLint, ESLint, Bandit, and Dependency Audits.
- Where it lives: Frontend already includes `eslint.config.js` in `IT15_POS`. Added docs: [docs/CODE_AUDIT_TOOLS.md](docs/CODE_AUDIT_TOOLS.md#L1) and `.github/dependabot.yml` for dependency updates.
- Status: Implemented (docs + tools). Action: Add SonarCloud pipeline or run SonarLint in CI for the backend; run Bandit if Python components are added.

9) Testing
- Section: 4
- Requirement: Implementation of Unit, API, and Security testing with documented results.
- Where it lives: Test projects may not exist in the repo. Added guidance: [docs/SECURITY_TESTING.md](docs/SECURITY_TESTING.md#L1).
- Status: Needs implementation. Action: Create `tests/` projects for backend unit tests, integration tests using `WebApplicationFactory`, and security tests (fuzzing/auth brute-force simulations). Store results under `docs/test-results/`.

10) Policies
- Section: 5
- Requirement: Includes Threat Considerations, Checklists, and an Incident Response Plan.
- Where it lives: Project contains `docs/INCIDENT_RESPONSE_PLAN.md` and other security documentation under `docs/`. The rate-limit SOP and monitoring docs were added to strengthen policy coverage.
- Status: Implemented; ensure Incident Response references playbooks for rate-limit and SOC escalation.

---
Recommended next steps (prioritized):
1. Replace placeholder secrets in `appsettings.json` with Azure App Settings / Key Vault references. See [docs/AZURE_APP_SETTINGS.md](docs/AZURE_APP_SETTINGS.md#L1).
2. Add role-based policies and unit tests validating RBAC for each sensitive route.
3. Implement Redis-backed rate-limiting in production (middleware has fallback to in-memory). Add integration tests and Prometheus/AppInsights metrics.
4. Add tests under `tests/` and configure the CI workflow to execute them.
