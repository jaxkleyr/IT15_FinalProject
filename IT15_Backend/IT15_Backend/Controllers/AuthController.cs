using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using IT15_Backend.Services;
using Google.Apis.Auth;
using Microsoft.Data.SqlClient;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Globalization;
using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Mail;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using System.Data;

namespace IT15_Backend.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private const string DefaultPasswordResetFrontendBaseUrl = "https://posera.runasp.net";

    private readonly AppDbContext _db;
    private readonly ILogger<AuthController> _logger;
    private readonly IConfiguration _config;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILoginRateLimitService _rateLimitService;

    public AuthController(
        AppDbContext db,
        ILogger<AuthController> logger,
        IConfiguration config,
        IHttpClientFactory httpClientFactory,
        ILoginRateLimitService rateLimitService)
    {
        _db = db;
        _logger = logger;
        _config = config;
        _httpClientFactory = httpClientFactory;
        _rateLimitService = rateLimitService;
    }

    private static string? NormalizePhContactNumber(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
            return null;

        var digits = Regex.Replace(input, @"\D", "");
        if (string.IsNullOrWhiteSpace(digits))
            return null;

        // Common PH formats:
        // +63XXXXXXXXXX → 0XXXXXXXXXX
        if (digits.StartsWith("63") && digits.Length == 12)
            digits = "0" + digits.Substring(2);
        // 9XXXXXXXXX → 09XXXXXXXXX
        if (digits.Length == 10 && digits.StartsWith("9"))
            digits = "0" + digits;

        return digits;
    }

    /// <summary>
    /// Check if rate limiting has been removed (for debugging deployment)
    /// </summary>
    [AllowAnonymous]
    [HttpGet("check-rate-limit-status")]
    public IActionResult CheckRateLimitStatus()
    {
        return Ok(new
        {
            message = "Rate limiting has been REMOVED",
            timestamp = DateTime.UtcNow,
            version = "NO_RATE_LIMIT_v2"
        });
    }

    private string GetPasswordResetFrontendBaseUrl()
    {
        var configuredBaseUrl = (_config["PasswordReset:FrontendBaseUrl"] ?? string.Empty).Trim().TrimEnd('/');
        if (string.IsNullOrWhiteSpace(configuredBaseUrl))
            return DefaultPasswordResetFrontendBaseUrl;

        if (Uri.TryCreate(configuredBaseUrl, UriKind.Absolute, out var uri) &&
            (uri.IsLoopback || uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase)))
        {
            _logger.LogWarning(
                "PasswordReset:FrontendBaseUrl is set to a localhost address ({ConfiguredBaseUrl}). Using deployed frontend fallback {FallbackBaseUrl} for reset links.",
                configuredBaseUrl,
                DefaultPasswordResetFrontendBaseUrl);
            return DefaultPasswordResetFrontendBaseUrl;
        }

        return configuredBaseUrl;
    }

    private static bool HasStrongPassword(string password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length < 12)
            return false;

        return Regex.IsMatch(password, @"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{12,}$");
    }

    /// <summary>
    /// Authenticates user by email and password.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null)
            return BadRequest(new { message = "Email and password are required." });
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            return BadRequest(new { message = "Email and password are required." });

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        // ── Rate Limiting Check ──
        var (isLocked, secondsRemaining, isHardLocked) = await _rateLimitService.CheckLockStatusAsync(normalizedEmail);
        
        if (isLocked)
        {
            if (isHardLocked)
            {
                _logger.LogWarning("LOGIN BLOCKED - Hard locked account: {Email}", normalizedEmail);
                return StatusCode(429, new 
                { 
                    message = "Account is locked. Please unlock your account to continue.",
                    hardLocked = true,
                    email = normalizedEmail
                });
            }
            else
            {
                _logger.LogWarning("LOGIN BLOCKED - Temporary lockout: {Email}, {Seconds}s remaining", 
                    normalizedEmail, secondsRemaining);
                return StatusCode(429, new 
                { 
                    message = $"Too many failed login attempts. Please try again in {secondsRemaining} seconds.",
                    retryAfterSeconds = secondsRemaining,
                    hardLocked = false
                });
            }
        }

        // ── Captcha check ──
        var captchaPassed = await VerifyCaptchaAsync(request.CaptchaToken, cancellationToken).ConfigureAwait(false);
        if (!captchaPassed)
        {
            return BadRequest(new { message = "Captcha validation failed. Please try again." });
        }

        // ── Credential check ──
        var user = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Email.Trim().ToLower() == normalizedEmail, cancellationToken)
            .ConfigureAwait(false);

        // ── CORRECT credentials → grant access ──
        if (user != null && user.IsActive && BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            _logger.LogInformation("LOGIN SUCCESS - Email: {Email}", normalizedEmail);

            // Reset rate limiting on successful login
            await _rateLimitService.ResetAttemptsAsync(normalizedEmail);

            // Record login in audit log
            _db.AuditLogs.Add(new AuditLog
            {
                UserId = user.UserId,
                CompanyId = user.CompanyId,
                ModuleName = "Auth",
                SubmoduleName = null,
                ActionType = "Login",
                ReferenceId = null,
                Details = $"Logged in: {user.Email}",
                CreatedAt = DateTime.UtcNow,
            });
            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

            var mustChangePassword = (_config["Auth:TemporaryPasswords"] ?? string.Empty)
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Contains(request.Password, StringComparer.Ordinal);

            var accessToken = GenerateJwt(user);

            return Ok(new LoginResponse
            {
                UserId = user.UserId,
                Email = user.Email,
                FullName = user.FullName,
                Role = user.Role,
                CompanyId = user.CompanyId,
                MustChangePassword = mustChangePassword,
                AccessToken = accessToken,
            });
        }

        // ── WRONG credentials → record failed attempt ──
        _logger.LogWarning("LOGIN FAILED - Invalid credentials for Email: {Email}", normalizedEmail);
        await _rateLimitService.RecordFailedAttemptAsync(normalizedEmail);
        
        return Unauthorized(new { message = "Invalid email or password." });
    }

    /// <summary>
    /// Authenticates an existing user via Google Sign-In ID token.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("google-login")]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<LoginResponse>> GoogleLogin([FromBody] GoogleLoginRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null)
            return BadRequest(new { message = "Google authentication is required." });

        // Support either ID token (traditional) or access token (with account selection UI)
        if (string.IsNullOrWhiteSpace(request.IdToken) && string.IsNullOrWhiteSpace(request.AccessToken))
            return BadRequest(new { message = "Google ID token or access token is required." });

        var captchaPassed = await VerifyCaptchaAsync(request.CaptchaToken, cancellationToken).ConfigureAwait(false);
        if (!captchaPassed)
            return BadRequest(new { message = "Captcha validation failed. Please try again." });

        await EnsureGoogleLinkColumnsAsync(cancellationToken).ConfigureAwait(false);

        string? email = null;
        string? googleSubject = null;

        if (!string.IsNullOrWhiteSpace(request.IdToken))
        {
            // Validate ID token (original flow)
            var payload = await ValidateGoogleIdTokenAsync(request.IdToken).ConfigureAwait(false);
            if (payload == null)
                return Unauthorized(new { message = "Invalid Google token." });

            email = payload.Email;
            googleSubject = payload.Subject;
        }
        else if (!string.IsNullOrWhiteSpace(request.AccessToken))
        {
            // Validate access token (account selection flow)
            var userInfo = await ValidateGoogleAccessTokenAsync(request.AccessToken, cancellationToken).ConfigureAwait(false);
            if (userInfo == null)
                return Unauthorized(new { message = "Invalid Google access token." });

            email = userInfo.Email;
            googleSubject = userInfo.Subject;
        }

        if (string.IsNullOrWhiteSpace(email))
            return Unauthorized(new { message = "Google account email is missing." });

        if (string.IsNullOrWhiteSpace(googleSubject))
            return Unauthorized(new { message = "Google account subject is missing." });

        var normalizedEmail = email.Trim().ToLowerInvariant();
        googleSubject = googleSubject.Trim();

        try
        {
            var user = await _db.Users
                .FirstOrDefaultAsync(u => u.GoogleSubject != null && u.GoogleSubject == googleSubject, cancellationToken)
                .ConfigureAwait(false);

            if (user == null)
            {
                user = await _db.Users
                    .FirstOrDefaultAsync(u => u.Email.Trim().ToLower() == normalizedEmail, cancellationToken)
                    .ConfigureAwait(false);
            }

            if (user == null)
                return Unauthorized(new { message = "No account is linked to this Google email." });

            if (!user.IsActive)
                return Unauthorized(new { message = "Account is inactive." });

            var shouldPersistGoogleLink = user.GoogleSubject != googleSubject
                || !string.Equals((user.GoogleEmail ?? string.Empty).Trim(), normalizedEmail, StringComparison.OrdinalIgnoreCase)
                || user.GoogleLinkedAt == null;

            if (shouldPersistGoogleLink)
            {
                var alreadyLinked = await _db.Users
                    .AnyAsync(u => u.UserId != user.UserId && u.GoogleSubject != null && u.GoogleSubject == googleSubject, cancellationToken)
                    .ConfigureAwait(false);
                if (alreadyLinked)
                    return Unauthorized(new { message = "This Google account is already linked to another user." });

                user.GoogleSubject = googleSubject;
                user.GoogleEmail = normalizedEmail;
                user.GoogleLinkedAt = DateTime.UtcNow;
            }

            _db.AuditLogs.Add(new AuditLog
            {
                UserId = user.UserId,
                CompanyId = user.CompanyId,
                ModuleName = "Auth",
                SubmoduleName = null,
                ActionType = "Login",
                ReferenceId = null,
                Details = $"Logged in with Google: {user.Email}",
                CreatedAt = DateTime.UtcNow,
            });
            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

            var accessToken = GenerateJwt(user);

            return Ok(new LoginResponse
            {
                UserId = user.UserId,
                Email = user.Email,
                FullName = user.FullName,
                Role = user.Role,
                CompanyId = user.CompanyId,
                MustChangePassword = false,
                AccessToken = accessToken,
            });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "Google login failed due to SQL error for email {Email}", normalizedEmail);
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new
            {
                message = "Google sign-in is temporarily unavailable due to a database connection issue."
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Google login failed unexpectedly for email {Email}", normalizedEmail);
            return StatusCode(StatusCodes.Status500InternalServerError, new
            {
                message = "Google sign-in failed unexpectedly. Please try again later."
            });
        }
    }

    /// <summary>
    /// Link the currently authenticated user account to a Google account.
    /// </summary>
    [Authorize]
    [HttpPost("google-link")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<object>> LinkGoogleAccount([FromBody] GoogleLoginRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null || (string.IsNullOrWhiteSpace(request.IdToken) && string.IsNullOrWhiteSpace(request.AccessToken)))
            return BadRequest(new { message = "Google credential is required." });

        await EnsureGoogleLinkColumnsAsync(cancellationToken).ConfigureAwait(false);

        if (!Request.Headers.TryGetValue("X-User-Id", out var headerVal) || !int.TryParse(headerVal.ToString(), out var userId) || userId <= 0)
            return Unauthorized(new { message = "User context required." });

        var userInfo = await _db.Users
            .AsNoTracking()
            .Where(u => u.UserId == userId)
            .Select(u => new { u.UserId, u.IsActive, u.CompanyId })
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);

        if (userInfo == null || !userInfo.IsActive)
            return Unauthorized(new { message = "Invalid user." });

        try
        {
            string? email;
            bool emailVerified;
            string? subject;

            if (!string.IsNullOrWhiteSpace(request.IdToken))
            {
                var payload = await ValidateGoogleIdTokenAsync(request.IdToken).ConfigureAwait(false);
                if (payload == null)
                    return Unauthorized(new { message = "Invalid Google token." });

                email = payload.Email;
                emailVerified = payload.EmailVerified == true;
                subject = payload.Subject;
            }
            else
            {
                var tokenPayload = await ValidateGoogleAccessTokenAsync(request.AccessToken!, cancellationToken).ConfigureAwait(false);
                if (tokenPayload == null)
                    return Unauthorized(new { message = "Invalid Google access token." });

                email = tokenPayload.Email;
                emailVerified = tokenPayload.EmailVerified;
                subject = tokenPayload.Subject;
            }

            if (string.IsNullOrWhiteSpace(email))
                return Unauthorized(new { message = "Google account email is missing." });

            if (string.IsNullOrWhiteSpace(subject))
                return Unauthorized(new { message = "Google account subject is missing." });

            var normalizedEmail = email.Trim().ToLowerInvariant();
            var googleSubject = subject.Trim();

            var hasGoogleSubject = await HasUsersColumnAsync("GoogleSubject", cancellationToken).ConfigureAwait(false);
            var hasGoogleEmail = await HasUsersColumnAsync("GoogleEmail", cancellationToken).ConfigureAwait(false);
            var hasGoogleLinkedAt = await HasUsersColumnAsync("GoogleLinkedAt", cancellationToken).ConfigureAwait(false);

            if (!hasGoogleSubject && !hasGoogleEmail)
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "Google link schema is incomplete on server. Please contact support." });

            var alreadyLinked = false;
            if (hasGoogleSubject)
            {
                var count = await ExecuteScalarIntAsync(@"
                    SELECT COUNT(1)
                    FROM dbo.Users
                    WHERE user_id <> @UserId
                      AND GoogleSubject = @GoogleSubject
                ",
                [
                    new SqlParameter("@UserId", userId),
                    new SqlParameter("@GoogleSubject", googleSubject),
                ], cancellationToken).ConfigureAwait(false);
                alreadyLinked = count > 0;
            }
            else if (hasGoogleEmail)
            {
                var count = await ExecuteScalarIntAsync(@"
                    SELECT COUNT(1)
                    FROM dbo.Users
                    WHERE user_id <> @UserId
                      AND LOWER(LTRIM(RTRIM(GoogleEmail))) = @GoogleEmail
                ",
                [
                    new SqlParameter("@UserId", userId),
                    new SqlParameter("@GoogleEmail", normalizedEmail),
                ], cancellationToken).ConfigureAwait(false);
                alreadyLinked = count > 0;
            }

            if (alreadyLinked)
                return Conflict(new { message = "This Google account is already linked to another user." });

            var setClauses = new List<string>();
            var sqlParams = new List<SqlParameter>
            {
                new("@UserId", userId),
                new("@GoogleSubject", googleSubject),
                new("@GoogleEmail", normalizedEmail),
                new("@GoogleLinkedAt", DateTime.UtcNow),
            };

            if (hasGoogleSubject) setClauses.Add("GoogleSubject = @GoogleSubject");
            if (hasGoogleEmail) setClauses.Add("GoogleEmail = @GoogleEmail");
            if (hasGoogleLinkedAt) setClauses.Add("GoogleLinkedAt = @GoogleLinkedAt");

            if (setClauses.Count == 0)
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "Google link schema is incomplete on server. Please contact support." });

            var updateSql = $@"
                UPDATE dbo.Users
                SET {string.Join(", ", setClauses)}
                WHERE user_id = @UserId
            ";

            await _db.Database.ExecuteSqlRawAsync(updateSql, sqlParams.Cast<object>().ToArray(), cancellationToken).ConfigureAwait(false);

            _db.AuditLogs.Add(new AuditLog
            {
                UserId = userInfo.UserId,
                CompanyId = userInfo.CompanyId,
                ModuleName = "Settings",
                SubmoduleName = "Profile",
                ActionType = "UPDATE",
                ReferenceId = userInfo.UserId,
                Details = "Linked Google account",
                CreatedAt = DateTime.UtcNow,
            });

            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

            return Ok(new
            {
                message = "Google account linked successfully.",
                googleLinked = true,
                googleEmail = normalizedEmail,
                googleLinkedAt = DateTime.UtcNow,
            });
        }
        catch (DbUpdateException ex)
        {
            _logger.LogWarning(ex, "Google account link failed due to DB update conflict for user {UserId}", userId);
            return Conflict(new { message = "This Google account is already linked to another user." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Google account link failed unexpectedly for user {UserId}", userId);
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "Failed to link Google account. Please try again." });
        }
    }

    /// <summary>
    /// Unlink the currently authenticated user account from its Google account.
    /// </summary>
    [Authorize]
    [HttpPost("google-unlink")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<object>> UnlinkGoogleAccount(CancellationToken cancellationToken = default)
    {
        await EnsureGoogleLinkColumnsAsync(cancellationToken).ConfigureAwait(false);

        if (!Request.Headers.TryGetValue("X-User-Id", out var headerVal) || !int.TryParse(headerVal.ToString(), out var userId) || userId <= 0)
            return Unauthorized(new { message = "User context required." });

        var userInfo = await _db.Users
            .AsNoTracking()
            .Where(u => u.UserId == userId)
            .Select(u => new { u.UserId, u.IsActive, u.CompanyId })
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);

        if (userInfo == null || !userInfo.IsActive)
            return Unauthorized(new { message = "Invalid user." });

        var hasGoogleSubject = await HasUsersColumnAsync("GoogleSubject", cancellationToken).ConfigureAwait(false);
        var hasGoogleEmail = await HasUsersColumnAsync("GoogleEmail", cancellationToken).ConfigureAwait(false);
        var hasGoogleLinkedAt = await HasUsersColumnAsync("GoogleLinkedAt", cancellationToken).ConfigureAwait(false);

        var setClauses = new List<string>();
        if (hasGoogleSubject) setClauses.Add("GoogleSubject = NULL");
        if (hasGoogleEmail) setClauses.Add("GoogleEmail = NULL");
        if (hasGoogleLinkedAt) setClauses.Add("GoogleLinkedAt = NULL");

        if (setClauses.Count > 0)
        {
            var updateSql = $@"
                UPDATE dbo.Users
                SET {string.Join(", ", setClauses)}
                WHERE user_id = @UserId
            ";
            await _db.Database.ExecuteSqlRawAsync(updateSql, [new SqlParameter("@UserId", userId)], cancellationToken).ConfigureAwait(false);
        }

        _db.AuditLogs.Add(new AuditLog
        {
            UserId = userInfo.UserId,
            CompanyId = userInfo.CompanyId,
            ModuleName = "Settings",
            SubmoduleName = "Profile",
            ActionType = "UPDATE",
            ReferenceId = userInfo.UserId,
            Details = "Unlinked Google account",
            CreatedAt = DateTime.UtcNow,
        });

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return Ok(new
        {
            message = "Google account unlinked successfully.",
            googleLinked = false,
            googleEmail = (string?)null,
            googleLinkedAt = (DateTime?)null,
        });
    }

    /// <summary>
    /// Register a new store (company) and owner account. Data appears in Super Admin's Store Management, Admin Accounts, and Audit Logs.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("register")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> Register([FromBody] RegisterRequest req, CancellationToken cancellationToken = default)
    {
        try
        {
            if (req == null)
                return BadRequest(new { message = "Request body is required." });

            var storeName = req.StoreName?.Trim();
            var businessEmail = req.BusinessEmail?.Trim();
            var ownerName = req.OwnerName?.Trim();
            var password = req.Password;

            if (string.IsNullOrWhiteSpace(storeName))
                return BadRequest(new { message = "Store name is required." });
            if (string.IsNullOrWhiteSpace(businessEmail))
                return BadRequest(new { message = "Business email is required." });
            if (string.IsNullOrWhiteSpace(ownerName))
                return BadRequest(new { message = "Owner name is required." });
            if (!HasStrongPassword(password))
                return BadRequest(new { message = "Password must be at least 12 characters and include uppercase, lowercase, number, and symbol." });

            // Enforce DB constraints to avoid 500s (see AppDbContext modelBuilder).
            if (storeName.Length > 50)
                return BadRequest(new { message = "Store name is too long (max 50 characters)." });
            if (businessEmail.Length > 80)
                return BadRequest(new { message = "Business email is too long (max 80 characters)." });
            if (ownerName.Length > 60)
                return BadRequest(new { message = "Owner name is too long (max 60 characters)." });

            var addressParts = new[] { req.Street, req.Barangay, req.City, req.Province, req.Region, req.Country, req.ZipCode }
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => s!.Trim());
            var address = string.Join(", ", addressParts);
            if (string.IsNullOrWhiteSpace(address))
                address = "Address not provided";
            if (address.Length > 255)
                return BadRequest(new { message = "Address is too long (max 255 characters). Please shorten it." });

            var contactEmail = !string.IsNullOrWhiteSpace(req.StoreEmail) ? req.StoreEmail.Trim() : businessEmail;
            if (contactEmail.Length > 80)
                return BadRequest(new { message = "Store email is too long (max 80 characters)." });

            var normalizedStoreContact = NormalizePhContactNumber(req.StoreContactNumber);
            var normalizedPhone = NormalizePhContactNumber(req.Phone);
            var contactNumber = normalizedStoreContact ?? normalizedPhone ?? "00000000000";
            if (string.IsNullOrWhiteSpace(contactNumber) || contactNumber.Length != 11)
                return BadRequest(new { message = "Contact number must be 11 digits (e.g. 09XXXXXXXXX)." });

            var emailNorm = businessEmail.ToLowerInvariant();
            var existingUser = await _db.Users
                .AnyAsync(u => u.Email.Trim().ToLower() == emailNorm, cancellationToken)
                .ConfigureAwait(false);
            if (existingUser)
                return BadRequest(new { message = "An account with this email already exists." });

            var contactEmailNorm = contactEmail.Trim().ToLowerInvariant();
            var existingCompanyByContactEmail = await _db.Companies
                .AnyAsync(c => c.ContactEmail.Trim().ToLower() == contactEmailNorm, cancellationToken)
                .ConfigureAwait(false);
            if (existingCompanyByContactEmail)
                return BadRequest(new { message = "A store with this contact email already exists." });

            Company company;
            User owner;
            await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
            try
            {
                company = new Company
                {
                    CompanyName = storeName,
                    Address = address,
                    ContactEmail = contactEmail,
                    ContactNumber = contactNumber,
                    LogoUrl = string.IsNullOrWhiteSpace(req.LogoUrl) ? null : req.LogoUrl.Trim(),
                    Status = "active",
                    CreatedAt = DateTime.UtcNow,
                };
                _db.Companies.Add(company);
                await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

                var passwordHash = BCrypt.Net.BCrypt.HashPassword(password, workFactor: 10);
                owner = new User
                {
                    CompanyId = company.CompanyId,
                    FullName = ownerName,
                    Email = businessEmail,
                    ContactNumber = contactNumber,
                    PasswordHash = passwordHash,
                    Role = "owner",
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                };
                _db.Users.Add(owner);
                await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

                // Automatically assign the FREE (trial) plan once per new company.
                var freePlan = await _db.SubscriptionPlans
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.IsActive && (p.Price == 0 || p.PlanName.Trim().ToUpper() == "FREE"), cancellationToken)
                    .ConfigureAwait(false);
                if (freePlan != null)
                {
                    var start = DateOnly.FromDateTime(DateTime.UtcNow);
                    var end = start.AddDays(freePlan.DurationDays > 0 ? freePlan.DurationDays : 30);
                    _db.Subscriptions.Add(new Subscription
                    {
                        CompanyId = company.CompanyId,
                        PlanId = freePlan.PlanId,
                        StartDate = start,
                        EndDate = end,
                        PaymentMethod = "trial",
                        Status = "trialing",
                    });
                    await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
                }

                _db.AuditLogs.Add(new AuditLog
                {
                    UserId = owner.UserId,
                    CompanyId = company.CompanyId,
                    ModuleName = "Registration",
                    SubmoduleName = null,
                    ActionType = "Store registered",
                    ReferenceId = company.CompanyId,
                    Details = $"Store: {storeName}, Email: {businessEmail}",
                    CreatedAt = DateTime.UtcNow,
                });
                await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

                await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
            }
            catch (Exception)
            {
                try { await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false); } catch { /* ignore */ }
                return StatusCode(StatusCodes.Status500InternalServerError, new { message = "Registration could not be completed. Please try again later." });
            }

            return StatusCode(StatusCodes.Status201Created, new
            {
                message = "Your POSÉRA account has been created successfully.",
                companyId = company.CompanyId,
                userId = owner.UserId,
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error during registration. BusinessEmail={BusinessEmail}", req?.BusinessEmail);
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "Registration could not be completed. Please try again later." });
        }
    }

    [AllowAnonymous]
    [HttpPost("forgot-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Email))
            return BadRequest(new { message = "Email is required." });

        var email = request.Email.Trim();
        if (!Regex.IsMatch(email, @"^[^\s@]+@[^\s@]+\.[^\s@]+$"))
            return BadRequest(new { message = "Enter a valid email address." });

        var captchaPassed = await VerifyCaptchaAsync(request.CaptchaToken, cancellationToken).ConfigureAwait(false);
        if (!captchaPassed)
            return BadRequest(new { message = "Captcha validation failed. Please try again." });

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Email.Trim().ToLower() == email.ToLower() && u.IsActive, cancellationToken)
            .ConfigureAwait(false);

        if (user == null)
            return NotFound(new { message = "No account found with that email address." });

        var rawToken = GenerateSecureToken();
        var tokenHash = HashToken(rawToken);
        var expiresAt = DateTime.UtcNow.AddMinutes(_config.GetValue<int?>("PasswordReset:TokenExpiryMinutes") ?? 30);

        var requestIp = HttpContext.Connection.RemoteIpAddress?.ToString();
        var requestUserAgent = Request.Headers.UserAgent.ToString();
        if (!string.IsNullOrWhiteSpace(requestUserAgent) && requestUserAgent.Length > 255)
            requestUserAgent = requestUserAgent[..255];

        // Mark previous unused tokens as used so only the latest link works.
        var activeTokens = await _db.PasswordResetTokens
            .Where(t => t.UserId == user.UserId && t.UsedAt == null && t.ExpiresAt > DateTime.UtcNow)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        foreach (var token in activeTokens)
            token.UsedAt = DateTime.UtcNow;

        _db.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.UserId,
            TokenHash = tokenHash,
            ExpiresAt = expiresAt,
            CreatedAt = DateTime.UtcNow,
            UsedAt = null,
            RequestedIp = requestIp,
            RequestedUserAgent = requestUserAgent,
        });

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        var frontendBaseUrl = GetPasswordResetFrontendBaseUrl();
        if (string.IsNullOrWhiteSpace(frontendBaseUrl))
        {
            _logger.LogWarning("PasswordReset:FrontendBaseUrl is not configured. Cannot send reset email for userId={UserId}", user.UserId);
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "Password reset email service is not configured." });
        }

        var resetLink = $"{frontendBaseUrl}/reset-password?email={Uri.EscapeDataString(user.Email)}&token={Uri.EscapeDataString(rawToken)}";
        var emailSent = await SendPasswordResetEmailAsync(user.Email, user.FullName, resetLink, expiresAt, cancellationToken).ConfigureAwait(false);
        if (!emailSent)
        {
            _logger.LogWarning("Password reset email was not sent for userId={UserId}", user.UserId);
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "We found your email but could not send the reset message right now." });
        }

        return Ok(new { message = "Reset link sent. Please check your Gmail inbox." });
    }

    [AllowAnonymous]
    [HttpPost("validate-reset-token")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> ValidateResetToken([FromBody] ValidateResetTokenRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Token))
            return BadRequest(new { message = "Email and reset token are required." });

        var email = request.Email.Trim();
        if (!Regex.IsMatch(email, @"^[^\s@]+@[^\s@]+\.[^\s@]+$"))
            return BadRequest(new { message = "Enter a valid email address." });

        var tokenHash = HashToken(request.Token.Trim());
        var now = DateTime.UtcNow;

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Email.Trim().ToLower() == email.ToLower() && u.IsActive, cancellationToken)
            .ConfigureAwait(false);
        if (user == null)
            return BadRequest(new { message = "Invalid or expired reset link." });

        var resetToken = await _db.PasswordResetTokens
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.UserId == user.UserId && t.TokenHash == tokenHash && t.UsedAt == null && t.ExpiresAt > now, cancellationToken)
            .ConfigureAwait(false);

        if (resetToken == null)
            return BadRequest(new { message = "Invalid or expired reset link." });

        return Ok(new { message = "Reset link is valid.", valid = true });
    }

    [AllowAnonymous]
    [HttpPost("reset-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Token) || string.IsNullOrWhiteSpace(request.NewPassword))
            return BadRequest(new { message = "Email, token, and new password are required." });

        if (!HasStrongPassword(request.NewPassword))
            return BadRequest(new { message = "New password must be at least 12 characters and include uppercase, lowercase, number, and symbol." });

        var captchaPassed = await VerifyCaptchaAsync(request.CaptchaToken, cancellationToken).ConfigureAwait(false);
        if (!captchaPassed)
            return BadRequest(new { message = "Captcha validation failed. Please try again." });

        var email = request.Email.Trim();
        var tokenHash = HashToken(request.Token.Trim());
        var now = DateTime.UtcNow;

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email.Trim().ToLower() == email.ToLower() && u.IsActive, cancellationToken)
            .ConfigureAwait(false);
        if (user == null)
            return BadRequest(new { message = "Invalid or expired reset token." });

        var resetToken = await _db.PasswordResetTokens
            .FirstOrDefaultAsync(t => t.UserId == user.UserId && t.TokenHash == tokenHash && t.UsedAt == null && t.ExpiresAt > now, cancellationToken)
            .ConfigureAwait(false);

        if (resetToken == null)
            return BadRequest(new { message = "Invalid or expired reset token." });

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword, workFactor: 10);
        resetToken.UsedAt = now;

        // Invalidate any other still-active reset tokens for this user.
        var otherTokens = await _db.PasswordResetTokens
            .Where(t => t.UserId == user.UserId && t.PasswordResetTokenId != resetToken.PasswordResetTokenId && t.UsedAt == null && t.ExpiresAt > now)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        foreach (var token in otherTokens)
            token.UsedAt = now;

        _db.AuditLogs.Add(new AuditLog
        {
            UserId = user.UserId,
            CompanyId = user.CompanyId,
            ModuleName = "Auth",
            SubmoduleName = "Password",
            ActionType = "Reset",
            ReferenceId = null,
            Details = "Password reset completed via email token.",
            CreatedAt = now,
        });

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { message = "Password reset successful. You can now log in with your new password." });
    }

    /// <summary>
    /// Change password for the current user (X-User-Id). Verifies current password and writes audit log.
    /// </summary>
    [HttpPost("change-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<object>> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
            return BadRequest(new { message = "Current password and new password are required." });
        if (!HasStrongPassword(request.NewPassword))
            return BadRequest(new { message = "New password must be at least 12 characters and include uppercase, lowercase, number, and symbol." });

        if (!Request.Headers.TryGetValue("X-User-Id", out var headerVal) || !int.TryParse(headerVal.ToString(), out var userId) || userId <= 0)
            return Unauthorized(new { message = "User context required." });

        var user = await _db.Users.FindAsync([userId], cancellationToken).ConfigureAwait(false);
        if (user == null || !user.IsActive)
            return Unauthorized(new { message = "Invalid user." });

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
            return Unauthorized(new { message = "Current password is incorrect." });

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword, workFactor: 10);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        _db.AuditLogs.Add(new AuditLog
        {
            UserId = user.UserId,
            CompanyId = user.CompanyId,
            ModuleName = "Settings",
            SubmoduleName = "Security",
            ActionType = "UPDATE",
            ReferenceId = null,
            Details = "Password changed",
            CreatedAt = DateTime.UtcNow,
        });
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return Ok(new { message = "Password updated successfully." });
    }

    private string GenerateSecureToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return Convert.ToBase64String(bytes)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
    }

    private static string HashToken(string token)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private async Task<bool> VerifyCaptchaAsync(string? captchaToken, CancellationToken cancellationToken)
    {
        var enabled = _config.GetValue<bool>("Captcha:Enabled");
        if (!enabled)
            return true;

        if (string.IsNullOrWhiteSpace(captchaToken))
            return false;

        var secret = _config["Captcha:SecretKey"];
        if (string.IsNullOrWhiteSpace(secret))
        {
            _logger.LogWarning("Captcha is enabled but Captcha:SecretKey is missing.");
            return false;
        }

        try
        {
            using var client = _httpClientFactory.CreateClient();
            using var content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["secret"] = secret,
                ["response"] = captchaToken,
                ["remoteip"] = HttpContext.Connection.RemoteIpAddress?.ToString() ?? string.Empty,
            });

            using var response = await client.PostAsync("https://www.google.com/recaptcha/api/siteverify", content, cancellationToken).ConfigureAwait(false);
            if (!response.IsSuccessStatusCode)
                return false;

            var payload = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
            var data = JsonSerializer.Deserialize<GoogleCaptchaResponse>(payload);
            if (data == null || !data.Success)
                return false;

            var minimumScore = _config.GetValue<double?>("Captcha:MinimumScore") ?? 0.5;
            var score = data.Score ?? 1.0;
            return score >= minimumScore;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Captcha verification failed unexpectedly.");
            return false;
        }
    }

    private async Task<bool> SendPasswordResetEmailAsync(string toEmail, string fullName, string resetLink, DateTime expiresAtUtc, CancellationToken cancellationToken)
    {
        var gmailEnabled = _config.GetValue<bool?>("Gmail:Enabled") ?? false;
        if (gmailEnabled)
        {
            var sentViaGmail = await SendPasswordResetEmailViaGmailApiAsync(toEmail, fullName, resetLink, expiresAtUtc, cancellationToken).ConfigureAwait(false);
            if (sentViaGmail)
                return true;

            _logger.LogWarning("Gmail API email send failed, falling back to SMTP sender.");
        }

        var host = _config["Email:SmtpHost"];
        var username = _config["Email:SmtpUsername"];
        var password = _config["Email:SmtpPassword"];
        var fromEmail = _config["Email:FromEmail"];
        var fromName = _config["Email:FromName"] ?? "POSERA";
        var port = _config.GetValue<int?>("Email:SmtpPort") ?? 587;
        var enableSsl = _config.GetValue<bool?>("Email:EnableSsl") ?? true;

        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password) || string.IsNullOrWhiteSpace(fromEmail))
        {
            _logger.LogWarning("Email configuration missing. Password reset email cannot be sent.");
            return false;
        }

        var localExpires = TimeZoneInfo.ConvertTimeFromUtc(expiresAtUtc, TimeZoneInfo.Local)
            .ToString("yyyy-MM-dd hh:mm tt", CultureInfo.InvariantCulture);

        var safeName = string.IsNullOrWhiteSpace(fullName) ? "there" : fullName;
        var htmlBody = BuildPasswordResetEmailHtml(safeName, resetLink, localExpires);

        try
        {
            using var message = new MailMessage
            {
                From = new MailAddress(fromEmail, fromName),
                Subject = "POSERA Password Reset Request",
                Body = htmlBody,
                IsBodyHtml = true,
            };
            message.To.Add(toEmail);

            using var smtp = new SmtpClient(host, port)
            {
                EnableSsl = enableSsl,
                Credentials = new NetworkCredential(username, password),
            };

            await smtp.SendMailAsync(message, cancellationToken).ConfigureAwait(false);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send password reset email to {Email}", toEmail);
            return false;
        }
    }

    private async Task<GoogleJsonWebSignature.Payload?> ValidateGoogleIdTokenAsync(string idToken)
    {
        var googleClientId = (_config["GoogleAuth:ClientId"] ?? _config["Gmail:ClientId"] ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(googleClientId))
        {
            _logger.LogWarning("Google sign-in is not configured on the server.");
            return null;
        }

        try
        {
            return await GoogleJsonWebSignature.ValidateAsync(
                idToken,
                new GoogleJsonWebSignature.ValidationSettings
                {
                    Audience = new[] { googleClientId },
                }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Google ID token validation failed.");
            return null;
        }
    }

    private async Task EnsureGoogleLinkColumnsAsync(CancellationToken cancellationToken)
    {
        await _db.Database.ExecuteSqlRawAsync(@"
            IF COL_LENGTH('dbo.Users', 'GoogleSubject') IS NULL
                ALTER TABLE dbo.Users ADD GoogleSubject NVARCHAR(128) NULL;

            IF COL_LENGTH('dbo.Users', 'GoogleEmail') IS NULL
                ALTER TABLE dbo.Users ADD GoogleEmail NVARCHAR(120) NULL;

            IF COL_LENGTH('dbo.Users', 'GoogleLinkedAt') IS NULL
                ALTER TABLE dbo.Users ADD GoogleLinkedAt DATETIME2 NULL;

            IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Users_GoogleSubject' AND object_id = OBJECT_ID(N'dbo.Users'))
                CREATE UNIQUE INDEX UX_Users_GoogleSubject ON dbo.Users(GoogleSubject) WHERE GoogleSubject IS NOT NULL;
        ", cancellationToken).ConfigureAwait(false);
    }

    private async Task<bool> HasUsersColumnAsync(string columnName, CancellationToken cancellationToken)
    {
        var exists = await ExecuteScalarIntAsync(@"
            SELECT CASE WHEN COL_LENGTH('dbo.Users', @ColumnName) IS NULL THEN 0 ELSE 1 END
        ",
        [new SqlParameter("@ColumnName", columnName)], cancellationToken).ConfigureAwait(false);

        return exists == 1;
    }

    private async Task<int> ExecuteScalarIntAsync(string sql, IEnumerable<SqlParameter> parameters, CancellationToken cancellationToken)
    {
        var connection = _db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
            await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = sql;
            command.CommandType = CommandType.Text;
            foreach (var param in parameters)
            {
                command.Parameters.Add(param);
            }

            var scalar = await command.ExecuteScalarAsync(cancellationToken).ConfigureAwait(false);
            if (scalar == null || scalar == DBNull.Value)
                return 0;

            return Convert.ToInt32(scalar);
        }
        finally
        {
            if (shouldClose)
                await connection.CloseAsync().ConfigureAwait(false);
        }
    }

    private sealed class GoogleUserInfoResponse
    {
        [JsonPropertyName("sub")]
        public string? Subject { get; set; }

        [JsonPropertyName("email")]
        public string? Email { get; set; }

        [JsonPropertyName("email_verified")]
        public object? EmailVerifiedRaw { get; set; }

        [JsonIgnore]
        public bool EmailVerified
        {
            get
            {
                if (EmailVerifiedRaw is bool b)
                    return b;
                if (EmailVerifiedRaw is string s)
                    return s.Equals("true", StringComparison.OrdinalIgnoreCase);
                return false;
            }
        }
    }

    private async Task<GoogleUserInfoResponse?> ValidateGoogleAccessTokenAsync(string accessToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(accessToken))
            return null;

        try
        {
            using var client = _httpClientFactory.CreateClient();
            using var req = new HttpRequestMessage(HttpMethod.Get, "https://openidconnect.googleapis.com/v1/userinfo");
            req.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken.Trim());

            using var resp = await client.SendAsync(req, cancellationToken).ConfigureAwait(false);
            if (!resp.IsSuccessStatusCode)
            {
                _logger.LogWarning("Google userinfo request failed with status {StatusCode}", resp.StatusCode);
                return null;
            }

            var json = await resp.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
            return JsonSerializer.Deserialize<GoogleUserInfoResponse>(json);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Google access token validation failed.");
            return null;
        }
    }

    private async Task<bool> SendPasswordResetEmailViaGmailApiAsync(string toEmail, string fullName, string resetLink, DateTime expiresAtUtc, CancellationToken cancellationToken)
    {
        var clientId = _config["Gmail:ClientId"];
        var clientSecret = _config["Gmail:ClientSecret"];
        var refreshToken = _config["Gmail:RefreshToken"];
        var fromEmail = _config["Gmail:FromEmail"] ?? _config["Email:FromEmail"];
        var fromName = _config["Gmail:FromName"] ?? _config["Email:FromName"] ?? "POSERA Security";

        if (string.IsNullOrWhiteSpace(clientId) || string.IsNullOrWhiteSpace(clientSecret) || string.IsNullOrWhiteSpace(refreshToken) || string.IsNullOrWhiteSpace(fromEmail))
        {
            _logger.LogWarning("Gmail API configuration is incomplete.");
            return false;
        }

        var localExpires = TimeZoneInfo.ConvertTimeFromUtc(expiresAtUtc, TimeZoneInfo.Local)
            .ToString("yyyy-MM-dd hh:mm tt", CultureInfo.InvariantCulture);

        var safeName = string.IsNullOrWhiteSpace(fullName) ? "there" : fullName;
        var textBody = BuildPasswordResetEmailText(safeName, resetLink, localExpires);
        var htmlBody = BuildPasswordResetEmailHtml(safeName, resetLink, localExpires);

        try
        {
            using var client = _httpClientFactory.CreateClient();

            using var tokenRequest = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["client_id"] = clientId,
                ["client_secret"] = clientSecret,
                ["refresh_token"] = refreshToken,
                ["grant_type"] = "refresh_token",
            });

            using var tokenResponse = await client.PostAsync("https://oauth2.googleapis.com/token", tokenRequest, cancellationToken).ConfigureAwait(false);
            if (!tokenResponse.IsSuccessStatusCode)
            {
                _logger.LogWarning("Gmail OAuth token request failed with status {Status}", tokenResponse.StatusCode);
                return false;
            }

            var tokenPayload = await tokenResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
            var tokenData = JsonSerializer.Deserialize<GmailTokenResponse>(tokenPayload);
            if (tokenData == null || string.IsNullOrWhiteSpace(tokenData.AccessToken))
            {
                _logger.LogWarning("Gmail OAuth token response did not include an access token.");
                return false;
            }

            // RFC 2822 email payload encoded as base64url for Gmail API.
            var boundary = $"posera-boundary-{Guid.NewGuid():N}";
            var mime = $"From: {fromName} <{fromEmail}>\r\n" +
                       $"To: {toEmail}\r\n" +
                       "Subject: POSERA Password Reset Request\r\n" +
                       "MIME-Version: 1.0\r\n" +
                       $"Content-Type: multipart/alternative; boundary=\"{boundary}\"\r\n\r\n" +
                       $"--{boundary}\r\n" +
                       "Content-Type: text/plain; charset=utf-8\r\n\r\n" +
                       textBody + "\r\n\r\n" +
                       $"--{boundary}\r\n" +
                       "Content-Type: text/html; charset=utf-8\r\n\r\n" +
                       htmlBody + "\r\n\r\n" +
                       $"--{boundary}--";

            var raw = Convert.ToBase64String(Encoding.UTF8.GetBytes(mime))
                .Replace('+', '-')
                .Replace('/', '_')
                .TrimEnd('=');

            using var sendRequest = new HttpRequestMessage(HttpMethod.Post, "https://gmail.googleapis.com/gmail/v1/users/me/messages/send")
            {
                Content = new StringContent(JsonSerializer.Serialize(new { raw }), Encoding.UTF8, "application/json"),
            };
            sendRequest.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", tokenData.AccessToken);

            using var sendResponse = await client.SendAsync(sendRequest, cancellationToken).ConfigureAwait(false);
            if (!sendResponse.IsSuccessStatusCode)
            {
                var error = await sendResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
                _logger.LogWarning("Gmail send failed with status {Status}. Response: {Error}", sendResponse.StatusCode, error);
                return false;
            }

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send password reset email via Gmail API to {Email}", toEmail);
            return false;
        }
    }

        private static string BuildPasswordResetEmailText(string fullName, string resetLink, string localExpires)
        {
                return $@"Hello {fullName},

We received a request to reset your POSERA password.

Use this secure link to set a new password:
{resetLink}

This link expires at {localExpires}.

If you did not request this, you can safely ignore this email.

POSERA Security Team";
        }

    private static string BuildPasswordResetEmailHtml(string fullName, string resetLink, string localExpires)
    {
        var safeName = WebUtility.HtmlEncode(fullName);
        var safeLink = WebUtility.HtmlEncode(resetLink);
        var safeExpires = WebUtility.HtmlEncode(localExpires);

        return $@"<!doctype html>
<html>
<head>
    <meta charset=""utf-8"" />
    <meta name=""viewport"" content=""width=device-width, initial-scale=1"" />
    <title>POSERA Password Reset</title>
</head>
<body style=""margin:0;padding:0;background:#f6f8fb;font-family:Segoe UI,Arial,sans-serif;color:#0f172a;"">
    <table role=""presentation"" width=""100%"" cellspacing=""0"" cellpadding=""0"" style=""background:#f6f8fb;padding:24px 12px;"">
        <tr>
            <td align=""center"">
                <table role=""presentation"" width=""100%"" cellspacing=""0"" cellpadding=""0"" style=""max-width:640px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;"">
                    <tr>
                        <td style=""background:#5b21b6;padding:20px 24px;color:#ffffff;"">
                            <div style=""font-size:22px;font-weight:800;letter-spacing:0.5px;"">POSERA</div>
                            <div style=""font-size:13px;opacity:0.9;margin-top:4px;"">Beauty Retail POS and ERP</div>
                        </td>
                    </tr>
                    <tr>
                        <td style=""padding:28px 24px 14px 24px;"">
                            <h1 style=""margin:0 0 12px 0;font-size:22px;line-height:1.3;color:#111827;"">Reset your password</h1>
                            <p style=""margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#334155;"">Hello {safeName},</p>
                            <p style=""margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#334155;"">We received a request to reset your POSERA account password. Click the button below to continue securely.</p>
                            <table role=""presentation"" cellspacing=""0"" cellpadding=""0"" style=""margin:0 0 18px 0;width:100%;"">
                                <tr>
                                    <td align=""center"">
                                        <table role=""presentation"" cellspacing=""0"" cellpadding=""0"" style=""margin:0 auto;"">
                                            <tr>
                                                <td style=""border-radius:10px;background:#5b21b6;"">
                                                    <a href=""{safeLink}"" style=""display:inline-block;padding:12px 20px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;"">Reset Password</a>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                            <p style=""margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#475569;"">This link expires at <strong>{safeExpires}</strong>.</p>
                            <p style=""margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#475569;"">If the button does not work, copy and paste this URL into your browser:</p>
                            <p style=""margin:0 0 18px 0;font-size:13px;line-height:1.6;word-break:break-all;""><a href=""{safeLink}"" style=""color:#0ea5e9;text-decoration:none;"">{safeLink}</a></p>
                            <div style=""margin:0;padding:12px 14px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;color:#9a3412;font-size:12px;line-height:1.6;"">
                                If you did not request this password reset, you can safely ignore this email.
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style=""padding:16px 24px 24px 24px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;"">
                            POSERA Security Team<br />
                            This is an automated security message. Please do not reply.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>";
    }

    private string GenerateJwt(User user)
    {
        var key = _config["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key not configured.");
        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);
        var expirationMinutes = _config.GetValue<int>("Jwt:AccessTokenExpirationMinutes", 480);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.UserId.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role ?? ""),
            new Claim("companyId", user.CompanyId?.ToString() ?? ""),
            new Claim("fullName", user.FullName ?? ""),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
        };

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(expirationMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    // ==========================================
    // Rate Limiting / Unlock Endpoints
    // ==========================================

    /// <summary>
    /// Check lock status for an email address
    /// </summary>
    [AllowAnonymous]
    [HttpGet("check-lock-status/{email}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> CheckLockStatus(string email)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();
        var (isLocked, secondsRemaining, isHardLocked) = await _rateLimitService.CheckLockStatusAsync(normalizedEmail);

        return Ok(new
        {
            isLocked,
            secondsRemaining,
            isHardLocked,
            email = normalizedEmail
        });
    }

    /// <summary>
    /// Request an unlock code to be sent to the email address
    /// </summary>
    [AllowAnonymous]
    [HttpPost("request-unlock-code")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> RequestUnlockCode([FromBody] UnlockCodeRequest request)
    {
        if (string.IsNullOrWhiteSpace(request?.Email))
            return BadRequest(new { message = "Email is required." });

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        // Check if user exists
        var userExists = await _db.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail);
        if (!userExists)
        {
            // Don't reveal if email exists or not for security
            return Ok(new { message = "If the email exists and is locked, an unlock code has been sent." });
        }

        try
        {
            var code = await _rateLimitService.GenerateUnlockCodeAsync(normalizedEmail);

            // Send email with unlock code
            await SendUnlockCodeEmailAsync(normalizedEmail, code);

            _logger.LogInformation("Unlock code generated and sent for email: {Email}", normalizedEmail);

            return Ok(new { message = "Unlock code has been sent to your email." });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning("Failed to generate unlock code for {Email}: {Message}", normalizedEmail, ex.Message);
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating unlock code for {Email}", normalizedEmail);
            return StatusCode(500, new { message = "Failed to send unlock code. Please try again later." });
        }
    }

    /// <summary>
    /// Validate unlock code and unlock the account
    /// </summary>
    [AllowAnonymous]
    [HttpPost("validate-unlock-code")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ValidateUnlockCode([FromBody] ValidateUnlockCodeRequest request)
    {
        if (string.IsNullOrWhiteSpace(request?.Email) || string.IsNullOrWhiteSpace(request?.Code))
            return BadRequest(new { message = "Email and code are required." });

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var code = request.Code.Trim();

        var (success, message) = await _rateLimitService.ValidateUnlockCodeAsync(normalizedEmail, code);

        if (success)
        {
            _logger.LogInformation("Account unlocked successfully for email: {Email}", normalizedEmail);
            return Ok(new { message, success = true });
        }
        else
        {
            _logger.LogWarning("Failed unlock attempt for email: {Email}, reason: {Message}", normalizedEmail, message);
            return BadRequest(new { message, success = false });
        }
    }

    private async Task SendUnlockCodeEmailAsync(string toEmail, string code)
    {
        var subject = "POSERA - Account Unlock Code";
        var textBody = $@"Your account unlock code is: {code}

This code will expire in 10 minutes.

If you did not request this code, please ignore this email.

- POSERA Security Team";

        var htmlBody = $@"
<!DOCTYPE html>
<html>
<head>
    <style>
        body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
        .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
        .code-box {{ background-color: #f4f4f4; border: 2px solid #4CAF50; border-radius: 5px; padding: 20px; text-align: center; margin: 20px 0; }}
        .code {{ font-size: 32px; font-weight: bold; color: #4CAF50; letter-spacing: 5px; }}
        .warning {{ color: #ff9800; font-weight: bold; }}
    </style>
</head>
<body>
    <div class='container'>
        <h2>Account Unlock Code</h2>
        <p>Your account has been temporarily locked due to multiple failed login attempts.</p>
        <div class='code-box'>
            <div class='code'>{code}</div>
        </div>
        <p>Enter this code to unlock your account and regain access.</p>
        <p class='warning'>This code will expire in 10 minutes.</p>
        <p>If you did not request this code, please ignore this email and ensure your account is secure.</p>
        <hr>
        <p style='font-size: 12px; color: #666;'>- POSERA Security Team</p>
    </div>
</body>
</html>";

        // Use SMTP configuration from appsettings
        var host = _config["Email:SmtpHost"] ?? string.Empty;
        var portStr = _config["Email:SmtpPort"] ?? "587";
        var enableSslStr = _config["Email:EnableSsl"] ?? "true";
        var username = _config["Email:SmtpUsername"] ?? string.Empty;
        var password = _config["Email:SmtpPassword"] ?? string.Empty;
        var fromEmail = _config["Email:FromEmail"] ?? string.Empty;
        var fromName = _config["Email:FromName"] ?? "POSERA Security";

        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(fromEmail))
        {
            _logger.LogWarning("Email configuration is incomplete. Cannot send unlock code.");
            throw new InvalidOperationException("Email service is not configured.");
        }

        if (!int.TryParse(portStr, out var port))
            port = 587;
        if (!bool.TryParse(enableSslStr, out var enableSsl))
            enableSsl = true;

        try
        {
            using var message = new MailMessage
            {
                From = new MailAddress(fromEmail, fromName),
                Subject = subject,
                Body = htmlBody,
                IsBodyHtml = true,
            };
            message.To.Add(toEmail);

            using var smtp = new SmtpClient(host, port)
            {
                EnableSsl = enableSsl,
                Credentials = new NetworkCredential(username, password),
            };

            await smtp.SendMailAsync(message).ConfigureAwait(false);
            _logger.LogInformation("Unlock code email sent successfully to {Email}", toEmail);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send unlock code email to {Email}", toEmail);
            throw new InvalidOperationException("Failed to send unlock code email.", ex);
        }
    }
}


public class GoogleCaptchaResponse
{
    public bool Success { get; set; }
    public double? Score { get; set; }
}

public class GmailTokenResponse
{
    [JsonPropertyName("access_token")]
    public string? AccessToken { get; set; }
}

public class ChangePasswordRequest
{
    public string? CurrentPassword { get; set; }
    public string? NewPassword { get; set; }
}


// ==========================================
// Rate Limiting DTOs
// ==========================================

public class UnlockCodeRequest
{
    public string? Email { get; set; }
}

public class ValidateUnlockCodeRequest
{
    public string? Email { get; set; }
    public string? Code { get; set; }
}
