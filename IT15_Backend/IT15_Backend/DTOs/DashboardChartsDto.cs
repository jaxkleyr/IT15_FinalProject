namespace IT15_Backend.DTOs;

public class DashboardChartsDto
{
    public List<string> RevenueLabels { get; set; } = new();
    public List<decimal> RevenueSeries { get; set; } = new();
    public List<string> SignupLabels { get; set; } = new();
    public List<int> SignupSeries { get; set; } = new();
    public List<PlanCountDto> SubscriptionsByPlan { get; set; } = new();
    public List<string> TrendLabels { get; set; } = new();
    public List<decimal> TrendSeries { get; set; } = new();
    /// <summary>Category names for the sales-by-category pie chart (store-scoped).</summary>
    public List<string> SalesByCategoryLabels { get; set; } = new();
    /// <summary>Revenue totals per category matching SalesByCategoryLabels.</summary>
    public List<decimal> SalesByCategoryData { get; set; } = new();
    /// <summary>Role labels for the employee activity bar chart (store-scoped).</summary>
    public List<string> EmployeeActivityLabels { get; set; } = new();
    /// <summary>Employee count per role matching EmployeeActivityLabels.</summary>
    public List<int> EmployeeActivityData { get; set; } = new();
    /// <summary>Category names for the inventory health bar chart (store-scoped).</summary>
    public List<string> InventoryHealthLabels { get; set; } = new();
    /// <summary>Percentage of products at or above min level per category.</summary>
    public List<decimal> InventoryHealthData { get; set; } = new();
}

public class PlanCountDto
{
    public string PlanName { get; set; } = null!;
    public int Count { get; set; }
}
