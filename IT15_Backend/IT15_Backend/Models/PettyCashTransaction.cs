using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class PettyCashTransaction
{
    public int PettyCashId { get; set; }

    public int CompanyId { get; set; }

    public DateOnly TransactionDate { get; set; }

    public string Description { get; set; } = null!;

    public decimal Amount { get; set; }

    public string Type { get; set; } = null!;

    public int? RequestedBy { get; set; }

    public string Status { get; set; } = null!;

    public int? ApprovedBy { get; set; }

    public DateTime CreatedAt { get; set; }

    public string? ReceiptUrl { get; set; }

    public virtual User? ApprovedByNavigation { get; set; }

    public virtual Company Company { get; set; } = null!;

    public virtual User? RequestedByNavigation { get; set; }
}
