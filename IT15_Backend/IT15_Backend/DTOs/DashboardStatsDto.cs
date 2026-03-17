namespace IT15_Backend.DTOs;

public class DashboardStatsDto
{
    public int TotalStores { get; set; }
    public int ActiveSubscriptions { get; set; }
    public decimal MonthlyRevenue { get; set; }
    public int SystemAlertsCount { get; set; }
    /// <summary>New stores registered this month.</summary>
    public int TotalStoresDelta { get; set; }
    /// <summary>New active subscriptions started this month.</summary>
    public int ActiveSubscriptionsDelta { get; set; }
    /// <summary>Revenue change vs the previous month (positive = growth).</summary>
    public decimal MonthlyRevenueDelta { get; set; }
    /// <summary>Products whose current stock is at or below the minimum threshold.</summary>
    public int LowStockCount { get; set; }
    /// <summary>Active products expiring within the next 30 days.</summary>
    public int NearExpiryCount { get; set; }
    /// <summary>Pending permission/approval requests for the store.</summary>
    public int PendingRequestsCount { get; set; }
    /// <summary>Completed sales revenue for today (UTC).</summary>
    public decimal TodaysSalesAmount { get; set; }
}
