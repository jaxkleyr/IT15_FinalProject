namespace IT15_Backend.DTOs;

public class BrandListItemDto
{
    public int BrandId { get; set; }
    public string BrandName { get; set; } = null!;
    public string? CategoryName { get; set; }
    public string? SupplierName { get; set; }
    public int ProductCount { get; set; }
    public string Status { get; set; } = null!;
    public DateTime? CreatedAt { get; set; }
}

public class CreateBrandRequest
{
    public string BrandName { get; set; } = null!;
    public string Status { get; set; } = "active";
    public int CompanyId { get; set; }
}

public class UpdateBrandRequest
{
    public string? BrandName { get; set; }
    public string? Status { get; set; }
}
