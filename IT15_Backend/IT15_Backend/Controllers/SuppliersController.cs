using System;
using IT15_Backend.Data;
using IT15_Backend.DTOs;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[ApiController]
[Route("api/suppliers")]
public class SuppliersController : ControllerBase
{
    private const string ContactDelimiter = "||";
    private const int ContactInfoMaxLen = 80;

    private readonly AppDbContext _db;

    public SuppliersController(AppDbContext db)
    {
        _db = db;
    }

    private static void ParseContactInfo(string? contactInfo, out string? contactPerson, out string? email, out string? phone)
    {
        contactPerson = null;
        email = null;
        phone = null;
        if (string.IsNullOrEmpty(contactInfo))
            return;
        var parts = contactInfo.Split(new[] { ContactDelimiter }, StringSplitOptions.None);
        if (parts.Length > 0) contactPerson = string.IsNullOrWhiteSpace(parts[0]) ? null : parts[0].Trim();
        if (parts.Length > 1) email = string.IsNullOrWhiteSpace(parts[1]) ? null : parts[1].Trim();
        if (parts.Length > 2) phone = string.IsNullOrWhiteSpace(parts[2]) ? null : parts[2].Trim();
    }

    private static (string? cp, string? em, string? ph) ParseContactInfoTuple(string? contactInfo)
    {
        ParseContactInfo(contactInfo, out var cp, out var em, out var ph);
        return (cp, em, ph);
    }

    private static string BuildContactInfo(string? contactPerson, string? email, string? phone)
    {
        var s = $"{contactPerson ?? ""}{ContactDelimiter}{email ?? ""}{ContactDelimiter}{phone ?? ""}";
        return s.Length > ContactInfoMaxLen ? s.Substring(0, ContactInfoMaxLen) : s;
    }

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
        var dtos = list.Select(s =>
        {
            ParseContactInfo(s.ContactInfo, out var cp, out var em, out var ph);
            return new SupplierListItemDto
            {
                SupplierId = s.SupplierId,
                SupplierName = s.SupplierName,
                ContactPerson = cp,
                Email = em,
                Phone = ph,
                Address = s.Address,
                Status = s.Status,
                CreatedAt = null,
            };
        }).ToList();
        return Ok(dtos);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(SupplierListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SupplierListItemDto>> GetById(int id, CancellationToken cancellationToken = default)
    {
        var s = await _db.Suppliers.FindAsync([id], cancellationToken).ConfigureAwait(false);
        if (s == null)
            return NotFound();
        ParseContactInfo(s.ContactInfo, out var cp, out var em, out var ph);
        return Ok(new SupplierListItemDto
        {
            SupplierId = s.SupplierId,
            SupplierName = s.SupplierName,
            ContactPerson = cp,
            Email = em,
            Phone = ph,
            Address = s.Address,
            Status = s.Status,
            CreatedAt = null,
        });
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
            ContactInfo = BuildContactInfo(request.ContactPerson, request.Email, request.Phone),
            Address = (request.Address ?? "").Trim(),
            Status = (request.Status ?? "active").Trim().ToLowerInvariant(),
        };
        _db.Suppliers.Add(supplier);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new SupplierListItemDto
        {
            SupplierId = supplier.SupplierId,
            SupplierName = supplier.SupplierName,
            ContactPerson = request.ContactPerson,
            Email = request.Email,
            Phone = request.Phone,
            Address = supplier.Address,
            Status = supplier.Status,
            CreatedAt = null,
        });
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
        if (request.ContactPerson != null || request.Email != null || request.Phone != null)
        {
            var (curCp, curEm, curPh) = ParseContactInfoTuple(supplier.ContactInfo);
            supplier.ContactInfo = BuildContactInfo(
                request.ContactPerson ?? curCp,
                request.Email ?? curEm,
                request.Phone ?? curPh);
        }
        if (request.Address != null)
            supplier.Address = request.Address.Trim();
        if (request.Status != null)
            supplier.Status = request.Status.Trim().ToLowerInvariant();

        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        var (cpo, emo, pho) = ParseContactInfoTuple(supplier.ContactInfo);
        return Ok(new SupplierListItemDto
        {
            SupplierId = supplier.SupplierId,
            SupplierName = supplier.SupplierName,
            ContactPerson = request.ContactPerson ?? cpo,
            Email = request.Email ?? emo,
            Phone = request.Phone ?? pho,
            Address = supplier.Address,
            Status = supplier.Status,
            CreatedAt = null,
        });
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
