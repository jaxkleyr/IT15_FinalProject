using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using IT15_Backend.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace IT15_Backend.Controllers;

/// <summary>
/// Sandbox integration with PayMongo for POS e-wallet payments (GCash, PayMaya)
/// and for Subscription & Billing (same flow as cashier).
/// Follows the sequence:
/// 1) Create Payment Intent
/// 2) Create Payment Method (gcash / paymaya)
/// 3) Attach and return redirect URL for the UI.
/// </summary>
[Authorize(Policy = "StoreOrSuperAdmin")]
[ApiController]
[Route("api/paymongo")]
public class PayMongoController(AppDbContext _db, IConfiguration _config, ILogger<PayMongoController> _logger) : ControllerBase
{
    private const string DefaultPayMongoBaseUrl = "https://api.paymongo.com/v1";

    private static readonly HttpClient Http = new();

    private string GetPayMongoBaseUrl()
    {
        var configured = (_config["PayMongo:BaseUrl"] ?? string.Empty).Trim().TrimEnd('/');
        return string.IsNullOrWhiteSpace(configured) ? DefaultPayMongoBaseUrl : configured;
    }

    private string GetFrontendBaseUrl()
    {
        return (_config["PayMongo:FrontendBaseUrl"] ?? string.Empty).Trim().TrimEnd('/');
    }

    private string GetAuthHeader()
    {
        var secretKey = (_config["PayMongo:SecretKey"] ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(secretKey))
            throw new InvalidOperationException("PayMongo:SecretKey is not configured.");

        var raw = $"{secretKey}:";
        return Convert.ToBase64String(Encoding.ASCII.GetBytes(raw));
    }

    public class PosCheckoutRequest
    {
        public decimal Amount { get; set; }    // in PHP
        public string Method { get; set; } = "gcash"; // "gcash" or "paymaya"
        public string? Description { get; set; }
        // Optional: customer GCash mobile number captured from POS UI
        public string? Phone { get; set; }
    }

    public class PosCheckoutResponse
    {
        public string PaymentIntentId { get; set; } = string.Empty;
        public string? RedirectUrl { get; set; }
    }

    /// <summary>Request for subscription checkout (same PayMongo flow as POS).</summary>
    public class SubscriptionCheckoutRequest
    {
        public int PlanId { get; set; }
        public int? CompanyId { get; set; }
        public string Method { get; set; } = "gcash";
        public string? Phone { get; set; }
    }

    /// <summary>Response for subscription checkout.</summary>
    public class SubscriptionCheckoutResponse
    {
        public string PaymentIntentId { get; set; } = string.Empty;
        public string? RedirectUrl { get; set; }
        public int PlanId { get; set; }
        public decimal Amount { get; set; }
    }

