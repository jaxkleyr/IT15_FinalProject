using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IT15_Backend.Migrations
{
    /// <inheritdoc />
    public partial class gmailLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AccountingRecords",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    CompanyId = table.Column<int>(type: "int", nullable: false),
                    RecordKey = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Data = table.Column<string>(type: "nvarchar(max)", nullable: false, defaultValue: "[]"),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "getutcdate()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AccountingRecords", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Companies",
                columns: table => new
                {
                    company_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_name = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    address = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    contact_email = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    contact_number = table.Column<string>(type: "nvarchar(11)", maxLength: 11, nullable: false),
                    logo_url = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: "trial"),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Companie__3E2672358B819F81", x => x.company_id);
                });

            migrationBuilder.CreateTable(
                name: "Subscription_Plans",
                columns: table => new
                {
                    plan_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    plan_name = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    price = table.Column<decimal>(type: "decimal(7,2)", nullable: false),
                    duration_days = table.Column<int>(type: "int", nullable: false),
                    enabled_modules = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true),
                    is_active = table.Column<bool>(type: "bit", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Subscrip__BE9F8F1D0CC64F4F", x => x.plan_id);
                });

            migrationBuilder.CreateTable(
                name: "Accounting_Transactions",
                columns: table => new
                {
                    transaction_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    reference_type = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    reference_id = table.Column<int>(type: "int", nullable: false),
                    amount = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    transaction_type = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: "approved"),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())"),
                    description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    justification = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    authorized_by = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Accounti__85C600AFE39D60BC", x => x.transaction_id);
                    table.ForeignKey(
                        name: "FK__Accountin__compa__3D2915A8",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                });

            migrationBuilder.CreateTable(
                name: "Brands",
                columns: table => new
                {
                    brand_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    brand_name = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: "active"),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: true, defaultValueSql: "(getutcdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Brands__5E5A8E2743C24F14", x => x.brand_id);
                    table.ForeignKey(
                        name: "FK__Brands__company___40058253",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Categories",
                columns: table => new
                {
                    category_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    category_name = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: "active"),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: true, defaultValueSql: "(getutcdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Categori__D54EE9B49739BC72", x => x.category_id);
                    table.ForeignKey(
                        name: "FK__Categorie__compa__41EDCAC5",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Company_Settings",
                columns: table => new
                {
                    company_id = table.Column<int>(type: "int", nullable: false),
                    tax_rate = table.Column<decimal>(type: "decimal(5,2)", nullable: false),
                    receipt_footer = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    currency = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false, defaultValue: "PHP"),
                    timezone = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false, defaultValue: "Asia/Manila"),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Company___3E2672353B0D8BE0", x => x.company_id);
                    table.ForeignKey(
                        name: "FK_Settings_Company",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Petty_Cash_Fund",
                columns: table => new
                {
                    company_id = table.Column<int>(type: "int", nullable: false),
                    current_balance = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    fund_ceiling = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    updated_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Petty_Ca__3E26723554CECB48", x => x.company_id);
                    table.ForeignKey(
                        name: "FK__Petty_Cas__compa__498EEC8D",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Suppliers",
                columns: table => new
                {
                    supplier_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    supplier_name = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    contact_person = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    email = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    contact_number = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: true),
                    address = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: "active"),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: true, defaultValueSql: "(getutcdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Supplier__6EE594E878858F47", x => x.supplier_id);
                    table.ForeignKey(
                        name: "FK__Suppliers__compa__625A9A57",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    user_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: true),
                    full_name = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    email = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    contact_number = table.Column<string>(type: "nvarchar(11)", maxLength: 11, nullable: false),
                    password_hash = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    role = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    is_active = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                    ProfileImageUrl = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    GoogleSubject = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: true),
                    GoogleEmail = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    GoogleLinkedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Users__B9BE370FD2254891", x => x.user_id);
                    table.ForeignKey(
                        name: "FK_Users_Company",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Subscriptions",
                columns: table => new
                {
                    subscription_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    plan_id = table.Column<int>(type: "int", nullable: false),
                    start_date = table.Column<DateOnly>(type: "date", nullable: false),
                    end_date = table.Column<DateOnly>(type: "date", nullable: false),
                    payment_method = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Subscrip__863A7EC12C5B4C69", x => x.subscription_id);
                    table.ForeignKey(
                        name: "FK__Subscript__compa__5AB9788F",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK__Subscript__plan___5BAD9CC8",
                        column: x => x.plan_id,
                        principalTable: "Subscription_Plans",
                        principalColumn: "plan_id");
                });

            migrationBuilder.CreateTable(
                name: "Products",
                columns: table => new
                {
                    product_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    category_id = table.Column<int>(type: "int", nullable: false),
                    brand_id = table.Column<int>(type: "int", nullable: false),
                    product_name = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    cost_price = table.Column<decimal>(type: "decimal(7,2)", nullable: false),
                    selling_price = table.Column<decimal>(type: "decimal(7,2)", nullable: false),
                    expiry_date = table.Column<DateOnly>(type: "date", nullable: true),
                    current_stock = table.Column<int>(type: "int", nullable: false),
                    min_level = table.Column<int>(type: "int", nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: "active"),
                    image_url = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Products__47027DF5066BBAD4", x => x.product_id);
                    table.ForeignKey(
                        name: "FK__Products__brand___4F47C5E3",
                        column: x => x.brand_id,
                        principalTable: "Brands",
                        principalColumn: "brand_id");
                    table.ForeignKey(
                        name: "FK__Products__catego__4E53A1AA",
                        column: x => x.category_id,
                        principalTable: "Categories",
                        principalColumn: "category_id");
                    table.ForeignKey(
                        name: "FK__Products__compan__4D5F7D71",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Audit_Logs",
                columns: table => new
                {
                    audit_log_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    user_id = table.Column<int>(type: "int", nullable: false),
                    company_id = table.Column<int>(type: "int", nullable: true),
                    module_name = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    submodule_name = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: true),
                    action_type = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    reference_id = table.Column<int>(type: "int", nullable: true),
                    details = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Audit_Lo__6031F9F8A9E202DF", x => x.audit_log_id);
                    table.ForeignKey(
                        name: "FK__Audit_Log__compa__3F115E1A",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                    table.ForeignKey(
                        name: "FK__Audit_Log__user___3E1D39E1",
                        column: x => x.user_id,
                        principalTable: "Users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "Cash_Sessions",
                columns: table => new
                {
                    cash_session_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    user_id = table.Column<int>(type: "int", nullable: false),
                    opening_cash = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    closing_cash = table.Column<decimal>(type: "decimal(10,2)", nullable: true),
                    expected_closing = table.Column<decimal>(type: "decimal(10,2)", nullable: true),
                    variance = table.Column<decimal>(type: "decimal(10,2)", nullable: true),
                    opened_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())"),
                    closed_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: "open"),
                    verified_status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: true),
                    verified_by_name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    verified_at = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Cash_Ses__7CE54E243318E214", x => x.cash_session_id);
                    table.ForeignKey(
                        name: "FK__Cash_Sess__user___40F9A68C",
                        column: x => x.user_id,
                        principalTable: "Users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "Expenses",
                columns: table => new
                {
                    expense_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    expense_date = table.Column<DateOnly>(type: "date", nullable: false),
                    category = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    description = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    amount = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    payment_method = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    receipt_attached = table.Column<bool>(type: "bit", nullable: false),
                    receipt_url = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    created_by = table.Column<int>(type: "int", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Expenses__404B6A6B86E37D88", x => x.expense_id);
                    table.ForeignKey(
                        name: "FK__Expenses__compan__43D61337",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                    table.ForeignKey(
                        name: "FK__Expenses__create__44CA3770",
                        column: x => x.created_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "Password_Reset_Tokens",
                columns: table => new
                {
                    password_reset_token_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    user_id = table.Column<int>(type: "int", nullable: false),
                    token_hash = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: false),
                    expires_at = table.Column<DateTime>(type: "datetime2", nullable: false),
                    used_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getutcdate())"),
                    requested_ip = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                    requested_user_agent = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Password_Reset_Tokens", x => x.password_reset_token_id);
                    table.ForeignKey(
                        name: "FK_Password_Reset_Tokens_Users",
                        column: x => x.user_id,
                        principalTable: "Users",
                        principalColumn: "user_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Permission_Requests",
                columns: table => new
                {
                    request_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    requested_by = table.Column<int>(type: "int", nullable: false),
                    request_type = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    notes = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Permissi__18D3B90F135802FB", x => x.request_id);
                    table.ForeignKey(
                        name: "FK__Permissio__compa__47A6A41B",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                    table.ForeignKey(
                        name: "FK__Permissio__reque__489AC854",
                        column: x => x.requested_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "Petty_Cash_Transactions",
                columns: table => new
                {
                    petty_cash_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    transaction_date = table.Column<DateOnly>(type: "date", nullable: false),
                    description = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    amount = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    type = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    requested_by = table.Column<int>(type: "int", nullable: true),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    approved_by = table.Column<int>(type: "int", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())"),
                    receipt_url = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Petty_Ca__34DB23C656FE238B", x => x.petty_cash_id);
                    table.ForeignKey(
                        name: "FK__Petty_Cas__appro__4C6B5938",
                        column: x => x.approved_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "FK__Petty_Cas__compa__4A8310C6",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                    table.ForeignKey(
                        name: "FK__Petty_Cas__reque__4B7734FF",
                        column: x => x.requested_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "Purchase_Orders",
                columns: table => new
                {
                    purchase_order_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    supplier_id = table.Column<int>(type: "int", nullable: false),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    created_by = table.Column<int>(type: "int", nullable: false),
                    total_amount = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Purchase__AFCA88E61894D611", x => x.purchase_order_id);
                    table.ForeignKey(
                        name: "FK__Purchase___compa__531856C7",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                    table.ForeignKey(
                        name: "FK__Purchase___creat__540C7B00",
                        column: x => x.created_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "FK__Purchase___suppl__5224328E",
                        column: x => x.supplier_id,
                        principalTable: "Suppliers",
                        principalColumn: "supplier_id");
                });

            migrationBuilder.CreateTable(
                name: "Sales",
                columns: table => new
                {
                    sale_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    cashier_id = table.Column<int>(type: "int", nullable: false),
                    total_amount = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    payment_method = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    sale_date = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())"),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Sales__E1EB00B236AFF293", x => x.sale_id);
                    table.ForeignKey(
                        name: "FK__Sales__cashier_i__59C55456",
                        column: x => x.cashier_id,
                        principalTable: "Users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "FK__Sales__company_i__58D1301D",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                });

            migrationBuilder.CreateTable(
                name: "Supplier_Requests",
                columns: table => new
                {
                    request_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    requested_by = table.Column<int>(type: "int", nullable: false),
                    supplier_name = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    contact_info = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    address = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    reason = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    reviewed_by = table.Column<int>(type: "int", nullable: true),
                    reviewed_at = table.Column<DateTime>(type: "datetime2", nullable: true),
                    notes = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Supplier__18D3B90FEFFA7928", x => x.request_id);
                    table.ForeignKey(
                        name: "FK__Supplier___compa__5F7E2DAC",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                    table.ForeignKey(
                        name: "FK__Supplier___reque__607251E5",
                        column: x => x.requested_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "FK__Supplier___revie__6166761E",
                        column: x => x.reviewed_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateTable(
                name: "Inventory_Movements",
                columns: table => new
                {
                    inventory_movement_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    product_id = table.Column<int>(type: "int", nullable: false),
                    quantity_change = table.Column<int>(type: "int", nullable: false),
                    movement_type = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    reference_type = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: true),
                    reference_id = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    created_by = table.Column<int>(type: "int", nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Inventor__31F1B986B7306BF6", x => x.inventory_movement_id);
                    table.ForeignKey(
                        name: "FK__Inventory__creat__46B27FE2",
                        column: x => x.created_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "FK__Inventory__produ__45BE5BA9",
                        column: x => x.product_id,
                        principalTable: "Products",
                        principalColumn: "product_id");
                });

            migrationBuilder.CreateTable(
                name: "Purchase_Order_Items",
                columns: table => new
                {
                    po_item_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    purchase_order_id = table.Column<int>(type: "int", nullable: false),
                    product_id = table.Column<int>(type: "int", nullable: false),
                    quantity = table.Column<int>(type: "int", nullable: false),
                    unit_cost = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    line_total = table.Column<decimal>(type: "decimal(10,2)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Purchase__E2A58305265E31BB", x => x.po_item_id);
                    table.ForeignKey(
                        name: "FK__Purchase___produ__51300E55",
                        column: x => x.product_id,
                        principalTable: "Products",
                        principalColumn: "product_id");
                    table.ForeignKey(
                        name: "FK__Purchase___purch__503BEA1C",
                        column: x => x.purchase_order_id,
                        principalTable: "Purchase_Orders",
                        principalColumn: "purchase_order_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Supplier_Payments",
                columns: table => new
                {
                    supplier_payment_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    company_id = table.Column<int>(type: "int", nullable: false),
                    supplier_id = table.Column<int>(type: "int", nullable: false),
                    purchase_order_id = table.Column<int>(type: "int", nullable: false),
                    amount = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    payment_method = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    due_date = table.Column<DateOnly>(type: "date", nullable: false),
                    payment_date = table.Column<DateOnly>(type: "date", nullable: true),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Supplier__B6B47DA5E21D01CF", x => x.supplier_payment_id);
                    table.ForeignKey(
                        name: "FK__Supplier___compa__5CA1C101",
                        column: x => x.company_id,
                        principalTable: "Companies",
                        principalColumn: "company_id");
                    table.ForeignKey(
                        name: "FK__Supplier___purch__5E8A0973",
                        column: x => x.purchase_order_id,
                        principalTable: "Purchase_Orders",
                        principalColumn: "purchase_order_id");
                    table.ForeignKey(
                        name: "FK__Supplier___suppl__5D95E53A",
                        column: x => x.supplier_id,
                        principalTable: "Suppliers",
                        principalColumn: "supplier_id");
                });

            migrationBuilder.CreateTable(
                name: "Refunds",
                columns: table => new
                {
                    refund_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    sale_id = table.Column<int>(type: "int", nullable: false),
                    amount = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    reason = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    approved_by = table.Column<int>(type: "int", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(getdate())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Refunds__897E9EA3723C4D66", x => x.refund_id);
                    table.ForeignKey(
                        name: "FK__Refunds__approve__55F4C372",
                        column: x => x.approved_by,
                        principalTable: "Users",
                        principalColumn: "user_id");
                    table.ForeignKey(
                        name: "FK__Refunds__sale_id__55009F39",
                        column: x => x.sale_id,
                        principalTable: "Sales",
                        principalColumn: "sale_id");
                });

            migrationBuilder.CreateTable(
                name: "Sale_Items",
                columns: table => new
                {
                    sale_item_id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    sale_id = table.Column<int>(type: "int", nullable: false),
                    product_id = table.Column<int>(type: "int", nullable: false),
                    quantity = table.Column<int>(type: "int", nullable: false),
                    price = table.Column<decimal>(type: "decimal(10,2)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Sale_Ite__B7BD2907B15C32B9", x => x.sale_item_id);
                    table.ForeignKey(
                        name: "FK__Sale_Item__produ__57DD0BE4",
                        column: x => x.product_id,
                        principalTable: "Products",
                        principalColumn: "product_id");
                    table.ForeignKey(
                        name: "FK__Sale_Item__sale___56E8E7AB",
                        column: x => x.sale_id,
                        principalTable: "Sales",
                        principalColumn: "sale_id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Accounting_Transactions_company_id",
                table: "Accounting_Transactions",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_AccountingRecords_CompanyId_RecordKey",
                table: "AccountingRecords",
                columns: new[] { "CompanyId", "RecordKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Audit_Logs_company_id",
                table: "Audit_Logs",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Audit_Logs_user_id",
                table: "Audit_Logs",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "IX_Brands_company_id",
                table: "Brands",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Cash_Sessions_user_id",
                table: "Cash_Sessions",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "IX_Categories_company_id",
                table: "Categories",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "UQ__Companie__8262A9CF93AEE454",
                table: "Companies",
                column: "contact_email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Expenses_company_id",
                table: "Expenses",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Expenses_created_by",
                table: "Expenses",
                column: "created_by");

            migrationBuilder.CreateIndex(
                name: "IX_Inventory_Movements_created_by",
                table: "Inventory_Movements",
                column: "created_by");

            migrationBuilder.CreateIndex(
                name: "IX_Inventory_Movements_product_id",
                table: "Inventory_Movements",
                column: "product_id");

            migrationBuilder.CreateIndex(
                name: "IX_Password_Reset_Tokens_User_Expiry",
                table: "Password_Reset_Tokens",
                columns: new[] { "user_id", "expires_at" });

            migrationBuilder.CreateIndex(
                name: "UX_Password_Reset_Tokens_Token_Hash",
                table: "Password_Reset_Tokens",
                column: "token_hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Permission_Requests_company_id",
                table: "Permission_Requests",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Permission_Requests_requested_by",
                table: "Permission_Requests",
                column: "requested_by");

            migrationBuilder.CreateIndex(
                name: "IX_Petty_Cash_Transactions_approved_by",
                table: "Petty_Cash_Transactions",
                column: "approved_by");

            migrationBuilder.CreateIndex(
                name: "IX_Petty_Cash_Transactions_company_id",
                table: "Petty_Cash_Transactions",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Petty_Cash_Transactions_requested_by",
                table: "Petty_Cash_Transactions",
                column: "requested_by");

            migrationBuilder.CreateIndex(
                name: "IX_Products_brand_id",
                table: "Products",
                column: "brand_id");

            migrationBuilder.CreateIndex(
                name: "IX_Products_category_id",
                table: "Products",
                column: "category_id");

            migrationBuilder.CreateIndex(
                name: "IX_Products_company_id",
                table: "Products",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Purchase_Order_Items_product_id",
                table: "Purchase_Order_Items",
                column: "product_id");

            migrationBuilder.CreateIndex(
                name: "IX_Purchase_Order_Items_purchase_order_id",
                table: "Purchase_Order_Items",
                column: "purchase_order_id");

            migrationBuilder.CreateIndex(
                name: "IX_Purchase_Orders_company_id",
                table: "Purchase_Orders",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Purchase_Orders_created_by",
                table: "Purchase_Orders",
                column: "created_by");

            migrationBuilder.CreateIndex(
                name: "IX_Purchase_Orders_supplier_id",
                table: "Purchase_Orders",
                column: "supplier_id");

            migrationBuilder.CreateIndex(
                name: "IX_Refunds_approved_by",
                table: "Refunds",
                column: "approved_by");

            migrationBuilder.CreateIndex(
                name: "IX_Refunds_sale_id",
                table: "Refunds",
                column: "sale_id");

            migrationBuilder.CreateIndex(
                name: "IX_Sale_Items_product_id",
                table: "Sale_Items",
                column: "product_id");

            migrationBuilder.CreateIndex(
                name: "IX_Sale_Items_sale_id",
                table: "Sale_Items",
                column: "sale_id");

            migrationBuilder.CreateIndex(
                name: "IX_Sales_cashier_id",
                table: "Sales",
                column: "cashier_id");

            migrationBuilder.CreateIndex(
                name: "IX_Sales_company_id",
                table: "Sales",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "UQ__Subscrip__BF5B8C43689DEF39",
                table: "Subscription_Plans",
                column: "plan_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Subscriptions_company_id",
                table: "Subscriptions",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Subscriptions_plan_id",
                table: "Subscriptions",
                column: "plan_id");

            migrationBuilder.CreateIndex(
                name: "IX_Supplier_Payments_company_id",
                table: "Supplier_Payments",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Supplier_Payments_purchase_order_id",
                table: "Supplier_Payments",
                column: "purchase_order_id");

            migrationBuilder.CreateIndex(
                name: "IX_Supplier_Payments_supplier_id",
                table: "Supplier_Payments",
                column: "supplier_id");

            migrationBuilder.CreateIndex(
                name: "IX_Supplier_Requests_company_id",
                table: "Supplier_Requests",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Supplier_Requests_requested_by",
                table: "Supplier_Requests",
                column: "requested_by");

            migrationBuilder.CreateIndex(
                name: "IX_Supplier_Requests_reviewed_by",
                table: "Supplier_Requests",
                column: "reviewed_by");

            migrationBuilder.CreateIndex(
                name: "IX_Suppliers_company_id",
                table: "Suppliers",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "IX_Users_company_id",
                table: "Users",
                column: "company_id");

            migrationBuilder.CreateIndex(
                name: "UQ__Users__AB6E6164D7DFD0DD",
                table: "Users",
                column: "email",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Accounting_Transactions");

            migrationBuilder.DropTable(
                name: "AccountingRecords");

            migrationBuilder.DropTable(
                name: "Audit_Logs");

            migrationBuilder.DropTable(
                name: "Cash_Sessions");

            migrationBuilder.DropTable(
                name: "Company_Settings");

            migrationBuilder.DropTable(
                name: "Expenses");

            migrationBuilder.DropTable(
                name: "Inventory_Movements");

            migrationBuilder.DropTable(
                name: "Password_Reset_Tokens");

            migrationBuilder.DropTable(
                name: "Permission_Requests");

            migrationBuilder.DropTable(
                name: "Petty_Cash_Fund");

            migrationBuilder.DropTable(
                name: "Petty_Cash_Transactions");

            migrationBuilder.DropTable(
                name: "Purchase_Order_Items");

            migrationBuilder.DropTable(
                name: "Refunds");

            migrationBuilder.DropTable(
                name: "Sale_Items");

            migrationBuilder.DropTable(
                name: "Subscriptions");

            migrationBuilder.DropTable(
                name: "Supplier_Payments");

            migrationBuilder.DropTable(
                name: "Supplier_Requests");

            migrationBuilder.DropTable(
                name: "Products");

            migrationBuilder.DropTable(
                name: "Sales");

            migrationBuilder.DropTable(
                name: "Subscription_Plans");

            migrationBuilder.DropTable(
                name: "Purchase_Orders");

            migrationBuilder.DropTable(
                name: "Brands");

            migrationBuilder.DropTable(
                name: "Categories");

            migrationBuilder.DropTable(
                name: "Users");

            migrationBuilder.DropTable(
                name: "Suppliers");

            migrationBuilder.DropTable(
                name: "Companies");
        }
    }
}
