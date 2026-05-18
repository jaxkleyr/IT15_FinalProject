using IT15_Backend.Data;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace IT15_Backend.Controllers;

/// <summary>
/// Generic JSON blob store for accounting module data per company.
/// Keys: "coa" (Chart of Accounts), "assets" (Fixed Assets),
///       "journal" (Journal Entries), "bankrecon" (Bank Reconciliation).
/// </summary>
[ApiController]
[Route("api/accounting-data")]
[Authorize(Policy = "StoreOrSuperAdmin")]
public class AccountingDataController : ControllerBase
{
    private readonly AppDbContext _db;

    public AccountingDataController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Retrieve the stored JSON blob for a company + key combination.
    /// Returns { data: null } when no record exists yet.
    /// </summary>
    [HttpGet("{companyId:int}/{key}")]
    public async Task<ActionResult> Get(int companyId, string key, CancellationToken cancellationToken = default)
    {
        if (companyId <= 0 || string.IsNullOrWhiteSpace(key))
            return BadRequest(new { message = "Invalid companyId or key." });

        var record = await _db.AccountingRecords
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.CompanyId == companyId && r.RecordKey == key, cancellationToken)
            .ConfigureAwait(false);

        return Ok(new { data = record?.Data });
    }

    /// <summary>
    /// Upsert the JSON blob for a company + key combination.
    /// </summary>
    [HttpPut("{companyId:int}/{key}")]
    public async Task<ActionResult> Put(int companyId, string key,
        [FromBody] AccountingDataPutRequest request,
        CancellationToken cancellationToken = default)
    {
        if (companyId <= 0 || string.IsNullOrWhiteSpace(key))
            return BadRequest(new { message = "Invalid companyId or key." });
        if (request == null || request.Data == null)
            return BadRequest(new { message = "Request body with 'data' field is required." });

        var record = await _db.AccountingRecords
            .FirstOrDefaultAsync(r => r.CompanyId == companyId && r.RecordKey == key, cancellationToken)
            .ConfigureAwait(false);

        if (record == null)
        {
            _db.AccountingRecords.Add(new AccountingRecord
            {
                CompanyId = companyId,
                RecordKey = key.Trim().ToLowerInvariant(),
                Data = request.Data,
                UpdatedAt = DateTime.UtcNow,
            });
        }
        else
        {
            record.Data = request.Data;
            record.UpdatedAt = DateTime.UtcNow;
        }

        try
        {
            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        }
        catch (DbUpdateException dbEx)
        {
            // Do not expose DB internals to clients. Log server-side and return a safe message.
            HttpContext.RequestServices.GetRequiredService<ILogger<AccountingDataController>>()
                .LogWarning(dbEx, "Could not save accounting data. CompanyId={CompanyId} Key={Key}", companyId, key);
            return StatusCode(StatusCodes.Status400BadRequest, new { message = "Could not save accounting data." });
        }

        return Ok();
    }
}

public class AccountingDataPutRequest
{
    public string? Data { get; set; }
}
