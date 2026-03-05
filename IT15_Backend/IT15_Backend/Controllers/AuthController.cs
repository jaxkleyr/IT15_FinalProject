using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;

    public AuthController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Authenticates user by email and password. Returns user info and role for redirect (e.g. Super Admin -> dashboard).
    /// </summary>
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
        var defaultPasswords = new[] { "SuperAdmin@POSERA2024!", "Posera@2026!", "Manager@POSERA2024!", "Cashier@POSERA2024!", "Accounting@POSERA2024!", "ChangeMe@123" };
        var mustChangePassword = defaultPasswords.Contains(request.Password);

        return Ok(new LoginResponse
        {
            UserId = user.UserId,
            Email = user.Email,
            FullName = user.FullName,
            Role = user.Role,
            CompanyId = user.CompanyId,
            MustChangePassword = mustChangePassword,
        });
    }

    /// <summary>
    /// Register a new store (company) and owner account. Data appears in Super Admin's Store Management, Admin Accounts, and Audit Logs.
    /// </summary>
    [HttpPost("register")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> Register([FromBody] RegisterRequest req, CancellationToken cancellationToken = default)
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

        var emailNorm = businessEmail.ToLowerInvariant();
        var existingUser = await _db.Users
            .AnyAsync(u => u.Email.Trim().ToLower() == emailNorm, cancellationToken)
            .ConfigureAwait(false);
        if (existingUser)
            return BadRequest(new { message = "An account with this email already exists." });

        var addressParts = new[] { req.Street, req.Barangay, req.City, req.Province, req.Country, req.ZipCode }
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s!.Trim());
        var address = string.Join(", ", addressParts);
        if (string.IsNullOrWhiteSpace(address))
            address = "Address not provided";

        var contactEmail = !string.IsNullOrWhiteSpace(req.StoreEmail) ? req.StoreEmail.Trim() : businessEmail;
        var contactNumber = !string.IsNullOrWhiteSpace(req.StoreContactNumber) ? req.StoreContactNumber.Trim()
            : !string.IsNullOrWhiteSpace(req.Phone) ? req.Phone.Trim() : "00000000000";

        if (contactNumber.Length > 20)
            contactNumber = contactNumber.Substring(0, 20);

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

            var plan = await _db.SubscriptionPlans
                .AsNoTracking()
                .Where(p => p.IsActive)
                .OrderBy(p => p.PlanId)
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            if (plan != null)
            {
                var start = DateOnly.FromDateTime(DateTime.UtcNow);
                _db.Subscriptions.Add(new Subscription
                {
                    CompanyId = company.CompanyId,
                    PlanId = plan.PlanId,
                    StartDate = start,
                    EndDate = start.AddDays(plan.DurationDays),
                    PaymentMethod = "Trial",
                    Status = "active",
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
}

public class ChangePasswordRequest
{
    public string? CurrentPassword { get; set; }
    public string? NewPassword { get; set; }
}
