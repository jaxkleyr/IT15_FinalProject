using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class CompanySetting
{
    public int CompanyId { get; set; }

    public decimal TaxRate { get; set; }

    public string? ReceiptFooter { get; set; }

    public string Currency { get; set; } = null!;

    public string Timezone { get; set; } = null!;

    public DateTime UpdatedAt { get; set; }

    public virtual Company Company { get; set; } = null!;
}
