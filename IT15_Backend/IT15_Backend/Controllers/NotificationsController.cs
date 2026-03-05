using IT15_Backend.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

/// <summary>
/// Returns notifications for the current user (request approvals/rejections, new requests)
/// based on Refunds, PermissionRequests, and SupplierRequests. No separate Notification table.
/// </summary>
[ApiController]
[Route("api/notifications")]
public class NotificationsController(AppDbContext _db) : ControllerBase
{
    private int? GetCompanyId()
    {
        if (Request.Headers.TryGetValue("X-Company-Id", out var v) && int.TryParse(v.ToString(), out var cid))
            return cid;
        if (Request.Query.TryGetValue("companyId", out var qv) && int.TryParse(qv.ToString(), out var cidQ))
            return cidQ;
        return null;
    }

    /// <summary>
    /// GET /api/notifications?userId=1&amp;companyId=1
    /// Returns notifications relevant to the user: refund/request status changes, new requests (by role).
    /// </summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<List<NotificationItemDto>>> GetNotifications(
        [FromQuery] int? userId,
        [FromQuery] int? companyId,
        [FromQuery] bool? unreadOnly,
        CancellationToken cancellationToken = default)
    {
        var cid = companyId ?? GetCompanyId();
        if (!cid.HasValue || !userId.HasValue)
            return Ok(new List<NotificationItemDto>());

        var list = new List<NotificationItemDto>();
        var cutoff = DateTime.UtcNow.AddDays(-30);

        // Refunds: for cashier (requested) or manager/accounting (to approve) — notify when status is approved/rejected/paid
        var refunds = await _db.Refunds
            .AsNoTracking()
            .Include(r => r.Sale)
            .ThenInclude(s => s!.Cashier)
            .Where(r => r.Sale != null && r.Sale.CompanyId == cid && r.CreatedAt >= cutoff)
            .OrderByDescending(r => r.CreatedAt)
            .Take(50)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        foreach (var r in refunds)
        {
            var cashierId = r.Sale?.CashierId;
            var status = (r.Status ?? "").Trim().ToLowerInvariant();
            if (status == "pending")
            {
                // Notify manager/accounting: new refund request (if they are the approver role we could filter; for simplicity notify any user in company)
                list.Add(new NotificationItemDto
                {
                    Id = "REF-" + r.RefundId,
                    Title = "New Refund Request",
                    Message = $"Refund request for Sale #{r.SaleId} — ₱{r.Amount:N2}. Reason: {r.Reason ?? "—"}",
                    Type = "info",
                    CreatedAt = r.CreatedAt,
                    Read = false,
                    ReferenceType = "Refund",
                    ReferenceId = r.RefundId,
                });
            }
            else if (cashierId == userId && (status == "approved" || status == "rejected" || status == "paid"))
            {
                list.Add(new NotificationItemDto
                {
                    Id = "REF-" + r.RefundId,
                    Title = status == "approved" ? "Refund Approved" : status == "paid" ? "Refund Issued" : "Refund Rejected",
                    Message = $"Your refund request for Sale #{r.SaleId} (₱{r.Amount:N2}) was {(status == "rejected" ? "rejected" : status == "paid" ? "issued" : "approved")}.",
                    Type = status == "rejected" ? "error" : "success",
                    CreatedAt = r.CreatedAt,
                    Read = false,
                    ReferenceType = "Refund",
                    ReferenceId = r.RefundId,
                });
            }
        }

        // Permission requests (price change, discount): for manager (requested by) — notify when approved/rejected
        var permRequests = await _db.PermissionRequests
            .AsNoTracking()
            .Where(pr => pr.CompanyId == cid && pr.RequestedBy == userId && pr.CreatedAt >= cutoff)
            .OrderByDescending(pr => pr.CreatedAt)
            .Take(30)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        foreach (var pr in permRequests)
        {
            var status = (pr.Status ?? "").Trim().ToLowerInvariant();
            if (status == "approved" || status == "rejected")
            {
                var kind = (pr.RequestType ?? "").Contains("price", StringComparison.OrdinalIgnoreCase) ? "Price change" : "Discount";
                list.Add(new NotificationItemDto
                {
                    Id = "PR-" + pr.RequestId,
                    Title = status == "approved" ? $"{kind} Approved" : $"{kind} Rejected",
                    Message = $"Your {kind.ToLowerInvariant()} request was {status}.",
                    Type = status == "approved" ? "success" : "error",
                    CreatedAt = pr.CreatedAt,
                    Read = false,
                    ReferenceType = "PermissionRequest",
                    ReferenceId = pr.RequestId,
                });
            }
        }

        // Supplier requests: for manager (requested by)
        var supplierReqs = await _db.SupplierRequests
            .AsNoTracking()
            .Where(sr => sr.CompanyId == cid && sr.RequestedBy == userId && sr.CreatedAt >= cutoff)
            .OrderByDescending(sr => sr.CreatedAt)
            .Take(20)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        foreach (var sr in supplierReqs)
        {
            var status = (sr.Status ?? "").Trim().ToLowerInvariant();
            if (status == "approved" || status == "rejected")
            {
                list.Add(new NotificationItemDto
                {
                    Id = "SR-" + sr.RequestId,
                    Title = status == "approved" ? "Supplier Request Approved" : "Supplier Request Rejected",
                    Message = $"Your supplier request for \"{sr.SupplierName}\" was {status}.",
                    Type = status == "approved" ? "success" : "error",
                    CreatedAt = sr.ReviewedAt ?? sr.CreatedAt,
                    Read = false,
                    ReferenceType = "SupplierRequest",
                    ReferenceId = sr.RequestId,
                });
            }
        }

        list = list.OrderByDescending(n => n.CreatedAt).Take(100).ToList();
        if (unreadOnly == true)
            list = list.Where(n => !n.Read).ToList();

        return Ok(list);
    }
}

public class NotificationItemDto
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Message { get; set; } = "";
    public string Type { get; set; } = "info";
    public DateTime CreatedAt { get; set; }
    public bool Read { get; set; }
    public string? ReferenceType { get; set; }
    public int? ReferenceId { get; set; }
}
