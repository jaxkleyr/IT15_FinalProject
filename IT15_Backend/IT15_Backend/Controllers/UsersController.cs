using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize]
[ApiController]
[Route("api/users")]
public class UsersController : ControllerBase
{
    private readonly AppDbContext _db;

    public UsersController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Get all users (for Super Admin or Owner employee management). Optional: role, companyId. Does not return password hashes.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(List<UserListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<UserListItemDto>>> GetAll(
        [FromQuery] string? role,
        [FromQuery] int? companyId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var query = _db.Users.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(role))
            {
                var roleNorm = role.Trim().ToLowerInvariant();
                // Filter by role; use simple string checks to avoid SQL translation issues. Guard against null Role.
                if (roleNorm == "manager")
                    query = query.Where(u => u.Role != null && u.Role.ToLower().Contains("manager")
                        && u.Role.ToLower() != "admin"
                        && u.Role.ToLower() != "superadmin");
                else if (roleNorm == "cashier")
                    query = query.Where(u => u.Role != null && u.Role.ToLower().Contains("cashier")
                        && u.Role.ToLower() != "admin"
                        && u.Role.ToLower() != "superadmin");
                else if (roleNorm == "accounting")
                    query = query.Where(u => u.Role != null && u.Role.ToLower().Contains("accounting")
                        && u.Role.ToLower() != "admin"
                        && u.Role.ToLower() != "superadmin");
                else if (roleNorm == "admin")
                    query = query.Where(u => u.Role != null && (u.Role.ToLower() == "admin"
                        || u.Role.ToLower() == "owner"));
                else if (roleNorm == "superadmin")
                    query = query.Where(u => u.Role != null && (
                        u.Role.Trim().ToLower() == "superadmin"
                        || u.Role.Trim().ToLower() == "super admin"
                        || u.Role.Trim().ToLower() == "super_admin"));
                else
                    query = query.Where(u => u.Role != null && u.Role.ToLower().Contains(roleNorm));
            }
            // When companyId is provided, show only users belonging to that store (no mixing with other stores or global admins)
            var roleNormForFilter = role?.Trim().ToLowerInvariant();
            if (companyId.HasValue && roleNormForFilter != "superadmin")
                query = query.Where(u => u.CompanyId == companyId.Value);
            var users = await query
                .OrderByDescending(u => u.CreatedAt)
                .Select(u => new UserListItemDto
                {
                    UserId = u.UserId,
                    FullName = u.FullName ?? "",
                    Email = u.Email ?? "",
                    ContactNumber = u.ContactNumber,
                    Role = u.Role ?? "",
                    IsActive = u.IsActive,
                    ProfileImageUrl = u.ProfileImageUrl,
                    CreatedAt = u.CreatedAt,
                })
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            return Ok(users);
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "Error loading users.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Create a new user (Super Admin or Owner creating employee). Optional CompanyId for owner-created employees.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(UserListItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserListItemDto>> Create([FromBody] CreateUserRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null)
            return BadRequest(new { message = "Request body is required." });
        if (string.IsNullOrWhiteSpace(request.FullName))
            return BadRequest(new { message = "Full name is required." });
        if (string.IsNullOrWhiteSpace(request.Email))
            return BadRequest(new { message = "Email is required." });
        if (string.IsNullOrWhiteSpace(request.ContactNumber))
            return BadRequest(new { message = "Contact number is required." });
        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 12)
            return BadRequest(new { message = "Password must be at least 12 characters." });
        if (string.IsNullOrWhiteSpace(request.Role))
            return BadRequest(new { message = "Role is required." });
        if ((request.ContactNumber ?? "").Trim().Length > 20)
            return BadRequest(new { message = "Contact number must be at most 20 characters." });

        var emailNorm = request.Email.Trim().ToLower();
        var exists = await _db.Users
            .AnyAsync(u => u.Email.Trim().ToLower() == emailNorm, cancellationToken)
            .ConfigureAwait(false);
        if (exists)
            return Conflict(new { message = "A user with this email already exists." });

        // Use company from body, or fallback to X-Company-Id header (owner context) so created user shows after refresh
        int? companyIdForUser = request.CompanyId;
        if (!companyIdForUser.HasValue || companyIdForUser.Value <= 0)
        {
            if (Request.Headers.TryGetValue("X-Company-Id", out var headerVal) && int.TryParse(headerVal.ToString(), out var parsed) && parsed > 0)
                companyIdForUser = parsed;
        }

