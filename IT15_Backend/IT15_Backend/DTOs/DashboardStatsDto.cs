namespace IT15_Backend.DTOs;

public class DashboardStatsDto
{
    public int TotalStores { get; set; }
    public int ActiveSubscriptions { get; set; }
    public decimal MonthlyRevenue { get; set; }
    public int SystemAlertsCount { get; set; }
}
