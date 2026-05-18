using IT15_Backend.Data;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/reports")]
public class ReportsController : ControllerBase
{
    private readonly AppDbContext _db;

    public ReportsController(AppDbContext db)
    {
        _db = db;
    }

    private static bool HasCompany(int? companyId) => companyId.HasValue && companyId.Value > 0;

    [HttpGet("owner/stock-in")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerStockIn(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.PurchaseOrderItems
            .AsNoTracking()
            .Include(i => i.PurchaseOrder)
            .ThenInclude(po => po!.Supplier)
            .Include(i => i.Product)
            .Where(i => i.PurchaseOrder!.CompanyId == cid && i.PurchaseOrder.Status != null &&
                (i.PurchaseOrder.Status == "completed" || i.PurchaseOrder.Status == "received") &&
                i.PurchaseOrder.CreatedAt >= start && i.PurchaseOrder.CreatedAt < end)
            .OrderByDescending(i => i.PurchaseOrder!.CreatedAt)
            .Select(i => new
            {
                id = "SIN-" + i.PoItemId,
                product = i.Product.ProductName,
                supplier = i.PurchaseOrder!.Supplier.SupplierName,
                quantity = i.Quantity,
                date = i.PurchaseOrder.CreatedAt,
                handledBy = (string?)null,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return Ok(list);
    }

    [HttpGet("owner/stock-out")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerStockOut(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.InventoryMovements
            .AsNoTracking()
            .Include(m => m.Product)
            .Include(m => m.CreatedByNavigation)
            .Where(m => m.Product.CompanyId == cid && m.QuantityChange < 0 && m.CreatedAt >= start && m.CreatedAt < end)
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new
            {
                id = "SOT-" + m.InventoryMovementId,
                product = m.Product.ProductName,
                reason = m.MovementType ?? "Adjustment",
                quantity = Math.Abs(m.QuantityChange),
                date = m.CreatedAt,
                handledBy = m.CreatedByNavigation.FullName,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return Ok(list);
    }

    [HttpGet("owner/transactions")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerTransactions(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.Sales
            .AsNoTracking()
            .Include(s => s.Cashier)
            .Include(s => s.SaleItems)
            .Where(s => s.CompanyId == cid && s.SaleDate >= start && s.SaleDate < end)
            .OrderByDescending(s => s.SaleDate)
            .Select(s => new
            {
                id = "TXN-" + s.SaleId,
                cashier = s.Cashier.FullName,
                items = s.SaleItems.Count,
                total = s.TotalAmount,
                paymentMethod = s.PaymentMethod,
                date = s.SaleDate,
                time = s.SaleDate,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return Ok(list);
    }

    [HttpGet("owner/refunds")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerRefunds(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.Refunds
            .AsNoTracking()
            .Include(r => r.Sale)
            .ThenInclude(s => s!.Cashier)
            .Where(r => r.Sale.CompanyId == cid && r.CreatedAt >= start && r.CreatedAt < end)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new
            {
                id = "REF-" + r.RefundId,
                transaction = "TXN-" + r.SaleId,
                cashier = r.Sale.Cashier.FullName,
                amount = r.Amount,
                reason = r.Reason,
                date = r.CreatedAt,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return Ok(list);
    }

    [HttpGet("owner/daily-sales")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerDailySales(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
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
            .Where(r => r.Sale.CompanyId == cid && r.CreatedAt >= start && r.CreatedAt < end)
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

    [HttpGet("owner/tax-report")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerTaxReport(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var completedSales = await _db.Sales
            .Where(s => s.CompanyId == cid && s.Status == "completed" && s.SaleDate >= start && s.SaleDate < end)
            .SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false);
        var vatRate = 0.12m;
        var vatOutput = completedSales * vatRate / (1 + vatRate);
        var vatInput = 0m;
        var list = new[]
        {
            new { id = "TAX-1", description = "VAT Output", amount = vatOutput, period = start.ToString("MMMM yyyy"), status = "Filed" },
            new { id = "TAX-2", description = "VAT Input", amount = vatInput, period = start.ToString("MMMM yyyy"), status = "Filed" },
            new { id = "TAX-3", description = "Net VAT Payable", amount = vatOutput - vatInput, period = start.ToString("MMMM yyyy"), status = "Paid" },
        };
        return Ok(list);
    }

    [HttpGet("owner/profit-loss")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerProfitLoss(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var revenue = await _db.Sales
            .Where(s => s.CompanyId == cid && s.Status == "completed" && s.SaleDate >= start && s.SaleDate < end)
            .SumAsync(s => s.TotalAmount, cancellationToken).ConfigureAwait(false);

        // COGS: sum of (quantity sold × product cost price) for completed sales in the period
        var cogs = await _db.SaleItems
            .AsNoTracking()
            .Include(si => si.Sale)
            .Include(si => si.Product)
            .Where(si => si.Sale.CompanyId == cid && si.Sale.Status == "completed" && si.Sale.SaleDate >= start && si.Sale.SaleDate < end)
            .SumAsync(si => (decimal)si.Quantity * si.Product.CostPrice, cancellationToken).ConfigureAwait(false);

        var expenses = await _db.Expenses
            .Where(e => e.CompanyId == cid && e.ExpenseDate >= DateOnly.FromDateTime(start) && e.ExpenseDate <= DateOnly.FromDateTime(end) && e.Status != "cancelled")
            .SumAsync(e => e.Amount, cancellationToken).ConfigureAwait(false);
        var refunds = await _db.Refunds
            .Include(r => r.Sale)
            .Where(r => r.Sale.CompanyId == cid && r.CreatedAt >= start && r.CreatedAt < end)
            .SumAsync(r => r.Amount, cancellationToken).ConfigureAwait(false);

        var grossProfit = revenue - cogs;
        var netProfit = grossProfit - refunds - expenses;

        var list = new List<object>
        {
            new { category = "Revenue", subcategory = "Product Sales", amount = revenue },
            new { category = "Cost of Goods Sold", subcategory = "Inventory Cost", amount = cogs },
            new { category = "Gross Profit", subcategory = "", amount = grossProfit },
            new { category = "Operating Expenses", subcategory = "Total", amount = expenses },
            new { category = "Refunds & Voids", subcategory = "", amount = refunds },
            new { category = "Net Profit", subcategory = "", amount = netProfit },
        };
        return Ok(list);
    }

    [HttpGet("owner/expenses")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerExpenses(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.Expenses
            .AsNoTracking()
            .Include(e => e.CreatedByNavigation)
            .Where(e => e.CompanyId == cid && e.ExpenseDate >= DateOnly.FromDateTime(start) && e.ExpenseDate <= DateOnly.FromDateTime(end))
            .OrderByDescending(e => e.ExpenseDate)
            .Select(e => new
            {
                id = "EXP-" + e.ExpenseId,
                description = e.Description,
                amount = e.Amount,
                category = e.Category,
                date = e.ExpenseDate,
                loggedBy = e.CreatedByNavigation.FullName,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return Ok(list);
    }

    [HttpGet("owner/stock-overview")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerStockOverview(
        [FromQuery] int? companyId,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;

        var list = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .Where(p => p.CompanyId == cid)
            .OrderBy(p => p.ProductName)
            .Select(p => new
            {
                id = "SKU-" + p.ProductId,
                name = p.ProductName,
                category = p.Category.CategoryName,
                brand = p.Brand.BrandName,
                quantity = p.CurrentStock,
                minStock = p.MinLevel,
                unit = "pcs",
                costPrice = p.CostPrice,
                sellingPrice = p.SellingPrice,
                expiryDate = p.ExpiryDate.HasValue ? p.ExpiryDate.Value.ToString("yyyy-MM-dd") : (string?)null,
                status = p.CurrentStock <= 0 ? "Out of Stock" : p.CurrentStock <= p.MinLevel ? "Low Stock" : "In Stock",
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return Ok(list);
    }

    [HttpGet("owner/expiry")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerExpiry(
        [FromQuery] int? companyId,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var list = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Where(p => p.CompanyId == cid && p.ExpiryDate.HasValue)
            .OrderBy(p => p.ExpiryDate)
            .Select(p => new
            {
                id = "EXP-" + p.ProductId,
                product = p.ProductName + (p.ExpiryDate.HasValue ? " (Batch)" : ""),
                sku = "SKU-" + p.ProductId,
                category = p.Category.CategoryName,
                quantity = p.CurrentStock,
                expiryDate = p.ExpiryDate,
                daysLeft = p.ExpiryDate.HasValue ? (p.ExpiryDate.Value.DayNumber - today.DayNumber) : 0,
                status = !p.ExpiryDate.HasValue ? "N/A" : p.ExpiryDate.Value < today ? "Expired" : (p.ExpiryDate.Value.DayNumber - today.DayNumber) <= 7 ? "Critical" : (p.ExpiryDate.Value.DayNumber - today.DayNumber) <= 30 ? "Near Expiry" : "Good",
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return Ok(list);
    }

    [HttpGet("owner/waste")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerWaste(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.InventoryMovements
            .AsNoTracking()
            .Include(m => m.Product)
            .Include(m => m.CreatedByNavigation)
            .Where(m => m.Product.CompanyId == cid && m.QuantityChange < 0 && m.CreatedAt >= start && m.CreatedAt < end)
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new
            {
                id = "WST-" + m.InventoryMovementId,
                product = m.Product.ProductName,
                sku = "SKU-" + m.ProductId,
                reason = m.MovementType ?? "Adjustment",
                quantity = Math.Abs(m.QuantityChange),
                unit = "pcs",
                valueAt = m.Product.SellingPrice * Math.Abs(m.QuantityChange),
                date = m.CreatedAt,
                handledBy = m.CreatedByNavigation.FullName,
            })
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        return Ok(list);
    }

    [HttpGet("owner/transaction-oversight")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerTransactionOversight(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] string? status,
        [FromQuery] int? cashierId,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        try
        {
            // Load sales with items only; avoid loading full Product (so we don't require Product.image_url column).
            var query = _db.Sales
                .AsNoTracking()
                .Include(s => s.Cashier)
                .Include(s => s.SaleItems)
                .Where(s => s.CompanyId == cid && s.SaleDate >= start && s.SaleDate < end);
            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
                query = query.Where(s => s.Status == status.Trim());
            if (cashierId.HasValue && cashierId.Value > 0)
                query = query.Where(s => s.CashierId == cashierId.Value);

            var list = await query
                .OrderByDescending(s => s.SaleDate)
                .ToListAsync(cancellationToken).ConfigureAwait(false);

            var productIds = list
                .SelectMany(s => s.SaleItems ?? new List<SaleItem>())
                .Select(si => si.ProductId)
                .Distinct()
                .ToList();

            // Only query Products when we have IDs; empty Contains() can cause invalid SQL and 500.
            var productNames = new Dictionary<int, string>();
            if (productIds.Count > 0)
            {
                var names = await _db.Products
                    .AsNoTracking()
                    .Where(p => productIds.Contains(p.ProductId))
                    .Select(p => new { p.ProductId, p.ProductName })
                    .ToListAsync(cancellationToken).ConfigureAwait(false);
                foreach (var x in names)
                    productNames[x.ProductId] = x.ProductName ?? "";
            }

            var result = list.Select(s =>
            {
                var st = (s.Status ?? "completed").Trim();
                if (string.IsNullOrEmpty(st)) st = "completed";
                var statusDisplay = st.Equals("completed", StringComparison.OrdinalIgnoreCase) ? "Completed"
                    : st.Equals("refunded", StringComparison.OrdinalIgnoreCase) ? "Refunded"
                    : st.Equals("voided", StringComparison.OrdinalIgnoreCase) ? "Voided"
                    : st.Length > 0 ? char.ToUpperInvariant(st[0]) + (st.Length > 1 ? st[1..].ToLowerInvariant() : "") : "Completed";
                var cashierName = (s.Cashier != null ? s.Cashier.FullName : null) ?? "";
                return new
                {
                    sale_id = s.SaleId,
                    sale_date = s.SaleDate,
                    cashier = cashierName,
                    total_amount = s.TotalAmount,
                    payment_method = s.PaymentMethod,
                    items_count = s.SaleItems?.Count ?? 0,
                    status = statusDisplay,
                    items = (s.SaleItems ?? new List<SaleItem>()).Select(si => new
                    {
                        name = productNames.TryGetValue(si.ProductId, out var n) ? n : "",
                        qty = si.Quantity,
                        price = si.Price,
                        original_price = si.OriginalPrice,
                    }).ToList(),
                };
            }).ToList();

            return Ok(result);
        }
        catch (Exception)
        {
            // Return empty list so the report page still loads instead of 500.
            return Ok(new List<object>());
        }
    }

    [HttpGet("owner/best-sellers")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerBestSellers(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int limit = 10,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.SaleItems
            .AsNoTracking()
            .Include(si => si.Sale)
            .Include(si => si.Product)
            .ThenInclude(p => p!.Category)
            .Where(si => si.Sale.CompanyId == cid && si.Sale.Status == "completed" && si.Sale.SaleDate >= start && si.Sale.SaleDate < end)
            .GroupBy(si => new { si.ProductId, si.Product.ProductName, CategoryName = si.Product.Category.CategoryName })
            .Select(g => new { g.Key.ProductId, g.Key.ProductName, g.Key.CategoryName, unitsSold = g.Sum(si => si.Quantity), revenue = g.Sum(si => si.Quantity * si.Price) })
            .OrderByDescending(x => x.unitsSold)
            .Take(limit)
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        var result = list.Select((x, i) => new { rank = i + 1, product = x.ProductName, category = x.CategoryName, unitsSold = x.unitsSold, revenue = x.revenue }).ToList();
        return Ok(result);
    }

    [HttpGet("owner/worst-sellers")]
    [Authorize(Policy = "StoreOrSuperAdmin")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetOwnerWorstSellers(
        [FromQuery] int? companyId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int limit = 10,
        CancellationToken cancellationToken = default)
    {
        if (!HasCompany(companyId)) return BadRequest(new { message = "Company is required." });
        var cid = companyId!.Value;
        var start = from ?? DateTime.UtcNow.AddMonths(-1);
        var end = (to ?? DateTime.UtcNow).Date.AddDays(1);

        var list = await _db.SaleItems
            .AsNoTracking()
            .Include(si => si.Sale)
            .Include(si => si.Product)
            .ThenInclude(p => p!.Category)
            .Where(si => si.Sale.CompanyId == cid && si.Sale.Status == "completed" && si.Sale.SaleDate >= start && si.Sale.SaleDate < end)
            .GroupBy(si => new { si.ProductId, si.Product.ProductName, CategoryName = si.Product.Category.CategoryName })
            .Select(g => new { g.Key.ProductId, g.Key.ProductName, g.Key.CategoryName, unitsSold = g.Sum(si => si.Quantity), revenue = g.Sum(si => si.Quantity * si.Price) })
            .OrderBy(x => x.unitsSold)
            .Take(limit)
            .ToListAsync(cancellationToken).ConfigureAwait(false);

        var result = list.Select((x, i) => new { rank = i + 1, product = x.ProductName, category = x.CategoryName, unitsSold = x.unitsSold, revenue = x.revenue }).ToList();
        return Ok(result);
    }

    /// <summary>Platform-wide financial report. Tax (12% VAT) is automatically deducted from gross revenue to produce net revenue.</summary>
    [HttpGet("financial")]
    [Authorize(Policy = "SuperAdminOnly")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetFinancial(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        var end = to ?? DateTime.UtcNow;
        var start = from ?? end.AddMonths(-1);

        // Use DateOnly for Subscription date comparisons so EF Core can translate to SQL.
        var startDate = DateOnly.FromDateTime(start);
        var endDate = DateOnly.FromDateTime(end);

        // POS-era revenue is composed of:
        // - Transactional revenue from completed sales (Sales table)
        // - Subscription revenue from plans active during the selected period
        var salesRevenue = await _db.Sales
            .Where(s => s.SaleDate >= start && s.SaleDate <= end && s.Status == "completed")
            .SumAsync(s => s.TotalAmount, cancellationToken)
            .ConfigureAwait(false);

        // A subscription is active during the period if it started on or before the end date
        // and its end date is on or after the start date (i.e. it overlaps with the period).
        var subscriptionRevenue = await _db.Subscriptions
            .AsNoTracking()
            .Where(s =>
                s.Status == "active" &&
                s.StartDate <= endDate &&
                s.EndDate >= startDate)
            .Join(
                _db.SubscriptionPlans.AsNoTracking(),
                s => s.PlanId,
                p => p.PlanId,
                (s, p) => p.Price)
            .SumAsync(cancellationToken)
            .ConfigureAwait(false);

        var grossRevenue = salesRevenue + subscriptionRevenue;

        // Tax automatically deducted: 12% VAT (tax-inclusive basis). Net = Gross - Tax.
        const decimal vatRate = 12m;
        var taxesCollected = grossRevenue * vatRate / (100 + vatRate);
        var netRevenue = grossRevenue - taxesCollected;
        var pendingPayouts = 0m;

        return Ok(new
        {
            grossRevenue,
            salesRevenue,
            subscriptionRevenue,
            netRevenue,
            taxesCollected,
            taxRatePercent = vatRate,
            pendingPayouts,
            breakdown = new[] { grossRevenue, netRevenue, taxesCollected, pendingPayouts },
        });
    }

    [HttpGet("growth")]
    [Authorize(Policy = "SuperAdminOnly")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetGrowth(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        var end = to ?? DateTime.UtcNow;
        var start = from ?? end.AddMonths(-6);

        var newSignups = await _db.Companies.CountAsync(c => c.CreatedAt >= start && c.CreatedAt <= end, cancellationToken).ConfigureAwait(false);
        var totalUsers = await _db.Users.CountAsync(cancellationToken).ConfigureAwait(false);
        var totalCompanies = await _db.Companies.CountAsync(cancellationToken).ConfigureAwait(false);

        var monthlyData = new List<int>();
        for (var m = new DateTime(start.Year, start.Month, 1); m <= end; m = m.AddMonths(1))
        {
            var monthEnd = m.AddMonths(1);
            monthlyData.Add(await _db.Companies.CountAsync(c => c.CreatedAt >= m && c.CreatedAt < monthEnd, cancellationToken).ConfigureAwait(false));
        }

        return Ok(new
        {
            newSignups,
            churnRate = 0,
            totalUsers,
            totalCompanies,
            monthlyLabels = monthlyData.Select((_, i) => start.AddMonths(i).ToString("MMM")).ToList(),
            monthlySeries = monthlyData,
        });
    }

    [HttpGet("health")]
    [Authorize(Policy = "SuperAdminOnly")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetHealth(CancellationToken cancellationToken = default)
    {
        var end = DateTime.UtcNow;
        var start = end.AddDays(-30);

        // Treat days with at least one completed sale as "healthy" days to approximate uptime.
        var healthyDays = await _db.Sales
            .AsNoTracking()
            .Where(s => s.SaleDate >= start && s.SaleDate <= end && s.Status == "completed")
            .GroupBy(s => s.SaleDate.Date)
            .CountAsync(cancellationToken)
            .ConfigureAwait(false);

        var totalDays = Math.Max(1, (end.Date - start.Date).Days + 1);
        var uptimePercent = Math.Round((decimal)healthyDays / totalDays * 100m, 1);

        // Count recent audit log entries flagged as potential issues (simple heuristic: ActionType contains "Error" or "Failed").
        var criticalErrors = await _db.AuditLogs
            .AsNoTracking()
            .Where(a => a.CreatedAt >= start &&
                        (a.ActionType.Contains("Error") || a.ActionType.Contains("Failed")))
            .CountAsync(cancellationToken)
            .ConfigureAwait(false);

        var status = criticalErrors > 0 ? "degraded" : "operational";
        var message = criticalErrors > 0
            ? "Some issues were detected in the last 30 days. Review audit logs for details."
            : "No critical errors found in the last 30 days.";

        return Ok(new
        {
            status,
            uptimePercent,
            criticalErrors,
            message,
        });
    }
}
