using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[ApiController]
[Route("api/brands")]
public class BrandsController : ControllerBase
{
    private readonly AppDbContext _db;

    public BrandsController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    [ProducesResponseType(typeof(List<BrandListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<BrandListItemDto>>> GetAll(
        [FromQuery] int? companyId,
        [FromQuery] string? status,
        CancellationToken cancellationToken = default)
    {
        var query = _db.Brands.AsNoTracking();
        if (companyId.HasValue)
            query = query.Where(b => b.CompanyId == companyId.Value);
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(b => b.Status == status.Trim());

        var list = await query
            .OrderBy(b => b.BrandName)
            .Select(b => new BrandListItemDto
            {
                BrandId = b.BrandId,
                BrandName = b.BrandName,
                CategoryName = null,
                SupplierName = null,
                ProductCount = b.Products.Count,
                Status = b.Status,
                CreatedAt = null,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        return Ok(list);
    }

    [HttpPost]
    [ProducesResponseType(typeof(BrandListItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<BrandListItemDto>> Create([FromBody] CreateBrandRequest request, CancellationToken cancellationToken = default)
    {
        if (request.CompanyId <= 0)
            return BadRequest(new { message = "Company is required. Please ensure you are logged in with a company context." });
        if (string.IsNullOrWhiteSpace(request.BrandName))
            return BadRequest(new { message = "Brand name is required." });

        var brand = new Brand
        {
            CompanyId = request.CompanyId,
            BrandName = request.BrandName.Trim(),
            Status = (request.Status ?? "active").Trim().ToLowerInvariant(),
        };
        _db.Brands.Add(brand);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new BrandListItemDto
        {
            BrandId = brand.BrandId,
            BrandName = brand.BrandName,
            CategoryName = null,
            SupplierName = null,
            ProductCount = 0,
            Status = brand.Status,
            CreatedAt = null,
        });
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(BrandListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<BrandListItemDto>> Update(int id, [FromBody] UpdateBrandRequest request, CancellationToken cancellationToken = default)
    {
        var brand = await _db.Brands.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (brand == null)
            return NotFound();

        if (request.BrandName != null)
            brand.BrandName = request.BrandName.Trim();
        if (request.Status != null)
            brand.Status = request.Status.Trim().ToLowerInvariant();

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return Ok(new BrandListItemDto
        {
            BrandId = brand.BrandId,
            BrandName = brand.BrandName,
            CategoryName = null,
            SupplierName = null,
            ProductCount = await _db.Products.CountAsync(p => p.BrandId == id, cancellationToken).ConfigureAwait(false),
            Status = brand.Status,
            CreatedAt = null,
        });
    }

    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> SetStatus(int id, [FromBody] SetStatusRequest body, CancellationToken cancellationToken = default)
    {
        var brand = await _db.Brands.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (brand == null)
            return NotFound();

        brand.Status = (body.Status ?? "active").Trim().ToLowerInvariant();
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { status = brand.Status });
    }
}
