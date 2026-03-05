namespace IT15_Backend.DTOs;

public class CreateProductRequest
{
    public int CompanyId { get; set; }
    public string ProductName { get; set; } = null!;
    public int? CategoryId { get; set; }
    public string? CategoryName { get; set; }
    public int? BrandId { get; set; }
    public string? BrandName { get; set; }
    public decimal CostPrice { get; set; }
    public decimal SellingPrice { get; set; }
    public string? ExpiryDate { get; set; }
    public string? Status { get; set; }
    public string? ImageUrl { get; set; }
}
