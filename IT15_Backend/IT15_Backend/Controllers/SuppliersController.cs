using System;
using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/suppliers")]
public class SuppliersController : ControllerBase
{
    private readonly AppDbContext _db;

    public SuppliersController(AppDbContext db)
    {
        _db = db;
    }

    private static SupplierListItemDto ToDto(Supplier s) => new()
    {
        SupplierId = s.SupplierId,
        SupplierName = s.SupplierName,
        ContactPerson = s.ContactPerson,
        Email = s.Email,
        ContactNumber = s.ContactNumber,
        Address = s.Address,
        Status = s.Status,
        CreatedAt = s.CreatedAt,
    };

    [HttpGet]
    [ProducesResponseType(typeof(List<SupplierListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<SupplierListItemDto>>> GetAll(
        [FromQuery] int? companyId,
        [FromQuery] string? status,
        CancellationToken cancellationToken = default)
    {
        var query = _db.Suppliers.AsNoTracking();
        if (companyId.HasValue)
            query = query.Where(s => s.CompanyId == companyId.Value);
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(s => s.Status == status.Trim());

        var list = await query.OrderBy(s => s.SupplierName).ToListAsync(cancellationToken).ConfigureAwait(false);
        return Ok(list.Select(ToDto).ToList());
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(SupplierListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SupplierListItemDto>> GetById(int id, CancellationToken cancellationToken = default)
    {
        var s = await _db.Suppliers.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (s == null)
            return NotFound();
        return Ok(ToDto(s));
    }

    [HttpPost]
    [ProducesResponseType(typeof(SupplierListItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<SupplierListItemDto>> Create([FromBody] CreateSupplierRequest request, CancellationToken cancellationToken = default)
    {
        if (request.CompanyId <= 0)
            return BadRequest(new { message = "Company is required. Please ensure you are logged in with a company context." });
        if (string.IsNullOrWhiteSpace(request.SupplierName))
            return BadRequest(new { message = "Supplier name is required." });

        var supplier = new Supplier
        {
            CompanyId = request.CompanyId,
            SupplierName = request.SupplierName.Trim(),
            ContactPerson = request.ContactPerson?.Trim(),
            Email = request.Email?.Trim(),
            ContactNumber = request.ContactNumber?.Trim(),
            Address = string.IsNullOrWhiteSpace(request.Address) ? "N/A" : request.Address.Trim(),
            Status = (request.Status ?? "active").Trim().ToLowerInvariant(),
        };
        
        try
        {
            _db.Suppliers.Add(supplier);
            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
            return StatusCode(StatusCodes.Status201Created, ToDto(supplier));
        }
        catch (Microsoft.EntityFrameworkCore.DbUpdateException ex)
        {
            return StatusCode(500, new { message = "Database error: " + (ex.InnerException?.Message ?? ex.Message) });
        }
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(SupplierListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SupplierListItemDto>> Update(int id, [FromBody] UpdateSupplierRequest request, CancellationToken cancellationToken = default)
    {
        var supplier = await _db.Suppliers.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (supplier == null)
            return NotFound();

        if (request.SupplierName != null)
            supplier.SupplierName = request.SupplierName.Trim();
        if (request.ContactPerson != null)
            supplier.ContactPerson = request.ContactPerson.Trim();
        if (request.Email != null)
            supplier.Email = request.Email.Trim();
        if (request.ContactNumber != null)
            supplier.ContactNumber = request.ContactNumber.Trim();
        if (request.Address != null)
            supplier.Address = request.Address.Trim();
        if (request.Status != null)
            supplier.Status = request.Status.Trim().ToLowerInvariant();

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(ToDto(supplier));
    }

    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult> SetStatus(int id, [FromBody] SetStatusRequest body, CancellationToken cancellationToken = default)
    {
        var supplier = await _db.Suppliers.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (supplier == null)
            return NotFound();

        supplier.Status = (body.Status ?? "active").Trim().ToLowerInvariant();
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        return Ok(new { status = supplier.Status });
    }
}
