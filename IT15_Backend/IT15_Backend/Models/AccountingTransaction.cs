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

    public DateTime CreatedAt { get; set; }

    public virtual Company Company { get; set; } = null!;
}
