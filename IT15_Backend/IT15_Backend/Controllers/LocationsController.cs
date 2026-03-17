using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using System.Net.Http;
using System.Text.Json;

namespace IT15_Backend.Controllers;

/// <summary>
/// Proxies the Philippine Standard Geographic Code (PSGC) Cloud API
/// at https://psgc.cloud/api/v2 so the frontend gets consistent
/// endpoints with server-side caching.
/// </summary>
[AllowAnonymous]
[ApiController]
[Route("api/locations")]
public class LocationsController : ControllerBase
{
    private static readonly string PsgcBase = "https://psgc.cloud/api/v2";
    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(24);
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private readonly HttpClient _http;
    private readonly IMemoryCache _cache;

    public LocationsController(IHttpClientFactory httpFactory, IMemoryCache cache)
    {
        _http = httpFactory.CreateClient("PsgcClient");
        _cache = cache;
    }

    /// <summary>All 17 Philippine regions.</summary>
    [HttpGet("regions")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRegions()
    {
        var data = await CachedGet<List<PsgcRegion>>("psgc:regions", $"{PsgcBase}/regions");
        if (data == null) return StatusCode(502, new { message = "Unable to reach PSGC API." });

        var result = data.OrderBy(r => r.Name).Select(r => new { code = r.Code, name = r.Name });
        return Ok(result);
    }

    /// <summary>Provinces for a given region (by name or code).</summary>
    [HttpGet("provinces")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetProvinces([FromQuery] string region)
    {
        if (string.IsNullOrWhiteSpace(region))
            return BadRequest(new { message = "region query parameter is required." });

        var encoded = Uri.EscapeDataString(region.Trim());
        var data = await CachedGet<List<PsgcProvince>>(
            $"psgc:provinces:{encoded}",
            $"{PsgcBase}/regions/{encoded}/provinces");
        if (data == null) return StatusCode(502, new { message = "Unable to reach PSGC API." });

        var result = data.OrderBy(p => p.Name).Select(p => new { code = p.Code, name = p.Name });
        return Ok(result);
    }

    /// <summary>
    /// Cities/municipalities for a given province OR region (for NCR which has no provinces).
    /// Pass either ?province=Name or ?region=Name.
    /// </summary>
    [HttpGet("cities")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetCities([FromQuery] string? province, [FromQuery] string? region)
    {
        string url;
        string cacheKey;

        if (!string.IsNullOrWhiteSpace(province))
        {
            var encoded = Uri.EscapeDataString(province.Trim());
            url = $"{PsgcBase}/provinces/{encoded}/cities-municipalities";
            cacheKey = $"psgc:cities:prov:{encoded}";
        }
        else if (!string.IsNullOrWhiteSpace(region))
        {
            var encoded = Uri.EscapeDataString(region.Trim());
            url = $"{PsgcBase}/regions/{encoded}/cities-municipalities";
            cacheKey = $"psgc:cities:reg:{encoded}";
        }
        else
        {
            return BadRequest(new { message = "province or region query parameter is required." });
        }

        var data = await CachedGet<List<PsgcCity>>(cacheKey, url);
        if (data == null) return StatusCode(502, new { message = "Unable to reach PSGC API." });

        var result = data
            .OrderBy(c => c.Name)
            .Select(c => new { code = c.Code, name = c.Name, zipCode = c.ZipCode ?? "" });
        return Ok(result);
    }

    /// <summary>Barangays for a given city/municipality (by name).</summary>
    [HttpGet("barangays")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBarangays([FromQuery] string? city)
    {
        if (string.IsNullOrWhiteSpace(city))
            return Ok(Array.Empty<object>());

        var encoded = Uri.EscapeDataString(city.Trim());
        var data = await CachedGet<List<PsgcBarangay>>(
            $"psgc:barangays:{encoded}",
            $"{PsgcBase}/cities-municipalities/{encoded}/barangays");
        if (data == null) return StatusCode(502, new { message = "Unable to reach PSGC API." });

        var result = data
            .OrderBy(b => b.Name)
            .Select(b => new { name = b.Name, zipCode = b.ZipCode ?? "" });
        return Ok(result);
    }

    // â”€â”€ Helper: fetch JSON with 24-hour memory cache â”€â”€

    private async Task<T?> CachedGet<T>(string cacheKey, string url) where T : class
    {
        if (_cache.TryGetValue(cacheKey, out T? cached))
            return cached;

        try
        {
            var json = await _http.GetStringAsync(url);
            var wrapper = JsonSerializer.Deserialize<PsgcWrapper<T>>(json, JsonOpts);
            var data = wrapper?.Data;
            if (data != null)
                _cache.Set(cacheKey, data, CacheDuration);
            return data;
        }
        catch
        {
            return null;
        }
    }

    // â”€â”€ PSGC response DTOs â”€â”€

    private sealed class PsgcWrapper<T> { public T? Data { get; set; } }

    private sealed class PsgcRegion
    {
        public string Code { get; set; } = "";
        public string Name { get; set; } = "";
    }

    private sealed class PsgcProvince
    {
        public string Code { get; set; } = "";
        public string Name { get; set; } = "";
        public string Region { get; set; } = "";
    }

    private sealed class PsgcCity
    {
        public string Code { get; set; } = "";
        public string Name { get; set; } = "";
        public string Type { get; set; } = "";
        public string? ZipCode { get; set; }
        public string Region { get; set; } = "";
        public string Province { get; set; } = "";
    }

    private sealed class PsgcBarangay
    {
        public string Code { get; set; } = "";
        public string Name { get; set; } = "";
        public string? ZipCode { get; set; }
        public string? District { get; set; }
    }
}
