using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;

namespace IT15_Backend.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ILogger<AuthController> _logger;
    private readonly IConfiguration _config;

    public AuthController(AppDbContext db, ILogger<AuthController> logger, IConfiguration config)
    {
        _db = db;
        _logger = logger;
        _config = config;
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
    /// Authenticates user by email and password. Returns user info and role for redirect (e.g. Super Admin -> dashboard).
    /// </summary>
    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null)
            return BadRequest(new { message = "Email and password are required." });
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            return BadRequest(new { message = "Email and password are required." });

        var user = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Email.Trim().ToLower() == request.Email.Trim().ToLower(), cancellationToken)
            .ConfigureAwait(false);

        if (user == null)
            return Unauthorized(new { message = "Invalid email or password." });

        if (!user.IsActive)
            return Unauthorized(new { message = "Account is inactive." });

        if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid email or password." });

        // Record login in audit log (so Super Admin and all roles have login actions in My Audit Log)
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

        // Known default/temporary passwords for any role; if user logged in with one, prompt to change password.
        var defaultPasswords = new[] { "SuperAdmin@POSERA2024!" };
        var mustChangePassword = defaultPasswords.Contains(request.Password);

        // Generate server-side JWT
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
            if (string.IsNullOrWhiteSpace(password) || password.Length < 8)
                return BadRequest(new { message = "Password must be at least 8 characters." });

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
        if (request.NewPassword.Length < 12)
            return BadRequest(new { message = "New password must be at least 12 characters." });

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
}

public class ChangePasswordRequest
{
    public string? CurrentPassword { get; set; }
    public string? NewPassword { get; set; }
}
