using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/categories")]
public class CategoriesController(AppDbContext _db) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<CategoryListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<CategoryListItemDto>>> GetAll(
        [FromQuery] int? companyId,
        [FromQuery] string? status,
        CancellationToken cancellationToken = default)
    {
        var query = _db.Categories.AsNoTracking();
        if (companyId.HasValue)
            query = query.Where(c => c.CompanyId == companyId.Value);
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(c => c.Status == status.Trim());

        var list = await query
            .Select(c => new CategoryListItemDto
            {
                CategoryId = c.CategoryId,
                CategoryName = c.CategoryName,
                Description = c.Description,
                Status = c.Status,
                ProductCount = c.Products.Count,
                CreatedAt = c.CreatedAt,
            })
            .OrderBy(c => c.CategoryName)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        return Ok(list);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(CategoryListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CategoryListItemDto>> GetById(int id, CancellationToken cancellationToken = default)
    {
        var c = await _db.Categories
            .AsNoTracking()
            .Where(x => x.CategoryId == id)
            .Select(x => new CategoryListItemDto
            {
                CategoryId = x.CategoryId,
                CategoryName = x.CategoryName,
                Description = x.Description,
                Status = x.Status,
                ProductCount = x.Products.Count,
                CreatedAt = x.CreatedAt,
            })
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);
        if (c == null)
            return NotFound();
        return Ok(c);
    }

    [HttpPost]
    [ProducesResponseType(typeof(CategoryListItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<CategoryListItemDto>> Create([FromBody] CreateCategoryRequest request, CancellationToken cancellationToken = default)
    {
        if (request.CompanyId <= 0)
            return BadRequest(new { message = "Company is required. Please ensure you are logged in with a company context." });
        if (string.IsNullOrWhiteSpace(request.CategoryName))
            return BadRequest(new { message = "Category name is required." });

        var trimmedName = request.CategoryName.Trim();
        var normalizedStatus = (request.Status ?? "active").Trim().ToLowerInvariant();

        var exists = await _db.Categories
            .AsNoTracking()
            .AnyAsync(c => c.CompanyId == request.CompanyId && c.CategoryName == trimmedName, cancellationToken)
            .ConfigureAwait(false);
        if (exists)
        {
            return BadRequest(new { message = "A category with this name already exists for your company." });
        }

        var category = new Category
        {
            CompanyId = request.CompanyId,
            CategoryName = trimmedName,
            Description = request.Description?.Trim(),
            Status = normalizedStatus,
        };

        _db.Categories.Add(category);
        try
        {
            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        }
        catch (DbUpdateException)
        {
            return StatusCode(StatusCodes.Status500InternalServerError,
                new { message = "An error occurred while creating the category. Please try again later." });
        }

        return StatusCode(StatusCodes.Status201Created, new CategoryListItemDto
        {
            CategoryId = category.CategoryId,
            CategoryName = category.CategoryName,
            Description = request.Description,
            Status = category.Status,
            ProductCount = 0,
            CreatedAt = category.CreatedAt,
        });
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(CategoryListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CategoryListItemDto>> Update(int id, [FromBody] UpdateCategoryRequest request, CancellationToken cancellationToken = default)
    {
        var category = await _db.Categories.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (category == null)
            return NotFound();

        if (request.CategoryName != null)
            category.CategoryName = request.CategoryName.Trim();
        if (request.Description != null)
            category.Description = request.Description.Trim();
        if (request.Status != null)
            category.Status = request.Status.Trim().ToLowerInvariant();

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        var productCount = await _db.Products.CountAsync(p => p.CategoryId == id, cancellationToken).ConfigureAwait(false);
        return Ok(new CategoryListItemDto
        {
            CategoryId = category.CategoryId,
            CategoryName = category.CategoryName,
            Description = category.Description,
            Status = category.Status,
            ProductCount = productCount,
            CreatedAt = category.CreatedAt,
        });
    }

    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> SetStatus(int id, [FromBody] SetStatusRequest body, CancellationToken cancellationToken = default)
    {
        var category = await _db.Categories.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (category == null)
            return NotFound();

        category.Status = (body.Status ?? "active").Trim().ToLowerInvariant();
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { status = category.Status });
    }
}

public class SetStatusRequest
{
    public string? Status { get; set; }
}
