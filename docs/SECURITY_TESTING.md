# Security Testing Strategy

This document outlines tests required to satisfy the rubric: Unit, API (integration), and security testing.

1) Unit Tests
- Create `tests/IT15_Backend.UnitTests` using `xUnit` and `Moq`.
- Focus: business logic, authorization policy enforcement, input validation.
- Run: `dotnet test tests/IT15_Backend.UnitTests`.

2) Integration/API Tests
- Use `Microsoft.AspNetCore.Mvc.Testing` and `WebApplicationFactory<T>` to run in-memory tests.
- Validate endpoints for correct status codes, RBAC, and data isolation.

3) Security Tests
- Brute-force simulation for auth endpoints to assert rate-limiting triggers.
- Fuzz inputs to endpoints to validate input validation and XSS/SQLi protections.
- Dependabot/OWASP Dependency-Check for vulnerable libraries.

4) CI Integration
- Ensure `dotnet test` runs on PRs (see .github/workflows/security-ci.yml).

5) Reporting
- Store test artifacts in `docs/test-results/` and attach to PRs.
