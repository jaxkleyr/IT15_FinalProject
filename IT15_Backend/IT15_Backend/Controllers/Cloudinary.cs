using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CloudinaryDotNet;
using CloudinaryDotNet.Actions;
using Microsoft.Extensions.Logging;

namespace IT15_Backend.Controllers
{
    [Authorize]
    [ApiController] // Tells ASP.NET this is for Data/APIs, not HTML views
    [Route("api/[controller]")]
    public class CloudinaryController : ControllerBase
    {
        private readonly Cloudinary _cloudinary;

        public CloudinaryController(IConfiguration config)
        {
            // Pulling credentials from configuration (appsettings / environment).
            // Support multiple section names to be defensive against misplacement in appsettings.json.
            var cloudName =
                config["Cloudinary:CloudName"] ??
                config["CloudinarySettings:CloudName"] ??
                config["Logging:CloudinarySettings:CloudName"];

            var apiKey =
                config["Cloudinary:ApiKey"] ??
                config["CloudinarySettings:ApiKey"] ??
                config["Logging:CloudinarySettings:ApiKey"];

            var apiSecret =
                config["Cloudinary:ApiSecret"] ??
                config["CloudinarySettings:ApiSecret"] ??
                config["Logging:CloudinarySettings:ApiSecret"];

            if (string.IsNullOrWhiteSpace(cloudName) ||
                string.IsNullOrWhiteSpace(apiKey) ||
                string.IsNullOrWhiteSpace(apiSecret))
            {
                // Create a disabled instance; UploadImage will return a clear error when used.
                _cloudinary = null!;
            }
            else
            {
                var acc = new Account(cloudName, apiKey, apiSecret);
                _cloudinary = new Cloudinary(acc);
            }
        }

        [AllowAnonymous]
        [HttpGet("test-config")]
        public IActionResult TestConfig([FromServices] IConfiguration config)
        {
            var cloudName =
                config["Cloudinary:CloudName"] ??
                config["CloudinarySettings:CloudName"] ??
                config["Logging:CloudinarySettings:CloudName"];

            var apiKey =
                config["Cloudinary:ApiKey"] ??
                config["CloudinarySettings:ApiKey"] ??
                config["Logging:CloudinarySettings:ApiKey"];

            var apiSecret =
                config["Cloudinary:ApiSecret"] ??
                config["CloudinarySettings:ApiSecret"] ??
                config["Logging:CloudinarySettings:ApiSecret"];

            return Ok(new
            {
                cloudinaryConfigured = _cloudinary != null,
                cloudNameFound = !string.IsNullOrWhiteSpace(cloudName),
                apiKeyFound = !string.IsNullOrWhiteSpace(apiKey),
                apiSecretFound = !string.IsNullOrWhiteSpace(apiSecret),
                cloudNameLength = cloudName?.Length ?? 0,
                apiKeyLength = apiKey?.Length ?? 0,
                // Don't expose actual values for security
                message = _cloudinary == null 
                    ? "Cloudinary is NOT configured. Check environment variables or appsettings.json" 
                    : "Cloudinary is configured and ready!"
            });
        }

        [AllowAnonymous]
        [HttpPost("upload")]
        public async Task<IActionResult> UploadImage(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest(new { message = "No file uploaded." });

            if (_cloudinary == null)
                return StatusCode(StatusCodes.Status500InternalServerError,
                    new
                    {
                        message = "Cloudinary is not configured on the server. Please set CloudinarySettings (or Cloudinary) CloudName, ApiKey, and ApiSecret."
                    });

            try
            {
                using var stream = file.OpenReadStream();
                var uploadParams = new ImageUploadParams
                {
                    File = new FileDescription(file.FileName, stream),
                    UseAssetFolderAsPublicIdPrefix = true,
                    Folder = "it15_uploads",
                    // Use a lower-quality, auto-formatted derivative so images stay lightweight.
                    Transformation = new Transformation()
                        .Quality("auto:eco")
                        .FetchFormat("auto")
                };

                var uploadResult = await _cloudinary.UploadAsync(uploadParams);

                if (uploadResult.Error != null)
                {
                    return StatusCode(StatusCodes.Status500InternalServerError, new
                    {
                        message = "Image upload failed.",
                    });
                }

                // Return the URL so React can display the image
                return Ok(new
                {
                    url = uploadResult.SecureUrl.ToString(),
                    publicId = uploadResult.PublicId
                });
            }
            catch (Exception ex)
            {
                // Log server-side; never return exception details to clients.
                HttpContext.RequestServices.GetRequiredService<ILogger<CloudinaryController>>()
                    .LogError(ex, "Cloudinary upload failed.");

                return StatusCode(StatusCodes.Status500InternalServerError, new
                {
                    message = "Image upload failed due to a server error.",
                });
            }
        }
    }
}