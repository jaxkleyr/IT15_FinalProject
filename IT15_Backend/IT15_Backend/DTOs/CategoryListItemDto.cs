namespace IT15_Backend.DTOs;

public class CategoryListItemDto
{
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = null!;
    public string? Description { get; set; }
    public string Status { get; set; } = null!;
    public int ProductCount { get; set; }
    public DateTime? CreatedAt { get; set; }
}

public class CreateCategoryRequest
{
    public string CategoryName { get; set; } = null!;
    public string? Description { get; set; }
    public string Status { get; set; } = "active";
    public int CompanyId { get; set; }
}

public class UpdateCategoryRequest
{
    public string? CategoryName { get; set; }
    public string? Description { get; set; }
    public string? Status { get; set; }
}
