using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class Brand
{
    public int BrandId { get; set; }

    public int CompanyId { get; set; }

    public string BrandName { get; set; } = null!;

    public string Status { get; set; } = null!;

    public virtual Company Company { get; set; } = null!;

    public virtual ICollection<Product> Products { get; set; } = new List<Product>();
}
