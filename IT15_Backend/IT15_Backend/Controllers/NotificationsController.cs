using IT15_Backend.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

/// <summary>
/// Returns role-specific notifications for the current user based on their role and notification
/// preferences. Notifications are drawn from Refunds, PermissionRequests, SupplierRequests,
/// Products, PurchaseOrders, SupplierPayments, PettyCashFunds, Users, and Subscriptions.
/// </summary>
[Authorize(Policy = "StoreOrSuperAdmin")]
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
    /// GET /api/notifications?userId=1&amp;companyId=1&amp;role=manager
    /// Returns notifications relevant to the user based on their role. Each role receives a
    /// different set of notifications with a NotificationCategory field used for frontend filtering.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<List<NotificationItemDto>>> GetNotifications(
        [FromQuery] int? userId,
        [FromQuery] int? companyId,
        [FromQuery] string? role,
        [FromQuery] bool? unreadOnly,
        CancellationToken cancellationToken = default)
    {
        var cid = companyId ?? GetCompanyId();
        if (!cid.HasValue || !userId.HasValue)
            return Ok(new List<NotificationItemDto>());

        var list = new List<NotificationItemDto>();
        var cutoff = DateTime.UtcNow.AddDays(-30);
        var normalizedRole = (role ?? "").Trim().ToLowerInvariant();

        // ── CASHIER ────────────────────────────────────────────────────────────────
        if (normalizedRole == "cashier")
        {
            // Refunds submitted by this cashier: notify when approved, paid, or rejected
            var refunds = await _db.Refunds
                .AsNoTracking()
                .Include(r => r.Sale)
                .Where(r => r.Sale != null && r.Sale.CompanyId == cid
                    && r.Sale.CashierId == userId
                    && r.CreatedAt >= cutoff)
                .OrderByDescending(r => r.CreatedAt)
                .Take(30)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var r in refunds)
            {
                var st = (r.Status ?? "").Trim().ToLowerInvariant();
                if (st == "approved" || st == "paid")
                    list.Add(new NotificationItemDto
                    {
                        Id = "REF-" + r.RefundId,
                        Title = st == "paid" ? "Refund Issued" : "Refund Approved",
                        Message = $"Your refund for Sale #{r.SaleId} (₱{r.Amount:N2}) was {st}.",
                        Type = "success",
                        NotificationCategory = "requestApproved",
                        CreatedAt = r.CreatedAt,
                        ReferenceType = "Refund",
                        ReferenceId = r.RefundId,
                    });
                else if (st == "rejected")
                    list.Add(new NotificationItemDto
                    {
                        Id = "REF-" + r.RefundId,
                        Title = "Refund Rejected",
                        Message = $"Your refund request for Sale #{r.SaleId} (₱{r.Amount:N2}) was rejected.",
                        Type = "error",
                        NotificationCategory = "requestRejected",
                        CreatedAt = r.CreatedAt,
                        ReferenceType = "Refund",
                        ReferenceId = r.RefundId,
                    });
            }
        }

        // ── MANAGER ────────────────────────────────────────────────────────────────
        else if (normalizedRole == "manager")
        {
            // Permission requests (price change, discount, etc.) submitted by this manager
            var permRequests = await _db.PermissionRequests
                .AsNoTracking()
                .Where(pr => pr.CompanyId == cid && pr.RequestedBy == userId && pr.CreatedAt >= cutoff)
                .OrderByDescending(pr => pr.CreatedAt)
                .Take(30)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var pr in permRequests)
            {
                var st = (pr.Status ?? "").Trim().ToLowerInvariant();
                if (st == "approved" || st == "rejected")
                {
                    var kind = (pr.RequestType ?? "").Contains("price", StringComparison.OrdinalIgnoreCase) ? "Price change"
                        : (pr.RequestType ?? "").Contains("discount", StringComparison.OrdinalIgnoreCase) ? "Discount"
                        : "Request";
                    list.Add(new NotificationItemDto
                    {
                        Id = "PR-" + pr.RequestId,
                        Title = st == "approved" ? $"{kind} Approved" : $"{kind} Rejected",
                        Message = $"Your {kind.ToLowerInvariant()} request was {st}.",
                        Type = st == "approved" ? "success" : "error",
                        NotificationCategory = st == "approved" ? "requestApproved" : "requestRejected",
                        CreatedAt = pr.CreatedAt,
                        ReferenceType = "PermissionRequest",
                        ReferenceId = pr.RequestId,
                    });
                }
            }

            // Supplier requests submitted by this manager
            var supplierReqs = await _db.SupplierRequests
                .AsNoTracking()
                .Where(sr => sr.CompanyId == cid && sr.RequestedBy == userId && sr.CreatedAt >= cutoff)
                .OrderByDescending(sr => sr.CreatedAt)
                .Take(20)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var sr in supplierReqs)
            {
                var st = (sr.Status ?? "").Trim().ToLowerInvariant();
                if (st == "approved" || st == "rejected")
                    list.Add(new NotificationItemDto
                    {
                        Id = "SR-" + sr.RequestId,
                        Title = st == "approved" ? "Supplier Request Approved" : "Supplier Request Rejected",
                        Message = $"Your supplier request for \"{sr.SupplierName}\" was {st}.",
                        Type = st == "approved" ? "success" : "error",
                        NotificationCategory = st == "approved" ? "requestApproved" : "requestRejected",
                        CreatedAt = sr.ReviewedAt ?? sr.CreatedAt,
                        ReferenceType = "SupplierRequest",
                        ReferenceId = sr.RequestId,
                    });
            }

            // Low stock products (inventory alerts)
            var lowStock = await _db.Products
                .AsNoTracking()
                .Where(p => p.CompanyId == cid && p.Status == "Active" && p.CurrentStock <= p.MinLevel)
                .OrderBy(p => p.CurrentStock)
                .Take(10)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var p in lowStock)
                list.Add(new NotificationItemDto
                {
                    Id = "STOCK-" + p.ProductId,
                    Title = "Low Stock Alert",
                    Message = $"{p.ProductName} is low on stock ({p.CurrentStock} left, min: {p.MinLevel}).",
                    Type = "warning",
                    NotificationCategory = "inventoryAlerts",
                    CreatedAt = DateTime.UtcNow,
                    ReferenceType = "Product",
                    ReferenceId = p.ProductId,
                });

            // Products expiring within 7 days
            var today = DateOnly.FromDateTime(DateTime.Today);
            var expiryLimit = today.AddDays(7);
            var expiring = await _db.Products
                .AsNoTracking()
                .Where(p => p.CompanyId == cid && p.Status == "Active"
                    && p.ExpiryDate.HasValue
                    && p.ExpiryDate.Value >= today
                    && p.ExpiryDate.Value <= expiryLimit)
                .OrderBy(p => p.ExpiryDate)
                .Take(10)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var p in expiring)
                list.Add(new NotificationItemDto
                {
                    Id = "EXP-" + p.ProductId,
                    Title = "Product Expiring Soon",
                    Message = $"{p.ProductName} expires on {p.ExpiryDate:MMM dd, yyyy}.",
                    Type = "warning",
                    NotificationCategory = "inventoryAlerts",
                    CreatedAt = DateTime.UtcNow,
                    ReferenceType = "Product",
                    ReferenceId = p.ProductId,
                });
        }

        // ── ACCOUNTING ─────────────────────────────────────────────────────────────
        else if (normalizedRole == "accounting")
        {
            // Pending refunds needing accounting approval
            var pendingRefunds = await _db.Refunds
                .AsNoTracking()
                .Include(r => r.Sale)
                    .ThenInclude(s => s!.Cashier)
                .Where(r => r.Sale != null && r.Sale.CompanyId == cid
                    && (r.Status ?? "").ToLower() == "pending"
                    && r.CreatedAt >= cutoff)
                .OrderByDescending(r => r.CreatedAt)
                .Take(20)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var r in pendingRefunds)
                list.Add(new NotificationItemDto
                {
                    Id = "REF-" + r.RefundId,
                    Title = "Refund Awaiting Approval",
                    Message = $"Sale #{r.SaleId} refund (₱{r.Amount:N2}) by {r.Sale?.Cashier?.FullName ?? "cashier"} needs review.",
                    Type = "info",
                    NotificationCategory = "approvalAlerts",
                    CreatedAt = r.CreatedAt,
                    ReferenceType = "Refund",
                    ReferenceId = r.RefundId,
                });

            // Pending purchase orders needing accounting approval
            var pendingPOs = await _db.PurchaseOrders
                .AsNoTracking()
                .Include(po => po.Supplier)
                .Where(po => po.CompanyId == cid
                    && (po.Status ?? "").ToLower() == "pending"
                    && po.CreatedAt >= cutoff)
                .OrderByDescending(po => po.CreatedAt)
                .Take(20)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var po in pendingPOs)
                list.Add(new NotificationItemDto
                {
                    Id = "PO-" + po.PurchaseOrderId,
                    Title = "Purchase Order Pending Approval",
                    Message = $"PO #{po.PurchaseOrderId} from {po.Supplier?.SupplierName ?? "supplier"} (₱{po.TotalAmount:N2}) awaits approval.",
                    Type = "info",
                    NotificationCategory = "approvalAlerts",
                    CreatedAt = po.CreatedAt,
                    ReferenceType = "PurchaseOrder",
                    ReferenceId = po.PurchaseOrderId,
                });

            // Supplier payments due within 7 days (unpaid/overdue)
            var todayAcc = DateOnly.FromDateTime(DateTime.Today);
            var dueSoonLimit = todayAcc.AddDays(7);
            var duePayments = await _db.SupplierPayments
                .AsNoTracking()
                .Include(sp => sp.Supplier)
                .Where(sp => sp.CompanyId == cid
                    && (sp.Status ?? "").ToLower() != "paid"
                    && sp.DueDate >= todayAcc
                    && sp.DueDate <= dueSoonLimit)
                .OrderBy(sp => sp.DueDate)
                .Take(10)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var sp in duePayments)
                list.Add(new NotificationItemDto
                {
                    Id = "SP-" + sp.SupplierPaymentId,
                    Title = "Supplier Payment Due Soon",
                    Message = $"Payment of ₱{sp.Amount:N2} to {sp.Supplier?.SupplierName ?? "supplier"} is due on {sp.DueDate:MMM dd, yyyy}.",
                    Type = "warning",
                    NotificationCategory = "supplierDueAlerts",
                    CreatedAt = sp.CreatedAt,
                    ReferenceType = "SupplierPayment",
                    ReferenceId = sp.SupplierPaymentId,
                });

            // Overdue supplier payments
            var overduePayments = await _db.SupplierPayments
                .AsNoTracking()
                .Include(sp => sp.Supplier)
                .Where(sp => sp.CompanyId == cid && (sp.Status ?? "").ToLower() == "overdue")
                .OrderBy(sp => sp.DueDate)
                .Take(10)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var sp in overduePayments)
                list.Add(new NotificationItemDto
                {
                    Id = "SPO-" + sp.SupplierPaymentId,
                    Title = "Supplier Payment Overdue",
                    Message = $"Payment of ₱{sp.Amount:N2} to {sp.Supplier?.SupplierName ?? "supplier"} was due on {sp.DueDate:MMM dd, yyyy}.",
                    Type = "warning",
                    NotificationCategory = "supplierDueAlerts",
                    CreatedAt = sp.CreatedAt,
                    ReferenceType = "SupplierPayment",
                    ReferenceId = sp.SupplierPaymentId,
                });

            // Low petty cash balance (below 25% of fund ceiling)
            var pettyFunds = await _db.PettyCashFunds
                .AsNoTracking()
                .Where(f => f.CompanyId == cid)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var fund in pettyFunds)
                if (fund.FundCeiling > 0 && fund.CurrentBalance < fund.FundCeiling * 0.25m)
                    list.Add(new NotificationItemDto
                    {
                        Id = "PC-FUND-" + fund.CompanyId,
                        Title = "Low Petty Cash Balance",
                        Message = $"Petty cash is low: ₱{fund.CurrentBalance:N2} remaining (of ₱{fund.FundCeiling:N2} fund).",
                        Type = "warning",
                        NotificationCategory = "pettyCashAlerts",
                        CreatedAt = fund.UpdatedAt,
                        ReferenceType = "PettyCashFund",
                        ReferenceId = fund.CompanyId,
                    });
        }

        // ── OWNER ──────────────────────────────────────────────────────────────────
        else if (normalizedRole == "owner")
        {
            // Owner's own submitted requests approved/rejected
            var ownerReqs = await _db.PermissionRequests
                .AsNoTracking()
                .Where(pr => pr.CompanyId == cid && pr.RequestedBy == userId && pr.CreatedAt >= cutoff)
                .OrderByDescending(pr => pr.CreatedAt)
                .Take(20)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var pr in ownerReqs)
            {
                var st = (pr.Status ?? "").Trim().ToLowerInvariant();
                if (st == "approved" || st == "rejected")
                    list.Add(new NotificationItemDto
                    {
                        Id = "PR-" + pr.RequestId,
                        Title = st == "approved" ? "Request Approved" : "Request Rejected",
                        Message = $"Your {(pr.RequestType ?? "request").ToLowerInvariant()} was {st}.",
                        Type = st == "approved" ? "success" : "error",
                        NotificationCategory = st == "approved" ? "requestApproved" : "requestRejected",
                        CreatedAt = pr.CreatedAt,
                        ReferenceType = "PermissionRequest",
                        ReferenceId = pr.RequestId,
                    });
            }

            // New pending permission requests from staff needing owner review
            var pendingStaffReqs = await _db.PermissionRequests
                .AsNoTracking()
                .Where(pr => pr.CompanyId == cid
                    && pr.RequestedBy != userId
                    && (pr.Status ?? "").ToLower() == "pending"
                    && pr.CreatedAt >= cutoff)
                .OrderByDescending(pr => pr.CreatedAt)
                .Take(15)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var pr in pendingStaffReqs)
                list.Add(new NotificationItemDto
                {
                    Id = "PR-NEW-" + pr.RequestId,
                    Title = "New Approval Request",
                    Message = $"A {(pr.RequestType ?? "request").ToLowerInvariant()} from your team needs review.",
                    Type = "info",
                    NotificationCategory = "newRequest",
                    CreatedAt = pr.CreatedAt,
                    ReferenceType = "PermissionRequest",
                    ReferenceId = pr.RequestId,
                });

            // Subscription expiring within 30 days
            var todayOwner = DateOnly.FromDateTime(DateTime.Today);
            var subExpiryLimit = todayOwner.AddDays(30);
            var expiringSubs = await _db.Subscriptions
                .AsNoTracking()
                .Where(s => s.CompanyId == cid
                    && (s.Status ?? "").ToLower() == "active"
                    && s.EndDate >= todayOwner
                    && s.EndDate <= subExpiryLimit)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var sub in expiringSubs)
                list.Add(new NotificationItemDto
                {
                    Id = "SUB-" + sub.SubscriptionId,
                    Title = "Subscription Expiring Soon",
                    Message = $"Your subscription expires on {sub.EndDate:MMM dd, yyyy}. Renew to avoid service interruption.",
                    Type = "warning",
                    NotificationCategory = "reportDigest",
                    CreatedAt = DateTime.UtcNow,
                    ReferenceType = "Subscription",
                    ReferenceId = sub.SubscriptionId,
                });

            // Pending plan downgrade scheduled
            var scheduledDowngrades = await _db.Subscriptions
                .AsNoTracking()
                .Include(s => s.Plan)
                .Where(s => s.CompanyId == cid && (s.Status ?? "").ToLower() == "scheduled")
                .OrderBy(s => s.StartDate)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var sched in scheduledDowngrades)
                list.Add(new NotificationItemDto
                {
                    Id = "SUB-SCHED-" + sched.SubscriptionId,
                    Title = "Plan Downgrade Scheduled",
                    Message = $"Your plan will change to {sched.Plan?.PlanName ?? "a lower tier"} on {sched.StartDate:MMM dd, yyyy}. Your current plan remains active until then.",
                    Type = "info",
                    NotificationCategory = "reportDigest",
                    CreatedAt = DateTime.UtcNow,
                    ReferenceType = "Subscription",
                    ReferenceId = sched.SubscriptionId,
                });
        }

        // ── SUPERADMIN / ADMIN ─────────────────────────────────────────────────────
        else if (normalizedRole == "superadmin" || normalizedRole == "admin")
        {
            // New users registered in the last 7 days
            var recentUserCutoff = DateTime.UtcNow.AddDays(-7);
            var newUsers = await _db.Users
                .AsNoTracking()
                .Where(u => u.CompanyId == cid && u.CreatedAt >= recentUserCutoff && u.UserId != userId)
                .OrderByDescending(u => u.CreatedAt)
                .Take(10)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var u in newUsers)
                list.Add(new NotificationItemDto
                {
                    Id = "USER-" + u.UserId,
                    Title = "New User Registered",
                    Message = $"{u.FullName ?? u.Email} joined as {u.Role}.",
                    Type = "info",
                    NotificationCategory = "securityAlerts",
                    CreatedAt = u.CreatedAt,
                    ReferenceType = "User",
                    ReferenceId = u.UserId,
                });

            // Subscription expiring within 30 days
            var todayAdmin = DateOnly.FromDateTime(DateTime.Today);
            var subExpiryLimitAdmin = todayAdmin.AddDays(30);
            var expiringSubs = await _db.Subscriptions
                .AsNoTracking()
                .Where(s => s.CompanyId == cid
                    && (s.Status ?? "").ToLower() == "active"
                    && s.EndDate >= todayAdmin
                    && s.EndDate <= subExpiryLimitAdmin)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var sub in expiringSubs)
                list.Add(new NotificationItemDto
                {
                    Id = "SUB-" + sub.SubscriptionId,
                    Title = "Subscription Expiring Soon",
                    Message = $"Subscription #{sub.SubscriptionId} expires on {sub.EndDate:MMM dd, yyyy}.",
                    Type = "warning",
                    NotificationCategory = "reportDigest",
                    CreatedAt = DateTime.UtcNow,
                    ReferenceType = "Subscription",
                    ReferenceId = sub.SubscriptionId,
                });
        }

        // ── FALLBACK (no role sent) — legacy behaviour ─────────────────────────────
        else
        {
            var refunds = await _db.Refunds
                .AsNoTracking()
                .Include(r => r.Sale)
                .Where(r => r.Sale != null && r.Sale.CompanyId == cid && r.CreatedAt >= cutoff)
                .OrderByDescending(r => r.CreatedAt)
                .Take(50)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var r in refunds)
            {
                var cashierId = r.Sale?.CashierId;
                var st = (r.Status ?? "").Trim().ToLowerInvariant();
                if (st == "pending")
                    list.Add(new NotificationItemDto
                    {
                        Id = "REF-" + r.RefundId,
                        Title = "New Refund Request",
                        Message = $"Refund for Sale #{r.SaleId} — ₱{r.Amount:N2}.",
                        Type = "info",
                        NotificationCategory = "newRequest",
                        CreatedAt = r.CreatedAt,
                        ReferenceType = "Refund",
                        ReferenceId = r.RefundId,
                    });
                else if (cashierId == userId && (st == "approved" || st == "rejected" || st == "paid"))
                    list.Add(new NotificationItemDto
                    {
                        Id = "REF-" + r.RefundId,
                        Title = st == "approved" ? "Refund Approved" : st == "paid" ? "Refund Issued" : "Refund Rejected",
                        Message = $"Your refund for Sale #{r.SaleId} (₱{r.Amount:N2}) was {st}.",
                        Type = st == "rejected" ? "error" : "success",
                        NotificationCategory = st == "rejected" ? "requestRejected" : "requestApproved",
                        CreatedAt = r.CreatedAt,
                        ReferenceType = "Refund",
                        ReferenceId = r.RefundId,
                    });
            }

            var permRequests = await _db.PermissionRequests
                .AsNoTracking()
                .Where(pr => pr.CompanyId == cid && pr.RequestedBy == userId && pr.CreatedAt >= cutoff)
                .OrderByDescending(pr => pr.CreatedAt)
                .Take(30)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var pr in permRequests)
            {
                var st = (pr.Status ?? "").Trim().ToLowerInvariant();
                if (st == "approved" || st == "rejected")
                {
                    var kind = (pr.RequestType ?? "").Contains("price", StringComparison.OrdinalIgnoreCase) ? "Price change" : "Discount";
                    list.Add(new NotificationItemDto
                    {
                        Id = "PR-" + pr.RequestId,
                        Title = st == "approved" ? $"{kind} Approved" : $"{kind} Rejected",
                        Message = $"Your {kind.ToLowerInvariant()} request was {st}.",
                        Type = st == "approved" ? "success" : "error",
                        NotificationCategory = st == "approved" ? "requestApproved" : "requestRejected",
                        CreatedAt = pr.CreatedAt,
                        ReferenceType = "PermissionRequest",
                        ReferenceId = pr.RequestId,
                    });
                }
            }

            var supplierReqs = await _db.SupplierRequests
                .AsNoTracking()
                .Where(sr => sr.CompanyId == cid && sr.RequestedBy == userId && sr.CreatedAt >= cutoff)
                .OrderByDescending(sr => sr.CreatedAt)
                .Take(20)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            foreach (var sr in supplierReqs)
            {
                var st = (sr.Status ?? "").Trim().ToLowerInvariant();
                if (st == "approved" || st == "rejected")
                    list.Add(new NotificationItemDto
                    {
                        Id = "SR-" + sr.RequestId,
                        Title = st == "approved" ? "Supplier Request Approved" : "Supplier Request Rejected",
                        Message = $"Your supplier request for \"{sr.SupplierName}\" was {st}.",
                        Type = st == "approved" ? "success" : "error",
                        NotificationCategory = st == "approved" ? "requestApproved" : "requestRejected",
                        CreatedAt = sr.ReviewedAt ?? sr.CreatedAt,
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
    /// <summary>info | success | error | warning</summary>
    public string Type { get; set; } = "info";
    /// <summary>
    /// Maps to the user's notification preference key:
    /// requestApproved | requestRejected | newRequest | inventoryAlerts |
    /// approvalAlerts | supplierDueAlerts | pettyCashAlerts |
    /// securityAlerts | reportDigest
    /// </summary>
    public string NotificationCategory { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public bool Read { get; set; }
    public string? ReferenceType { get; set; }
    public int? ReferenceId { get; set; }
}
