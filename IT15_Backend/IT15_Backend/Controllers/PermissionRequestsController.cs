using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace IT15_Backend.Controllers;

[ApiController]
[Route("api/permissionrequests")]
public class PermissionRequestsController : ControllerBase
{
    private readonly AppDbContext _db;

    public PermissionRequestsController(AppDbContext db)
    {
        _db = db;
    }

    private int? GetUserId()
    {
        if (Request.Headers.TryGetValue("X-User-Id", out var v) && int.TryParse(v.ToString(), out var uid))
            return uid;
        return null;
    }

    private int? GetCompanyId()
    {
        if (Request.Headers.TryGetValue("X-Company-Id", out var v) && int.TryParse(v.ToString(), out var cid))
            return cid;
        return null;
    }

    /// <summary>
    /// Create a permission request (e.g. profile_update). Uses X-User-Id and X-Company-Id from headers.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> Create([FromBody] CreatePermissionRequestDto dto, CancellationToken cancellationToken = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.RequestType))
            return BadRequest(new { message = "RequestType is required." });

        var userId = GetUserId();
        var companyId = GetCompanyId();
        if (!userId.HasValue)
            return BadRequest(new { message = "X-User-Id is required." });
        if (!companyId.HasValue)
            return BadRequest(new { message = "X-Company-Id is required." });

        var rt = dto.RequestType.Trim().ToLowerInvariant();
        if (rt != "profile_update" && rt != "store_update")
            return BadRequest(new { message = "RequestType must be 'profile_update' or 'store_update'." });

        if (string.IsNullOrWhiteSpace(dto.Notes))
            return BadRequest(new { message = "Notes (JSON) is required." });

        var userExists = await _db.Users.AnyAsync(u => u.UserId == userId.Value && u.CompanyId == companyId.Value, cancellationToken).ConfigureAwait(false);
        if (!userExists)
            return BadRequest(new { message = "User not found or does not belong to the specified company." });

