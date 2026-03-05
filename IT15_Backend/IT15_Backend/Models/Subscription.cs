using System;
using System.Collections.Generic;

namespace IT15_Backend.Models;

public partial class Subscription
{
    public int SubscriptionId { get; set; }

    public int CompanyId { get; set; }

    public int PlanId { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public string PaymentMethod { get; set; } = null!;

    public string Status { get; set; } = null!;

    public virtual Company Company { get; set; } = null!;

    public virtual SubscriptionPlan Plan { get; set; } = null!;
}
