using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class PettyCashFund
{
    public int CompanyId { get; set; }

    public decimal CurrentBalance { get; set; }

    public decimal FundCeiling { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Company Company { get; set; } = null!;
}
