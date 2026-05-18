using System.ComponentModel.DataAnnotations;

namespace IT15_Backend.DTOs;

public class CreateProductRequest
{
    [Range(0, int.MaxValue)]
    public int CompanyId { get; set; }

    [Required]
    [MaxLength(50)]
    public string ProductName { get; set; } = null!;

    [Range(1, int.MaxValue)]
    public int? CategoryId { get; set; }

    [MaxLength(40)]
    public string? CategoryName { get; set; }

    [Range(1, int.MaxValue)]
    public int? BrandId { get; set; }

    [MaxLength(40)]
    public string? BrandName { get; set; }

    [Range(0, 9999999)]
    public decimal CostPrice { get; set; }

    [Range(0, 9999999)]
    public decimal SellingPrice { get; set; }

    [MaxLength(20)]
    public string? ExpiryDate { get; set; }

    [MaxLength(20)]
    public string? Status { get; set; }

    [MaxLength(500)]
    public string? ImageUrl { get; set; }
}
