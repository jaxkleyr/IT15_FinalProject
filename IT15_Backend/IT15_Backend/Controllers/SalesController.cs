using IT15_Backend.Data;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/sales")]
public class SalesController : ControllerBase
{
    private readonly AppDbContext _db;

    public SalesController(AppDbContext db)
    {
        _db = db;
    }

    private int? GetCompanyId()
    {
        if (Request.Headers.TryGetValue("X-Company-Id", out var v) && int.TryParse(v.ToString(), out var cid))
            return cid;
        return null;
    }

    /// <summary>
    /// Create a new sale (POS checkout). Deducts inventory and creates sale with line items.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> CreateSale([FromBody] CreateSaleRequest request, CancellationToken cancellationToken = default)
    {
        int? cid = GetCompanyId();
        // Fallback 1: if no explicit company header, derive from cashier record
        if (!cid.HasValue && request != null && request.CashierId > 0)
        {
            var cashierCompany = await _db.Users
                .AsNoTracking()
                .Where(u => u.UserId == request.CashierId && u.IsActive)
                .Select(u => (int?)u.CompanyId)
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            if (cashierCompany.HasValue && cashierCompany.Value > 0)
                cid = cashierCompany.Value;
        }
        // Fallback 2: use the first available company (sandbox / single-tenant scenario)
        if (!cid.HasValue)
        {
            var anyCompanyId = await _db.Companies
                .AsNoTracking()
                .OrderBy(c => c.CompanyId)
                .Select(c => (int?)c.CompanyId)
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            if (anyCompanyId.HasValue && anyCompanyId.Value > 0)
                cid = anyCompanyId.Value;
        }
        if (!cid.HasValue)
            return BadRequest(new { message = "Company is required and no default company was found. Make sure at least one company exists." });
        if (request == null || request.Items == null || request.Items.Count == 0)
            return BadRequest(new { message = "At least one item is required." });
        if (string.IsNullOrWhiteSpace(request.PaymentMethod))
            return BadRequest(new { message = "Payment method is required." });

        var cashierId = request.CashierId;
        if (cashierId <= 0)
            return BadRequest(new { message = "Cashier ID is required." });

        var cashier = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == cashierId && u.CompanyId == cid && u.IsActive, cancellationToken)
            .ConfigureAwait(false);
        if (cashier == null)
            return NotFound(new { message = "Cashier not found or does not belong to this company." });

        decimal totalAmount = 0;
        var saleItemsToAdd = new List<SaleItem>();
        var productUpdates = new List<(Product product, int quantity)>();

        foreach (var item in request.Items)
        {
            if (item.Quantity <= 0)
                return BadRequest(new { message = $"Quantity must be greater than zero for product {item.ProductId}." });
            if (item.Price < 0)
                return BadRequest(new { message = $"Price cannot be negative for product {item.ProductId}." });

            var product = await _db.Products
                .FirstOrDefaultAsync(p => p.ProductId == item.ProductId && p.CompanyId == cid, cancellationToken)
                .ConfigureAwait(false);
            if (product == null)
                return NotFound(new { message = $"Product {item.ProductId} not found." });
            if (product.CurrentStock < item.Quantity)
                return BadRequest(new { message = $"Insufficient stock for product '{product.ProductName}'. Available: {product.CurrentStock}." });

            var lineTotal = item.Price * item.Quantity;
            totalAmount += lineTotal;
            saleItemsToAdd.Add(new SaleItem
            {
                ProductId = product.ProductId,
                Quantity = item.Quantity,
                Price = item.Price,
                OriginalPrice = item.OriginalPrice,
            });
            productUpdates.Add((product, item.Quantity));
        }

        var sale = new Sale
        {
            CompanyId = cid.Value,
            CashierId = cashierId,
            TotalAmount = totalAmount,
            PaymentMethod = request.PaymentMethod.Trim().ToUpperInvariant(),
            SaleDate = DateTime.UtcNow,
            Status = "completed",
        };
        _db.Sales.Add(sale);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        foreach (var si in saleItemsToAdd)
        {
            si.SaleId = sale.SaleId;
            _db.SaleItems.Add(si);
        }
        foreach (var (product, qty) in productUpdates)
        {
            product.CurrentStock -= qty;
        }
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new
        {
            saleId = sale.SaleId,
            totalAmount = sale.TotalAmount,
            paymentMethod = sale.PaymentMethod,
            saleDate = sale.SaleDate,
            status = sale.Status,
        });
    }
}

public class CreateSaleRequest
{
    public int CashierId { get; set; }
    public string PaymentMethod { get; set; } = null!;
    public string? PaypalTransactionId { get; set; }
    public List<CreateSaleItemRequest> Items { get; set; } = new();
}

public class CreateSaleItemRequest
{
    public int ProductId { get; set; }
    public int Quantity { get; set; }
    public decimal Price { get; set; }
    /// <summary>Optional. Original/list price before discount; when provided and different from Price, shown on POS and receipt.</summary>
    public decimal? OriginalPrice { get; set; }
}
