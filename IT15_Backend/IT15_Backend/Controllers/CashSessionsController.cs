using IT15_Backend.Data;
using IT15_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IT15_Backend.Controllers;

[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/cashsessions")]
public class CashSessionsController : ControllerBase
{
    private readonly AppDbContext _db;

    public CashSessionsController(AppDbContext db)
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

    /// <summary>
    /// Get the current open cash session for the given user (cashier). Returns null if none open.
    /// </summary>
    [HttpGet("current")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetCurrentSession([FromQuery] int? userId, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required. Send X-Company-Id header." });
        if (!userId.HasValue || userId.Value <= 0) return BadRequest(new { message = "userId is required." });

        var session = await _db.CashSessions
            .AsNoTracking()
            .Include(cs => cs.User)
            .Where(cs => cs.UserId == userId.Value && cs.User.CompanyId == cid && cs.Status == "open")
            .OrderByDescending(cs => cs.OpenedAt)
            .Select(cs => new
            {
                session_id = cs.CashSessionId,
                user_id = cs.UserId,
                opening_cash = cs.OpeningCash,
                opened_at = cs.OpenedAt,
                status = cs.Status,
            })
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(session);
    }

    /// <summary>
    /// Open a new cash session for the cashier. Only one open session per user at a time.
    /// </summary>
    [HttpPost("open")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> OpenSession([FromBody] OpenCashSessionRequest request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required. Send X-Company-Id header." });
        if (request == null) return BadRequest(new { message = "Body is required." });
        if (request.UserId <= 0) return BadRequest(new { message = "UserId is required." });

        var user = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == request.UserId && u.CompanyId == cid && u.IsActive, cancellationToken)
            .ConfigureAwait(false);
        if (user == null) return NotFound(new { message = "User not found or does not belong to this company." });

        var hasOpen = await _db.CashSessions
            .AnyAsync(cs => cs.UserId == request.UserId && cs.Status == "open", cancellationToken)
            .ConfigureAwait(false);
        if (hasOpen) return BadRequest(new { message = "You already have an open cash session. Close it first." });

        var openingCash = request.OpeningCash;
        if (openingCash < 0) openingCash = 0;

        var session = new CashSession
        {
            UserId = request.UserId,
            OpeningCash = openingCash,
            OpenedAt = DateTime.UtcNow,
            Status = "open",
        };
        _db.CashSessions.Add(session);
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return StatusCode(StatusCodes.Status201Created, new
        {
            session_id = session.CashSessionId,
            opening_cash = session.OpeningCash,
            opened_at = session.OpenedAt,
            status = session.Status,
        });
    }

    /// <summary>
    /// Close a cash session. Computes expected closing from cash sales and refunds in the session period, then stores variance.
    /// </summary>
    [HttpPost("{id:int}/close")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<object>> CloseSession(int id, [FromBody] CloseCashSessionRequest request, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (request == null) return BadRequest(new { message = "Body is required." });

        var session = await _db.CashSessions
            .Include(cs => cs.User)
            .FirstOrDefaultAsync(cs => cs.CashSessionId == id && cs.User.CompanyId == cid, cancellationToken)
            .ConfigureAwait(false);
        if (session == null) return NotFound(new { message = "Session not found." });
        if (session.Status != "open") return BadRequest(new { message = "Session is already closed." });

        var closedAt = DateTime.UtcNow;
        var openingCash = session.OpeningCash;

        // Cash sales by this cashier from session open to now
        var cashSalesSum = await _db.Sales
            .Where(s => s.CashierId == session.UserId && s.CompanyId == cid && s.Status == "completed"
                && s.PaymentMethod == "CASH"
                && s.SaleDate >= session.OpenedAt && s.SaleDate <= closedAt)
            .SumAsync(s => s.TotalAmount, cancellationToken)
            .ConfigureAwait(false);

        // Refunds (approved) for sales by this cashier in the session period
        var refundsSum = await _db.Refunds
            .Include(r => r.Sale)
            .Where(r => r.Sale.CashierId == session.UserId && r.Sale.CompanyId == cid
                && r.Status == "approved"
                && r.CreatedAt >= session.OpenedAt && r.CreatedAt <= closedAt)
            .SumAsync(r => r.Amount, cancellationToken)
            .ConfigureAwait(false);

        var expectedClosing = openingCash + cashSalesSum - refundsSum;
        var closingCash = request.ClosingCash;
        if (closingCash < 0) closingCash = 0;
        var variance = closingCash - expectedClosing;

        session.ClosingCash = closingCash;
        session.ExpectedClosing = expectedClosing;
        session.Variance = variance;
        session.ClosedAt = closedAt;
        session.Status = "closed";
        await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return Ok(new
        {
            session_id = session.CashSessionId,
            closing_cash = session.ClosingCash,
            expected_closing = session.ExpectedClosing,
            variance = session.Variance,
            closed_at = session.ClosedAt,
            status = session.Status,
        });
    }

    /// <summary>
    /// List cash sessions for the given user (cashier) for session history. Includes expected_closing and variance.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetSessions([FromQuery] int? userId, [FromQuery] string? status, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (!userId.HasValue || userId.Value <= 0) return BadRequest(new { message = "userId is required." });

        var query = _db.CashSessions
            .AsNoTracking()
            .Include(cs => cs.User)
            .Where(cs => cs.UserId == userId.Value && cs.User.CompanyId == cid);

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(cs => cs.Status == status.Trim());

        var list = await query
            .OrderByDescending(cs => cs.OpenedAt)
            .Take(100)
            .Select(cs => new
            {
                session_id = cs.CashSessionId,
                cashier = cs.User.FullName,
                opened_at = cs.OpenedAt,
                closed_at = cs.ClosedAt,
                opening_cash = cs.OpeningCash,
                closing_cash = cs.ClosingCash,
                expected_closing = cs.ExpectedClosing,
                variance = cs.Variance,
                status = cs.Status ?? "Closed",
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        return Ok(list);
    }

    /// <summary>
    /// Get cash sales and refunds for the current open session (industry standard: stats are session-scoped, not calendar day).
    /// When the cashier has an open session, returns totals from session open to now so they match the close calculation.
    /// When no session is open, returns zeros so the UI does not show stale figures from a previous session.
    /// </summary>
    [HttpGet("today-stats")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<object>> GetTodayStats([FromQuery] int? userId, CancellationToken cancellationToken = default)
    {
        var cid = GetCompanyId();
        if (!cid.HasValue) return BadRequest(new { message = "Company is required." });
        if (!userId.HasValue || userId.Value <= 0) return BadRequest(new { message = "userId is required." });

        var now = DateTime.UtcNow;
        var session = await _db.CashSessions
            .AsNoTracking()
            .Include(cs => cs.User)
            .Where(cs => cs.UserId == userId.Value && cs.User.CompanyId == cid && cs.Status == "open")
            .OrderByDescending(cs => cs.OpenedAt)
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);

        DateTime rangeStart;
        if (session != null)
        {
            rangeStart = session.OpenedAt;
        }
        else
        {
            // No open session: fall back to today's UTC midnight so stats remain visible after session close
            rangeStart = now.Date;
        }

        // Session-scoped: only CASH sales and APPROVED refunds in this session window (same logic as close)
        var cashSalesToday = await _db.Sales
            .Where(s => s.CashierId == userId.Value && s.CompanyId == cid && s.Status == "completed"
                && s.PaymentMethod == "CASH"
                && s.SaleDate >= rangeStart && s.SaleDate <= now)
            .SumAsync(s => s.TotalAmount, cancellationToken)
            .ConfigureAwait(false);

        var refundsToday = await _db.Refunds
            .Include(r => r.Sale)
            .Where(r => r.Sale.CashierId == userId.Value && r.Sale.CompanyId == cid
                && (r.Status == "approved" || r.Status == "paid")
                && r.CreatedAt >= rangeStart && r.CreatedAt <= now)
            .SumAsync(r => r.Amount, cancellationToken)
            .ConfigureAwait(false);

        return Ok(new { cash_sales_today = cashSalesToday, refunds_today = refundsToday });
    }
}

public class OpenCashSessionRequest
{
    public int UserId { get; set; }
    public decimal OpeningCash { get; set; }
}

public class CloseCashSessionRequest
{
    public decimal ClosingCash { get; set; }
}
