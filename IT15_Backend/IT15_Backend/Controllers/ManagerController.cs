using System.Text.Json;
using IT15_Backend.Data;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/manager")]
public class ManagerController : ControllerBase
{
    private readonly AppDbContext _db;

    public ManagerController(AppDbContext db)
    {
        _db = db;
    }

    private int? GetCompanyId()
    {
        if (Request.Headers.TryGetValue("X-Company-Id", out var v) && int.TryParse(v.ToString(), out var cid))
            return cid;
        if (Request.Query.TryGetValue("companyId", out var qv) && int.TryParse(qv.ToString(), out var cidQ))
            return cidQ;
        return null;
    }

    /// <summary>Resolve company ID from header/query, or from the authenticated user when missing (so reports show data for the logged-in store).</summary>
    private async Task<int?> GetCompanyIdForReportsAsync(CancellationToken cancellationToken)
    {
        var cid = GetCompanyId();
        if (cid.HasValue) return cid;
        var userId = GetUserId();
        if (!userId.HasValue) return null;
        var user = await _db.Users
            .AsNoTracking()
            .Where(u => u.UserId == userId.Value)
            .Select(u => new { u.CompanyId })
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);
        return user?.CompanyId;
    }

    private int? GetUserId()
    {
        if (Request.Headers.TryGetValue("X-User-Id", out var v) && int.TryParse(v.ToString(), out var uid))
            return uid;
        return null;
    }

    private Task WriteAuditLogAsync(int? companyId, int userId, string moduleName, string actionType, int? referenceId, string details, CancellationToken cancellationToken)
    {
        if (!companyId.HasValue) return Task.CompletedTask;
        _db.AuditLogs.Add(new AuditLog
        {
            UserId = userId,
            CompanyId = companyId,
            ModuleName = moduleName,
            ActionType = actionType,
            ReferenceId = referenceId,
            Details = details,
            CreatedAt = DateTime.UtcNow,
        });
        return Task.CompletedTask;
    }

    [HttpGet("inventory/adjustments")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetInventoryAdjustments(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });

        var list = await _db.InventoryMovements
            .AsNoTracking()
            .Include(m => m.Product)
            .Include(m => m.CreatedByNavigation)
            .Where(m => m.Product.CompanyId == cid && m.MovementType == "ADJUSTMENT")
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new
            {
                adjustment_id = m.ReferenceId ?? ("ADJ-" + m.InventoryMovementId),
                product_name = m.Product.ProductName,
                current_stock = m.Product.CurrentStock,
                quantity_change = m.QuantityChange,
                reason = m.ReferenceType ?? "—",
                type = "Correction",
                adjusted_by = m.CreatedByNavigation.FullName,
                created_at = m.CreatedAt,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(list);
    }

    [HttpPost("inventory/adjustments")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> CreateInventoryAdjustment([FromBody] CreateAdjustmentRequest request, CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken);
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (request.ProductId <= 0) return BadRequest(new { message = "ProductId is required." });
        if (request.QuantityChange == 0) return BadRequest(new { message = "Quantity change must not be zero." });

        var product = await _db.Products
            .FirstOrDefaultAsync(p => p.ProductId == request.ProductId && p.CompanyId == cid, cancellationToken)
            .ConfigureAwait(false);
        if (product == null) return NotFound(new { message = "Product not found" });

        var change = request.QuantityChange;
        product.CurrentStock = Math.Max(0, product.CurrentStock + change);
        var refId = "ADJ-" + DateTime.UtcNow.Ticks;
        var uid = GetUserId() ?? (request.CreatedBy > 0 ? request.CreatedBy : (int?)null);
        if (!uid.HasValue) return Unauthorized(new { message = "User authentication required." });
        _db.InventoryMovements.Add(new InventoryMovement
        {
            ProductId = product.ProductId,
            QuantityChange = change,
            MovementType = "ADJUSTMENT",
            ReferenceType = "ADJUSTMENT",
            ReferenceId = refId,
            CreatedBy = uid.Value,
            CreatedAt = DateTime.UtcNow,
        });
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { ok = true, adjustment_id = refId });
    }

    [HttpGet("price-requests")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetPriceRequests(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });

        var list = await _db.PermissionRequests
            .AsNoTracking()
            .Include(pr => pr.RequestedByNavigation)
            .Where(pr => pr.CompanyId == cid && (pr.RequestType == "PRICE_CHANGE" || pr.RequestType == "price_change"))
            .OrderByDescending(pr => pr.CreatedAt)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var result = new List<object>();
        foreach (var pr in list)
        {
            decimal currentPrice = 0, requestedPrice = 0;
            string productName = "", reason = "", source = "Manual Request";
            if (!string.IsNullOrEmpty(pr.Notes))
            {
                try
                {
                    var j = JsonDocument.Parse(pr.Notes);
                    if (j.RootElement.TryGetProperty("productName", out var pn)) productName = pn.GetString() ?? "";
                    if (j.RootElement.TryGetProperty("currentPrice", out var cp)) currentPrice = cp.GetDecimal();
                    if (j.RootElement.TryGetProperty("requestedPrice", out var rp)) requestedPrice = rp.GetDecimal();
                    if (j.RootElement.TryGetProperty("reason", out var rEl)) reason = rEl.GetString() ?? "";
                    if (j.RootElement.TryGetProperty("source", out var srcEl)) source = srcEl.GetString() ?? "Manual Request";
                }
                catch { /* ignore */ }
            }
            var status = (pr.Status ?? "pending").ToLowerInvariant();
            result.Add(new
            {
                request_id = "PAR-" + pr.RequestId,
                product_name = productName,
                current_price = currentPrice,
                requested_price = requestedPrice,
                discount_pct = currentPrice > 0 ? (int)Math.Round((currentPrice - requestedPrice) / currentPrice * 100) : 0,
                reason = reason,
                source = source,
                status = status == "pending" ? "Pending" : status == "approved" ? "Approved" : status == "rejected" ? "Rejected" : pr.Status,
                submitted_by = pr.RequestedByNavigation?.FullName ?? "Manager",
                submitted_at = pr.CreatedAt,
                reviewed_by = (string?)null,
                reviewed_at = (DateTime?)null,
                notes = pr.Notes ?? "",
            });
        }
        return Ok(result);
    }

    [HttpPost("price-requests")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> CreatePriceRequest([FromBody] CreatePriceRequestRequest request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (string.IsNullOrWhiteSpace(request.ProductName)) return BadRequest(new { message = "Product name is required." });
        if (request.RequestedPrice <= 0) return BadRequest(new { message = "Requested price must be greater than zero." });
        if (request.CurrentPrice < 0) return BadRequest(new { message = "Current price must not be negative." });

        int? productId = null;
        var productName = (request.ProductName ?? "").Trim();
        if (!string.IsNullOrEmpty(productName))
        {
            var p = await _db.Products
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.CompanyId == cid && p.ProductName.Trim().ToLower() == productName.ToLowerInvariant(), cancellationToken)
                .ConfigureAwait(false);
            if (p != null) productId = p.ProductId;
        }

        var notes = JsonSerializer.Serialize(new
        {
            productName = productName,
            productId = productId,
            currentPrice = request.CurrentPrice,
            requestedPrice = request.RequestedPrice,
            reason = request.Reason ?? "",
            source = request.Source ?? "Manual Request",
        });
        // Use requesting user if provided and belongs to this company; otherwise fall back to 1
        int requestedBy = 1;
        if (request.RequestedBy > 0)
        {
            var requestingUser = await _db.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.UserId == request.RequestedBy && u.CompanyId == cid, cancellationToken)
                .ConfigureAwait(false);
            if (requestingUser != null)
                requestedBy = requestingUser.UserId;
        }
        var entity = new PermissionRequest
        {
            CompanyId = cid.Value,
            RequestedBy = requestedBy,
            RequestType = "price_change",
            Status = "pending",
            Notes = notes,
            CreatedAt = DateTime.UtcNow,
        };
        _db.PermissionRequests.Add(entity);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { request_id = "PAR-" + entity.RequestId });
    }

    [HttpPatch("price-requests/{id:int}/approve")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> ApprovePriceRequest(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var pr = await _db.PermissionRequests.FirstOrDefaultAsync(pr => pr.RequestId == id && pr.CompanyId == cid && (pr.RequestType == "PRICE_CHANGE" || pr.RequestType == "price_change"), cancellationToken).ConfigureAwait(false);
        if (pr == null) return NotFound();
        if (!string.IsNullOrEmpty(pr.Notes))
        {
            try
            {
                var j = JsonDocument.Parse(pr.Notes);
                if (j.RootElement.TryGetProperty("requestedPrice", out var rp) && j.RootElement.TryGetProperty("productName", out var pn))
                {
                    var requestedPrice = rp.GetDecimal();
                    var productName = pn.GetString() ?? "";
                    var product = await _db.Products.FirstOrDefaultAsync(p => p.CompanyId == pr.CompanyId && p.ProductName.Trim().ToLower() == productName.Trim().ToLower(), cancellationToken).ConfigureAwait(false);
                    if (product != null)
                    {
                        product.SellingPrice = requestedPrice;
                        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
                    }
                }
            }
            catch { /* ignore */ }
        }
        pr.Status = "approved";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("price-requests/{id:int}/reject")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> RejectPriceRequest(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var pr = await _db.PermissionRequests.FirstOrDefaultAsync(pr => pr.RequestId == id && pr.CompanyId == cid && (pr.RequestType == "PRICE_CHANGE" || pr.RequestType == "price_change"), cancellationToken).ConfigureAwait(false);
        if (pr == null) return NotFound();
        pr.Status = "rejected";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpGet("discount-requests")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetDiscountRequests(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });

        var list = await _db.PermissionRequests
            .AsNoTracking()
            .Include(pr => pr.RequestedByNavigation)
            .Where(pr => pr.CompanyId == cid && (pr.RequestType == "discount_request" || pr.RequestType == "DISCOUNT_REQUEST"))
            .OrderBy(pr => pr.Status == "pending" ? 0 : 1)
            .ThenByDescending(pr => pr.CreatedAt)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var result = new List<object>();
        foreach (var pr in list)
        {
            decimal currentPrice = 0, requestedPrice = 0;
            string productName = "", reason = "", source = "Expiry Monitoring";
            if (!string.IsNullOrEmpty(pr.Notes))
            {
                try
                {
                    var j = JsonDocument.Parse(pr.Notes);
                    if (j.RootElement.TryGetProperty("productName", out var pn)) productName = pn.GetString() ?? "";
                    if (j.RootElement.TryGetProperty("currentPrice", out var cp)) currentPrice = cp.GetDecimal();
                    if (j.RootElement.TryGetProperty("requestedPrice", out var rp)) requestedPrice = rp.GetDecimal();
                    if (j.RootElement.TryGetProperty("reason", out var rEl)) reason = rEl.GetString() ?? "";
                    if (j.RootElement.TryGetProperty("source", out var srcEl)) source = srcEl.GetString() ?? "Expiry Monitoring";
                }
                catch { /* ignore */ }
            }
            var status = (pr.Status ?? "pending").ToLowerInvariant();
            result.Add(new
            {
                request_id = "DAR-" + pr.RequestId,
                product_name = productName,
                current_price = currentPrice,
                requested_price = requestedPrice,
                discount_pct = currentPrice > 0 ? (int)Math.Round((currentPrice - requestedPrice) / currentPrice * 100) : 0,
                reason = reason,
                source = source,
                status = status == "pending" ? "Pending" : status == "approved" ? "Approved" : status == "rejected" ? "Rejected" : pr.Status,
                submitted_by = pr.RequestedByNavigation?.FullName ?? "Manager",
                submitted_at = pr.CreatedAt,
            });
        }
        return Ok(result);
    }

    [HttpPost("discount-requests")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> CreateDiscountRequest([FromBody] CreatePriceRequestRequest request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (string.IsNullOrWhiteSpace(request.ProductName)) return BadRequest(new { message = "Product name is required." });
        if (request.RequestedPrice <= 0) return BadRequest(new { message = "Requested price must be greater than zero." });
        if (request.CurrentPrice < 0) return BadRequest(new { message = "Current price must not be negative." });

        int? productId = null;
        var productName = (request.ProductName ?? "").Trim();
        if (!string.IsNullOrEmpty(productName))
        {
            var p = await _db.Products
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.CompanyId == cid && p.ProductName.Trim().ToLower() == productName.ToLowerInvariant(), cancellationToken)
                .ConfigureAwait(false);
            if (p != null) productId = p.ProductId;
        }

        var notes = JsonSerializer.Serialize(new
        {
            productName = productName,
            productId = productId,
            currentPrice = request.CurrentPrice,
            requestedPrice = request.RequestedPrice,
            reason = request.Reason ?? "",
            source = request.Source ?? "Expiry Monitoring",
        });
        int requestedBy = 1;
        if (request.RequestedBy > 0)
        {
            var requestingUser = await _db.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.UserId == request.RequestedBy && u.CompanyId == cid, cancellationToken)
                .ConfigureAwait(false);
            if (requestingUser != null)
                requestedBy = requestingUser.UserId;
        }
        var entity = new PermissionRequest
        {
            CompanyId = cid.Value,
            RequestedBy = requestedBy,
            RequestType = "discount_request",
            Status = "pending",
            Notes = notes,
            CreatedAt = DateTime.UtcNow,
        };
        _db.PermissionRequests.Add(entity);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { request_id = "DAR-" + entity.RequestId });
    }

    [HttpPatch("discount-requests/{id:int}/approve")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> ApproveDiscountRequest(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var pr = await _db.PermissionRequests.FirstOrDefaultAsync(pr => pr.RequestId == id && pr.CompanyId == cid && (pr.RequestType == "discount_request" || pr.RequestType == "DISCOUNT_REQUEST"), cancellationToken).ConfigureAwait(false);
        if (pr == null) return NotFound();
        if (!string.IsNullOrEmpty(pr.Notes))
        {
            try
            {
                var j = JsonDocument.Parse(pr.Notes);
                if (j.RootElement.TryGetProperty("requestedPrice", out var rp) && j.RootElement.TryGetProperty("productName", out var pn))
                {
                    var requestedPrice = rp.GetDecimal();
                    var productName = pn.GetString() ?? "";
                    var product = await _db.Products.FirstOrDefaultAsync(p => p.CompanyId == pr.CompanyId && p.ProductName.Trim().ToLower() == productName.Trim().ToLower(), cancellationToken).ConfigureAwait(false);
                    if (product != null)
                    {
                        product.SellingPrice = requestedPrice;
                        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
                    }
                }
            }
            catch { /* ignore */ }
        }
        pr.Status = "approved";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("discount-requests/{id:int}/reject")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> RejectDiscountRequest(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var pr = await _db.PermissionRequests.FirstOrDefaultAsync(pr => pr.RequestId == id && pr.CompanyId == cid && (pr.RequestType == "discount_request" || pr.RequestType == "DISCOUNT_REQUEST"), cancellationToken).ConfigureAwait(false);
        if (pr == null) return NotFound();
        pr.Status = "rejected";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    /// <summary>Dynamic pricing suggestions: combines Waste Prediction (expiry discount) and Sales Trend (demand). Excludes products with pending price_change or discount_request. Algorithm: (1) Expiring within 30d -> suggest 85% price; (2) Low stock + high demand (sold &gt; 20 in 30d) -> suggest 105% price.</summary>
    [HttpGet("price-suggestions")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetPriceSuggestions(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(new List<object>());

        // Exclude products that already have a PENDING price/discount request.
        // Once the request is approved or rejected, the product can reappear if it still meets the condition.
        var pendingProductIds = await _db.PermissionRequests
            .AsNoTracking()
            .Where(pr => pr.CompanyId == cid &&
                (pr.RequestType == "PRICE_CHANGE" || pr.RequestType == "price_change" ||
                 pr.RequestType == "discount_request" || pr.RequestType == "DISCOUNT_REQUEST") &&
                pr.Status != null && pr.Status.Trim().ToLower() == "pending")
            .Select(pr => pr.Notes)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var excludedProductIds = new HashSet<int>();
        var excludedProductNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var notes in pendingProductIds.Where(n => !string.IsNullOrEmpty(n)))
        {
            try
            {
                using var j = JsonDocument.Parse(notes!);
                var root = j.RootElement;
                if (root.TryGetProperty("productId", out var pid) && pid.ValueKind == JsonValueKind.Number)
                {
                    var id = pid.GetInt32();
                    if (id > 0) excludedProductIds.Add(id);
                }
                if (root.TryGetProperty("productName", out var pn))
                {
                    var name = pn.GetString()?.Trim();
                    if (!string.IsNullOrEmpty(name)) excludedProductNames.Add(name);
                }
            }
            catch { /* ignore */ }
        }

        var start = DateTime.UtcNow.AddDays(-30);
        var saleCounts = await _db.SaleItems
            .Where(si => si.Sale.CompanyId == cid && si.Sale.Status == "completed" && si.Sale.SaleDate >= start)
            .GroupBy(si => si.ProductId)
            .Select(g => new { ProductId = g.Key, Sold = g.Sum(si => si.Quantity) })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        var soldMap = saleCounts.ToDictionary(x => x.ProductId, x => x.Sold);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var products = await _db.Products
            .AsNoTracking()
            .Where(p => p.CompanyId == cid && p.Status == "active" &&
                !excludedProductIds.Contains(p.ProductId) &&
                !excludedProductNames.Contains(p.ProductName.Trim()))
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var suggestions = new List<object>();
        foreach (var p in products)
        {
            int sold = soldMap.TryGetValue(p.ProductId, out var s) ? s : 0;
            int daysToExpiry = p.ExpiryDate.HasValue ? (p.ExpiryDate.Value.DayNumber - today.DayNumber) : int.MaxValue;
            decimal suggested = p.SellingPrice;
            string reason = "No change recommended.";
            string source = "Sales Trend";
            string priority = "Low";
            decimal estimatedLoss = 0;
            int discountPct = 0;

            if (daysToExpiry <= 30 && p.CurrentStock > 0)
            {
                suggested = Math.Round(p.SellingPrice * 0.85m, 0);
                reason = daysToExpiry <= 0
                    ? "Expired. Recommend discount or dispose."
                    : $"Expiring in {daysToExpiry} days. Recommend discount to reduce waste risk (Waste Prediction).";
                source = "Waste Risk + Expiry Monitoring";
                priority = daysToExpiry <= 7 ? "Critical" : "High";
                estimatedLoss = p.CurrentStock * p.CostPrice;
                discountPct = p.SellingPrice > 0 ? (int)Math.Round((p.SellingPrice - suggested) / p.SellingPrice * 100) : 0;
            }
            else if (p.CurrentStock < (p.MinLevel > 0 ? p.MinLevel : 10) && sold > 5)
            {
                suggested = Math.Round(p.SellingPrice * 1.05m, 0);
                reason = "Low stock and strong demand (Sales Trend). Slight increase recommended.";
                source = "Sales Trend";
                priority = "Medium";
                discountPct = p.SellingPrice > 0 ? (int)Math.Round((p.SellingPrice - suggested) / p.SellingPrice * 100) : 0;
            }
            else
            {
                continue;
            }

            int currentMargin = p.SellingPrice > 0 && p.CostPrice >= 0 ? (int)Math.Round((p.SellingPrice - p.CostPrice) / p.SellingPrice * 100) : 0;
            int projectedMargin = suggested > 0 && p.CostPrice >= 0 ? (int)Math.Round((suggested - p.CostPrice) / suggested * 100) : 0;

            suggestions.Add(new
            {
                id = "SUG-" + p.ProductId.ToString("D3"),
                product_name = p.ProductName,
                current_price = p.SellingPrice,
                suggested_price = suggested,
                discount_pct = discountPct,
                reason,
                source,
                priority,
                estimated_loss_if_unsold = estimatedLoss,
                confidence = 75,
                current_margin = currentMargin,
                projected_margin = projectedMargin,
                algorithm = "Waste + Sales Trend",
            });
            if (suggestions.Count >= 20) break;
        }

        return Ok(suggestions);
    }

    [HttpGet("supplier-requests")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetSupplierRequests(CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken);
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });

        var list = await _db.SupplierRequests
            .AsNoTracking()
            .Include(sr => sr.RequestedByNavigation)
            .Include(sr => sr.ReviewedByNavigation)
            .Where(sr => sr.CompanyId == cid)
            .OrderByDescending(sr => sr.CreatedAt)
            .Select(sr => new
            {
                request_id = "SR-" + sr.RequestId,
                supplier_name = sr.SupplierName,
                contact_info = sr.ContactInfo,
                address = sr.Address,
                reason = sr.Reason,
                status = sr.Status,
                submitted_by = sr.RequestedByNavigation.FullName,
                submitted_at = sr.CreatedAt,
                reviewed_by = sr.ReviewedByNavigation != null ? sr.ReviewedByNavigation.FullName : (string?)null,
                reviewed_at = sr.ReviewedAt,
                notes = sr.Notes ?? "",
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(list);
    }

    [HttpPost("supplier-requests")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> CreateSupplierRequest([FromBody] CreateSupplierRequestRequest request, CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken);
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (string.IsNullOrWhiteSpace(request.SupplierName)) return BadRequest(new { message = "Supplier name is required." });
        var userId = GetUserId() ?? 1;

        _db.SupplierRequests.Add(new SupplierRequest
        {
            CompanyId = cid.Value,
            RequestedBy = userId,
            SupplierName = request.SupplierName ?? "",
            ContactInfo = request.ContactInfo ?? "",
            Address = request.Address ?? "",
            Reason = request.Reason ?? "",
            Status = "Pending",
            CreatedAt = DateTime.UtcNow,
        });
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        var id = await _db.SupplierRequests.Where(sr => sr.CompanyId == cid).OrderByDescending(sr => sr.RequestId).Select(sr => sr.RequestId).FirstAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { request_id = "SR-" + id });
    }

    [HttpPatch("supplier-requests/{id:int}/approve")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> ApproveSupplierRequest(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest();
        var sr = await _db.SupplierRequests.FirstOrDefaultAsync(sr => sr.RequestId == id && sr.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (sr == null) return NotFound();
        if (sr.Status?.ToLowerInvariant() != "pending") return BadRequest(new { error = "Request already reviewed" });

        var contactParts = (sr.ContactInfo ?? "").Split("||", StringSplitOptions.None);
        _db.Suppliers.Add(new Supplier
        {
            CompanyId = cid.Value,
            SupplierName = sr.SupplierName,
            ContactPerson = contactParts.Length > 0 ? contactParts[0] : null,
            Email = contactParts.Length > 1 ? contactParts[1] : null,
            ContactNumber = contactParts.Length > 2 ? contactParts[2] : null,
            Address = sr.Address,
            Status = "active",
        });
        sr.Status = "Approved";
        sr.ReviewedBy = GetUserId();
        sr.ReviewedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("supplier-requests/{id:int}/reject")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> RejectSupplierRequest(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest();
        var sr = await _db.SupplierRequests.FirstOrDefaultAsync(sr => sr.RequestId == id && sr.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (sr == null) return NotFound();
        sr.Status = "Rejected";
        sr.ReviewedBy = GetUserId();
        sr.ReviewedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpGet("refund-void-requests")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetRefundVoidRequests([FromQuery] int? cashierId = null, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });

        var list = await _db.Refunds
            .AsNoTracking()
            .Include(r => r.Sale)
            .ThenInclude(s => s!.Cashier)
            .Include(r => r.ApprovedByNavigation)
            .Where(r => r.Sale.CompanyId == cid && (!cashierId.HasValue || r.Sale.CashierId == cashierId.Value))
            .OrderBy(r => r.Status == "pending" ? 0 : r.Status == "approved" ? 1 : r.Status == "rejected" ? 2 : 3)
            .ThenByDescending(r => r.CreatedAt)
            .Select(r => new
            {
                request_id = "RV-" + r.RefundId.ToString("D3"),
                refund_id = r.RefundId,
                sale_id = r.SaleId,
                cashier = r.Sale.Cashier != null ? r.Sale.Cashier.FullName : "—",
                amount = r.Amount,
                type = "Refund",
                reason = r.Reason,
                status = r.Status ?? "pending",
                requested_at = r.CreatedAt,
                approved_by = r.ApprovedBy,
                approved_by_name = r.ApprovedByNavigation != null ? r.ApprovedByNavigation.FullName : (string?)null,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(list);
    }

    [HttpPost("refund-void-requests")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> CreateRefundRequest([FromBody] CreateRefundRequestRequest request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (request.SaleId <= 0) return BadRequest(new { message = "Sale ID is required." });
        if (request.Amount <= 0) return BadRequest(new { message = "Refund amount must be greater than zero." });

        var sale = await _db.Sales.FirstOrDefaultAsync(s => s.SaleId == request.SaleId && s.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (sale == null) return NotFound(new { message = "Sale not found for this company" });

        _db.Refunds.Add(new Refund
        {
            SaleId = request.SaleId,
            Amount = request.Amount,
            Reason = request.Reason ?? "",
            Status = "pending",
            CreatedAt = DateTime.UtcNow,
        });
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        var r = await _db.Refunds.OrderByDescending(r => r.RefundId).FirstAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { request_id = "RV-" + r.RefundId.ToString("D3"), refund_id = r.RefundId });
    }

    [HttpPatch("refund-void-requests/{id:int}/approve")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> ApproveRefund(int id, CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken);
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var r = await _db.Refunds.Include(x => x.Sale).FirstOrDefaultAsync(x => x.RefundId == id && x.Sale != null && x.Sale.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (r == null) return NotFound();
        r.Status = "approved";
        r.ApprovedBy = GetUserId();
        // Mark the sale as refunded immediately so Transaction History and stats update at manager approval
        if (r.Sale != null) r.Sale.Status = "refunded";
        var uid = GetUserId();
        if (uid.HasValue) await WriteAuditLogAsync(cid, uid.Value, "Refunds", "APPROVE", id, $"Approved refund #{id} — ₱{r.Amount:N2}", cancellationToken);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("refund-void-requests/{id:int}/reject")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> RejectRefund(int id, CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken);
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var r = await _db.Refunds.Include(x => x.Sale).FirstOrDefaultAsync(x => x.RefundId == id && x.Sale != null && x.Sale.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (r == null) return NotFound();
        r.Status = "rejected";
        var uid = GetUserId();
        if (uid.HasValue) await WriteAuditLogAsync(cid, uid.Value, "Refunds", "REJECT", id, $"Rejected refund #{id} — ₱{r.Amount:N2}", cancellationToken);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    /// <summary>Accounting: final approval of disbursement. Sets status to "paid" so requester sees "Refund Issued" and manager sees "Paid" in history.</summary>
    [HttpPatch("refund-void-requests/{id:int}/approve-disbursement")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> ApproveRefundDisbursement(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var r = await _db.Refunds.Include(x => x.Sale).FirstOrDefaultAsync(x => x.RefundId == id && x.Sale != null && x.Sale.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (r == null) return NotFound();
        r.Status = "paid";
        // Mark the originating sale as refunded so it is excluded from revenue stats
        if (r.Sale != null) r.Sale.Status = "refunded";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    /// <summary>Sales Trend Analysis: time-series from Sales + SaleItems. Period = daily (last 30 days by date), weekly (by day-of-week), or monthly (last 6 months by month).</summary>
    [HttpGet("analytics/sales-trend")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetSalesTrend([FromQuery] string? period, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(new { categories = Array.Empty<string>(), series = Array.Empty<decimal>(), totalRevenue = 0m, transactionCount = 0, averageOrderValue = 0m, periodDays = 30, bestSelling = Array.Empty<object>() });

        var now = DateTime.UtcNow;
        var start = now.AddDays(-30);
        var completedSales = _db.Sales.Where(s => s.CompanyId == cid && s.Status == "completed" && s.SaleDate >= start && s.SaleDate <= now);

        decimal totalRevenue = await completedSales.SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false);
        int transactionCount = await completedSales.CountAsync(cancellationToken).ConfigureAwait(false);
        decimal averageOrderValue = transactionCount > 0 ? totalRevenue / transactionCount : 0;

        var bestSelling = await _db.SaleItems
            .Where(si => si.Sale.CompanyId == cid && si.Sale.Status == "completed" && si.Sale.SaleDate >= start)
            .GroupBy(si => new { si.ProductId, ProductName = si.Product.ProductName })
            .Select(g => new { name = g.Key.ProductName, sold = g.Sum(si => si.Quantity), revenue = g.Sum(si => si.Quantity * si.Price) })
            .OrderByDescending(x => x.sold)
            .Take(10)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        string[] categories;
        List<decimal> series;

        var periodLower = (period ?? "weekly").Trim().ToLowerInvariant();
        if (periodLower == "daily")
        {
            var byDay = await completedSales
                .GroupBy(s => s.SaleDate.Date)
                .Select(g => new { date = g.Key, amount = g.Sum(s => s.TotalAmount) })
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
            var dict = byDay.ToDictionary(x => x.date, x => x.amount);
            var dates = Enumerable.Range(0, 30).Select(i => start.Date.AddDays(i)).ToList();
            categories = dates.Select(d => d.ToString("MM/dd")).ToArray();
            series = dates.Select(d => dict.TryGetValue(d, out var amt) ? amt : 0m).ToList();
        }
        else if (periodLower == "monthly")
        {
            var sixMonthsAgo = now.AddMonths(-6);
            var byMonth = await _db.Sales
                .Where(s => s.CompanyId == cid && s.Status == "completed" && s.SaleDate >= sixMonthsAgo && s.SaleDate <= now)
                .GroupBy(s => new { s.SaleDate.Year, s.SaleDate.Month })
                .Select(g => new { g.Key.Year, g.Key.Month, amount = g.Sum(s => s.TotalAmount) })
                .OrderBy(x => x.Year).ThenBy(x => x.Month)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
            if (byMonth.Count == 0)
            {
                var months = Enumerable.Range(0, 6).Select(i => sixMonthsAgo.AddMonths(i)).ToList();
                categories = months.Select(m => m.ToString("MMM yyyy")).ToArray();
                series = months.Select(_ => 0m).ToList();
            }
            else
            {
                categories = byMonth.Select(x => new DateTime(x.Year, x.Month, 1).ToString("MMM yyyy")).ToArray();
                series = byMonth.Select(x => x.amount).ToList();
            }
        }
        else
        {
            var byDayOfWeek = await completedSales
                .GroupBy(s => (int)s.SaleDate.DayOfWeek)
                .Select(g => new { dow = g.Key, amount = g.Sum(s => s.TotalAmount) })
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);
            var dayNames = new[] { "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat" };
            var dowDict = byDayOfWeek.ToDictionary(x => x.dow, x => x.amount);
            categories = dayNames;
            series = Enumerable.Range(0, 7).Select(i => dowDict.TryGetValue(i, out var amt) ? amt : 0m).ToList();
        }

        return Ok(new { categories, series, totalRevenue, transactionCount, averageOrderValue, periodDays = 30, bestSelling });
    }

    /// <summary>
    /// Pricing Impact Analysis:
    /// For each approved price change or discount request (RequestType = price_change or discount_request),
    /// compare sales (units) before vs after the request date. Margin = (price - cost) / price.
    /// Time-series evaluation from PermissionRequests + SaleItems.
    /// </summary>
    [HttpGet("analytics/pricing-impact")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetPricingImpact(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(Array.Empty<object>());

        var approved = await _db.PermissionRequests
            .AsNoTracking()
            .Where(pr =>
                pr.CompanyId == cid &&
                (pr.Status == "approved" || pr.Status == "Approved") &&
                (
                    pr.RequestType == "price_change" ||
                    pr.RequestType == "PRICE_CHANGE" ||
                    pr.RequestType == "discount_request" ||
                    pr.RequestType == "DISCOUNT_REQUEST"
                ))
            .OrderByDescending(pr => pr.CreatedAt)
            .Take(50)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var result = new List<object>();
        foreach (var pr in approved)
        {
            if (string.IsNullOrWhiteSpace(pr.Notes)) continue;
            string? productName = null;
            int? productIdFromNotes = null;
            decimal oldPrice = 0, newPrice = 0;
            try
            {
                using var doc = JsonDocument.Parse(pr.Notes);
                var root = doc.RootElement;
                if (root.TryGetProperty("productName", out var pn)) productName = pn.GetString()?.Trim();
                if (root.TryGetProperty("productId", out var pid) && pid.ValueKind == JsonValueKind.Number) productIdFromNotes = pid.GetInt32();
                if (root.TryGetProperty("currentPrice", out var cp)) oldPrice = cp.GetDecimal();
                if (root.TryGetProperty("requestedPrice", out var rp)) newPrice = rp.GetDecimal();
            }
            catch { continue; }
            if (newPrice == 0) continue;

            Product? product = null;
            if (productIdFromNotes.HasValue && productIdFromNotes.Value > 0)
            {
                product = await _db.Products
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.ProductId == productIdFromNotes.Value && p.CompanyId == cid, cancellationToken)
                    .ConfigureAwait(false);
            }
            if (product == null && !string.IsNullOrEmpty(productName))
            {
                product = await _db.Products
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.CompanyId == cid && p.ProductName == productName, cancellationToken)
                    .ConfigureAwait(false);
            }
            if (product == null) continue;

            var requestDate = pr.CreatedAt;
            var windowDays = 30;
            var beforeStart = requestDate.AddDays(-windowDays);
            var afterEnd = requestDate.AddDays(windowDays);
            if (afterEnd > DateTime.UtcNow) afterEnd = DateTime.UtcNow;

            int salesBefore = await _db.SaleItems
                .Where(si => si.ProductId == product.ProductId && si.Sale.CompanyId == cid && si.Sale.Status == "completed" && si.Sale.SaleDate >= beforeStart && si.Sale.SaleDate < requestDate)
                .SumAsync(si => si.Quantity, cancellationToken)
                .ConfigureAwait(false);
            int salesAfter = await _db.SaleItems
                .Where(si => si.ProductId == product.ProductId && si.Sale.CompanyId == cid && si.Sale.Status == "completed" && si.Sale.SaleDate >= requestDate && si.Sale.SaleDate <= afterEnd)
                .SumAsync(si => si.Quantity, cancellationToken)
                .ConfigureAwait(false);

            int marginBefore = oldPrice > 0 && product.CostPrice >= 0 ? (int)Math.Round((oldPrice - product.CostPrice) / oldPrice * 100) : 0;
            int marginAfter = newPrice > 0 && product.CostPrice >= 0 ? (int)Math.Round((newPrice - product.CostPrice) / newPrice * 100) : 0;

            result.Add(new
            {
                product = productName,
                old_price = oldPrice,
                new_price = newPrice,
                sales_before = salesBefore,
                sales_after = salesAfter,
                margin_before = marginBefore,
                margin_after = marginAfter,
            });
        }
        return Ok(result);
    }

    /// <summary>Waste Prediction: expiry-based risk from Products. Estimated loss = CurrentStock * CostPrice for items with ExpiryDate within 90 days. Feeds Expiry Monitoring and dynamic pricing.</summary>
    [HttpGet("analytics/waste-prediction")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetWastePrediction(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(Array.Empty<object>());

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var cutoff = today.AddDays(90);

        var products = await _db.Products
            .AsNoTracking()
            .Where(p => p.CompanyId == cid && p.Status == "active" && p.ExpiryDate.HasValue && p.ExpiryDate.Value <= cutoff && p.CurrentStock > 0)
            .OrderBy(p => p.ExpiryDate)
            .Select(p => new
            {
                product_id = p.ProductId,
                product_name = p.ProductName,
                expiry_date = p.ExpiryDate!.Value.ToString("yyyy-MM-dd"),
                days_left = p.ExpiryDate.Value.DayNumber - today.DayNumber,
                stock_remaining = p.CurrentStock,
                cost_price = p.CostPrice,
                selling_price = p.SellingPrice,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var list = products.Select(p => new
        {
            p.product_id,
            p.product_name,
            p.expiry_date,
            p.days_left,
            p.stock_remaining,
            p.cost_price,
            p.selling_price,
            estimated_loss = p.stock_remaining * p.cost_price,
            valueAt = p.stock_remaining * p.cost_price,
        }).ToList();

        return Ok(list);
    }

    [HttpGet("reports/cashier-sessions")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetCashierSessionsReport(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(Array.Empty<object>());

        var sessions = await _db.CashSessions
            .AsNoTracking()
            .Include(cs => cs.User)
            .Where(cs => cs.User!.CompanyId == cid)
            .OrderByDescending(cs => cs.OpenedAt)
            .Take(100)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        if (sessions.Count == 0) return Ok(Array.Empty<object>());

        var minOpened = sessions.Min(cs => cs.OpenedAt).Date;
        var userIds = sessions.Select(cs => cs.UserId).Distinct().ToList();
        var salesInRange = await _db.Sales
            .AsNoTracking()
            .Where(s => s.CompanyId == cid && s.CashierId != 0 && userIds.Contains(s.CashierId) && s.SaleDate >= minOpened)
            .Select(s => new { s.SaleId, s.CashierId, s.SaleDate, s.TotalAmount })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        var saleIds = salesInRange.Select(s => s.SaleId).ToHashSet();
        var refunds = await _db.Refunds
            .AsNoTracking()
            .Where(r => saleIds.Contains(r.SaleId))
            .Select(r => new { r.SaleId, r.Amount })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var list = sessions.Select(cs =>
        {
            var end = cs.ClosedAt ?? DateTime.UtcNow;
            var sessionSales = salesInRange.Where(s => s.CashierId == cs.UserId && s.SaleDate >= cs.OpenedAt && s.SaleDate <= end).ToList();
            var sessionSaleIds = sessionSales.Select(s => s.SaleId).ToHashSet();
            var sessionRefunds = refunds.Where(r => sessionSaleIds.Contains(r.SaleId)).ToList();
            var totalSales = sessionSales.Sum(s => s.TotalAmount);
            var returnAmount = sessionRefunds.Sum(r => r.Amount);
            var variance = cs.Variance ?? (cs.ClosingCash.HasValue ? (cs.ClosingCash.Value - (cs.OpeningCash + totalSales - returnAmount)) : (decimal?)null);
            var statusDisplay = (cs.Status ?? "open").Trim();
            statusDisplay = string.Equals(statusDisplay, "open", StringComparison.OrdinalIgnoreCase) ? "Open"
                : string.Equals(statusDisplay, "closed", StringComparison.OrdinalIgnoreCase) ? "Closed"
                : char.ToUpperInvariant(statusDisplay[0]) + (statusDisplay.Length > 1 ? statusDisplay[1..].ToLowerInvariant() : "");
            return new
            {
                session_id = cs.CashSessionId,
                cashier = cs.User?.FullName ?? "",
                opened_at = cs.OpenedAt,
                closed_at = cs.ClosedAt,
                opening_cash = cs.OpeningCash,
                closing_cash = cs.ClosingCash,
                status = statusDisplay,
                variance = variance,
                transactions = sessionSales.Count,
                total_sales = totalSales,
                returns = sessionRefunds.Count,
                return_amount = returnAmount,
            };
        }).ToList();

        return Ok(list);
    }

    [HttpGet("reports/inventory-movements")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetInventoryMovementsReport(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(Array.Empty<object>());
        var start = from ?? DateTime.UtcNow.AddYears(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.InventoryMovements
            .AsNoTracking()
            .Include(m => m.Product)
            .Where(m => m.Product!.CompanyId == cid && m.CreatedAt >= start && m.CreatedAt < end)
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new
            {
                movement_id = m.InventoryMovementId,
                product_name = m.Product!.ProductName,
                movement_type = m.MovementType ?? "OUT",
                quantity_change = m.QuantityChange,
                reference = m.ReferenceId ?? ("MOV-" + m.InventoryMovementId),
                created_at = m.CreatedAt,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        return Ok(list);
    }

    [HttpGet("reports/supplier")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetSupplierReport(CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken).ConfigureAwait(false);
        if (!cid.HasValue) return Ok(Array.Empty<object>());

        var suppliers = await _db.Suppliers
            .AsNoTracking()
            .Where(s => s.CompanyId == cid)
            .Select(s => new { s.SupplierId, s.SupplierName, s.Status })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        if (suppliers.Count == 0) return Ok(Array.Empty<object>());

        var supplierIds = suppliers.Select(s => s.SupplierId).ToList();
        var poStats = await _db.PurchaseOrders
            .AsNoTracking()
            .Where(po => po.CompanyId == cid && supplierIds.Contains(po.SupplierId))
            .GroupBy(po => po.SupplierId)
            .Select(g => new
            {
                SupplierId = g.Key,
                total_orders = g.Count(),
                received_orders = g.Count(po => (po.Status ?? "").ToLower() == "received"),
                total_spending = g.Sum(po => po.TotalAmount),
                last_order_date = (DateTime?)g.Max(po => po.CreatedAt),
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        var statsBySupplier = poStats.ToDictionary(x => x.SupplierId);

        var list = suppliers.Select(s =>
        {
            var st = statsBySupplier.GetValueOrDefault(s.SupplierId);
            var totalOrders = st?.total_orders ?? 0;
            var receivedOrders = st?.received_orders ?? 0;
            var totalSpending = st?.total_spending ?? 0m;
            var lastOrder = st?.last_order_date;
            var fulfillmentRate = totalOrders > 0 ? (int)Math.Round(100.0 * receivedOrders / totalOrders) : 0;
            var avgOrderValue = totalOrders > 0 ? totalSpending / totalOrders : 0m;
            return new
            {
                supplier_id = s.SupplierId,
                supplier_name = s.SupplierName ?? "",
                status = s.Status ?? "active",
                total_orders = totalOrders,
                received_orders = receivedOrders,
                fulfillment_rate = fulfillmentRate,
                total_spending = totalSpending,
                avg_order_value = avgOrderValue,
                last_order_date = lastOrder.HasValue ? lastOrder.Value.ToString("yyyy-MM-dd") : null,
            };
        }).ToList();

        return Ok(list);
    }

    [HttpGet("reports/store-sales")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetStoreSalesReport(CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken).ConfigureAwait(false);
        if (!cid.HasValue) return Ok(new { totalRevenue = 0m, totalTransactions = 0, weeklySales = Array.Empty<object>(), categorySales = Array.Empty<object>(), topProducts = Array.Empty<object>() });

        var start = DateTime.UtcNow.Date.AddDays(-90);
        // Load sales with items only; do not Include Product (avoids loading Product.ImageUrl and possible 500).
        var sales = await _db.Sales
            .AsNoTracking()
            .Include(s => s.SaleItems)
            .Where(s => s.CompanyId == cid && s.Status.ToLower() == "completed" && s.SaleDate >= start)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var totalRevenue = sales.Sum(s => s.TotalAmount);
        var totalTransactions = sales.Count;
        var allSaleItems = sales.SelectMany(s => s.SaleItems ?? new List<SaleItem>()).ToList();

        // Product lookup: projection-only query (no full Product load, so no ImageUrl required).
        var productIds = allSaleItems.Select(si => si.ProductId).Distinct().ToList();
        var productInfo = new Dictionary<int, (string Name, string CategoryName, decimal CostPrice)>();
        if (productIds.Count > 0)
        {
            var infos = await _db.Products
                .AsNoTracking()
                .Where(p => productIds.Contains(p.ProductId))
                .Select(p => new { p.ProductId, p.ProductName, CategoryName = p.Category != null ? p.Category.CategoryName : "Uncategorized", p.CostPrice })
                .ToListAsync(cancellationToken).ConfigureAwait(false);
            foreach (var x in infos)
                productInfo[x.ProductId] = (x.ProductName ?? "", x.CategoryName ?? "Uncategorized", x.CostPrice);
        }

        // Weekly summary (last 12 weeks, Sunday–Saturday)
        var weekStart = DateTime.UtcNow.Date;
        while (weekStart.DayOfWeek != DayOfWeek.Sunday) weekStart = weekStart.AddDays(-1);
        var weeklySales = new List<object>();
        decimal? prevRevenue = null;
        for (var w = 0; w < 12; w++)
        {
            var weekEnd = weekStart.AddDays(7);
            var weekSales = sales.Where(s => s.SaleDate >= weekStart && s.SaleDate < weekEnd).ToList();
            var revenue = weekSales.Sum(s => s.TotalAmount);
            var transactions = weekSales.Count;
            var unitsSold = weekSales.SelectMany(s => s.SaleItems ?? new List<SaleItem>()).Sum(si => si.Quantity);
            var growth = prevRevenue.HasValue && prevRevenue.Value > 0
                ? ((revenue - prevRevenue.Value) / prevRevenue.Value * 100).ToString("+0.0%;-0.0%;0%")
                : "—";
            prevRevenue = revenue;
            weeklySales.Add(new
            {
                period = $"Week {12 - w} ({weekStart:MMM d} – {weekEnd.AddDays(-1):MMM d})",
                revenue,
                transactions,
                avg_transaction = transactions > 0 ? (int)Math.Round(revenue / transactions) : 0,
                units_sold = unitsSold,
                growth,
            });
            weekStart = weekStart.AddDays(-7);
        }
        weeklySales.Reverse();

        // Category sales (using product lookup)
        var byCategory = allSaleItems
            .GroupBy(si => productInfo.TryGetValue(si.ProductId, out var info) ? info.CategoryName : "Uncategorized")
            .Select(g => new
            {
                category = g.Key,
                revenue = g.Sum(si => si.Quantity * si.Price),
                units = g.Sum(si => si.Quantity),
                topProduct = g.OrderByDescending(si => si.Quantity * si.Price)
                    .Select(si => productInfo.TryGetValue(si.ProductId, out var i) ? i.Name : "").FirstOrDefault() ?? "—",
            })
            .ToList();
        var totalCatRevenue = byCategory.Sum(c => c.revenue);
        var categorySales = byCategory.Select(c => new
        {
            category = c.category,
            revenue = c.revenue,
            pct = totalCatRevenue > 0 ? Math.Round((double)(c.revenue / totalCatRevenue * 100), 1) : 0,
            units = c.units,
            top_product = c.topProduct ?? "—",
            growth = "—",
        }).ToList();

        // Top products (by units sold, last 90 days) using product lookup
        var topByProduct = allSaleItems
            .GroupBy(si => si.ProductId)
            .Select(g =>
            {
                var first = g.First();
                var rev = g.Sum(si => si.Quantity * si.Price);
                var sold = g.Sum(si => si.Quantity);
                var cost = productInfo.TryGetValue(first.ProductId, out var inf) ? inf.CostPrice : 0m;
                var price = first.Price;
                var margin = price > 0 ? (double)((price - cost) / price * 100) : 0;
                var name = productInfo.TryGetValue(first.ProductId, out var n) ? n.Name : "";
                var cat = productInfo.TryGetValue(first.ProductId, out var c) ? c.CategoryName : "—";
                return new
                {
                    name,
                    category = cat,
                    sold,
                    revenue = rev,
                    margin = Math.Round(margin, 1),
                    trend = "stable",
                };
            })
            .OrderByDescending(x => x.sold)
            .Take(10)
            .ToList();

        return Ok(new
        {
            totalRevenue,
            totalTransactions,
            weeklySales,
            categorySales,
            topProducts = topByProduct,
        });
    }

    [HttpGet("daily-sales-verification")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetDailySalesVerification(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(Array.Empty<object>());
        var start = DateTime.UtcNow.Date.AddDays(-30);
        var end = DateTime.UtcNow.Date.AddDays(1);
        var salesByDay = await _db.Sales
            .AsNoTracking()
            .Where(s => s.CompanyId == cid && s.SaleDate >= start && s.SaleDate < end)
            .GroupBy(s => s.SaleDate.Date)
            .Select(g => new { date = g.Key, transactions = g.Count(), totalSales = g.Sum(s => s.TotalAmount) })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var refundsByDay = await _db.Refunds
            .AsNoTracking()
            .Include(r => r.Sale)
            .Where(r => r.Sale!.CompanyId == cid && r.CreatedAt >= start && r.CreatedAt < end)
            .GroupBy(r => r.CreatedAt.Date)
            .Select(g => new { date = g.Key, returns = g.Sum(r => r.Amount) })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        // Get closed cash sessions for variance data
        var sessions = await _db.CashSessions
            .AsNoTracking()
            .Include(cs => cs.User)
            .Where(cs => cs.User.CompanyId == cid && cs.ClosedAt >= start && cs.ClosedAt < end)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var sessionByDay = sessions
            .GroupBy(cs => cs.ClosedAt!.Value.Date)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(cs => cs.ClosedAt).First());
        var refundLookup = refundsByDay.ToDictionary(x => x.date, x => x.returns);
        var list = salesByDay.Select(s =>
        {
            var posTotal = s.totalSales;
            var returns = refundLookup.GetValueOrDefault(s.date, 0m);
            sessionByDay.TryGetValue(s.date, out var sess);
            var cashCount = sess?.ClosingCash ?? posTotal; // fallback to POS total if no session
            var variance = posTotal - cashCount;
            var computedStatus = sess == null ? "Pending" : (variance == 0m ? "Matched" : "Discrepancy");
            var status = sess?.VerifiedStatus ?? computedStatus;
            var verifiedBy = sess?.VerifiedByName ?? sess?.User?.FullName ?? null;
            return new
            {
                date = s.date,
                transactions = s.transactions,
                pos_total = posTotal,
                cash_count = cashCount,
                variance,
                status,
                verified_by = verifiedBy,
                verified_at = sess?.VerifiedAt,
                returns,
                net_sales = posTotal - returns,
            };
        }).OrderByDescending(x => x.date).ToList();
        return Ok(list);
    }

    [HttpPatch("daily-sales-verification/{date}/verify")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> VerifyDailySales(string date, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        var uid = GetUserId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (!DateOnly.TryParse(date, out var targetDate)) return BadRequest(new { message = "Invalid date." });
        var targetDt = targetDate.ToDateTime(TimeOnly.MinValue);
        var session = await _db.CashSessions
            .Include(cs => cs.User)
            .Where(cs => cs.User.CompanyId == cid && cs.ClosedAt != null &&
                         cs.ClosedAt.Value.Date == targetDt.Date)
            .OrderByDescending(cs => cs.ClosedAt)
            .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
        if (session == null) return NotFound(new { message = "No closed session found for that date." });
        string? verifierName = null;
        if (uid.HasValue)
        {
            var verifier = await _db.Users.AsNoTracking().Where(u => u.UserId == uid.Value)
                .Select(u => new { u.FullName }).FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
            verifierName = verifier?.FullName;
        }
        session.VerifiedStatus = "Verified";
        session.VerifiedByName = verifierName ?? "Manager";
        session.VerifiedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("daily-sales-verification/{date}/reject")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> RejectDailySales(string date, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        var uid = GetUserId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (!DateOnly.TryParse(date, out var targetDate)) return BadRequest(new { message = "Invalid date." });
        var targetDt = targetDate.ToDateTime(TimeOnly.MinValue);
        var session = await _db.CashSessions
            .Include(cs => cs.User)
            .Where(cs => cs.User.CompanyId == cid && cs.ClosedAt != null &&
                         cs.ClosedAt.Value.Date == targetDt.Date)
            .OrderByDescending(cs => cs.ClosedAt)
            .FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
        if (session == null) return NotFound(new { message = "No closed session found for that date." });
        string? verifierName = null;
        if (uid.HasValue)
        {
            var verifier = await _db.Users.AsNoTracking().Where(u => u.UserId == uid.Value)
                .Select(u => new { u.FullName }).FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
            verifierName = verifier?.FullName;
        }
        session.VerifiedStatus = "Rejected";
        session.VerifiedByName = verifierName ?? "Manager";
        session.VerifiedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpGet("expenses")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetExpenses(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(Array.Empty<object>());
        var list = await _db.Expenses
            .AsNoTracking()
            .Include(e => e.CreatedByNavigation)
            .Where(e => e.CompanyId == cid)
            .OrderByDescending(e => e.ExpenseDate)
            .ThenByDescending(e => e.CreatedAt)
            .Select(e => new
            {
                id = "EXP-" + e.ExpenseId,
                category = e.Category,
                description = e.Description,
                amount = e.Amount,
                payment_method = e.PaymentMethod,
                receipt = e.ReceiptAttached ? "Yes" : "No",
                receipt_attached = e.ReceiptAttached,
                receipt_url = e.ReceiptUrl,
                status = e.Status,
                date = e.ExpenseDate,
                created_at = e.CreatedAt,
                created_by = e.CreatedByNavigation.FullName,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return Ok(list);
    }

    [HttpPost("expenses")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> CreateExpense([FromBody] CreateExpenseRequest? request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        var uid = GetUserId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (request.amount <= 0)
            return BadRequest(new { message = "Amount must be greater than zero." });
        var expenseDate = request.expense_date ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var entity = new Expense
        {
            CompanyId = cid.Value,
            ExpenseDate = expenseDate,
            Category = request.category ?? "General",
            Description = request.description ?? "",
            Amount = request.amount,
            PaymentMethod = request.payment_method ?? "cash",
            ReceiptAttached = request.receipt_attached ?? (request.receipt == "Yes"),
            ReceiptUrl = request.receipt_url,
            Status = request.status ?? "pending",
            CreatedBy = uid ?? 1,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Expenses.Add(entity);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { id = "EXP-" + entity.ExpenseId, ok = true });
    }

    [HttpPut("expenses/{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> UpdateExpense(int id, [FromBody] UpdateExpenseRequest? request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (request.amount <= 0)
            return BadRequest(new { message = "Amount must be greater than zero." });
        var entity = await _db.Expenses.FirstOrDefaultAsync(e => e.ExpenseId == id && e.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Expense not found." });
        entity.Category = request.category ?? entity.Category;
        entity.Description = request.description ?? entity.Description;
        entity.Amount = request.amount;
        entity.PaymentMethod = request.payment_method ?? entity.PaymentMethod;
        entity.ReceiptAttached = request.receipt_attached ?? entity.ReceiptAttached;
        entity.ReceiptUrl = request.receipt_url ?? entity.ReceiptUrl;
        entity.Status = request.status ?? entity.Status;
        if (request.expense_date.HasValue) entity.ExpenseDate = request.expense_date.Value;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpDelete("expenses/{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> DeleteExpense(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var entity = await _db.Expenses.FirstOrDefaultAsync(e => e.ExpenseId == id && e.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Expense not found." });
        _db.Expenses.Remove(entity);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpGet("supplier-payments")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetSupplierPayments(CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken).ConfigureAwait(false);
        if (!cid.HasValue) return Ok(Array.Empty<object>());
        var list = await _db.SupplierPayments
            .AsNoTracking()
            .Include(sp => sp.Supplier)
            .Include(sp => sp.PurchaseOrder)
            .Where(sp => sp.CompanyId == cid)
            .OrderByDescending(sp => sp.DueDate)
            .Select(sp => new
            {
                id = "SP-" + sp.SupplierPaymentId,
                supplier = sp.Supplier.SupplierName,
                amount = sp.Amount,
                dueDate = sp.DueDate,
                paymentDate = sp.PaymentDate,
                status = sp.Status,
                paymentMethod = sp.PaymentMethod,
                purchaseOrderId = sp.PurchaseOrderId,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return Ok(list);
    }

    [HttpPatch("supplier-payments/{id:int}/paid")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> MarkSupplierPaymentPaid(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var entity = await _db.SupplierPayments.FirstOrDefaultAsync(sp => sp.SupplierPaymentId == id && sp.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Supplier payment not found." });
        entity.Status = "Paid";
        entity.PaymentDate = DateOnly.FromDateTime(DateTime.UtcNow);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpGet("reports/income-breakdown")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetIncomeBreakdown([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(new { categories = Array.Empty<object>(), totalRevenue = 0m, totalRevenueFormatted = "₱0.00" });
        var start = from ?? DateTime.UtcNow.AddDays(-30);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);
        var items = await _db.SaleItems
            .AsNoTracking()
            .Include(si => si.Sale)
            .Include(si => si.Product)
            .ThenInclude(p => p!.Category)
            .Where(si => si.Sale!.CompanyId == cid && si.Sale.Status == "completed" && si.Sale.SaleDate >= start && si.Sale.SaleDate < end)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var byCategory = items
            .Where(si => si.Product != null)
            .GroupBy(si => si.Product!.Category?.CategoryName ?? "Uncategorized")
            .Select(g => new { category = g.Key, amount = g.Sum(si => si.Quantity * si.Price) })
            .OrderByDescending(x => x.amount)
            .ToList();
        var totalRevenue = byCategory.Sum(c => c.amount);
        return Ok(new
        {
            categories = byCategory,
            totalRevenue,
            totalRevenueFormatted = "₱" + totalRevenue.ToString("N2"),
        });
    }

    [HttpGet("reports/daily-sales")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetDailySalesReport([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(Array.Empty<object>());
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);
        var salesByDay = await _db.Sales
            .AsNoTracking()
            .Where(s => s.CompanyId == cid && s.SaleDate >= start && s.SaleDate < end)
            .GroupBy(s => s.SaleDate.Date)
            .Select(g => new { date = g.Key, transactions = g.Count(), totalSales = g.Sum(s => s.TotalAmount) })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var refundsByDay = await _db.Refunds
            .AsNoTracking()
            .Include(r => r.Sale)
            .Where(r => r.Sale!.CompanyId == cid && r.CreatedAt >= start && r.CreatedAt < end)
            .GroupBy(r => r.CreatedAt.Date)
            .Select(g => new { date = g.Key, returns = g.Sum(r => r.Amount) })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var refundLookup = refundsByDay.ToDictionary(x => x.date, x => x.returns);
        var list = salesByDay.Select(s => new
        {
            date = s.date,
            transactions = s.transactions,
            totalSales = s.totalSales,
            returns = refundLookup.GetValueOrDefault(s.date, 0m),
            netSales = s.totalSales - refundLookup.GetValueOrDefault(s.date, 0m),
        }).OrderByDescending(x => x.date).ToList();
        return Ok(list);
    }

    [HttpGet("reports/expenses")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetExpenseReport([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(new { categories = Array.Empty<object>(), totalExpenses = 0m, unpaidExpenses = 0m, entryCount = 0 });
        var start = from ?? DateTime.UtcNow.AddDays(-30);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);
        var startDate = DateOnly.FromDateTime(start);
        var endDate = DateOnly.FromDateTime(end);
        var list = await _db.Expenses
            .AsNoTracking()
            .Where(e => e.CompanyId == cid && e.ExpenseDate >= startDate && e.ExpenseDate <= endDate)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var totalExpenses = list.Sum(e => e.Amount);
        var unpaidExpenses = list.Where(e => string.Equals(e.Status, "pending", StringComparison.OrdinalIgnoreCase)).Sum(e => e.Amount);
        var byCategory = list
            .GroupBy(e => e.Category ?? "Other")
            .Select(g => new
            {
                category = g.Key,
                amount = g.Sum(e => e.Amount),
                pct = totalExpenses > 0 ? Math.Round((double)(g.Sum(e => e.Amount) / totalExpenses * 100), 1) : 0,
            })
            .OrderByDescending(x => x.amount)
            .ToList();
        return Ok(new
        {
            categories = byCategory,
            totalExpenses,
            unpaidExpenses,
            entryCount = list.Count,
        });
    }

    [HttpGet("reports/profit-loss")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetProfitLossReport([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(new { revenue = Array.Empty<object>(), expenses = Array.Empty<object>(), totalRevenue = 0m, totalExpenses = 0m, netProfit = 0m });
        var start = from ?? DateTime.UtcNow.AddDays(-30);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);
        var startDate = DateOnly.FromDateTime(start);
        var endDate = DateOnly.FromDateTime(end);
        var revenueAmount = await _db.Sales
            .Where(s => s.CompanyId == cid && s.Status == "completed" && s.SaleDate >= start && s.SaleDate < end)
            .SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false);
        var refundAmount = await _db.Refunds
            .Include(r => r.Sale)
            .Where(r => r.Sale!.CompanyId == cid && r.CreatedAt >= start && r.CreatedAt < end)
            .SumAsync(r => r.Amount, cancellationToken).ConfigureAwait(false);
        var expenseAmount = await _db.Expenses
            .Where(e => e.CompanyId == cid && e.ExpenseDate >= startDate && e.ExpenseDate <= endDate && e.Status != "cancelled")
            .SumAsync(e => e.Amount, cancellationToken).ConfigureAwait(false);
        // Include approved petty cash expenses in P&L
        var pettyCashExpenses = await _db.PettyCashTransactions
            .Where(p => p.CompanyId == cid &&
                p.TransactionDate >= startDate && p.TransactionDate <= endDate &&
                p.Status.ToLower() == "approved" &&
                (p.Type.ToLower() == "expense" ||
                 p.Type.ToLower() == "out"))
            .SumAsync(p => p.Amount, cancellationToken).ConfigureAwait(false);
        // Include cash flow audit entries in P&L
        var cashIn = await _db.AccountingTransactions
            .Where(t => t.CompanyId == cid && t.CreatedAt >= start && t.CreatedAt < end &&
                t.TransactionType == "Cash In")
            .SumAsync(t => t.Amount, cancellationToken).ConfigureAwait(false);
        var cashOut = await _db.AccountingTransactions
            .Where(t => t.CompanyId == cid && t.CreatedAt >= start && t.CreatedAt < end &&
                t.TransactionType == "Cash Out")
            .SumAsync(t => t.Amount, cancellationToken).ConfigureAwait(false);
        var revenue = new List<object>
        {
            new { label = "Product Sales", amount = revenueAmount - refundAmount },
        };
        if (cashIn > 0) revenue.Add(new { label = "Cash Injections (Cash In)", amount = cashIn });
        var expenses = new List<object>
        {
            new { label = "Operating Expenses", amount = expenseAmount },
        };
        if (pettyCashExpenses > 0) expenses.Add(new { label = "Petty Cash Expenses", amount = pettyCashExpenses });
        if (cashOut > 0) expenses.Add(new { label = "Cash Withdrawals (Cash Out)", amount = cashOut });
        var totalRev = revenueAmount - refundAmount + cashIn;
        var totalExp = expenseAmount + pettyCashExpenses + cashOut;
        var netProfit = totalRev - totalExp;
        return Ok(new
        {
            revenue,
            expenses,
            totalRevenue = totalRev,
            totalExpenses = totalExp,
            netProfit,
        });
    }

    [HttpGet("reports/tax")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetTaxReport([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(new { taxableSales = 0m, outputVat = 0m, inputVat = 0m, netVatPayable = 0m, taxRate = 12 });
        var start = from ?? DateTime.UtcNow.AddDays(-30);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);
        var taxableSales = await _db.Sales
            .Where(s => s.CompanyId == cid && s.Status == "completed" && s.SaleDate >= start && s.SaleDate < end)
            .SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false);
        var taxRate = 12m;
        var outputVat = taxableSales * taxRate / (100 + taxRate);
        var inputVat = 0m;
        var netVatPayable = outputVat - inputVat;
        return Ok(new { taxableSales, outputVat, inputVat, netVatPayable, taxRate = 12 });
    }

    [HttpGet("cash-flow-audit")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetCashFlowAudit(CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(Array.Empty<object>());
        var list = await _db.AccountingTransactions
            .AsNoTracking()
            .Where(t => t.CompanyId == cid &&
                (t.ReferenceType == "Cash In" || t.ReferenceType == "Cash Out" ||
                 t.TransactionType == "Cash In" || t.TransactionType == "Cash Out" ||
                 t.ReferenceType == "cash_flow"))
            .OrderByDescending(t => t.CreatedAt)
            .Select(t => new
            {
                id = "CA-" + t.TransactionId,
                type = t.TransactionType,
                amount = t.Amount,
                description = t.Description,
                justification = t.Justification,
                authorizedBy = t.AuthorizedBy,
                status = t.Status ?? "approved",
                created_at = t.CreatedAt,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return Ok(list);
    }

    [HttpGet("reports/cash-flow")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetCashFlowReport([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return Ok(new { cashIn = 0m, cashOut = 0m, netCashFlow = 0m, entries = Array.Empty<object>() });
        var start = from ?? DateTime.UtcNow.AddDays(-30);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);
        var entries = await _db.AccountingTransactions
            .AsNoTracking()
            .Where(t => t.CompanyId == cid && t.CreatedAt >= start && t.CreatedAt < end &&
                (t.TransactionType == "Cash In" || t.TransactionType == "Cash Out" ||
                 t.ReferenceType == "Cash In" || t.ReferenceType == "Cash Out" ||
                 t.ReferenceType == "cash_flow"))
            .OrderByDescending(t => t.CreatedAt)
            .Select(t => new
            {
                id = "CA-" + t.TransactionId,
                type = t.TransactionType,
                amount = t.Amount,
                description = t.Description,
                authorized_by = t.AuthorizedBy,
                created_at = t.CreatedAt,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var cashIn = entries.Where(e => e.type == "Cash In").Sum(e => e.amount);
        var cashOut = entries.Where(e => e.type == "Cash Out").Sum(e => e.amount);
        return Ok(new
        {
            cashIn,
            cashOut,
            netCashFlow = cashIn - cashOut,
            entries,
        });
    }

    [HttpGet("reports/petty-cash")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetPettyCashReport([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken);
        if (!cid.HasValue) return Ok(new { totalReplenished = 0m, totalExpenses = 0m, netBalance = 0m, pendingCount = 0, entries = Array.Empty<object>() });
        var start = from ?? DateTime.UtcNow.AddDays(-30);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);
        var startDate = DateOnly.FromDateTime(start);
        var endDate = DateOnly.FromDateTime(end);
        var entries = await _db.PettyCashTransactions
            .AsNoTracking()
            .Include(p => p.RequestedByNavigation)
            .Where(p => p.CompanyId == cid && p.TransactionDate >= startDate && p.TransactionDate <= endDate)
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new
            {
                id = "PC-" + p.PettyCashId,
                type = p.Type,
                amount = p.Amount,
                description = p.Description,
                status = p.Status,
                date = p.TransactionDate,
                requested_by = p.RequestedByNavigation != null ? p.RequestedByNavigation.FullName : null,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var totalReplenished = entries
            .Where(e => string.Equals(e.status, "approved", StringComparison.OrdinalIgnoreCase) &&
                        string.Equals(e.type, "Replenished", StringComparison.OrdinalIgnoreCase))
            .Sum(e => e.amount);
        var totalExpenses = entries
            .Where(e => string.Equals(e.status, "approved", StringComparison.OrdinalIgnoreCase) &&
                        (string.Equals(e.type, "Expense", StringComparison.OrdinalIgnoreCase) ||
                         string.Equals(e.type, "out", StringComparison.OrdinalIgnoreCase)))
            .Sum(e => e.amount);
        var pendingCount = entries.Count(e => string.Equals(e.status, "pending", StringComparison.OrdinalIgnoreCase));
        return Ok(new
        {
            totalReplenished,
            totalExpenses,
            netBalance = totalReplenished - totalExpenses,
            pendingCount,
            entries,
        });
    }

    [HttpPost("cash-flow-audit")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> CreateCashFlowAuditEntry([FromBody] CreateCashFlowAuditRequest? request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        var uid = GetUserId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (request.amount <= 0)
            return BadRequest(new { message = "Amount must be greater than zero." });
        // Resolve authorized_by: use explicit value, or fall back to the logged-in user's full name
        string? authorizedBy = request.authorized_by;
        if (string.IsNullOrWhiteSpace(authorizedBy) && uid.HasValue)
        {
            var user = await _db.Users.AsNoTracking().Where(u => u.UserId == uid.Value)
                .Select(u => new { u.FullName }).FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
            authorizedBy = user?.FullName;
        }
        var entity = new AccountingTransaction
        {
            CompanyId = cid.Value,
            ReferenceType = request.type ?? "cash_flow",
            ReferenceId = 0,
            Amount = request.amount,
            TransactionType = request.type ?? "Cash In",
            Status = "approved",
            Description = request.description,
            Justification = request.justification,
            AuthorizedBy = authorizedBy,
            CreatedAt = DateTime.UtcNow,
        };
        _db.AccountingTransactions.Add(entity);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        entity.ReferenceId = entity.TransactionId;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { id = "CA-" + entity.TransactionId, ok = true });
    }

    [HttpPatch("cash-flow-audit/{id:int}/approve")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> ApproveCashFlowAuditEntry(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var entity = await _db.AccountingTransactions.FirstOrDefaultAsync(t => t.TransactionId == id && t.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Entry not found." });
        entity.Status = "approved";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("cash-flow-audit/{id:int}/reject")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> RejectCashFlowAuditEntry(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var entity = await _db.AccountingTransactions.FirstOrDefaultAsync(t => t.TransactionId == id && t.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Entry not found." });
        entity.Status = "rejected";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("expenses/{id:int}/approve")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> ApproveExpense(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var entity = await _db.Expenses.FirstOrDefaultAsync(e => e.ExpenseId == id && e.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Expense not found." });
        entity.Status = "paid";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("expenses/{id:int}/decline")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> DeclineExpense(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var entity = await _db.Expenses.FirstOrDefaultAsync(e => e.ExpenseId == id && e.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Expense not found." });
        entity.Status = "cancelled";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpGet("petty-cash")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetPettyCash(CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken);
        if (!cid.HasValue) return Ok(Array.Empty<object>());
        var list = await _db.PettyCashTransactions
            .AsNoTracking()
            .Include(p => p.RequestedByNavigation)
            .Include(p => p.ApprovedByNavigation)
            .Where(p => p.CompanyId == cid)
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new
            {
                id = "PC-" + p.PettyCashId,
                petty_cash_id = p.PettyCashId,
                type = p.Type,
                amount = p.Amount,
                description = p.Description,
                date = p.TransactionDate,
                status = p.Status,
                receipt_url = p.ReceiptUrl,
                requested_by = p.RequestedByNavigation != null ? p.RequestedByNavigation.FullName : null,
                approved_by = p.ApprovedByNavigation != null ? p.ApprovedByNavigation.FullName : null,
                created_at = p.CreatedAt,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return Ok(list);
    }

    [HttpGet("petty-cash/balance")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetPettyCashBalance(CancellationToken cancellationToken = default)
    {
        var cid = await GetCompanyIdForReportsAsync(cancellationToken);
        if (!cid.HasValue) return Ok(new { balance = 0m, ceiling = 5000m });
        // Compute balance dynamically from approved transactions (no fund row required)
        var replenished = await _db.PettyCashTransactions
            .Where(p => p.CompanyId == cid &&
                p.Status.ToLower() == "approved" &&
                p.Type.ToLower() == "replenished")
            .SumAsync(p => p.Amount, cancellationToken).ConfigureAwait(false);
        var expensed = await _db.PettyCashTransactions
            .Where(p => p.CompanyId == cid &&
                p.Status.ToLower() == "approved" &&
                (p.Type.ToLower() == "expense" ||
                 p.Type.ToLower() == "out"))
            .SumAsync(p => p.Amount, cancellationToken).ConfigureAwait(false);
        var balance = replenished - expensed;
        var fund = await _db.PettyCashFunds.FirstOrDefaultAsync(f => f.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        var ceiling = fund?.FundCeiling ?? 5000m;
        return Ok(new { balance, ceiling });
    }

    [HttpPost("petty-cash")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> CreatePettyCashEntry([FromBody] CreatePettyCashRequest? request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        var uid = GetUserId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (request.amount <= 0)
            return BadRequest(new { message = "Amount must be greater than zero." });
        var entity = new PettyCashTransaction
        {
            CompanyId = cid.Value,
            TransactionDate = DateOnly.FromDateTime(DateTime.UtcNow),
            Description = request.description ?? "",
            Amount = request.amount,
            Type = request.type ?? "out",
            RequestedBy = uid,
            Status = "pending",
            ReceiptUrl = request.receipt_url,
            CreatedAt = DateTime.UtcNow,
        };
        _db.PettyCashTransactions.Add(entity);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { id = "PC-" + entity.PettyCashId, ok = true });
    }

    [HttpPut("petty-cash/{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> UpdatePettyCashEntry(int id, [FromBody] UpdatePettyCashRequest? request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        var entity = await _db.PettyCashTransactions.FirstOrDefaultAsync(p => p.PettyCashId == id && p.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Petty cash entry not found." });
        if (!string.IsNullOrWhiteSpace(request.description)) entity.Description = request.description;
        if (request.amount > 0) entity.Amount = request.amount;
        entity.ReceiptUrl = request.receipt_url ?? entity.ReceiptUrl;
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("petty-cash/{id:int}/approve")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> ApprovePettyCashEntry(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        var uid = GetUserId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var entity = await _db.PettyCashTransactions.FirstOrDefaultAsync(p => p.PettyCashId == id && p.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Petty cash entry not found." });
        entity.Status = "approved";
        entity.ApprovedBy = uid;

        // Upsert fund row and update balance
        var fund = await _db.PettyCashFunds.FirstOrDefaultAsync(f => f.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (fund == null)
        {
            fund = new PettyCashFund { CompanyId = cid.Value, CurrentBalance = 0m, FundCeiling = 5000m, UpdatedAt = DateTime.UtcNow };
            _db.PettyCashFunds.Add(fund);
        }
        if (string.Equals(entity.Type, "Replenished", StringComparison.OrdinalIgnoreCase))
            fund.CurrentBalance += entity.Amount;
        else if (string.Equals(entity.Type, "Expense", StringComparison.OrdinalIgnoreCase) ||
                 string.Equals(entity.Type, "out", StringComparison.OrdinalIgnoreCase))
            fund.CurrentBalance -= entity.Amount;
        fund.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("petty-cash/{id:int}/reject")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> RejectPettyCashEntry(int id, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var entity = await _db.PettyCashTransactions.FirstOrDefaultAsync(p => p.PettyCashId == id && p.CompanyId == cid, cancellationToken).ConfigureAwait(false);
        if (entity == null) return NotFound(new { message = "Petty cash entry not found." });
        entity.Status = "rejected";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }
}

public class CreateAdjustmentRequest
{
    [System.ComponentModel.DataAnnotations.Range(1, int.MaxValue)]
    public int ProductId { get; set; }
    [System.ComponentModel.DataAnnotations.Range(-1000000, 1000000)]
    public int QuantityChange { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? Type { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    public string? Reason { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, int.MaxValue)]
    public int CreatedBy { get; set; }
}

public class CreatePriceRequestRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(50)]
    [System.Text.Json.Serialization.JsonPropertyName("product_name")]
    public string? ProductName { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, 9999999)]
    [System.Text.Json.Serialization.JsonPropertyName("current_price")]
    public decimal CurrentPrice { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, 9999999)]
    [System.Text.Json.Serialization.JsonPropertyName("requested_price")]
    public decimal RequestedPrice { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    [System.Text.Json.Serialization.JsonPropertyName("reason")]
    public string? Reason { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(40)]
    [System.Text.Json.Serialization.JsonPropertyName("source")]
    public string? Source { get; set; }
    /// <summary>Optional. Logged-in user ID so "Requested By" shows the correct name in admin. If 0 or invalid, falls back to 1.</summary>
    [System.Text.Json.Serialization.JsonPropertyName("requested_by")]
    [System.ComponentModel.DataAnnotations.Range(0, int.MaxValue)]
    public int RequestedBy { get; set; }
}

public class CreateSupplierRequestRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(60)]
    [System.Text.Json.Serialization.JsonPropertyName("supplier_name")]
    public string? SupplierName { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(80)]
    [System.Text.Json.Serialization.JsonPropertyName("contact_info")]
    public string? ContactInfo { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(100)]
    [System.Text.Json.Serialization.JsonPropertyName("address")]
    public string? Address { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    [System.Text.Json.Serialization.JsonPropertyName("reason")]
    public string? Reason { get; set; }
}

public class CreateRefundRequestRequest
{
    [System.ComponentModel.DataAnnotations.Range(1, int.MaxValue)]
    [System.Text.Json.Serialization.JsonPropertyName("sale_id")]
    public int SaleId { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, 9999999)]
    public decimal Amount { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(150)]
    public string? Reason { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(30)]
    [System.Text.Json.Serialization.JsonPropertyName("request_type")]
    public string? RequestType { get; set; }
}

public class CreateExpenseRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(40)]
    public string? category { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    public string? description { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, 9999999)]
    public decimal amount { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? payment_method { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    public string? receipt { get; set; }
    public bool? receipt_attached { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? status { get; set; }
    public DateOnly? expense_date { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(500)]
    public string? receipt_url { get; set; }
}

public class UpdateExpenseRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(40)]
    public string? category { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    public string? description { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, 9999999)]
    public decimal amount { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? payment_method { get; set; }
    public bool? receipt_attached { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? status { get; set; }
    public DateOnly? expense_date { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(500)]
    public string? receipt_url { get; set; }
}

public class CreateCashFlowAuditRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? type { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, 9999999)]
    public decimal amount { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(500)]
    public string? description { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(1000)]
    public string? justification { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(100)]
    public string? authorized_by { get; set; }
}

public class CreatePettyCashRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? type { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, 9999999)]
    public decimal amount { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    public string? description { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    public string? receipt { get; set; }
    public bool? receipt_available { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(500)]
    public string? receipt_url { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(40)]
    public string? source { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    public string? note { get; set; }
}

public class UpdatePettyCashRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(255)]
    public string? description { get; set; }
    [System.ComponentModel.DataAnnotations.Range(0, 9999999)]
    public decimal amount { get; set; }
    [System.ComponentModel.DataAnnotations.MaxLength(500)]
    public string? receipt_url { get; set; }
}
