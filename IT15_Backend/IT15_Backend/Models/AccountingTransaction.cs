using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class AccountingTransaction
{
    public int TransactionId { get; set; }

    public int CompanyId { get; set; }

    public string ReferenceType { get; set; } = null!;

    public int ReferenceId { get; set; }

    public decimal Amount { get; set; }

    public string TransactionType { get; set; } = null!;

    public string Status { get; set; } = "approved";

    public DateTime CreatedAt { get; set; }

    public string? Description { get; set; }

    public string? Justification { get; set; }

    public string? AuthorizedBy { get; set; }

    public virtual Company Company { get; set; } = null!;
}
