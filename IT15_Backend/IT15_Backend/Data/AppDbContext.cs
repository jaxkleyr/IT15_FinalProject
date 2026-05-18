using System;
using System.Collections.Generic;
using System.IO;
using IT15_Backend.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace IT15_Backend.Data;

public partial class AppDbContext : DbContext
{
    public AppDbContext()
    {
    }

    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<AccountingRecord> AccountingRecords { get; set; }

    public virtual DbSet<AccountingTransaction> AccountingTransactions { get; set; }

    public virtual DbSet<AuditLog> AuditLogs { get; set; }

    public virtual DbSet<Brand> Brands { get; set; }

    public virtual DbSet<CashSession> CashSessions { get; set; }

    public virtual DbSet<Category> Categories { get; set; }

    public virtual DbSet<Company> Companies { get; set; }

    public virtual DbSet<CompanySetting> CompanySettings { get; set; }

    public virtual DbSet<Expense> Expenses { get; set; }

    public virtual DbSet<InventoryMovement> InventoryMovements { get; set; }

    public virtual DbSet<LoginAttempt> LoginAttempts { get; set; }

    public virtual DbSet<PermissionRequest> PermissionRequests { get; set; }

    public virtual DbSet<PasswordResetToken> PasswordResetTokens { get; set; }

    public virtual DbSet<PettyCashFund> PettyCashFunds { get; set; }

    public virtual DbSet<PettyCashTransaction> PettyCashTransactions { get; set; }

    public virtual DbSet<Product> Products { get; set; }

    public virtual DbSet<PurchaseOrder> PurchaseOrders { get; set; }

    public virtual DbSet<PurchaseOrderItem> PurchaseOrderItems { get; set; }

    public virtual DbSet<Refund> Refunds { get; set; }

    public virtual DbSet<Sale> Sales { get; set; }

    public virtual DbSet<SaleItem> SaleItems { get; set; }

    public virtual DbSet<Subscription> Subscriptions { get; set; }

    public virtual DbSet<SubscriptionPlan> SubscriptionPlans { get; set; }

    public virtual DbSet<Supplier> Suppliers { get; set; }

    public virtual DbSet<SupplierPayment> SupplierPayments { get; set; }

    public virtual DbSet<SupplierRequest> SupplierRequests { get; set; }

    public virtual DbSet<User> Users { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        if (optionsBuilder.IsConfigured)
            return;
        // Design-time (e.g. migrations): read connection string from appsettings.json.
        // At runtime, the connection string is set in Program.cs via AddDbContext.
        var basePath = Directory.GetCurrentDirectory();
        var config = new ConfigurationBuilder()
            .SetBasePath(basePath)
            .AddJsonFile("appsettings.json", optional: true)
            .AddJsonFile("appsettings.Development.json", optional: true)
            .Build();
        var connectionString = config.GetConnectionString("DefaultConnection");
        if (!string.IsNullOrEmpty(connectionString))
            optionsBuilder.UseSqlServer(connectionString);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AccountingTransaction>(entity =>
        {
            entity.HasKey(e => e.TransactionId).HasName("PK__Accounti__85C600AFE39D60BC");

            entity.ToTable("Accounting_Transactions");

            entity.Property(e => e.TransactionId).HasColumnName("transaction_id");
            entity.Property(e => e.Amount)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("amount");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.ReferenceId).HasColumnName("reference_id");
            entity.Property(e => e.ReferenceType)
                .HasMaxLength(20)
                .HasColumnName("reference_type");
            entity.Property(e => e.TransactionType)
                .HasMaxLength(20)
                .HasColumnName("transaction_type");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status")
                .HasDefaultValue("approved");
            entity.Property(e => e.Description).HasMaxLength(500).HasColumnName("description");
            entity.Property(e => e.Justification).HasMaxLength(1000).HasColumnName("justification");
            entity.Property(e => e.AuthorizedBy).HasMaxLength(100).HasColumnName("authorized_by");

            entity.HasOne(d => d.Company).WithMany(p => p.AccountingTransactions)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Accountin__compa__3D2915A8");
        });

        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.HasKey(e => e.AuditLogId).HasName("PK__Audit_Lo__6031F9F8A9E202DF");