        var passwordHash = BCrypt.Net.BCrypt.HashPassword(request.Password, workFactor: 10);
        var user = new User
        {
            CompanyId = companyIdForUser,
            FullName = request.FullName.Trim(),
            Email = request.Email.Trim(),
            ContactNumber = request.ContactNumber?.Trim() ?? "",
            PasswordHash = passwordHash,
            Role = request.Role.Trim(),
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new UserListItemDto
        {
            UserId = user.UserId,
            FullName = user.FullName,
            Email = user.Email,
            ContactNumber = user.ContactNumber,
            Role = user.Role,
            IsActive = user.IsActive,
            ProfileImageUrl = user.ProfileImageUrl,
            CreatedAt = user.CreatedAt,
        });
    }

    /// <summary>
    /// Update an existing user.
    /// </summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(UserListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserListItemDto>> Update(int id, [FromBody] UpdateUserRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (user == null)
            return NotFound();

        if (request.FullName != null)
            user.FullName = request.FullName.Trim();
        if (request.Email != null)
        {
            var emailNorm = request.Email.Trim().ToLower();
            if (emailNorm != user.Email.Trim().ToLower())
            {
                var exists = await _db.Users
                    .AnyAsync(u => u.UserId != id && u.Email.Trim().ToLower() == emailNorm, cancellationToken)
                    .ConfigureAwait(false);
                if (exists)
                    return Conflict("A user with this email already exists.");
                user.Email = request.Email.Trim();
            }
        }
        if (request.ContactNumber != null)
            user.ContactNumber = request.ContactNumber.Trim();
        if (request.Role != null)
            user.Role = request.Role.Trim();
        if (request.IsActive.HasValue)
            user.IsActive = request.IsActive.Value;
        if (request.ProfileImageUrl != null)
            user.ProfileImageUrl = request.ProfileImageUrl.Length == 0 ? null : request.ProfileImageUrl.Trim();

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        // If the acting user is updating their own profile (Settings), record in audit log
        if (Request.Headers.TryGetValue("X-User-Id", out var xUserId) && int.TryParse(xUserId.ToString(), out var actingUserId) && actingUserId == id)
        {
            _db.AuditLogs.Add(new AuditLog
            {
                UserId = user.UserId,
                CompanyId = user.CompanyId,
                ModuleName = "Settings",
                SubmoduleName = "Profile",
                ActionType = "UPDATE",
                ReferenceId = user.UserId,
                Details = "Profile information updated",
                CreatedAt = DateTime.UtcNow,
            });
            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        }

        return Ok(new UserListItemDto
        {
            UserId = user.UserId,
            FullName = user.FullName,
            Email = user.Email,
            ContactNumber = user.ContactNumber,
            Role = user.Role,
            IsActive = user.IsActive,
            ProfileImageUrl = user.ProfileImageUrl,
            CreatedAt = user.CreatedAt,
        });
    }

    /// <summary>
    /// Set user active status (archive = false, restore = true).
    /// </summary>
    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(typeof(UserListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserListItemDto>> SetStatus(int id, [FromBody] SetUserStatusRequest body, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (user == null)
            return NotFound();

        user.IsActive = body.IsActive;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return Ok(new UserListItemDto
        {
            UserId = user.UserId,
            FullName = user.FullName,
            Email = user.Email,
            ContactNumber = user.ContactNumber,
            Role = user.Role,
            IsActive = user.IsActive,
            ProfileImageUrl = user.ProfileImageUrl,
            CreatedAt = user.CreatedAt,
        });
    }

    /// <summary>
    /// Get a single user by ID. Used by Settings pages to load live profile data.
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(UserListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserListItemDto>> GetById(int id, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == id, cancellationToken)
            .ConfigureAwait(false);
        if (user == null) return NotFound();

        return Ok(new UserListItemDto
        {
            UserId = user.UserId,
            FullName = user.FullName,
            Email = user.Email,
            ContactNumber = user.ContactNumber,
            Role = user.Role,
            IsActive = user.IsActive,
            ProfileImageUrl = user.ProfileImageUrl,
            CreatedAt = user.CreatedAt,
        });
    }
}

public class SetUserStatusRequest
{
    public bool IsActive { get; set; }
}
