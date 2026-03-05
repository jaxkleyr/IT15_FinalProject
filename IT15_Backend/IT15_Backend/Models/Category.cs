using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class Category
{
    public int CategoryId { get; set; }

    public int CompanyId { get; set; }

    public string CategoryName { get; set; } = null!;

    public string? Description { get; set; }

    public string Status { get; set; } = null!;

    public virtual Company Company { get; set; } = null!;

    public virtual ICollection<Product> Products { get; set; } = new List<Product>();
}