    /// <summary>
    /// Step 2 + 3 combined for POS:
    /// - Creates a payment_intent with PayMongo
    /// - Creates a payment_method (GCash or PayMaya)
    /// - Attaches it and returns the redirect URL for the cashier UI to open.
    /// </summary>
    [HttpPost("pos-checkout")]
    public async Task<ActionResult<PosCheckoutResponse>> StartPosCheckout([FromBody] PosCheckoutRequest request, CancellationToken cancellationToken = default)
    {
        try
        {
            if (request == null || request.Amount <= 0)
                return BadRequest(new { message = "Amount must be greater than zero." });

            var method = (request.Method ?? "gcash").Trim().ToLowerInvariant();
            if (method != "gcash" && method != "paymaya")
                return BadRequest(new { message = "Invalid method. Use 'gcash' or 'paymaya'." });

            var amountInCentavos = (int)Math.Round(request.Amount * 100m, MidpointRounding.AwayFromZero);

            var authHeader = GetAuthHeader();
            var payMongoBaseUrl = GetPayMongoBaseUrl();
            var frontendBaseUrl = GetFrontendBaseUrl();
            if (string.IsNullOrWhiteSpace(frontendBaseUrl))
                return StatusCode(500, new { message = "PayMongo:FrontendBaseUrl is not configured." });

        // 1) Create Payment Intent
        var intentPayload = new
        {
            data = new
            {
                attributes = new
                {
                    amount = amountInCentavos,
                    payment_method_allowed = new[] { "gcash", "paymaya" },
                    currency = "PHP",
                    description = string.IsNullOrWhiteSpace(request.Description) ? "POS transaction" : request.Description,
                }
            }
        };

        var intentJson = JsonSerializer.Serialize(intentPayload);
        using var intentMessage = new HttpRequestMessage(HttpMethod.Post, $"{payMongoBaseUrl}/payment_intents");
        intentMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        intentMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        intentMessage.Content = new StringContent(intentJson, Encoding.UTF8, "application/json");

        using var intentResponse = await Http.SendAsync(intentMessage, cancellationToken).ConfigureAwait(false);
        var intentBody = await intentResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!intentResponse.IsSuccessStatusCode)
        {
            _logger.LogError("[PayMongo] payment_intents failed: Status={Status}, Body={Body}", intentResponse.StatusCode, intentBody);
            return StatusCode((int)intentResponse.StatusCode, new { message = "PayMongo payment_intents error" });
        }

        using var intentDoc = JsonDocument.Parse(intentBody);
        var intentRoot = intentDoc.RootElement;
        var intentData = intentRoot.GetProperty("data");
        var paymentIntentId = intentData.GetProperty("id").GetString() ?? string.Empty;

        // 2) Create Payment Method for selected e-wallet
        var pmPayload = new
        {
            data = new
            {
                attributes = new
                {
                    type = method,
                    billing = new
                    {
                        name = "Test POS Customer",
                        email = "test@example.com",
                        phone = string.IsNullOrWhiteSpace(request.Phone) ? "09000000000" : request.Phone,
                    }
                }
            }
        };

        var pmJson = JsonSerializer.Serialize(pmPayload);
        using var pmMessage = new HttpRequestMessage(HttpMethod.Post, $"{payMongoBaseUrl}/payment_methods");
        pmMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        pmMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        pmMessage.Content = new StringContent(pmJson, Encoding.UTF8, "application/json");

        using var pmResponse = await Http.SendAsync(pmMessage, cancellationToken).ConfigureAwait(false);
        var pmBody = await pmResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!pmResponse.IsSuccessStatusCode)
        {
            _logger.LogError("[PayMongo] payment_methods failed: Status={Status}, Body={Body}", pmResponse.StatusCode, pmBody);
            return StatusCode((int)pmResponse.StatusCode, new { message = "PayMongo payment_methods error" });
        }

        using var pmDoc = JsonDocument.Parse(pmBody);
        var pmRoot = pmDoc.RootElement;
        var pmData = pmRoot.GetProperty("data");
        var paymentMethodId = pmData.GetProperty("id").GetString();
        if (string.IsNullOrWhiteSpace(paymentMethodId))
        {
            return StatusCode(500, new { message = "Failed to read payment method id from PayMongo response." });
        }

        // 3) Attach payment method to intent
        var attachPayload = new
        {
            data = new
            {
                attributes = new
                {
                    payment_method = paymentMethodId,
                    // After completing GCash / PayMaya flow, PayMongo will redirect
                    // the user back to the deployed cashier dashboard.
                    return_url = $"{frontendBaseUrl}/cashier/dashboard"
                }
            }
        };

        var attachJson = JsonSerializer.Serialize(attachPayload);
        using var attachMessage = new HttpRequestMessage(HttpMethod.Post, $"{payMongoBaseUrl}/payment_intents/{paymentIntentId}/attach");
        attachMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        attachMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        attachMessage.Content = new StringContent(attachJson, Encoding.UTF8, "application/json");

