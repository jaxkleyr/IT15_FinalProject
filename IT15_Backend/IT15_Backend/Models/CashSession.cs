using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class CashSession
{
    public int CashSessionId { get; set; }

    public int UserId { get; set; }

    public decimal OpeningCash { get; set; }

    public decimal? ClosingCash { get; set; }

    public decimal? ExpectedClosing { get; set; }

    public decimal? Variance { get; set; }

    public DateTime OpenedAt { get; set; }

    public DateTime? ClosedAt { get; set; }

    public string Status { get; set; } = null!;

    public string? VerifiedStatus { get; set; }

    public string? VerifiedByName { get; set; }

    public DateTime? VerifiedAt { get; set; }

    public virtual User User { get; set; } = null!;
}
