# POSÉRA — Module & Submodule Descriptions by User Role

> **System:** POSÉRA Point-of-Sale & ERP Application  
> **Stack:** React 19 + Vite · ASP.NET Core 8 · MySQL  
> **Last Updated:** March 2026

---

## Table of Contents

1. [Super Admin](#1-super-admin)
2. [Admin (Store Owner)](#2-admin-store-owner)
3. [Manager](#3-manager)
4. [Cashier](#4-cashier)
5. [Accounting](#5-accounting)

---

## 1. Super Admin

> The Super Admin is the highest-level system administrator responsible for overseeing the entire POSÉRA platform — managing all registered stores, user accounts, subscriptions, and system health across all tenants.

---

### Dashboard

Provides a real-time, platform-wide overview of the entire POSÉRA ecosystem. Displays KPI cards showing total registered stores, active subscriptions, total platform revenue, and critical alerts. Includes interactive charts (bar, line, and pie) for revenue trends, store signup growth, and subscription distribution. Supports daily, monthly, and annual granularity filters.

---

### User Management

Central hub for managing all system-level user accounts and access requests.

#### Super Admin Accounts
View, create, edit, archive, and restore Super Admin user accounts. Super Admin accounts have platform-wide access and are managed exclusively here.

#### Admin Accounts
View, create, edit, archive, and restore Admin (Store Owner) accounts. Each Admin account is tied to a registered store and manages their own employees and operations.

#### Permission Requests
Review and act on profile update and store information change requests submitted by Admin (Store Owner) accounts. The Super Admin can approve or reject each request, with a before/after comparison of the proposed changes shown directly in the approval dialog.

---

### Store Management

View and manage all stores registered on the POSÉRA platform. Displays store details including name, location, subscription plan, status, and owner. The Super Admin can monitor store activity and manage store records from a single centralized list.

---

### Subscriptions

Controls the platform's subscription tier system and module configuration.

#### Plans & Pricing
Create, view, edit, and manage subscription plans (e.g., Basic, Standard, Premium). Each plan defines pricing, billing cycle, and the set of system modules available to stores on that plan.

#### System Modules
Define and manage the individual feature modules available on the platform (e.g., Inventory, Sales, Purchases, Reports, Audit). Modules are assigned to subscription plans and act as access gates — stores can only use modules included in their active plan.

---

### Reports

Platform-wide analytical reports accessible only to the Super Admin.

#### Financial
Aggregated financial overview across all stores — platform revenue, subscription income, and overall financial performance metrics.

#### Growth
Tracks store signup trends, subscriber growth over time, and platform expansion metrics to identify growth patterns.

#### Health
Shows the operational health of the platform — active vs. inactive stores, subscription expiry alerts, overdue payments, and overall system stability indicators.

---

### Audit Logs

A global, searchable, and filterable log of all significant actions performed by all users across every store on the platform. Records include the user, role, action type, module, and timestamp. Exportable to PDF. Used for security monitoring, compliance, and traceability.

---

## 2. Admin (Store Owner)

> The Admin is the store owner responsible for managing their own store's operations, employees, products, suppliers, and billing. They report to the Super Admin for profile or store information changes.

---

### Dashboard

Displays a store-level operational overview — KPI cards for revenue, total transactions, low-stock alerts, and pending purchase orders. Includes sales trend charts and performance summaries scoped to the store.

---

### Employee Management

Manages all staff accounts registered under the store.

#### Manager
View, create, edit, archive, and restore Manager accounts for the store. Managers handle inventory, suppliers, and purchasing.

#### Cashier
View, create, edit, archive, and restore Cashier accounts. Cashiers operate the POS terminal and process transactions.

#### Accounting
View, create, edit, archive, and restore Accounting staff accounts. Accounting personnel handle financial tracking and reporting.

#### Permission Requests
Review profile update requests submitted by the Admin's own employees (managers, cashiers, accountants). These requests are escalated to the Super Admin for final approval; this view shows their status.

---

### Product Management

Manages the catalog structure used across all products in the store.

#### Categories
Create, edit, and delete product categories (e.g., Beverages, Snacks). Categories are used to organize products in the catalog and POS.

#### Brands
Create, edit, and delete product brands (e.g., Coca-Cola, Nestle). Brands help classify products and support filtering and reporting.

---

### Supplier Management

Maintains a directory of all suppliers for the store. Admins can view, add, edit, and archive supplier records including contact information and supply terms.

---

### Subscription & Billing

Displays the store's current subscription plan, billing cycle, payment history, and active feature modules. The Admin can view plan details and subscription status. Upgrades or changes are coordinated through the Super Admin.

---

### Permission & Approval

Workflows for the Admin to review and act on requests submitted by store employees.

#### Price Change Request
Reviews dynamic pricing adjustment requests submitted by the Manager. The Admin can approve or reject proposed price changes before they take effect.

#### Discount Request
Reviews discount requests submitted for specific transactions or products. The Admin approves or rejects discounts before they are applied.

#### Supplier Requests
Reviews new supplier addition or modification requests submitted by the Manager. The Admin approves or rejects before the supplier record is created or updated.

---

### Audit Logs

A store-scoped audit trail of all actions performed by the Admin and their employees. Filterable by date range, user, and module. Exportable to PDF.

---

### Reports & Analytics

Consolidated reporting across all store roles and operational areas.

#### Manager Reports
Summarizes inventory movements, purchase orders, stock adjustments, and supplier activity performed by the store's managers.

#### Cashier Reports
Summarizes POS transactions, refunds, voids, and cash session details handled by cashiers.

#### Accounting Reports
Summarizes financial entries, expenses, petty cash usage, and reconciliation activities from the accounting team.

#### Purchase History
Full chronological history of all purchase orders placed with suppliers, including status, amounts, and delivery details.

#### Payment History
Records of all supplier payments and billing transactions, including payment date, method, and amount.

#### Inventory
Snapshot of current inventory levels, stock movements, and product availability across the store.

#### Transaction Oversight
A high-level view of all sales transactions across the store — amounts, cashiers, statuses, and time ranges.

#### Analytics
Visual store performance analytics — sales trends, best-selling products, revenue comparisons, and growth indicators.

---

## 3. Manager

> The Manager oversees day-to-day store operations including product management, inventory, supplier relations, purchasing, and cashier supervision. Access to specific modules depends on the store's active subscription plan.

---

### Dashboard

Displays store operations KPIs: low-stock alerts, pending purchase orders, total daily revenue, transaction count, and AI-generated insights. Includes a sales trend chart, inventory movement summary, price change requests, and expiry alerts for near-expiry stock.

---

### Products & Pricing

#### Product List
Full catalog of all products available in the store. Managers can add new products (with Cloudinary image upload), edit details (name, price, cost, reorder level, expiry), assign categories and brands, and archive or restore products.

#### Dynamic Pricing Requests
Submit price adjustment requests for approval by the Admin. Managers can also view the Algorithm-Suggested Requests table which automatically identifies products with low stock, near-expiry dates, or high-demand patterns and recommends price changes with priority levels (Critical, High, Medium).

---

### Inventory Management

#### Stock Overview
Real-time view of all product stock levels. Highlights products below their reorder threshold with low-stock badges. Includes stock history and supports filtering by category, brand, and status.

#### Expiry Monitoring
Lists all products with expiry dates, sorted by proximity to expiry. Color-coded urgency indicators (expired, critical, warning, ok) help managers prioritize action such as discounting or removing items.

#### Stock Adjustment
Manually record stock level changes (additions, damage write-offs, returns) with reason codes and notes. Each adjustment is logged for audit purposes.

---

### Suppliers & Purchasing

#### Supplier Directory
Maintains the full list of approved suppliers. Managers can view contact details, supply terms, and associated products. New supplier requests are submitted for Admin approval.

#### Purchase Orders & Restocking
Create and manage purchase orders sent to suppliers. Tracks order status (Draft, Submitted, Partially Received, Received, Cancelled). Managers can receive purchase orders and automatically update stock levels.

---

### Cashier & Transactions

#### Refund & Void Requests
Reviews refund and void requests raised by cashiers during POS sessions. The Manager approves or rejects these requests before they are processed.

---

### Analytics & Intelligence

#### Sales Trend Analysis
Line and bar charts showing daily, weekly, and monthly sales revenue trends. Identifies peak and low-performing periods to guide staffing and restocking decisions.

#### Pricing Impact Analysis
Evaluates the effect of approved price changes on sales volume and revenue. Compares product performance before and after price adjustments.

#### Waste Prediction
AI-assisted module that analyzes stock levels, expiry dates, and sales velocity to predict products at high risk of spoilage or write-off. Outputs a risk score and recommended action per product.

---

### Reports

#### Transaction Oversight
Comprehensive log of all completed POS transactions — amount, cashier, payment method, date, and status. Filterable and exportable to PDF.

#### Cashier Sessions
Lists all opened and closed cash sessions by cashier. Displays opening/closing cash amounts, total transactions, and any discrepancies.

#### Inventory Movement
Chronological log of all stock changes — purchases received, adjustments, sales deductions, and write-offs — with quantities and reasons.

#### Supplier & Purchasing
Summarizes supplier interactions, purchase order history, and fulfillment rates per supplier.

#### Purchase Order Report
Detailed breakdown of all purchase orders placed within a date range — supplier, items ordered, quantities, costs, and delivery status.

#### Store Sales & Performance
Aggregated store-wide sales report including revenue totals, top-selling products, sales by category, and period-over-period comparisons.

---

## 4. Cashier

> The Cashier operates the store's POS terminal and handles all customer-facing transactions — sales, product lookups, refunds, and cash session management.

---

### Dashboard

Shift-level KPI overview showing the cashier's personal performance for the current session: total transactions processed, revenue collected, refunds issued, and current session status. Includes a recent transactions list and a 30-day sales trend chart.

---

### Transactions

#### POS (Point of Sale)
The primary sales terminal. Cashiers search and add products to the cart, apply discounts, select payment methods (Cash, GCash, Card, PayMongo), process transactions, and print or view receipts. Supports split payments and quantity adjustments.

#### Product Lookup
Quick search tool to look up product details — price, stock level, barcode, description, and category — without opening a transaction. Used for customer inquiries.

#### Returns / Refunds
Submit a return or refund request for a previously completed transaction. The cashier selects the original transaction, specifies items and reason, and submits for Manager approval.

---

### Cash Session

Manage the cashier's working shift. Open a new cash session by declaring the opening cash amount. Close the session at end of shift by counting the cash drawer and submitting the closing amount. The system calculates expected vs. actual cash and flags any discrepancy.

---

### Reports

#### Sales Report
Summary of all sales transactions processed by the cashier within a selected date range. Shows transaction count, total revenue, payment method breakdown, and individual transaction details.

#### Returns Report
Lists all return and refund transactions processed or requested by the cashier. Shows original transaction reference, returned items, refund amount, and approval status.

#### Transaction History
Complete chronological transaction log for the cashier. Searchable and filterable by date, payment method, and status. Exportable to PDF.

---

## 5. Accounting

> The Accounting role handles all financial operations of the store — verifying sales, tracking expenses, managing petty cash, reconciling bank records, and producing financial statements and reports.

---

### Dashboard

Financial overview dashboard showing today's sales revenue, total approved expenses, pending petty cash entries, and net cash position. Includes a summary of recent financial activity and alerts for unverified transactions or outstanding approvals.

---

### Approvals

Review and approve or reject financial documents submitted for accounting sign-off.

#### Returns
Review return and refund transactions flagged for accounting approval. Ensures refunds are correctly recorded before they affect the financial books.

#### Purchase Orders
Review completed purchase orders to verify received amounts match invoiced costs before recording payables.

---

### Financial Tracking

#### Daily Sales Verification
Cross-checks POS daily sales totals against expected figures. The accountant verifies and marks each day's sales as confirmed, flagging any discrepancies for investigation.

#### Expenses
Log and manage store operating expenses (utilities, rent, supplies, etc.). Each expense entry includes amount, category, date, and supporting notes. Approved expenses flow into the Profit & Loss statement.

#### Supplier Payments
Record payments made to suppliers against outstanding purchase orders. Tracks payment date, method, reference number, and amount to maintain accurate accounts payable records.

#### Income Breakdown
Detailed view of revenue sources split by payment method (Cash, GCash, Card), product category, and time period. Helps reconcile total income against bank deposits.

#### AP Aging
Accounts Payable aging report showing outstanding supplier invoices grouped by how overdue they are (current, 1–30 days, 31–60 days, 61–90 days, 90+ days). Used to prioritize supplier payments.

---

### Cash Flow

#### Cash In/Out Audit
Audit trail of all cash movements — POS cash received, petty cash disbursements, and cash session openings/closings. Reconciles physical cash flow against system records.

#### Petty Cash Management
Manage the store's petty cash fund. Log expense disbursements and replenishments, review pending entries (displayed at the top of the table), and approve or reject entries. Tracks the running fund balance against a defined ceiling.

#### Bank Reconciliation
Reconciles the store's book balance (from records in the system) against the bank statement balance. The accountant enters the bank statement closing balance, lists reconciling items (outstanding checks, deposits in transit), and the system confirms whether books balance.

---

### Financial Reports

#### Daily Sales Report
A date-selectable summary of each day's completed sales — transaction count, gross revenue, discounts, refunds, and net revenue. Exportable to PDF.

#### Sales Reports
Consolidated sales analysis over a chosen period. Breaks down revenue by payment method, product category, and cashier. Includes trend charts.

#### Expense Reports
Summarizes all logged expenses by category and date range. Shows total spend, largest expense categories, and period-over-period comparisons.

#### Profit & Loss Statement
Formal P&L statement showing total revenue minus total approved expenses to arrive at gross and net profit for the selected period. Exportable.

#### Tax Report
Calculates VAT and other applicable taxes on sales transactions within a date range. Useful for BIR compliance filing.

#### Petty Cash Report
Historical record of all petty cash entries (expenses and replenishments) within a selected period. Filterable by status (Pending, Approved, Rejected, Expense, Replenished) and exportable to PDF.

#### Balance Sheet
Snapshot financial statement showing Assets (cash + receivables), Liabilities (accounts payable), and Equity at a given point in time. Derived from petty cash balance, sales revenue, and expense data.

#### Trial Balance
Double-entry trial balance derived from the chart of accounts. Lists all account codes with their debit and credit balances and confirms they are equal — used as a pre-reconciliation check before preparing formal financial statements.

---

### General Ledger

#### Chart of Accounts
The master list of all financial accounts used by the store (Assets, Liabilities, Equity, Revenue, Expenses). Each account has a code, name, type, and category. Used as the backbone for all bookkeeping entries.

#### Journal Entries
Manual double-entry journal entries for adjustments, corrections, and transactions not captured by other modules. Each entry requires balanced debits and credits and a narrative description.

---

### Asset Management

#### Fixed Assets Registry
Records all long-term tangible assets owned by the store (equipment, furniture, vehicles). Tracks asset name, acquisition date, cost, depreciation method, and current book value.

---

*End of document.*