            entity.ToTable("Audit_Logs");

            entity.Property(e => e.AuditLogId).HasColumnName("audit_log_id");
            entity.Property(e => e.ActionType)
                .HasMaxLength(20)
                .HasColumnName("action_type");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.Details).HasColumnName("details");
            entity.Property(e => e.ModuleName)
                .HasMaxLength(40)
                .HasColumnName("module_name");
            entity.Property(e => e.ReferenceId).HasColumnName("reference_id");
            entity.Property(e => e.SubmoduleName)
                .HasMaxLength(40)
                .HasColumnName("submodule_name");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.Company).WithMany(p => p.AuditLogs)
                .HasForeignKey(d => d.CompanyId)
                .HasConstraintName("FK__Audit_Log__compa__3F115E1A");

            entity.HasOne(d => d.User).WithMany(p => p.AuditLogs)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Audit_Log__user___3E1D39E1");
        });

        modelBuilder.Entity<Brand>(entity =>
        {
            entity.HasKey(e => e.BrandId).HasName("PK__Brands__5E5A8E2743C24F14");

            entity.Property(e => e.BrandId).HasColumnName("brand_id");
            entity.Property(e => e.BrandName)
                .HasMaxLength(40)
                .HasColumnName("brand_name");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");

            entity.Property(e => e.CreatedAt)
                .HasColumnName("created_at")
                .HasDefaultValueSql("(getutcdate())");

            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValue("active")
                .HasColumnName("status");

            entity.HasOne(d => d.Company).WithMany(p => p.Brands)
                .HasForeignKey(d => d.CompanyId)
                .HasConstraintName("FK__Brands__company___40058253");
        });

        modelBuilder.Entity<CashSession>(entity =>
        {
            entity.HasKey(e => e.CashSessionId).HasName("PK__Cash_Ses__7CE54E243318E214");

            entity.ToTable("Cash_Sessions");

            entity.Property(e => e.CashSessionId).HasColumnName("cash_session_id");
            entity.Property(e => e.ClosedAt).HasColumnName("closed_at");
            entity.Property(e => e.ClosingCash)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("closing_cash");
            entity.Property(e => e.ExpectedClosing)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("expected_closing");
            entity.Property(e => e.OpenedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("opened_at");
            entity.Property(e => e.OpeningCash)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("opening_cash");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValue("open")
                .HasColumnName("status");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.Property(e => e.Variance)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("variance");
            entity.Property(e => e.VerifiedStatus).HasMaxLength(20).HasColumnName("verified_status");
            entity.Property(e => e.VerifiedByName).HasMaxLength(100).HasColumnName("verified_by_name");
            entity.Property(e => e.VerifiedAt).HasColumnName("verified_at");

            entity.HasOne(d => d.User).WithMany(p => p.CashSessions)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Cash_Sess__user___40F9A68C");
        });

        modelBuilder.Entity<Category>(entity =>
        {
            entity.HasKey(e => e.CategoryId).HasName("PK__Categori__D54EE9B49739BC72");

            entity.Property(e => e.CategoryId).HasColumnName("category_id");
            entity.Property(e => e.CategoryName)
                .HasMaxLength(40)
                .HasColumnName("category_name");
            entity.Property(e => e.Description)
                .HasMaxLength(500)
                .HasColumnName("description");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");

            entity.Property(e => e.CreatedAt)
                .HasColumnName("created_at")
                .HasDefaultValueSql("(getutcdate())");

            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValue("active")
                .HasColumnName("status");

            entity.HasOne(d => d.Company).WithMany(p => p.Categories)
                .HasForeignKey(d => d.CompanyId)
                .HasConstraintName("FK__Categorie__compa__41EDCAC5");
        });

        modelBuilder.Entity<Company>(entity =>
        {
            entity.HasKey(e => e.CompanyId).HasName("PK__Companie__3E2672358B819F81");

            entity.HasIndex(e => e.ContactEmail, "UQ__Companie__8262A9CF93AEE454").IsUnique();

            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.Address)
                .HasMaxLength(255)
                .HasColumnName("address");
            entity.Property(e => e.CompanyName)
                .HasMaxLength(50)
                .HasColumnName("company_name");
            entity.Property(e => e.ContactEmail)
                .HasMaxLength(80)
                .HasColumnName("contact_email");
            entity.Property(e => e.ContactNumber)
                .HasMaxLength(11)
                .HasColumnName("contact_number");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.LogoUrl)
                .HasMaxLength(255)
                .HasColumnName("logo_url");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValue("trial")
                .HasColumnName("status");
        });

        modelBuilder.Entity<CompanySetting>(entity =>
        {
            entity.HasKey(e => e.CompanyId).HasName("PK__Company___3E2672353B0D8BE0");

            entity.ToTable("Company_Settings");

            entity.Property(e => e.CompanyId)
                .ValueGeneratedNever()
                .HasColumnName("company_id");
            entity.Property(e => e.Currency)
                .HasMaxLength(10)
                .HasDefaultValue("PHP")
                .HasColumnName("currency");
            entity.Property(e => e.ReceiptFooter)
                .HasMaxLength(500)
                .HasColumnName("receipt_footer");
            entity.Property(e => e.TaxRate)
                .HasColumnType("decimal(5, 2)")
                .HasColumnName("tax_rate");
            entity.Property(e => e.Timezone)
                .HasMaxLength(40)
                .HasDefaultValue("Asia/Manila")
                .HasColumnName("timezone");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Company).WithOne(p => p.CompanySetting)
                .HasForeignKey<CompanySetting>(d => d.CompanyId)
                .HasConstraintName("FK_Settings_Company");
        });

        modelBuilder.Entity<Expense>(entity =>
        {
            entity.HasKey(e => e.ExpenseId).HasName("PK__Expenses__404B6A6B86E37D88");

            entity.Property(e => e.ExpenseId).HasColumnName("expense_id");
            entity.Property(e => e.Amount)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("amount");
            entity.Property(e => e.Category)
                .HasMaxLength(40)
                .HasColumnName("category");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.CreatedBy).HasColumnName("created_by");
            entity.Property(e => e.Description)
                .HasMaxLength(255)
                .HasColumnName("description");
            entity.Property(e => e.ExpenseDate).HasColumnName("expense_date");
            entity.Property(e => e.PaymentMethod)
                .HasMaxLength(20)
                .HasColumnName("payment_method");
            entity.Property(e => e.ReceiptAttached).HasColumnName("receipt_attached");
            entity.Property(e => e.ReceiptUrl).HasMaxLength(500).HasColumnName("receipt_url");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");

            entity.HasOne(d => d.Company).WithMany(p => p.Expenses)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Expenses__compan__43D61337");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.Expenses)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Expenses__create__44CA3770");
        });

        modelBuilder.Entity<InventoryMovement>(entity =>
        {
            entity.HasKey(e => e.InventoryMovementId).HasName("PK__Inventor__31F1B986B7306BF6");

            entity.ToTable("Inventory_Movements");

            entity.Property(e => e.InventoryMovementId).HasColumnName("inventory_movement_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.CreatedBy).HasColumnName("created_by");
            entity.Property(e => e.MovementType)
                .HasMaxLength(20)
                .HasColumnName("movement_type");
            entity.Property(e => e.ProductId).HasColumnName("product_id");
            entity.Property(e => e.QuantityChange).HasColumnName("quantity_change");
            entity.Property(e => e.ReferenceId)
                .HasMaxLength(50)
                .HasColumnName("reference_id");
            entity.Property(e => e.ReferenceType)
                .HasMaxLength(30)
                .HasColumnName("reference_type");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.InventoryMovements)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Inventory__creat__46B27FE2");

            entity.HasOne(d => d.Product).WithMany(p => p.InventoryMovements)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Inventory__produ__45BE5BA9");
        });

        modelBuilder.Entity<LoginAttempt>(entity =>
        {
            entity.HasKey(e => e.LoginAttemptId).HasName("PK__Login_At__login_attempt_id");

            entity.ToTable("Login_Attempts");

            entity.HasIndex(e => e.Email, "IX_Login_Attempts_Email");

            entity.Property(e => e.LoginAttemptId).HasColumnName("login_attempt_id");
            entity.Property(e => e.Email)
                .HasMaxLength(120)
                .HasColumnName("email");
            entity.Property(e => e.FailedAttempts)
                .HasColumnName("failed_attempts")
                .HasDefaultValue(0);
            entity.Property(e => e.FirstLockoutAt).HasColumnName("first_lockout_at");
            entity.Property(e => e.HardLocked)
                .HasColumnName("hard_locked")
                .HasDefaultValue(false);
            entity.Property(e => e.UnlockCode)
                .HasMaxLength(6)
                .HasColumnName("unlock_code");
            entity.Property(e => e.UnlockCodeExpiresAt).HasColumnName("unlock_code_expires_at");
            entity.Property(e => e.UnlockCodeAttempts)
                .HasColumnName("unlock_code_attempts")
                .HasDefaultValue(0);
            entity.Property(e => e.LastAttemptAt)
                .HasColumnName("last_attempt_at")
                .HasDefaultValueSql("(getutcdate())");
            entity.Property(e => e.CreatedAt)
                .HasColumnName("created_at")
                .HasDefaultValueSql("(getutcdate())");
            entity.Property(e => e.UpdatedAt)
                .HasColumnName("updated_at")
                .HasDefaultValueSql("(getutcdate())");
        });

        // REMOVED: LoginAttemptState entity configuration - rate limiting removed

        modelBuilder.Entity<PermissionRequest>(entity =>
        {
            entity.HasKey(e => e.RequestId).HasName("PK__Permissi__18D3B90F135802FB");

            entity.ToTable("Permission_Requests");

            entity.Property(e => e.RequestId).HasColumnName("request_id");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.Notes).HasColumnName("notes");
            entity.Property(e => e.RequestType)
                .HasMaxLength(30)
                .HasColumnName("request_type");
            entity.Property(e => e.RequestedBy).HasColumnName("requested_by");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");

            entity.HasOne(d => d.Company).WithMany(p => p.PermissionRequests)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Permissio__compa__47A6A41B");

            entity.HasOne(d => d.RequestedByNavigation).WithMany(p => p.PermissionRequests)
                .HasForeignKey(d => d.RequestedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Permissio__reque__489AC854");
        });

        modelBuilder.Entity<PasswordResetToken>(entity =>
        {
            entity.HasKey(e => e.PasswordResetTokenId).HasName("PK_Password_Reset_Tokens");

            entity.ToTable("Password_Reset_Tokens");

            entity.HasIndex(e => e.TokenHash, "UX_Password_Reset_Tokens_Token_Hash").IsUnique();
            entity.HasIndex(e => new { e.UserId, e.ExpiresAt }, "IX_Password_Reset_Tokens_User_Expiry");

            entity.Property(e => e.PasswordResetTokenId).HasColumnName("password_reset_token_id");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.Property(e => e.TokenHash)
                .HasMaxLength(128)
                .HasColumnName("token_hash");
            entity.Property(e => e.ExpiresAt).HasColumnName("expires_at");
            entity.Property(e => e.UsedAt).HasColumnName("used_at");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getutcdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.RequestedIp)
                .HasMaxLength(64)
                .HasColumnName("requested_ip");
            entity.Property(e => e.RequestedUserAgent)
                .HasMaxLength(255)
                .HasColumnName("requested_user_agent");

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Password_Reset_Tokens_Users");
        });

        modelBuilder.Entity<PettyCashFund>(entity =>
        {
            entity.HasKey(e => e.CompanyId).HasName("PK__Petty_Ca__3E26723554CECB48");

            entity.ToTable("Petty_Cash_Fund");

            entity.Property(e => e.CompanyId)
                .ValueGeneratedNever()
                .HasColumnName("company_id");
            entity.Property(e => e.CurrentBalance)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("current_balance");
            entity.Property(e => e.FundCeiling)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("fund_ceiling");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Company).WithOne(p => p.PettyCashFund)
                .HasForeignKey<PettyCashFund>(d => d.CompanyId)
                .HasConstraintName("FK__Petty_Cas__compa__498EEC8D");
        });

        modelBuilder.Entity<PettyCashTransaction>(entity =>
        {
            entity.HasKey(e => e.PettyCashId).HasName("PK__Petty_Ca__34DB23C656FE238B");

            entity.ToTable("Petty_Cash_Transactions");

            entity.Property(e => e.PettyCashId).HasColumnName("petty_cash_id");
            entity.Property(e => e.Amount)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("amount");
            entity.Property(e => e.ApprovedBy).HasColumnName("approved_by");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.Description)
                .HasMaxLength(255)
                .HasColumnName("description");
            entity.Property(e => e.RequestedBy).HasColumnName("requested_by");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");
            entity.Property(e => e.TransactionDate).HasColumnName("transaction_date");
            entity.Property(e => e.Type)
                .HasMaxLength(20)
                .HasColumnName("type");
            entity.Property(e => e.ReceiptUrl).HasMaxLength(500).HasColumnName("receipt_url");

            entity.HasOne(d => d.ApprovedByNavigation).WithMany(p => p.PettyCashTransactionApprovedByNavigations)
                .HasForeignKey(d => d.ApprovedBy)
                .HasConstraintName("FK__Petty_Cas__appro__4C6B5938");

            entity.HasOne(d => d.Company).WithMany(p => p.PettyCashTransactions)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Petty_Cas__compa__4A8310C6");

            entity.HasOne(d => d.RequestedByNavigation).WithMany(p => p.PettyCashTransactionRequestedByNavigations)
                .HasForeignKey(d => d.RequestedBy)
                .HasConstraintName("FK__Petty_Cas__reque__4B7734FF");
        });

        modelBuilder.Entity<Product>(entity =>
        {
            entity.HasKey(e => e.ProductId).HasName("PK__Products__47027DF5066BBAD4");

            entity.Property(e => e.ProductId).HasColumnName("product_id");
            entity.Property(e => e.BrandId).HasColumnName("brand_id");
            entity.Property(e => e.CategoryId).HasColumnName("category_id");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.CostPrice)
                .HasColumnType("decimal(7, 2)")
                .HasColumnName("cost_price");
            entity.Property(e => e.CurrentStock).HasColumnName("current_stock");
            entity.Property(e => e.ExpiryDate).HasColumnName("expiry_date");
            entity.Property(e => e.MinLevel).HasColumnName("min_level");
            entity.Property(e => e.ProductName)
                .HasMaxLength(50)
                .HasColumnName("product_name");
            entity.Property(e => e.SellingPrice)
                .HasColumnType("decimal(7, 2)")
                .HasColumnName("selling_price");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValue("active")
                .HasColumnName("status");
            entity.Property(e => e.ImageUrl)
                .HasMaxLength(255)
                .HasColumnName("image_url");

            entity.HasOne(d => d.Brand).WithMany(p => p.Products)
                .HasForeignKey(d => d.BrandId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Products__brand___4F47C5E3");

            entity.HasOne(d => d.Category).WithMany(p => p.Products)
                .HasForeignKey(d => d.CategoryId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Products__catego__4E53A1AA");

            entity.HasOne(d => d.Company).WithMany(p => p.Products)
                .HasForeignKey(d => d.CompanyId)
                .HasConstraintName("FK__Products__compan__4D5F7D71");
        });

        modelBuilder.Entity<PurchaseOrder>(entity =>
        {
            entity.HasKey(e => e.PurchaseOrderId).HasName("PK__Purchase__AFCA88E61894D611");

            entity.ToTable("Purchase_Orders");

            entity.Property(e => e.PurchaseOrderId).HasColumnName("purchase_order_id");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.CreatedBy).HasColumnName("created_by");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");
            entity.Property(e => e.SupplierId).HasColumnName("supplier_id");
            entity.Property(e => e.TotalAmount)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("total_amount");

            // Some deployed databases do not yet have the received_at column.
            // Ignore this property at the EF mapping level so queries do not
            // reference a non-existent column, avoiding runtime SQL errors.
            entity.Ignore(e => e.ReceivedAt);

            entity.HasOne(d => d.Company).WithMany(p => p.PurchaseOrders)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Purchase___compa__531856C7");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.PurchaseOrders)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Purchase___creat__540C7B00");

            entity.HasOne(d => d.Supplier).WithMany(p => p.PurchaseOrders)
                .HasForeignKey(d => d.SupplierId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Purchase___suppl__5224328E");
        });

        modelBuilder.Entity<PurchaseOrderItem>(entity =>
        {
            entity.HasKey(e => e.PoItemId).HasName("PK__Purchase__E2A58305265E31BB");

            entity.ToTable("Purchase_Order_Items");

            entity.Property(e => e.PoItemId).HasColumnName("po_item_id");
            entity.Property(e => e.LineTotal)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("line_total");
            entity.Property(e => e.ProductId).HasColumnName("product_id");
            entity.Property(e => e.PurchaseOrderId).HasColumnName("purchase_order_id");
            entity.Property(e => e.Quantity).HasColumnName("quantity");
            entity.Property(e => e.UnitCost)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("unit_cost");

            entity.HasOne(d => d.Product).WithMany(p => p.PurchaseOrderItems)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Purchase___produ__51300E55");

            entity.HasOne(d => d.PurchaseOrder).WithMany(p => p.PurchaseOrderItems)
                .HasForeignKey(d => d.PurchaseOrderId)
                .HasConstraintName("FK__Purchase___purch__503BEA1C");
        });

        modelBuilder.Entity<Refund>(entity =>
        {
            entity.HasKey(e => e.RefundId).HasName("PK__Refunds__897E9EA3723C4D66");

            entity.Property(e => e.RefundId).HasColumnName("refund_id");
            entity.Property(e => e.Amount)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("amount");
            entity.Property(e => e.ApprovedBy).HasColumnName("approved_by");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.Reason)
                .HasMaxLength(150)
                .HasColumnName("reason");
            entity.Property(e => e.SaleId).HasColumnName("sale_id");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");

            entity.HasOne(d => d.ApprovedByNavigation).WithMany(p => p.Refunds)
                .HasForeignKey(d => d.ApprovedBy)
                .HasConstraintName("FK__Refunds__approve__55F4C372");

            entity.HasOne(d => d.Sale).WithMany(p => p.Refunds)
                .HasForeignKey(d => d.SaleId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Refunds__sale_id__55009F39");
        });

        modelBuilder.Entity<Sale>(entity =>
        {
            entity.HasKey(e => e.SaleId).HasName("PK__Sales__E1EB00B236AFF293");

            entity.Property(e => e.SaleId).HasColumnName("sale_id");
            entity.Property(e => e.CashierId).HasColumnName("cashier_id");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.PaymentMethod)
                .HasMaxLength(20)
                .HasColumnName("payment_method");
            entity.Property(e => e.SaleDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("sale_date");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");
            entity.Property(e => e.TotalAmount)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("total_amount");

            entity.HasOne(d => d.Cashier).WithMany(p => p.Sales)
                .HasForeignKey(d => d.CashierId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Sales__cashier_i__59C55456");

            entity.HasOne(d => d.Company).WithMany(p => p.Sales)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Sales__company_i__58D1301D");
        });

        modelBuilder.Entity<SaleItem>(entity =>
        {
            entity.HasKey(e => e.SaleItemId).HasName("PK__Sale_Ite__B7BD2907B15C32B9");

            entity.ToTable("Sale_Items");

            entity.Property(e => e.SaleItemId).HasColumnName("sale_item_id");
            // OriginalPrice is used only in the POS UI and receipts; it is not stored in the current database schema.
            // Ignore this property so EF Core does not expect an "original_price" column.
            entity.Ignore(e => e.OriginalPrice);
            entity.Property(e => e.Price)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("price");
            entity.Property(e => e.ProductId).HasColumnName("product_id");
            entity.Property(e => e.Quantity).HasColumnName("quantity");
            entity.Property(e => e.SaleId).HasColumnName("sale_id");

            entity.HasOne(d => d.Product).WithMany(p => p.SaleItems)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Sale_Item__produ__57DD0BE4");

            entity.HasOne(d => d.Sale).WithMany(p => p.SaleItems)
                .HasForeignKey(d => d.SaleId)
                .HasConstraintName("FK__Sale_Item__sale___56E8E7AB");
        });

        modelBuilder.Entity<Subscription>(entity =>
        {
            entity.HasKey(e => e.SubscriptionId).HasName("PK__Subscrip__863A7EC12C5B4C69");

            entity.Property(e => e.SubscriptionId).HasColumnName("subscription_id");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.EndDate).HasColumnName("end_date");
            entity.Property(e => e.PaymentMethod)
                .HasMaxLength(20)
                .HasColumnName("payment_method");
            entity.Property(e => e.PlanId).HasColumnName("plan_id");
            entity.Property(e => e.StartDate).HasColumnName("start_date");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");

            entity.HasOne(d => d.Company).WithMany(p => p.Subscriptions)
                .HasForeignKey(d => d.CompanyId)
                .HasConstraintName("FK__Subscript__compa__5AB9788F");

            entity.HasOne(d => d.Plan).WithMany(p => p.Subscriptions)
                .HasForeignKey(d => d.PlanId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Subscript__plan___5BAD9CC8");
        });

        modelBuilder.Entity<SubscriptionPlan>(entity =>
        {
            entity.HasKey(e => e.PlanId).HasName("PK__Subscrip__BE9F8F1D0CC64F4F");

            entity.ToTable("Subscription_Plans");

            entity.HasIndex(e => e.PlanName, "UQ__Subscrip__BF5B8C43689DEF39").IsUnique();

            entity.Property(e => e.PlanId).HasColumnName("plan_id");
            entity.Property(e => e.DurationDays).HasColumnName("duration_days");
            entity.Property(e => e.EnabledModules)
                .HasMaxLength(255)
                .HasColumnName("enabled_modules");
            entity.Property(e => e.IsActive)
                .HasDefaultValue(true)
                .HasColumnName("is_active");
            entity.Property(e => e.PlanName)
                .HasMaxLength(30)
                .HasColumnName("plan_name");
            entity.Property(e => e.Price)
                .HasColumnType("decimal(7, 2)")
                .HasColumnName("price");
        });

        modelBuilder.Entity<Supplier>(entity =>
        {
            entity.HasKey(e => e.SupplierId).HasName("PK__Supplier__6EE594E878858F47");

            entity.Property(e => e.SupplierId).HasColumnName("supplier_id");
            entity.Property(e => e.Address)
                .HasMaxLength(100)
                .HasColumnName("address");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.ContactPerson)
                .HasMaxLength(100)
                .HasColumnName("contact_person");
            entity.Property(e => e.Email)
                .HasMaxLength(100)
                .HasColumnName("email");
            entity.Property(e => e.ContactNumber)
                .HasMaxLength(30)
                .HasColumnName("contact_number");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValue("active")
                .HasColumnName("status");
            entity.Property(e => e.SupplierName)
                .HasMaxLength(60)
                .HasColumnName("supplier_name");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getutcdate())")
                .HasColumnName("created_at");

            entity.HasOne(d => d.Company).WithMany(p => p.Suppliers)
                .HasForeignKey(d => d.CompanyId)
                .HasConstraintName("FK__Suppliers__compa__625A9A57");
        });

        modelBuilder.Entity<SupplierPayment>(entity =>
        {
            entity.HasKey(e => e.SupplierPaymentId).HasName("PK__Supplier__B6B47DA5E21D01CF");

            entity.ToTable("Supplier_Payments");

            entity.Property(e => e.SupplierPaymentId).HasColumnName("supplier_payment_id");
            entity.Property(e => e.Amount)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("amount");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.DueDate).HasColumnName("due_date");
            entity.Property(e => e.PaymentDate).HasColumnName("payment_date");
            entity.Property(e => e.PaymentMethod)
                .HasMaxLength(20)
                .HasColumnName("payment_method");
            entity.Property(e => e.PurchaseOrderId).HasColumnName("purchase_order_id");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");
            entity.Property(e => e.SupplierId).HasColumnName("supplier_id");

            entity.HasOne(d => d.Company).WithMany(p => p.SupplierPayments)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Supplier___compa__5CA1C101");

            entity.HasOne(d => d.PurchaseOrder).WithMany(p => p.SupplierPayments)
                .HasForeignKey(d => d.PurchaseOrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Supplier___purch__5E8A0973");

            entity.HasOne(d => d.Supplier).WithMany(p => p.SupplierPayments)
                .HasForeignKey(d => d.SupplierId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Supplier___suppl__5D95E53A");
        });

        modelBuilder.Entity<SupplierRequest>(entity =>
        {
            entity.HasKey(e => e.RequestId).HasName("PK__Supplier__18D3B90FEFFA7928");

            entity.ToTable("Supplier_Requests");

            entity.Property(e => e.RequestId).HasColumnName("request_id");
            entity.Property(e => e.Address)
                .HasMaxLength(100)
                .HasColumnName("address");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.ContactInfo)
                .HasMaxLength(80)
                .HasColumnName("contact_info");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.Notes)
                .HasMaxLength(255)
                .HasColumnName("notes");
            entity.Property(e => e.Reason)
                .HasMaxLength(255)
                .HasColumnName("reason");
            entity.Property(e => e.RequestedBy).HasColumnName("requested_by");
            entity.Property(e => e.ReviewedAt).HasColumnName("reviewed_at");
            entity.Property(e => e.ReviewedBy).HasColumnName("reviewed_by");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasColumnName("status");
            entity.Property(e => e.SupplierName)
                .HasMaxLength(60)
                .HasColumnName("supplier_name");

            entity.HasOne(d => d.Company).WithMany(p => p.SupplierRequests)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Supplier___compa__5F7E2DAC");

            entity.HasOne(d => d.RequestedByNavigation).WithMany(p => p.SupplierRequestRequestedByNavigations)
                .HasForeignKey(d => d.RequestedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Supplier___reque__607251E5");

            entity.HasOne(d => d.ReviewedByNavigation).WithMany(p => p.SupplierRequestReviewedByNavigations)
                .HasForeignKey(d => d.ReviewedBy)
                .HasConstraintName("FK__Supplier___revie__6166761E");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.UserId).HasName("PK__Users__B9BE370FD2254891");

            entity.HasIndex(e => e.Email, "UQ__Users__AB6E6164D7DFD0DD").IsUnique();

            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.Property(e => e.CompanyId).HasColumnName("company_id");
            entity.Property(e => e.ContactNumber)
                .HasMaxLength(11)
                .HasColumnName("contact_number");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnName("created_at");
            entity.Property(e => e.Email)
                .HasMaxLength(80)
                .HasColumnName("email");
            entity.Property(e => e.FullName)
                .HasMaxLength(60)
                .HasColumnName("full_name");
            entity.Property(e => e.GoogleEmail)
                .HasMaxLength(120)
                .HasColumnName("GoogleEmail");
            entity.Property(e => e.GoogleLinkedAt)
                .HasColumnName("GoogleLinkedAt");
            entity.Property(e => e.GoogleSubject)
                .HasMaxLength(128)
                .HasColumnName("GoogleSubject");
            entity.Property(e => e.IsActive)
                .HasDefaultValue(true)
                .HasColumnName("is_active");
            entity.Property(e => e.PasswordHash)
                .HasMaxLength(255)
                .HasColumnName("password_hash");
            entity.Property(e => e.Role)
                .HasMaxLength(30)
                .HasColumnName("role");

            entity.HasOne(d => d.Company).WithMany(p => p.Users)
                .HasForeignKey(d => d.CompanyId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK_Users_Company");
        });

        modelBuilder.Entity<AccountingRecord>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.ToTable("AccountingRecords");
            entity.HasIndex(e => new { e.CompanyId, e.RecordKey }).IsUnique();
            entity.Property(e => e.RecordKey).HasMaxLength(100).IsRequired();
            entity.Property(e => e.Data).HasColumnType("nvarchar(max)").HasDefaultValue("[]");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("getutcdate()");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
