using System;

namespace IT15_Backend.Models;

public partial class PasswordResetToken
{
    public int PasswordResetTokenId { get; set; }

    public int UserId { get; set; }

    public string TokenHash { get; set; } = null!;

    public DateTime ExpiresAt { get; set; }

    public DateTime? UsedAt { get; set; }

    public DateTime CreatedAt { get; set; }

    public string? RequestedIp { get; set; }

    public string? RequestedUserAgent { get; set; }
}
