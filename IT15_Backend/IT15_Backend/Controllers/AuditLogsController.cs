using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/auditlogs")]
public class AuditLogsController : ControllerBase
{
    private readonly AppDbContext _db;

    public AuditLogsController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Record a client-triggered audit event (e.g. Settings → Notifications saved). Uses X-User-Id.
    /// </summary>
    [HttpPost("event")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<object>> RecordEvent([FromBody] AuditEventRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.ModuleName) || string.IsNullOrWhiteSpace(request.ActionType))
            return BadRequest(new { message = "ModuleName and ActionType are required." });

        if (!Request.Headers.TryGetValue("X-User-Id", out var headerVal) || !int.TryParse(headerVal.ToString(), out var userId) || userId <= 0)
            return Unauthorized(new { message = "User context required." });

        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.UserId == userId, cancellationToken).ConfigureAwait(false);
        if (user == null)
            return Unauthorized(new { message = "User not found." });

        _db.AuditLogs.Add(new AuditLog
        {
            UserId = user.UserId,
            CompanyId = user.CompanyId,
            ModuleName = (request.ModuleName ?? "").Trim().Length > 0 ? request.ModuleName!.Trim() : "Settings",
            SubmoduleName = string.IsNullOrWhiteSpace(request.SubmoduleName) ? null : request.SubmoduleName.Trim(),
            ActionType = request.ActionType.Trim(),
            ReferenceId = request.ReferenceId,
            Details = string.IsNullOrWhiteSpace(request.Details) ? null : request.Details.Trim(),
            CreatedAt = DateTime.UtcNow,
        });
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new { message = "Recorded." });
    }

    /// <summary>
    /// List audit logs. Optional: from, to (date), sort (desc/asc), userId (for "my" logs), companyId (for owner).
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(List<AuditLogItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<AuditLogItemDto>>> GetAll(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int? userId,
        [FromQuery] int? companyId,
        [FromQuery] string? category,
        [FromQuery] string sort = "desc",
        CancellationToken cancellationToken = default)
    {
        var query = _db.AuditLogs
            .AsNoTracking()
            .Include(a => a.User)
            .Include(a => a.Company)
            .AsQueryable();

        if (from.HasValue)
            query = query.Where(a => a.CreatedAt >= from.Value);
        if (to.HasValue)
            query = query.Where(a => a.CreatedAt <= to.Value);
        if (userId.HasValue)
            query = query.Where(a => a.UserId == userId.Value);
        else
        {
            // Exclude Super Admin from any company-scoped or global list
            query = query.Where(a => a.User != null && a.User.Role != null &&
                a.User.Role.Trim().ToLower() != "superadmin" &&
                a.User.Role.Trim().ToLower() != "super admin" &&
                a.User.Role.Trim().ToLower() != "super_admin");
            // Owner's Audit Logs module: when filtering by company, show only Manager/Cashier/Accounting (not Owner)
            if (companyId.HasValue)
                query = query.Where(a => a.User != null && a.User.Role != null && (
                    a.User.Role.Trim().ToLower().Contains("manager") ||
                    a.User.Role.Trim().ToLower().Contains("cashier") ||
                    a.User.Role.Trim().ToLower().Contains("accounting")));
        }
        if (companyId.HasValue)
            query = query.Where(a => a.CompanyId == companyId.Value);
        if (!string.IsNullOrWhiteSpace(category) && !category.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(a => a.ModuleName == category.Trim());

        query = sort.Equals("asc", StringComparison.OrdinalIgnoreCase)
            ? query.OrderBy(a => a.CreatedAt)
            : query.OrderByDescending(a => a.CreatedAt);

        var list = await query
            .Take(500)
            .Select(a => new AuditLogItemDto
            {
                AuditLogId = a.AuditLogId,
                UserId = a.UserId,
                UserName = a.User.FullName,
                Role = a.User.Role,
                CompanyId = a.CompanyId,
                CompanyName = a.Company != null ? a.Company.CompanyName : null,
                ModuleName = a.ModuleName,
                SubmoduleName = a.SubmoduleName,
                ActionType = a.ActionType,
                ReferenceId = a.ReferenceId,
                Details = a.Details,
                CreatedAt = a.CreatedAt,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(list);
    }
}

public class AuditEventRequest
{
    public string? ModuleName { get; set; }
    public string? SubmoduleName { get; set; }
    public string? ActionType { get; set; }
    public string? Details { get; set; }
    public int? ReferenceId { get; set; }
}
