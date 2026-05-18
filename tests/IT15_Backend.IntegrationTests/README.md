# Integration Tests for IT15_Backend

This project contains integration tests for the IT15_Backend API, validating rate-limiting, authentication, and security controls.

## Running Tests Locally

### Prerequisites
- .NET 8.0 SDK installed
- No external dependencies (uses in-memory database and Redis fallback to IMemoryCache)

### Run All Tests
```bash
cd IT15_Backend.IntegrationTests
dotnet test
```

### Run Specific Test
```bash
dotnet test --filter "ClassName=RateLimitTests"
```

### Run with Detailed Output
```bash
dotnet test -v detailed
```

## Test Structure

- **RateLimitTests.cs** — Tests the rate-limiting middleware
  - `RepeatedRequests_To_Login_Should_Trigger_429` — Asserts that 429 Too Many Requests is returned after limit exceeded

## Adding New Tests

1. Create a new test class in this project (e.g., `AuthTests.cs`)
2. Use `WebApplicationFactory<Program>` fixture to create a test client
3. Make HTTP requests and assert responses
4. Add `[Fact]` or `[Theory]` attributes from `xunit`

Example:
```csharp
[Fact]
public async Task Unauthorized_Request_Should_Return_401()
{
    var client = _factory.CreateClient();
    var response = await client.GetAsync("/api/protected-endpoint");
    Assert.Equal(System.Net.HttpStatusCode.Unauthorized, response.StatusCode);
}
```

## CI Integration

Tests run automatically on push and PR via `.github/workflows/security-ci.yml`:
```yaml
- name: Run Backend Tests
  run: dotnet test tests --verbosity normal
```

## Best Practices

- Keep tests isolated (no shared state across tests)
- Use meaningful test names (e.g., `RepeatedRequests_To_Login_Should_Trigger_429`)
- Assert both status code and response content
- Mock external services (Redis, database) in unit tests; use real instances in integration tests