        using var attachResponse = await Http.SendAsync(attachMessage, cancellationToken).ConfigureAwait(false);
        var attachBody = await attachResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!attachResponse.IsSuccessStatusCode)
        {
            _logger.LogError("[PayMongo] attach failed: Status={Status}, Body={Body}", attachResponse.StatusCode, attachBody);
            return StatusCode((int)attachResponse.StatusCode, new { message = "PayMongo attach error" });
        }

        using var attachDoc = JsonDocument.Parse(attachBody);
        var attachRoot = attachDoc.RootElement;
        var nextAction = attachRoot.GetProperty("data").GetProperty("attributes").GetProperty("next_action");
        string? redirectUrl = null;
        if (nextAction.ValueKind == JsonValueKind.Object &&
            nextAction.TryGetProperty("redirect", out var redirectNode) &&
            redirectNode.ValueKind == JsonValueKind.Object &&
            redirectNode.TryGetProperty("url", out var urlNode) &&
            urlNode.ValueKind == JsonValueKind.String)
        {
            redirectUrl = urlNode.GetString();
        }

            return Ok(new PosCheckoutResponse
            {
                PaymentIntentId = paymentIntentId,
                RedirectUrl = redirectUrl,
            });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "[PayMongo] Configuration error in pos-checkout");
            return StatusCode(500, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[PayMongo] Unexpected error in pos-checkout");
            return StatusCode(500, new { message = "An error occurred processing your payment. Please try again." });
        }
    }

    /// <summary>
    /// Start PayMongo checkout for subscription upgrade (GCash/PayMaya). Same flow as POS:
    /// create payment intent, payment method, attach; return redirect URL for owner billing.
    /// </summary>
    [HttpPost("subscription-checkout")]
    [Authorize(Policy = "StoreAdminOrSuperAdmin")]
    public async Task<ActionResult<SubscriptionCheckoutResponse>> StartSubscriptionCheckout(
        [FromBody] SubscriptionCheckoutRequest request,
        [FromHeader(Name = "X-Company-Id")] int? companyIdHeader,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var companyId = request.CompanyId ?? companyIdHeader;
            if (!companyId.HasValue || companyId.Value <= 0)
                return BadRequest(new { message = "Company context is required (X-Company-Id or body.companyId)." });

        var plan = await _db.SubscriptionPlans.AsNoTracking()
            .FirstOrDefaultAsync(p => p.PlanId == request.PlanId, cancellationToken)
            .ConfigureAwait(false);
        if (plan == null)
            return NotFound(new { message = "Plan not found." });

        var method = (request.Method ?? "gcash").Trim().ToLowerInvariant();
        if (method != "gcash" && method != "paymaya")
            return BadRequest(new { message = "Invalid method. Use 'gcash' or 'paymaya'." });

        var amount = plan.Price;
        if (amount <= 0)
            return BadRequest(new { message = "Plan has no price." });

        var amountInCentavos = (int)Math.Round(amount * 100m, MidpointRounding.AwayFromZero);
        var description = "Subscription: " + (plan.PlanName ?? "Plan");
        var payMongoBaseUrl = GetPayMongoBaseUrl();
        var frontendBaseUrl = GetFrontendBaseUrl();
        if (string.IsNullOrWhiteSpace(frontendBaseUrl))
            return StatusCode(500, new { message = "PayMongo:FrontendBaseUrl is not configured." });

        var returnUrl = $"{frontendBaseUrl}/owner/billing/current-plan";

        var authHeader = GetAuthHeader();

        // 1) Create Payment Intent
        var intentPayload = new
        {
            data = new
            {
                attributes = new
                {
                    amount = amountInCentavos,
                    payment_method_allowed = new[] { "gcash", "paymaya" },
                    currency = "PHP",
                    description,
                }
            }
        };
        var intentJson = JsonSerializer.Serialize(intentPayload);
        using var intentMessage = new HttpRequestMessage(HttpMethod.Post, $"{payMongoBaseUrl}/payment_intents");
        intentMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        intentMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        intentMessage.Content = new StringContent(intentJson, Encoding.UTF8, "application/json");
        using var intentResponse = await Http.SendAsync(intentMessage, cancellationToken).ConfigureAwait(false);
        var intentBody = await intentResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!intentResponse.IsSuccessStatusCode)
        {
            _logger.LogError("[PayMongo] subscription payment_intents failed: Status={Status}, Body={Body}", intentResponse.StatusCode, intentBody);
            return StatusCode((int)intentResponse.StatusCode, new { message = "PayMongo payment_intents error" });
        }
        using var intentDoc = JsonDocument.Parse(intentBody);
        var paymentIntentId = intentDoc.RootElement.GetProperty("data").GetProperty("id").GetString() ?? string.Empty;

        // 2) Create Payment Method
        var pmPayload = new
        {
            data = new
            {
                attributes = new
                {
                    type = method,
                    billing = new
                    {
                        name = "Subscription Customer",
                        email = "billing@example.com",
                        phone = string.IsNullOrWhiteSpace(request.Phone) ? "09000000000" : request.Phone,
                    }
                }
            }
        };
        var pmJson = JsonSerializer.Serialize(pmPayload);
        using var pmMessage = new HttpRequestMessage(HttpMethod.Post, $"{payMongoBaseUrl}/payment_methods");
        pmMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        pmMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        pmMessage.Content = new StringContent(pmJson, Encoding.UTF8, "application/json");
        using var pmResponse = await Http.SendAsync(pmMessage, cancellationToken).ConfigureAwait(false);
        var pmBody = await pmResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!pmResponse.IsSuccessStatusCode)
        {
            _logger.LogError("[PayMongo] subscription payment_methods failed: Status={Status}, Body={Body}", pmResponse.StatusCode, pmBody);
            return StatusCode((int)pmResponse.StatusCode, new { message = "PayMongo payment_methods error" });
        }
        using var pmDoc = JsonDocument.Parse(pmBody);
        var paymentMethodId = pmDoc.RootElement.GetProperty("data").GetProperty("id").GetString();
        if (string.IsNullOrWhiteSpace(paymentMethodId))
            return StatusCode(500, new { message = "Failed to read payment method id from PayMongo response." });

        // 3) Attach
        var attachPayload = new
        {
            data = new
            {
                attributes = new
                {
                    payment_method = paymentMethodId,
                    return_url = returnUrl,
                }
            }
        };
        var attachJson = JsonSerializer.Serialize(attachPayload);
        using var attachMessage = new HttpRequestMessage(HttpMethod.Post, $"{payMongoBaseUrl}/payment_intents/{paymentIntentId}/attach");
        attachMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        attachMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        attachMessage.Content = new StringContent(attachJson, Encoding.UTF8, "application/json");
        using var attachResponse = await Http.SendAsync(attachMessage, cancellationToken).ConfigureAwait(false);
        var attachBody = await attachResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!attachResponse.IsSuccessStatusCode)
        {
            _logger.LogError("[PayMongo] subscription attach failed: Status={Status}, Body={Body}", attachResponse.StatusCode, attachBody);
            return StatusCode((int)attachResponse.StatusCode, new { message = "PayMongo attach error" });
        }
        using var attachDoc = JsonDocument.Parse(attachBody);
        var nextAction = attachDoc.RootElement.GetProperty("data").GetProperty("attributes").GetProperty("next_action");
        string? redirectUrl = null;
        if (nextAction.ValueKind == JsonValueKind.Object &&
            nextAction.TryGetProperty("redirect", out var redirectNode) &&
            redirectNode.ValueKind == JsonValueKind.Object &&
            redirectNode.TryGetProperty("url", out var urlNode) &&
            urlNode.ValueKind == JsonValueKind.String)
            redirectUrl = urlNode.GetString();

        return Ok(new SubscriptionCheckoutResponse
        {
            PaymentIntentId = paymentIntentId,
            RedirectUrl = redirectUrl,
            PlanId = request.PlanId,
            Amount = amount,
        });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "[PayMongo] Configuration error in subscription-checkout");
            return StatusCode(500, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[PayMongo] Unexpected error in subscription-checkout");
            return StatusCode(500, new { message = "An error occurred processing your payment. Please try again." });
        }
    }

    /// <summary>
    /// PayMongo webhook endpoint. Configure this in the PayMongo dashboard
    /// (Test Mode) to listen for payment.paid events.
    /// </summary>
    [HttpPost("webhook")]
    public async Task<IActionResult> Webhook(CancellationToken cancellationToken = default)
    {
        using var reader = new StreamReader(Request.Body, Encoding.UTF8);
        var body = await reader.ReadToEndAsync(cancellationToken).ConfigureAwait(false);

        try
        {
            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            var data = root.GetProperty("data");
            var attributes = data.GetProperty("attributes");
            var eventType = attributes.GetProperty("type").GetString();

            if (string.Equals(eventType, "payment.paid", StringComparison.OrdinalIgnoreCase))
            {
                var paymentData = attributes.GetProperty("data");
                var paymentId = paymentData.GetProperty("id").GetString();
                var amount = paymentData.GetProperty("attributes").GetProperty("amount").GetInt32() / 100m;

            _logger.LogInformation("[PayMongo] payment.paid received. PaymentId={PaymentId} Amount={Amount}", paymentId, amount);

                // TODO: Link this to your internal sale record if you store a reference.
                // For sandbox, this log is enough to prove the webhook loop works.
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "[PayMongo] Webhook parse error");
        }

        // Always return 200 OK so PayMongo considers the webhook delivered.
        return Ok();
    }
}

