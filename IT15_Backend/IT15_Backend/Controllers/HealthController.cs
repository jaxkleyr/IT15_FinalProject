using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using IT15_Backend.Data;

namespace IT15_Backend.Controllers;

/// <summary>
/// Simple connectivity check so the frontend can verify it is talking to the backend.
/// </summary>
[AllowAnonymous]
[ApiController]
[Route("api")]
public class HealthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ILogger<HealthController> _logger;

    public HealthController(AppDbContext db, ILogger<HealthController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpGet("health")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> Get()
    {
        try
        {
            var canConnect = await _db.Database.CanConnectAsync();
            if (!canConnect)
            {
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new
                {
                    connected = true,
                    api = "posera",
                    databaseConnected = false,
                    message = "API is running but database is not reachable."
                });
            }

            return Ok(new
            {
                connected = true,
                api = "posera",
                databaseConnected = true
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Database health check failed.");
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new
            {
                connected = true,
                api = "posera",
                databaseConnected = false,
                message = "API is running but database login/connection failed."
            });
        }
    }
}
