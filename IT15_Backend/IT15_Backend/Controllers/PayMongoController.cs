using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace IT15_Backend.Controllers;

/// <summary>
/// Sandbox integration with PayMongo for POS e-wallet payments (GCash, PayMaya).
/// Follows the sequence:
/// 1) Create Payment Intent
/// 2) Create Payment Method (gcash / paymaya)
/// 3) Attach and return redirect URL for the cashier UI.
/// </summary>
[ApiController]
[Route("api/paymongo")]
public class PayMongoController : ControllerBase
{
    // NOTE: For a real system, move these to configuration (User Secrets / appsettings)
    // and do NOT hardcode keys. Here we use the provided TEST keys for sandbox only.
    private const string PayMongoSecretKey = "sk_test_dTmhh34nmah3TdXjLXubJ75h";
    private const string PayMongoBaseUrl = "https://api.paymongo.com/v1";
    // Frontend base URL for return_url after PayMongo checkout (deployed SPA)
    private const string FrontendBaseUrl = "https://posera-backend.runasp.net";

    private static readonly HttpClient Http = new();

    private static string GetAuthHeader()
    {
        var raw = $"{PayMongoSecretKey}:";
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

    /// <summary>
    /// Step 2 + 3 combined for POS:
    /// - Creates a payment_intent with PayMongo
    /// - Creates a payment_method (GCash or PayMaya)
    /// - Attaches it and returns the redirect URL for the cashier UI to open.
    /// </summary>
    [HttpPost("pos-checkout")]
    public async Task<ActionResult<PosCheckoutResponse>> StartPosCheckout([FromBody] PosCheckoutRequest request, CancellationToken cancellationToken = default)
    {
        if (request == null || request.Amount <= 0)
            return BadRequest(new { message = "Amount must be greater than zero." });

        var method = (request.Method ?? "gcash").Trim().ToLowerInvariant();
        if (method != "gcash" && method != "paymaya")
            return BadRequest(new { message = "Invalid method. Use 'gcash' or 'paymaya'." });

        var amountInCentavos = (int)Math.Round(request.Amount * 100m, MidpointRounding.AwayFromZero);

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
                    description = string.IsNullOrWhiteSpace(request.Description) ? "POS transaction" : request.Description,
                }
            }
        };

        var intentJson = JsonSerializer.Serialize(intentPayload);
        using var intentMessage = new HttpRequestMessage(HttpMethod.Post, $"{PayMongoBaseUrl}/payment_intents");
        intentMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        intentMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        intentMessage.Content = new StringContent(intentJson, Encoding.UTF8, "application/json");

        using var intentResponse = await Http.SendAsync(intentMessage, cancellationToken).ConfigureAwait(false);
        var intentBody = await intentResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!intentResponse.IsSuccessStatusCode)
        {
            return StatusCode((int)intentResponse.StatusCode, new { message = "PayMongo payment_intents error", details = intentBody });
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
        using var pmMessage = new HttpRequestMessage(HttpMethod.Post, $"{PayMongoBaseUrl}/payment_methods");
        pmMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        pmMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        pmMessage.Content = new StringContent(pmJson, Encoding.UTF8, "application/json");

        using var pmResponse = await Http.SendAsync(pmMessage, cancellationToken).ConfigureAwait(false);
        var pmBody = await pmResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!pmResponse.IsSuccessStatusCode)
        {
            return StatusCode((int)pmResponse.StatusCode, new { message = "PayMongo payment_methods error", details = pmBody });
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
                    return_url = $"{FrontendBaseUrl}/cashier/dashboard"
                }
            }
        };

        var attachJson = JsonSerializer.Serialize(attachPayload);
        using var attachMessage = new HttpRequestMessage(HttpMethod.Post, $"{PayMongoBaseUrl}/payment_intents/{paymentIntentId}/attach");
        attachMessage.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        attachMessage.Headers.Authorization = new AuthenticationHeaderValue("Basic", authHeader);
        attachMessage.Content = new StringContent(attachJson, Encoding.UTF8, "application/json");

        using var attachResponse = await Http.SendAsync(attachMessage, cancellationToken).ConfigureAwait(false);
        var attachBody = await attachResponse.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        if (!attachResponse.IsSuccessStatusCode)
        {
            return StatusCode((int)attachResponse.StatusCode, new { message = "PayMongo attach error", details = attachBody });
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

                Console.WriteLine($"[PayMongo] payment.paid received. PaymentId={paymentId}, Amount=₱{amount}");

                // TODO: Link this to your internal sale record if you store a reference.
                // For sandbox, this log is enough to prove the webhook loop works.
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[PayMongo] Webhook parse error: {ex.Message}");
        }

        // Always return 200 OK so PayMongo considers the webhook delivered.
        return Ok();
    }
}

