using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IT15_Backend.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddProfileImageUrlToUsers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "contact_info",
                table: "Suppliers");

            migrationBuilder.DropColumn(
                name: "received_at",
                table: "Purchase_Orders");

            migrationBuilder.AddColumn<string>(
                name: "ProfileImageUrl",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "contact_number",
                table: "Suppliers",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "contact_person",
                table: "Suppliers",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "created_at",
                table: "Suppliers",
                type: "datetime2",
                nullable: true,
                defaultValueSql: "(getutcdate())");

            migrationBuilder.AddColumn<string>(
                name: "email",
                table: "Suppliers",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "receipt_url",
                table: "Petty_Cash_Transactions",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "receipt_url",
                table: "Expenses",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "address",
                table: "Companies",
                type: "nvarchar(255)",
                maxLength: 255,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(100)",
                oldMaxLength: 100);

            migrationBuilder.AddColumn<DateTime>(
                name: "verified_at",
                table: "Cash_Sessions",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "verified_by_name",
                table: "Cash_Sessions",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "verified_status",
                table: "Cash_Sessions",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "authorized_by",
                table: "Accounting_Transactions",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "description",
                table: "Accounting_Transactions",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "justification",
                table: "Accounting_Transactions",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "status",
                table: "Accounting_Transactions",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "approved");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ProfileImageUrl",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "contact_number",
                table: "Suppliers");

            migrationBuilder.DropColumn(
                name: "contact_person",
                table: "Suppliers");

            migrationBuilder.DropColumn(
                name: "created_at",
                table: "Suppliers");

            migrationBuilder.DropColumn(
                name: "email",
                table: "Suppliers");

            migrationBuilder.DropColumn(
                name: "receipt_url",
                table: "Petty_Cash_Transactions");

            migrationBuilder.DropColumn(
                name: "receipt_url",
                table: "Expenses");

            migrationBuilder.DropColumn(
                name: "verified_at",
                table: "Cash_Sessions");

            migrationBuilder.DropColumn(
                name: "verified_by_name",
                table: "Cash_Sessions");

            migrationBuilder.DropColumn(
                name: "verified_status",
                table: "Cash_Sessions");

            migrationBuilder.DropColumn(
                name: "authorized_by",
                table: "Accounting_Transactions");

            migrationBuilder.DropColumn(
                name: "description",
                table: "Accounting_Transactions");

            migrationBuilder.DropColumn(
                name: "justification",
                table: "Accounting_Transactions");

            migrationBuilder.DropColumn(
                name: "status",
                table: "Accounting_Transactions");

            migrationBuilder.AddColumn<string>(
                name: "contact_info",
                table: "Suppliers",
                type: "nvarchar(80)",
                maxLength: 80,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateTime>(
                name: "received_at",
                table: "Purchase_Orders",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "address",
                table: "Companies",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(255)",
                oldMaxLength: 255);
        }
    }
}
