using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace IT15_Backend.Controllers;

/// <summary>
/// Simple connectivity check so the frontend can verify it is talking to the backend.
/// </summary>
[AllowAnonymous]
[ApiController]
[Route("api")]
public class HealthController : ControllerBase
{
    [HttpGet("health")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public IActionResult Get()
    {
        return Ok(new { connected = true, api = "posera" });
    }
}
