using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[ApiController]
[Route("api/purchaseorders")]
public class PurchaseOrdersController : ControllerBase
{
    private readonly AppDbContext _db;

    public PurchaseOrdersController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    [ProducesResponseType(typeof(List<PurchaseOrderListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<PurchaseOrderListItemDto>>> GetAll(
        [FromQuery] int? companyId,
        [FromQuery] int? supplierId,
        [FromQuery] string? status,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken = default)
    {
        var query = _db.PurchaseOrders.AsNoTracking().AsQueryable();

        if (companyId.HasValue)
            query = query.Where(po => po.CompanyId == companyId.Value);
        if (supplierId.HasValue)
            query = query.Where(po => po.SupplierId == supplierId.Value);
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(po => po.Status == status.Trim());
        if (from.HasValue)
            query = query.Where(po => po.CreatedAt >= from.Value);
        if (to.HasValue)
            query = query.Where(po => po.CreatedAt <= to.Value);

        // Projection-only: join to Supplier and count items in SQL; no Include so we never load Product.
        var list = await query
            .OrderByDescending(po => po.CreatedAt)
            .Select(po => new PurchaseOrderListItemDto
            {
                PurchaseOrderId = po.PurchaseOrderId,
                PoNumber = "PO-" + po.PurchaseOrderId,
                SupplierName = po.Supplier != null ? po.Supplier.SupplierName : "",
                ItemsCount = po.PurchaseOrderItems.Count,
                TotalAmount = po.TotalAmount,
                Status = po.Status ?? "pending",
                CreatedAt = po.CreatedAt,
                ReceivedAt = null,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(list);
    }

    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> Create([FromBody] CreatePurchaseOrderRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null)
            return BadRequest(new { message = "Request body is required." });
        var companyId = request.CompanyId;
        if (companyId <= 0 && Request.Headers.TryGetValue("X-Company-Id", out var cidHeader) && int.TryParse(cidHeader.ToString(), out var cid))
            companyId = cid;
        if (companyId <= 0)
            return BadRequest(new { message = "Company is required." });

        int supplierId = request.SupplierId ?? 0;
        if (supplierId <= 0 && !string.IsNullOrWhiteSpace(request.SupplierName))
        {
            var s = await _db.Suppliers
                .Where(x => x.CompanyId == companyId && x.SupplierName.Trim().ToLower() == request.SupplierName.Trim().ToLower())
                .Select(x => new { x.SupplierId })
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            supplierId = s?.SupplierId ?? 0;
        }
        if (supplierId <= 0)
            return BadRequest(new { message = "Supplier required." });

        var items = request.Items ?? new List<CreatePurchaseOrderItemRequest>();
        decimal totalAmount = 0;
        var poItems = new List<(int ProductId, int Quantity, decimal UnitCost)>();
        foreach (var it in items)
        {
            var name = (it.Product ?? it.ProductName ?? "").Trim();
            if (string.IsNullOrEmpty(name)) continue;
            var product = await _db.Products
                .Where(p => p.CompanyId == companyId && (p.ProductName.Trim().ToLower() == name.ToLower()))
                .Select(p => new { p.ProductId, p.CostPrice })
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            if (product == null) continue;
            var qty = it.Quantity;
            if (qty <= 0) continue;
            var unitCost = it.UnitCost > 0 ? it.UnitCost : (it.CostPrice > 0 ? it.CostPrice : product.CostPrice);
            var lineTotal = qty * unitCost;
            totalAmount += lineTotal;
            poItems.Add((product.ProductId, qty, unitCost));
        }
        if (poItems.Count == 0)
            return BadRequest(new { message = "No valid product/quantity in items." });

        var userId = request.CreatedBy > 0 ? request.CreatedBy : 1;
        var po = new PurchaseOrder
        {
            CompanyId = companyId,
            SupplierId = supplierId,
            CreatedBy = userId,
            TotalAmount = totalAmount,
            Status = "pending",
        };
        _db.PurchaseOrders.Add(po);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        foreach (var (productId, quantity, unitCost) in poItems)
        {
            _db.PurchaseOrderItems.Add(new PurchaseOrderItem
            {
                PurchaseOrderId = po.PurchaseOrderId,
                ProductId = productId,
                Quantity = quantity,
                UnitCost = unitCost,
                LineTotal = quantity * unitCost,
            });
        }

        // Create a supplier payment entry so Accounting sees this PO for financial approval.
        var dueDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(7));
        _db.SupplierPayments.Add(new SupplierPayment
        {
            CompanyId = companyId,
            SupplierId = supplierId,
            PurchaseOrderId = po.PurchaseOrderId,
            Amount = totalAmount,
            PaymentMethod = "unassigned",
            DueDate = dueDate,
            PaymentDate = null,
            Status = "Unpaid",
            CreatedAt = DateTime.UtcNow,
        });

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new { purchaseOrderId = po.PurchaseOrderId });
    }

    private int? GetCompanyId()
    {
        if (Request.Headers.TryGetValue("X-Company-Id", out var v) && int.TryParse(v.ToString(), out var cid))
            return cid;
        if (Request.Query.TryGetValue("companyId", out var qv) && int.TryParse(qv.ToString(), out var cidQ))
            return cidQ;
        return null;
    }

    [HttpPatch("{id:int}/receive")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> Receive(int id, [FromQuery] int? companyId, CancellationToken cancellationToken = default)
    {
        var cid = companyId ?? GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var po = await _db.PurchaseOrders
            .Include(po => po.PurchaseOrderItems)
            .FirstOrDefaultAsync(po => po.PurchaseOrderId == id, cancellationToken)
            .ConfigureAwait(false);
        if (po == null || po.CompanyId != cid.Value) return NotFound();

        po.Status = "received";
        foreach (var item in po.PurchaseOrderItems)
        {
            var product = await _db.Products.FindAsync(new object[] { item.ProductId }, cancellationToken).ConfigureAwait(false);
            if (product != null)
            {
                product.CurrentStock += item.Quantity;
                _db.InventoryMovements.Add(new InventoryMovement
                {
                    ProductId = product.ProductId,
                    QuantityChange = item.Quantity,
                    MovementType = "STOCK_IN",
                    ReferenceType = "PURCHASE_ORDER",
                    ReferenceId = "PO-" + id,
                    CreatedBy = po.CreatedBy,
                    CreatedAt = DateTime.UtcNow,
                });
            }
        }
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("{id:int}/cancel")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> Cancel(int id, [FromQuery] int? companyId, CancellationToken cancellationToken = default)
    {
        var cid = companyId ?? GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        var po = await _db.PurchaseOrders.FindAsync(new object[] { id }, cancellationToken).ConfigureAwait(false);
        if (po == null || po.CompanyId != cid.Value) return NotFound();
        po.Status = "cancelled";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }
}

public class CreatePurchaseOrderRequest
{
    public int CompanyId { get; set; }
    public int? SupplierId { get; set; }
    public string? SupplierName { get; set; }
    public int CreatedBy { get; set; }
    public List<CreatePurchaseOrderItemRequest>? Items { get; set; }
}

public class CreatePurchaseOrderItemRequest
{
    public string? Product { get; set; }
    public string? ProductName { get; set; }
    public int Quantity { get; set; }
    public decimal UnitCost { get; set; }
    public decimal CostPrice { get; set; }
}
