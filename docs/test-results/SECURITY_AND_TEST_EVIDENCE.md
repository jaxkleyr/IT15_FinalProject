# Security & Test Evidence (Rubric Proof)

Date: 2026-05-04

## Code auditing tools

### Frontend (ESLint)

Result (local run):

```text
npm run lint
found 0 vulnerabilities
```

### Frontend (Dependency audit)

Result (local run):

```text
npm audit --audit-level=high
found 0 vulnerabilities
```

### Backend (.NET / NuGet vulnerability scan)

Result (local run):

```text
dotnet list package --vulnerable
The given project `IT15_Backend` has no vulnerable packages given the current sources.
```

## Automated tests

### Backend integration tests

Result (local run):

```text
dotnet test tests\IT15_Backend.IntegrationTests\IT15_Backend.IntegrationTests.csproj
Passed!  - Failed: 0, Passed: 18, Skipped: 0, Total: 18
```

### What the tests prove

- RBAC policies enforced (Super Admin vs Store Admin): `tests/IT15_Backend.IntegrationTests/RbacTests.cs`
- Tenant scoping enforced (companyId mismatch denied): `tests/IT15_Backend.IntegrationTests/RbacTests.cs`
- Login brute-force protection triggers 429: `tests/IT15_Backend.IntegrationTests/RateLimitTests.cs`