        var entity = new PermissionRequest
        {
            CompanyId = companyId.Value,
            RequestedBy = userId.Value,
            RequestType = rt,
            Status = "pending",
            Notes = dto.Notes?.Trim(),
            CreatedAt = DateTime.UtcNow,
        };
        _db.PermissionRequests.Add(entity);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new { requestId = entity.RequestId, message = "Permission request submitted." });
    }

    /// <summary>
    /// Get all permission requests for the admin UI. Optional: companyId, requestType, status.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(List<PermissionRequestListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<PermissionRequestListItemDto>>> GetAll(
        [FromQuery] int? companyId,
        [FromQuery] string? requestType,
        [FromQuery] string? status,
        CancellationToken cancellationToken = default)
    {
        var query = _db.PermissionRequests
            .AsNoTracking()
            .Include(pr => pr.RequestedByNavigation)
            .AsQueryable();
        if (companyId.HasValue)
            query = query.Where(pr => pr.CompanyId == companyId.Value);
        if (!string.IsNullOrWhiteSpace(requestType))
        {
            var rt = requestType.Trim().ToLowerInvariant();
            if (rt == "refund_void")
                query = query.Where(pr => pr.RequestType == "refund" || pr.RequestType == "void");
            else
                query = query.Where(pr => pr.RequestType == rt);
        }
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(pr => pr.Status == status.Trim());

        // Sort with all pending requests at the top, then by newest first within each status group.
        // This ensures that once a request is approved/rejected it naturally "drops down" in the list,
        // matching the admin UI requirement that pending items are easiest to see.
        var list = await query
            .OrderBy(pr => pr.Status == "pending" ? 0 : 1)
            .ThenByDescending(pr => pr.CreatedAt)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        // Map to DTOs and normalize special request types (e.g. price_change JSON notes) into human‑readable strings.
        var result = new List<PermissionRequestListItemDto>(list.Count);
        foreach (var pr in list)
        {
            var displayRequestType = pr.RequestType;
            var notes = pr.Notes;

            // For price change requests, Notes is stored as a JSON blob; format it for display.
            if (!string.IsNullOrWhiteSpace(pr.RequestType) &&
                pr.RequestType.Equals("price_change", StringComparison.OrdinalIgnoreCase) &&
                !string.IsNullOrWhiteSpace(pr.Notes))
            {
                try
                {
                    using var doc = JsonDocument.Parse(pr.Notes);
                    var root = doc.RootElement;

                    string? productName = root.TryGetProperty("productName", out var pnEl) ? pnEl.GetString() : null;
                    decimal? currentPrice = root.TryGetProperty("currentPrice", out var cpEl) ? cpEl.GetDecimal() : (decimal?)null;
                    decimal? requestedPrice = root.TryGetProperty("requestedPrice", out var rpEl) ? rpEl.GetDecimal() : (decimal?)null;
                    string? reason = root.TryGetProperty("reason", out var rEl) ? rEl.GetString() : null;
                    string? source = root.TryGetProperty("source", out var srcEl) ? srcEl.GetString() : null;

                    displayRequestType = "Price Change";

                    var parts = new List<string>();
                    if (!string.IsNullOrWhiteSpace(productName))
                        parts.Add($"Product: {productName}");
                    if (currentPrice.HasValue && requestedPrice.HasValue)
                        parts.Add($"Price: ₱{currentPrice.Value:N2} → ₱{requestedPrice.Value:N2}");
                    if (!string.IsNullOrWhiteSpace(reason))
                        parts.Add($"Reason: {reason}");
                    if (!string.IsNullOrWhiteSpace(source))
                        parts.Add($"Source: {source}");

                    notes = parts.Count > 0 ? string.Join(" | ", parts) : pr.Notes;
                }
                catch
                {
                    // If parsing fails, fall back to raw notes string.
                    displayRequestType = "Price Change";
                }
            }

            // For profile_update (Personal Information), format notes for display.
            if (!string.IsNullOrWhiteSpace(pr.RequestType) &&
                pr.RequestType.Equals("profile_update", StringComparison.OrdinalIgnoreCase) &&
                !string.IsNullOrWhiteSpace(pr.Notes))
            {
                try
                {
                    using var doc = JsonDocument.Parse(pr.Notes);
                    var root = doc.RootElement;
                    displayRequestType = "Personal Information";
                    var parts = new List<string>();
                    if (root.TryGetProperty("fullName", out var fnEl))
                        parts.Add("Name: " + (fnEl.GetString() ?? "—"));
                    if (root.TryGetProperty("email", out var emEl))
                        parts.Add("Email: " + (emEl.GetString() ?? "—"));
                    if (root.TryGetProperty("contactNumber", out var cnEl))
                        parts.Add("Contact: " + (cnEl.GetString() ?? "—"));
                    if (parts.Count > 0)
                        notes = string.Join(" | ", parts);
                }
                catch
                {
                    displayRequestType = "Personal Information";
                }
            }

            // For store_update (Store/Company information), format notes for display.
            if (!string.IsNullOrWhiteSpace(pr.RequestType) &&
                pr.RequestType.Equals("store_update", StringComparison.OrdinalIgnoreCase) &&
                !string.IsNullOrWhiteSpace(pr.Notes))
            {
                try
                {
                    using var doc = JsonDocument.Parse(pr.Notes);
                    var root = doc.RootElement;
                    displayRequestType = "Store information update";
                    var parts = new List<string>();
                    if (root.TryGetProperty("storeName", out var snEl))
                        parts.Add("Store: " + (snEl.GetString() ?? "—"));
                    if (root.TryGetProperty("storeCode", out var scEl))
                        parts.Add("Code: " + (scEl.GetString() ?? "—"));
                    if (root.TryGetProperty("location", out var locEl))
                        parts.Add("Location: " + (locEl.GetString() ?? "—"));
                    if (root.TryGetProperty("plan", out var planEl))
                        parts.Add("Plan: " + (planEl.GetString() ?? "—"));
                    if (root.TryGetProperty("status", out var stEl))
                        parts.Add("Status: " + (stEl.GetString() ?? "—"));
                    if (root.TryGetProperty("logoUrl", out var logoEl))
                    {
                        var val = logoEl.GetString();
                        if (!string.IsNullOrWhiteSpace(val))
                            parts.Add("Logo: updated");
                    }
                    if (parts.Count > 0)
                        notes = string.Join(" | ", parts);
                }
                catch
                {
                    displayRequestType = "Store information update";
                }
            }

            result.Add(new PermissionRequestListItemDto
            {
                RequestId = pr.RequestId,
                RequestType = displayRequestType,
                UserName = pr.RequestedByNavigation.FullName,
                UserEmail = pr.RequestedByNavigation.Email,
                Status = pr.Status,
                CreatedAt = pr.CreatedAt,
                Notes = notes,
            });
        }

        return Ok(result);
    }

    /// <summary>
    /// Update permission request status (approve or reject).
    /// </summary>
    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult> SetStatus(int id, [FromBody] SetPermissionRequestStatusRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null)
            return BadRequest(new { message = "Request body is required." });
        var pr = await _db.PermissionRequests.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (pr == null)
            return NotFound();

        var status = (request.Status ?? "").Trim().ToLowerInvariant();
        if (status != "approved" && status != "rejected")
            return BadRequest("Status must be 'approved' or 'rejected'.");

        pr.Status = status;

        // When approving a price_change or discount_request, apply the new price to the product.
        var isPriceOrDiscount = !string.IsNullOrWhiteSpace(pr.RequestType) &&
            (pr.RequestType.Equals("price_change", StringComparison.OrdinalIgnoreCase) ||
             pr.RequestType.Equals("discount_request", StringComparison.OrdinalIgnoreCase));
        if (status == "approved" && isPriceOrDiscount && !string.IsNullOrWhiteSpace(pr.Notes))
        {
            try
            {
                using var doc = JsonDocument.Parse(pr.Notes);
                var root = doc.RootElement;
                if (root.TryGetProperty("requestedPrice", out var rpEl) && root.TryGetProperty("productName", out var pnEl))
                {
                    var requestedPrice = rpEl.GetDecimal();
                    var productName = pnEl.GetString()?.Trim();
                    if (!string.IsNullOrEmpty(productName))
                    {
                        var product = await _db.Products
                            .FirstOrDefaultAsync(p => p.CompanyId == pr.CompanyId && p.ProductName.Trim().ToLower() == productName.ToLowerInvariant(), cancellationToken)
                            .ConfigureAwait(false);
                        if (product != null)
                        {
                            product.SellingPrice = requestedPrice;
                        }
                    }
                }
            }
            catch
            {
                // If parsing fails, still update request status; price just won't be applied.
            }
        }

        // When approving a profile_update, apply the requested personal info to the user.
        var isProfileUpdate = !string.IsNullOrWhiteSpace(pr.RequestType) &&
            pr.RequestType.Equals("profile_update", StringComparison.OrdinalIgnoreCase);
        if (status == "approved" && isProfileUpdate && !string.IsNullOrWhiteSpace(pr.Notes))
        {
            try
            {
                using var doc = JsonDocument.Parse(pr.Notes);
                var root = doc.RootElement;
                var user = await _db.Users.FirstOrDefaultAsync(u => u.UserId == pr.RequestedBy, cancellationToken).ConfigureAwait(false);
                if (user != null)
                {
                    if (root.TryGetProperty("fullName", out var fnEl))
                    {
                        var val = fnEl.GetString()?.Trim();
                        if (!string.IsNullOrEmpty(val))
                            user.FullName = val;
                    }
                    if (root.TryGetProperty("email", out var emEl))
                    {
                        var val = emEl.GetString()?.Trim();
                        if (!string.IsNullOrEmpty(val))
                            user.Email = val;
                    }
                    if (root.TryGetProperty("contactNumber", out var cnEl))
                    {
                        var val = cnEl.GetString()?.Trim();
                        if (val != null)
                            user.ContactNumber = val.Length > 20 ? val.Substring(0, 20) : val;
                    }
                }
            }
            catch
            {
                // If parsing fails, still update request status; profile just won't be applied.
            }
        }

        // When approving a store_update, apply the requested company info to the company.
        var isStoreUpdate = !string.IsNullOrWhiteSpace(pr.RequestType) &&
            pr.RequestType.Equals("store_update", StringComparison.OrdinalIgnoreCase);
        if (status == "approved" && isStoreUpdate && !string.IsNullOrWhiteSpace(pr.Notes))
        {
            try
            {
                using var doc = JsonDocument.Parse(pr.Notes);
                var root = doc.RootElement;
                var company = await _db.Companies.FindAsync([pr.CompanyId], cancellationToken).ConfigureAwait(false);
                if (company != null)
                {
                    if (root.TryGetProperty("storeName", out var snEl))
                    {
                        var val = snEl.GetString()?.Trim();
                        if (!string.IsNullOrEmpty(val))
                            company.CompanyName = val;
                    }
                    if (root.TryGetProperty("location", out var locEl))
                    {
                        var val = locEl.GetString()?.Trim();
                        if (!string.IsNullOrEmpty(val))
                            company.Address = val;
                    }
                    if (root.TryGetProperty("status", out var stEl))
                    {
                        var val = stEl.GetString()?.Trim();
                        if (!string.IsNullOrEmpty(val))
                            company.Status = val;
                    }
                    if (root.TryGetProperty("logoUrl", out var logoEl))
                    {
                        var val = logoEl.GetString()?.Trim();
                        if (!string.IsNullOrEmpty(val))
                            company.LogoUrl = val;
                    }
                }
            }
            catch
            {
                // If parsing fails, still update request status; company fields just won't be applied.
            }
        }

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok();
    }
}
