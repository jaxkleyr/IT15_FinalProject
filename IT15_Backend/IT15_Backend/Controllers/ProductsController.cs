using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly AppDbContext _db;

    public ProductsController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> GetAll(
        [FromQuery] int? companyId,
        [FromQuery] string? status,
        CancellationToken cancellationToken = default)
    {
        if (!companyId.HasValue && Request.Headers.TryGetValue("X-Company-Id", out var cidHeader) && int.TryParse(cidHeader.ToString(), out var cidFromHeader))
            companyId = cidFromHeader;

        var query = _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Brand)
            .AsQueryable();
        if (companyId.HasValue)
            query = query.Where(p => p.CompanyId == companyId.Value);
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            var s = status.Trim().ToLowerInvariant();
            query = query.Where(p => (s == "archived" || s == "inactive") ? p.Status == "inactive" : p.Status == "active");
        }

        var list = await query
            .OrderBy(p => p.ProductName)
            .Select(p => new
            {
                productId = p.ProductId,
                productName = p.ProductName,
                categoryName = p.Category.CategoryName,
                brandName = p.Brand.BrandName,
                costPrice = p.CostPrice,
                sellingPrice = p.SellingPrice,
                expiryDate = p.ExpiryDate == null ? "" : p.ExpiryDate.Value.ToString("yyyy-MM-dd"),
                currentStock = p.CurrentStock,
                minLevel = p.MinLevel,
                status = p.Status == "inactive" ? "Archived" : (p.Status == "active" ? "Active" : p.Status),
                imageUrl = p.ImageUrl,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(list);
    }

    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> Create([FromBody] CreateProductRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null)
            return BadRequest(new { message = "Request body is required." });
        int companyId = request.CompanyId;
        if (companyId <= 0 && Request.Headers.TryGetValue("X-Company-Id", out var cidHeader) && int.TryParse(cidHeader.ToString(), out var cidFromHeader))
            companyId = cidFromHeader;
        if (companyId <= 0)
            return BadRequest(new { message = "Company is required. Send X-Company-Id header or companyId in body." });
        if (string.IsNullOrWhiteSpace(request.ProductName))
            return BadRequest(new { message = "Product name is required." });

        int? categoryId = request.CategoryId;
        if (!categoryId.HasValue && !string.IsNullOrWhiteSpace(request.CategoryName))
        {
            var cat = await _db.Categories
                .Where(c => c.CompanyId == companyId && c.CategoryName.Trim().ToLower() == request.CategoryName.Trim().ToLower())
                .Select(c => new { c.CategoryId })
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            categoryId = cat?.CategoryId;
        }
        if (!categoryId.HasValue)
        {
            var firstCat = await _db.Categories.Where(c => c.CompanyId == companyId).Select(c => new { c.CategoryId }).FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
            categoryId = firstCat?.CategoryId;
        }
        int? brandId = request.BrandId;
        if (!brandId.HasValue && !string.IsNullOrWhiteSpace(request.BrandName))
        {
            var br = await _db.Brands
                .Where(b => b.CompanyId == companyId && b.BrandName.Trim().ToLower() == request.BrandName.Trim().ToLower())
                .Select(b => new { b.BrandId })
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            brandId = br?.BrandId;
        }
        if (!brandId.HasValue)
        {
            var firstBr = await _db.Brands.Where(b => b.CompanyId == companyId).Select(b => new { b.BrandId }).FirstOrDefaultAsync(cancellationToken).ConfigureAwait(false);
            brandId = firstBr?.BrandId;
        }
        if (!categoryId.HasValue || !brandId.HasValue)
            return BadRequest(new { message = "Category and brand are required. Create them in Admin first if needed." });

        DateOnly? expiryDate = null;
        if (!string.IsNullOrWhiteSpace(request.ExpiryDate) && DateOnly.TryParse(request.ExpiryDate, out var ed))
            expiryDate = ed;

        var product = new Product
        {
            CompanyId = companyId,
            CategoryId = categoryId.Value,
            BrandId = brandId.Value,
            ProductName = request.ProductName.Trim(),
            CostPrice = request.CostPrice,
            SellingPrice = request.SellingPrice,
            ExpiryDate = expiryDate,
            CurrentStock = 0,
            MinLevel = 0,
            Status = (request.Status ?? "active").Trim().ToLowerInvariant() == "archived" ? "inactive" : "active",
            ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl) ? null : request.ImageUrl.Trim(),
        };
        _db.Products.Add(product);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return StatusCode(StatusCodes.Status201Created, new { productId = product.ProductId });
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult> Update(int id, [FromBody] UpdateProductRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null)
            return BadRequest(new { message = "Request body is required." });
        var product = await _db.Products.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (product == null)
            return NotFound();

        int? categoryId = request.CategoryId;
        if (!categoryId.HasValue && !string.IsNullOrWhiteSpace(request.CategoryName))
        {
            var cat = await _db.Categories
                .Where(c => c.CompanyId == product.CompanyId && c.CategoryName.Trim().ToLower() == request.CategoryName.Trim().ToLower())
                .Select(c => new { c.CategoryId })
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            categoryId = cat?.CategoryId;
        }
        int? brandId = request.BrandId;
        if (!brandId.HasValue && !string.IsNullOrWhiteSpace(request.BrandName))
        {
            var br = await _db.Brands
                .Where(b => b.CompanyId == product.CompanyId && b.BrandName.Trim().ToLower() == request.BrandName.Trim().ToLower())
                .Select(b => new { b.BrandId })
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);
            brandId = br?.BrandId;
        }

        product.ProductName = request.ProductName.Trim();
        if (categoryId.HasValue && categoryId.Value > 0) product.CategoryId = categoryId.Value;
        if (brandId.HasValue && brandId.Value > 0) product.BrandId = brandId.Value;
        product.CostPrice = request.CostPrice;
        product.SellingPrice = request.SellingPrice;
        if (!string.IsNullOrWhiteSpace(request.ExpiryDate) && DateOnly.TryParse(request.ExpiryDate, out var ed))
            product.ExpiryDate = ed;
        else
            product.ExpiryDate = null;
        var st = (request.Status ?? "active").Trim().ToLowerInvariant();
        product.Status = st == "archived" || st == "inactive" ? "inactive" : "active";
        if (request.ImageUrl != null)
            product.ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl) ? null : request.ImageUrl.Trim();

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }

    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> SetStatus(int id, [FromBody] SetProductStatusRequest request, CancellationToken cancellationToken = default)
    {
        var product = await _db.Products.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (product == null)
            return NotFound();
        var s = (request?.Status ?? "").Trim().ToLowerInvariant();
        product.Status = (s == "archived" || s == "inactive") ? "inactive" : "active";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { ok = true });
    }
}

public class SetProductStatusRequest
{
    public string Status { get; set; } = "";
}
