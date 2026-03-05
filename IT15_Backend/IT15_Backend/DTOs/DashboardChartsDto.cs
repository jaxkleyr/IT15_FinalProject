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
}

public class PlanCountDto
{
    public string PlanName { get; set; } = null!;
    public int Count { get; set; }
}
