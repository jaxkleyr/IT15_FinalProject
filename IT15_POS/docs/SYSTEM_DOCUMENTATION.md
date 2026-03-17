# IT15 POS System - Complete System Documentation

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Technology Stack](#2-technology-stack)
3. [User Roles & Login Credentials](#3-user-roles--login-credentials)
4. [System Flow Diagram](#4-system-flow-diagram)
5. [Authentication & Security](#5-authentication--security)
6. [Role: Super Admin](#6-role-super-admin)
7. [Role: Store Owner](#7-role-store-owner)
8. [Role: Store Manager](#8-role-store-manager)
9. [Role: Cashier](#9-role-cashier)
10. [Role: Accounting](#10-role-accounting)
11. [Cross-Role Workflows](#11-cross-role-workflows)
12. [Module Reference Table](#12-module-reference-table)
13. [Complete API Reference](#13-complete-api-reference)
14. [Data APIs by Module](#14-data-apis-by-module)
15. [File Structure](#15-file-structure)
16. [How to Run](#16-how-to-run)

---

## 1. System Overview

**IT15 POS** is a multi-role Point of Sale (POS) management system designed for retail store operations. It provides separate dashboards and modules for five distinct user roles: **Super Admin**, **Store Owner**, **Store Manager**, **Cashier**, and **Accounting**.

Each role has its own protected interface with role-specific modules. The system enforces role-based access control -- a Cashier cannot access the Owner dashboard, and vice versa. Every role has a sidebar navigation, a top navbar with notifications and profile options, and dedicated modules for their responsibilities.

### What the system does

- **Sells products** through a Point of Sale (POS) terminal (Cashier); each sale calls `POST /api/sales` and updates inventory on the backend.
- **Manages inventory** — stock levels, expiry tracking, waste monitoring (Manager/Owner) via products, adjustments, and reports APIs.
- **Handles employees** — creating, editing, archiving managers/cashiers/accounting staff (Owner) via `GET/POST/PUT/PATCH /api/users`.
- **Manages products** — categories, brands, pricing (Owner/Manager) via `/api/categories`, `/api/brands`, `/api/products`.
- **Processes refunds** — Cashier submits via `POST /api/manager/refund-void-requests`; Manager/Owner approve/reject/escalate via PATCH endpoints.
- **Tracks suppliers** — directory and purchase orders (Manager/Owner) via `/api/suppliers`, `/api/purchaseorders`, and manager supplier-requests.
- **Generates reports** — sales, inventory, financial, analytics (all roles) from `/api/reports/*` and `/api/manager/reports/*`.
- **Analytics** — sales trend, pricing impact, waste prediction (Manager) via `/api/manager/analytics/*`.
- **Subscriptions** — plan tiers and system modules (Super Admin) via `/api/subscriptionplans` and `/api/companies/{id}/subscriptions`.
- **Audit logs** — actions recorded via `POST /api/auditlogs/event` and listed via `GET /api/auditlogs`.

### Main processes (high level)

1. **Login** — User submits credentials → `POST /api/auth/login` → backend returns user + role + companyId → frontend stores in storage and redirects to role dashboard.
2. **Registration** — New store/owner fills multi-step form → `GET /api/subscriptionplans` and `GET /api/locations/*` for options → `POST /api/auth/register` creates company and owner user → redirect to login with success message.
3. **POS sale** — Cashier opens cash session (`POST /api/cashsessions/open`), loads products (`GET /api/products`), completes sale (`POST /api/sales`), then closes session (`POST /api/cashsessions/{id}/close`).
4. **Refund flow** — Cashier creates refund request (`POST /api/manager/refund-void-requests`) → Manager/Owner list (`GET /api/manager/refund-void-requests`) and approve/reject/disburse (`PATCH .../approve|reject|approve-disbursement`).
5. **Approval flows** — Price/discount/supplier requests: Manager creates or lists via `/api/manager/price-requests`, discount-requests, supplier-requests; Owner/Admin approve or reject via PATCH. Stock adjustments: Manager uses `/api/manager/inventory/adjustments`.
6. **Reporting** — All report screens call the appropriate `GET /api/reports/owner/*` or `GET /api/manager/reports/*` (and admin `GET /api/reports/financial|growth|health`) with optional date range and companyId.
7. **Data connectivity and automatic dashboard updates** — All dashboards and reports read from the same backend database. When a cashier completes a sale (`POST /api/sales`), revenue and transaction counts update in the database; the cashier dashboard refetches immediately (via a `pos-sale-completed` event), and other role dashboards (Manager, Owner, Accounting, Super Admin) refetch when the user returns to the tab (visibility) or on a timer (e.g. every 60s). Super Admin dashboard shows platform-wide totals: Total Stores, Active Subscriptions, and Monthly Revenue (sales revenue + subscription fee revenue from `Subscriptions` and `Subscription_Plans`). When a new user subscribes or a new store registers, the next dashboard refresh (tab focus or poll) shows the updated counts and subscription revenue in the Super Admin dashboard and in reports (`/api/reports/financial`, `/api/reports/growth`).

---

## 2. Technology Stack

| Component | Technology |
|-----------|-----------|
| **Frontend** | React 19.2, Vite (rolldown-vite 7.2.5), React Router DOM 7.13 |
| **Frontend UI** | Lucide React (icons), Custom CSS + Tailwind (utility + components) |
| **State** | React useState/useEffect (component-level); no global store |
| **API Client** | `poseraApiService` (fetch-based); `managerApi`, `ownerApi`, `accountingApi` (role-specific wrappers) |
| **Backend** | ASP.NET Core 8 (IT15_Backend), REST API, JWT not required (session-style auth via response) |
| **Database** | SQL Server (EF Core); connection from `appsettings.json` |
| **Auth** | Backend `POST /api/auth/login`; frontend stores user/role in localStorage or sessionStorage |

---

## 3. User Roles & Login Credentials

### Seeded Account (system starts with this only)

| Role | Email | Password |
|------|-------|----------|
| **Super Admin** | `superadmin@posera.com` | `SuperAdmin@POSERA2024!` |

All other users (store owners, managers, cashiers, accounting) are created via registration or by the Super Admin.

### Role Hierarchy

```
Super Admin (Platform Level)
    |
    |-- Manages the entire platform
    |-- Creates/manages Store Owners and other Admins
    |-- Controls subscription plans and system modules
    |
    +-- Store Owner (Store Level)
            |
            |-- Owns and operates a store
            |-- Hires/manages employees (Manager, Cashier, Accounting)
            |-- Approves/rejects requests from Manager
            |-- Has full visibility into all store operations
            |
            +-- Store Manager (Operational Level)
            |       |
            |       |-- Manages day-to-day store operations
            |       |-- Manages products, inventory, suppliers
            |       |-- Monitors cashier sessions and transactions
            |       |-- Submits requests to Owner for approval
            |       |-- Reviews and approves/escalates cashier refund requests
            |       |
            |       +-- Cashier (Transactional Level)
            |               |
            |               |-- Processes sales through POS
            |               |-- Manages cash sessions
            |               |-- Submits refund requests
            |               |-- Views own sales reports
            |
            +-- Accounting (Financial Level)
                    |
                    |-- Handles financial records
                    |-- Tax, P&L, expense tracking
```

---

## 4. System Flow Diagram

### Login Flow

```
User opens app (/)
    |
    +-- Not authenticated? --> Redirect to /login
    |
    +-- Authenticated? --> Check role:
            |
            +-- admin    --> /admin/dashboard
            +-- owner    --> /owner/dashboard
            +-- manager  --> /manager/dashboard
            +-- cashier  --> /cashier/dashboard
            +-- accounting --> /accounting/dashboard
```

### Daily Operations Flow

```
1. OPENING THE STORE
   Cashier logs in --> Opens Cash Session (enters opening cash amount)

2. SELLING PRODUCTS
   Cashier --> POS Module --> Search/Browse products --> Add to Cart
   --> Choose payment (Cash/PayPal) --> Confirm Payment --> Cart clears
   --> Transaction recorded

3. HANDLING RETURNS
   Customer wants a return --> Cashier opens Returns/Refunds module
   --> Submits Refund Request (Sale ID, amount, reason)
   --> Request goes to Manager for review

4. MANAGER REVIEWS
   Manager sees refund request in "Refund & Void Requests" module
   --> Can APPROVE (refund processed)
   --> Can REJECT (refund denied)
   --> Can ESCALATE TO OWNER (for large amounts or policy decisions)

5. OWNER APPROVES
   Owner sees escalated request in "Permission & Approval > Refund & Voids"
   --> Approves or Rejects with final authority

6. CLOSING THE STORE
   Cashier --> Close Cash Session (counts cash, notes variance)
   Manager monitors via "Cashier Sessions" module

7. REPORTING
   All roles can view their respective reports
   Owner/Manager see store-wide analytics
   Cashier sees own shift performance
```

### Permission & Approval Flow

```
PRICE CHANGES:
  Manager submits Dynamic Pricing Request
      --> Owner sees in "Permission & Approval > Price Change Request"
      --> Owner Approves or Rejects

STOCK ADJUSTMENTS:
  Manager creates Stock Adjustment (damaged, lost, etc.)
      --> Owner sees in "Permission & Approval > Stock Adjustment"
      --> Owner Approves or Rejects

REFUNDS & VOIDS:
  Cashier submits Refund Request
      --> Manager reviews in "Refund & Void Requests"
          --> Manager Approves, Rejects, or Escalates to Owner
              --> Owner sees in "Permission & Approval > Refund & Voids"
              --> Owner gives final Approval or Rejection

NEW SUPPLIERS:
  Manager requests new supplier in "Supplier Directory"
      --> Owner reviews and adds supplier
```

---

## 5. Authentication & Security

### How Authentication Works

1. User enters email and password on the Login page (`/login`).
2. Frontend calls **`POST /api/auth/login`** with `{ email, password }` via `poseraApiService`.
3. Backend validates credentials against the `Users` table, returns `{ userId, email, fullName, role, companyId, mustChangePassword }`.
4. On success, frontend stores auth data (user id, email, name, role, companyId) in:
   - **localStorage** if "Remember Me" is checked (persists across sessions)
   - **sessionStorage** otherwise (clears when browser closes)
5. All subsequent API calls send **`X-Company-Id`** and **`X-User-Id`** (and optionally `Authorization: Bearer <token>` if JWT is enabled) so the backend can scope data by store and user.
6. User is redirected to their role-specific dashboard (`/admin/dashboard`, `/owner/dashboard`, `/manager/dashboard`, `/cashier/dashboard`, `/accounting/dashboard`).

### Route Protection

Every role has a **Protected Route** wrapper:

- `/admin/*` -- Only accessible if `authService.isAdmin()` returns true
- `/owner/*` -- Only accessible if `authService.isOwner()` returns true
- `/manager/*` -- Only accessible if `authService.isManager()` returns true
- `/cashier/*` -- Only accessible if `authService.isCashier()` returns true
- `/accounting/*` -- Only accessible if `authService.isAccounting()` returns true

If a user tries to access a route they don't have permission for, they are redirected to `/dashboard` or `/login`.

### Logout

All roles share the same logout flow:
1. Click profile avatar in top navbar
2. Click "Logout" from dropdown
3. Confirmation dialog appears: "Log out? You will be returned to the login page."
4. On confirm: auth data is cleared from both `localStorage` and `sessionStorage`
5. User is redirected to `/login`

---

## 6. Role: Super Admin

**Purpose:** Platform-level administrator who manages the entire POS platform, all stores, subscriptions, and admin/owner accounts.

**URL Base:** `/admin/*`

### Sidebar Navigation

| Menu Item | Route | Description |
|-----------|-------|-------------|
| Dashboard | `/admin/dashboard` | Platform overview: total stores, revenue, active subscriptions, user signups chart, alerts |
| **User Management** | | |
| -- Admin Accounts | `/admin/users/admins` | Create, edit, archive other admin accounts |
| -- Store Owners | `/admin/users/owners` | Edit, activate/deactivate store owner accounts |
| -- Permission Requests | `/admin/users/permissions` | View and approve/reject permission requests from owners |
| Store Management | `/admin/stores` | View all stores, their details, audit logs, manage subscriptions per store |
| **Subscriptions** | | |
| -- Plans & Pricing | `/admin/subscriptions` | Create, edit, delete subscription plans (Basic/Premium/Enterprise) |
| -- System Modules | `/admin/subscriptions/modules` | Toggle which modules are available per plan tier |
| **Reports** | | |
| -- Financial | `/admin/reports/financial` | Platform-wide financial reports |
| -- Growth | `/admin/reports/growth` | User growth and store signup trends |
| -- Health | `/admin/reports/health` | System health and performance metrics |
| Audit Logs | `/admin/audit-logs` | System-wide audit trail of all actions |

### Profile Menu

| Item | Route |
|------|-------|
| Account | `/admin/settings` |
| My Audit Log | `/admin/audit-logs/my` |
| Settings | `/admin/settings` |

### Settings Tabs

- **Profile** -- Name, email, profile picture
- **Security** -- Change password
- **Notifications** -- Toggle email/security/report alerts
- **Account Status** -- Request account deactivation

### What Makes Admin Unique

- Only role that manages **other admins** and **store owners**
- Only role that controls **subscription plans** and **system modules**
- Only role that sees **platform-wide** data (all stores combined)
- Cannot access store-level operations (POS, inventory, etc.)

---

## 7. Role: Store Owner

**Purpose:** Owns and manages a single store. Has full authority over all store operations, employees, products, and approvals.

**URL Base:** `/owner/*`

### Sidebar Navigation

| Menu Item | Route | Description |
|-----------|-------|-------------|
| Dashboard | `/owner/dashboard` | Executive overview: revenue, profit, sales charts, employee activity, inventory health, alerts |
| **Employee Management** | | |
| -- Manager | `/owner/employees/managers` | Create, edit, archive managers |
| -- Cashier | `/owner/employees/cashiers` | Create, edit, archive cashiers |
| -- Accounting | `/owner/employees/accounting` | Create, edit, archive accounting staff |
| -- Permission Requests | `/owner/employees/permissions` | View requests from employees |
| **Product Management** | | |
| -- Categories | `/owner/products/categories` | Create, edit, archive product categories |
| -- Brands | `/owner/products/brands` | Create, edit, archive product brands |
| **Supplier Management** | | |
| -- Suppliers | `/owner/suppliers/list` | Create, edit, archive suppliers |
| -- Purchase History | `/owner/suppliers/purchase-history` | View all purchase order history |
| **Subscription & Billing** | | |
| -- Current Plan | `/owner/billing/current-plan` | View active plan, limits, features, upgrade |
| -- Payment History | `/owner/billing/payment-history` | View billing transactions and invoices |
| **Inventory Management** | | |
| -- Stock Overview | `/owner/inventory/stock` | View all stock levels (read-only oversight) |
| -- Expiry Overview | `/owner/inventory/expiry` | View items near/past expiry |
| -- Waste Summary | `/owner/inventory/waste` | View wasted/damaged/expired inventory |
| **Permission & Approval** | | |
| -- Price Change Request | `/owner/approvals/price-change` | Approve/reject price change requests from Manager |
| -- Stock Adjustment | `/owner/approvals/stock-adjustment` | Approve/reject stock adjustments from Manager |
| -- Refund & Voids | `/owner/approvals/refund-voids` | Approve/reject refund requests (escalated by Manager) |
| Transaction Oversight | `/owner/transactions` | View ALL store transactions across all cashiers |
| Audit Logs | `/owner/audit-logs` | Store-level audit trail |
| **Reports & Analytics** | | |
| -- Manager Reports | `/owner/reports/manager` | Stock In/Out reports |
| -- Cashier Reports | `/owner/reports/cashier` | Transaction and refund summaries |
| -- Accounting Reports | `/owner/reports/accounting` | Daily sales, tax, P&L, expenses |
| -- Analytics | `/owner/reports/analytics` | Best/worst sellers, sales trends, waste vs profit |

### What Makes Owner Unique

- **Final approval authority** for price changes, stock adjustments, and refunds
- **Creates and manages all employees** (Manager, Cashier, Accounting)
- **Full visibility** into every aspect of the store
- **Cannot** create/manage other owners or admins (that's the Super Admin's job)
- Sees **read-only** inventory (Manager handles operational changes)

---

## 8. Role: Store Manager

**Purpose:** Handles day-to-day store operations. Manages products, inventory, suppliers, and monitors cashier activity. Submits requests to the Owner for approval.

**URL Base:** `/manager/*`

### Sidebar Navigation

| Menu Item | Route | Description |
|-----------|-------|-------------|
| Dashboard | `/manager/dashboard` | Operational overview: revenue, low stock, AI insights, pending POs |
| **Products & Pricing** | | |
| -- Product List | `/manager/products` | Add, edit, archive products with cost/selling prices |
| -- Dynamic Pricing Requests | `/manager/products/price-adjustment` | Submit price change requests to Owner for approval |
| **Inventory Management** | | |
| -- Stock Overview | `/manager/inventory` | View current stock levels, minimum levels, reorder suggestions |
| -- Expiry Monitoring | `/manager/inventory/expiry` | Track expiring items, request discounts, confirm disposal |
| -- Stock Adjustment | `/manager/inventory/adjustment` | Create stock adjustments (damaged, received, returned) |
| -- Waste-Risk Prediction | `/manager/inventory/waste-risk` | AI-driven waste risk scores for expiring inventory |
| **Suppliers & Purchasing** | | |
| -- Supplier Directory | `/manager/suppliers` | View approved suppliers, request new suppliers |
| -- Purchase Orders | `/manager/suppliers/purchase-orders` | Create POs, quick restock low items, receive/cancel orders |
| **Cashier & Transactions** | | |
| -- Transaction Oversight | `/manager/oversight/transactions` | View all store transactions with details |
| -- Cashier Sessions | `/manager/oversight/cashier-sessions` | Monitor active/past cashier sessions, cash variances |
| -- Refund & Void Requests | `/manager/oversight/refund-requests` | Review cashier refund requests: approve, reject, or escalate |
| **Analytics & Intelligence** | | |
| -- Sales Trend Analysis | `/manager/analytics/sales-trend` | Sales charts by period (daily/weekly/monthly) |
| -- Pricing Impact Analysis | `/manager/analytics/pricing-impact` | How price changes affected sales and margins |
| -- Waste-Risk Analytics | `/manager/analytics/waste-risk` | At-risk products and estimated loss |
| **Reports** | | |
| -- Inventory Movement | `/manager/reports/inventory-movement` | IN/OUT/ADJUSTMENT movement history |
| -- Supplier & Purchasing | `/manager/reports/supplier` | Supplier performance KPIs |
| -- Purchase Order Report | `/manager/reports/purchase-order` | PO history and status |
| -- Store Sales & Performance | `/manager/reports/store-sales` | Weekly revenue, category breakdown, top products |

### Profile Menu

| Item | Route |
|------|-------|
| Account | `/manager/settings` |
| My Audit Log | `/manager/audit` |
| Settings | `/manager/settings` |

### What Makes Manager Unique

- **Operational authority** -- manages products, inventory, suppliers hands-on
- **Middle of the approval chain** -- receives requests from Cashiers, sends requests to Owner
- **Monitors cashiers** -- can see active sessions, performance, cash variances
- **Cannot** create/delete employees (that's the Owner's job)
- **Cannot** give final approval on refunds (can only escalate to Owner)
- Has the **most modules** of any role (22 modules)

---

## 9. Role: Cashier

**Purpose:** Front-line sales operator. Processes customer transactions, manages cash sessions, and submits refund requests.

**URL Base:** `/cashier/*`

### Sidebar Navigation

| Menu Item | Route | Description |
|-----------|-------|-------------|
| Dashboard | `/cashier/dashboard` | Today's shift performance: sales, transactions, best sellers, hourly trend |
| **Transactions** | | |
| -- POS (Point of Sale) | `/cashier/transactions/pos` | Product grid with search/filters, shopping cart, payment processing |
| -- Transaction History | `/cashier/transactions/history` | View past transactions with receipt printing |
| -- Returns / Refunds | `/cashier/transactions/refunds` | View refund history, submit new refund requests |
| Cash Session | `/cashier/session` | Open/close cash sessions with opening amount and cash count |
| **Reports** | | |
| -- Sales Report | `/cashier/reports/sales` | Personal sales report with date filtering |
| -- Returns Report | `/cashier/reports/returns` | Personal returns/refund report |

### Profile Menu

| Item | Route |
|------|-------|
| Account | `/cashier/settings` |
| My Audit Log | `/cashier/audit` |
| Settings | `/cashier/settings` |

### POS Module - How It Works

1. **Search/Filter:** Type product name, filter by category/brand/type
2. **Add to Cart:** Click a product card to add it (shows stock count, grayed out if 0)
3. **Adjust Quantity:** Use +/- buttons in cart, or remove items entirely
4. **Clear Cart:** "Clear" button empties the entire cart
5. **Charge:** Click "Charge" to open payment modal
6. **Payment Options:**
   - **Cash:** Enter amount received, system calculates change
   - **GCash (via PayMongo):** Redirects to PayMongo sandbox (GCash test page); customer mobile number captured for receipt
   - **Card:** In-store card payment — cardholder name and last 4 digits of card captured for receipt
7. **Confirm:** Payment is confirmed, cart is cleared, transaction is recorded

### What Makes Cashier Unique

- **Only role with POS access** -- processes actual sales
- **Most limited access** -- can only see own data (own transactions, own reports)
- **Cannot** manage products, inventory, suppliers, or employees
- **Cannot** approve their own refund requests (must go through Manager/Owner)
- Manages their own **cash session** (open/close with cash counts)

---

## 10. Role: Accounting

**Purpose:** Handles financial record-keeping, tax filing, expense tracking, daily sales verification, refund/PO approvals, supplier payments, cash flow audit, and petty cash.

**URL Base:** `/accounting/*`

### Sidebar / Modules (Accounting)

Accounting shares the same backend as Manager and Owner for store-scoped data. Modules include: **Dashboard**, **Returns Approval**, **Purchase Order Approval**, **Daily Sales Verification**, **Expenses**, **Supplier Payments**, **Income Breakdown**, **Cash In/Out Audit**, **Petty Cash Management**, **Daily Sales Report**, **Sales Reports**, **Expense Reports**, **Profit & Loss**, **Tax Report**, **Settings**, and **My Audit Log**. All data is loaded via **accountingApi** (which wraps **managerApi**); see [Section 14 (Data APIs by Module)](#14-data-apis-by-module).

---

## 11. Cross-Role Workflows

### Workflow 1: Product Price Change

```
Step 1: Manager notices a product should be repriced
        --> Goes to "Dynamic Pricing Requests"
        --> Submits a price change request with new price and justification

Step 2: Owner receives the request
        --> Goes to "Permission & Approval > Price Change Request"
        --> Reviews the request details
        --> Clicks "Approve" or "Reject"

Step 3: If Approved:
        --> Price is updated
        --> Both Manager and Owner see the updated status

Step 4: If Rejected:
        --> Request marked as Rejected
        --> Manager sees the rejection in their request list
```

### Workflow 2: Customer Refund

```
Step 1: Customer wants to return a product
        --> Cashier goes to "Returns / Refunds"
        --> Clicks "Request Refund"
        --> Enters Sale ID, refund amount, and reason
        --> Submits (status: Pending)

Step 2: Manager sees the request
        --> Goes to "Refund & Void Requests"
        --> Reviews the request details

        Option A: Manager clicks "Approve"
                  --> Refund is processed
                  --> Status changes to "Approved"

        Option B: Manager clicks "Reject"
                  --> Refund is denied
                  --> Status changes to "Rejected"

        Option C: Manager clicks "Escalate to Owner"
                  --> Request sent to Owner
                  --> Status changes to "Escalated"

Step 3: If Escalated, Owner sees the request
        --> Goes to "Permission & Approval > Refund & Voids"
        --> Makes final decision: Approve or Reject
```

### Workflow 3: Stock Adjustment

```
Step 1: Manager discovers damaged/missing stock
        --> Goes to "Stock Adjustment"
        --> Creates adjustment (product, quantity, type, reason)
        --> Submits (status: Pending)

Step 2: Owner reviews
        --> Goes to "Permission & Approval > Stock Adjustment"
        --> Approves or Rejects
```

### Workflow 4: New Supplier Request

```
Step 1: Manager needs a new supplier
        --> Goes to "Supplier Directory"
        --> Clicks "Request New Supplier"
        --> Fills in supplier name, contact, address, reason
        --> Submits

Step 2: Owner reviews and adds the supplier to the system
```

### Workflow 5: Daily Cash Session

```
OPENING:
  Cashier logs in --> Goes to "Cash Session"
  --> Clicks "Open Cash Session"
  --> Enters opening cash amount and any notes
  --> Session status changes to "Open"
  --> Manager can see active session in "Cashier Sessions"

DURING SHIFT:
  Cashier processes sales through POS
  Each transaction is tracked (items, amount, payment method)
  Manager monitors in real-time via "Cashier Sessions" and "Transaction Oversight"

CLOSING:
  Cashier --> "Cash Session" --> "Close Cash Session"
  --> Counts total cash and enters the amount
  --> System calculates variance (expected vs actual)
  --> Session status changes to "Closed"
  --> Manager sees final session summary with any variance alerts
```

---

## 12. Module Reference Table

### All Modules by Role

| Module | Admin | Owner | Manager | Cashier | Accounting |
|--------|:-----:|:-----:|:-------:|:-------:|:-----------:|
| **Dashboard** | Platform overview | Executive overview | Operational overview | Shift performance | Financial overview |
| **User/Employee Management** | Admins + Owners | Managers + Cashiers + Accounting | — | — | — |
| **Product Management** | — | Categories + Brands | Product List + Pricing | — | — |
| **Supplier Management** | — | Suppliers + Purchase History | Supplier Directory + POs | — | Supplier Payments |
| **Inventory (Stock)** | — | Stock Overview (read-only) | Stock Overview + Adjustment | — | — |
| **Inventory (Expiry)** | — | Expiry Overview (read-only) | Expiry Monitoring + Disposal | — | — |
| **Inventory (Waste)** | — | Waste Summary (read-only) | Waste-Risk Prediction | — | — |
| **POS (Point of Sale)** | — | — | — | Full POS terminal | — |
| **Transaction History** | — | Transaction Oversight | Transaction Oversight | Own transactions | — |
| **Cash Sessions** | — | — | Cashier Sessions monitoring | Open/Close own session | — |
| **Returns / Refunds** | — | Approve (final) | Review + Approve/Escalate | Submit requests | Returns Approval |
| **Price Changes** | — | Approve/Reject | Submit requests | — | — |
| **Stock Adjustments** | — | Approve/Reject | Create adjustments | — | — |
| **Daily Sales Verification** | — | — | Verify | — | Verify |
| **Expenses** | — | — | CRUD | — | CRUD |
| **Cash Flow / Petty Cash** | — | — | Audit + Petty cash | — | Cash In/Out Audit, Petty Cash |
| **Analytics** | — | Analytics in reports | Sales Trend, Pricing Impact, Waste-Risk | — | — |
| **Reports** | Financial, Growth, Health | Manager, Cashier, Accounting, Analytics | Inventory, Supplier, PO, Store Sales | Sales, Returns | Daily Sales, Sales, Expense, P&amp;L, Tax |
| **Subscription/Billing** | Plans + System Modules | Current Plan + Payment History | — | — | — |
| **Store Management** | All stores | — | — | — | — |
| **Audit Logs** | System-wide | Store-level | Personal | Personal | Personal |
| **Settings** | Profile, Security, Notifications | Profile, Security, Notifications | Profile, Security, Notifications | Profile, Security, Notifications | Profile, Security, Notifications |

---

## 13. Complete API Reference

All APIs are served by the **IT15_Backend** (ASP.NET Core). Base URL is set by **`VITE_POSERA_API_URL`** (e.g. `http://localhost:5019` or `https://posera-backend.runasp.net`). Store-scoped endpoints use **`X-Company-Id`** and **`X-User-Id`** from the frontend (via `poseraApiService` / auth).

### Auth (`/api/auth`)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/login` | Login with `{ email, password }`; returns user + role + companyId. |
| POST | `/api/auth/register` | Register new company + owner; body: storeName, businessEmail, ownerName, password, address fields, subscriptionPlan, etc. |
| POST | `/api/auth/change-password` | Change password; body: `{ currentPassword, newPassword }`. |

### Users (`/api/users`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/users` | List users; query: `role` (superadmin, owner, manager, cashier, accounting). |
| POST | `/api/users` | Create user (admin/owner creates employees). |
| PUT | `/api/users/{id}` | Update user (name, email, contact). |
| PATCH | `/api/users/{id}/status` | Activate/deactivate; body: `{ isActive }`. |

### Permission Requests (`/api/permissionrequests`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/permissionrequests` | List requests (filtered by role/company). |
| POST | `/api/permissionrequests` | Create request (e.g. profile_update, store_update). |
| PATCH | `/api/permissionrequests/{id}/status` | Approve/reject; body: `{ status: "approved" \| "rejected" }`. |

### Companies (`/api/companies`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/companies` | List all companies (admin). |
| GET | `/api/companies/{id}/subscriptions` | Subscriptions for a company. |

### Categories (`/api/categories`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/categories` | List categories; query: companyId, status. |
| GET | `/api/categories/{id}` | Get one category. |
| POST | `/api/categories` | Create category. |
| PUT | `/api/categories/{id}` | Update category. |
| PATCH | `/api/categories/{id}/status` | Set status (active/archived). |

### Brands (`/api/brands`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/brands` | List brands; query: companyId, status. |
| POST | `/api/brands` | Create brand. |
| PUT | `/api/brands/{id}` | Update brand. |
| PATCH | `/api/brands/{id}/status` | Set status. |

### Products (`/api/products`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/products` | List products (company-scoped). |
| POST | `/api/products` | Create product. |
| PUT | `/api/products/{id}` | Update product. |
| PATCH | `/api/products/{id}/status` | Set status. |

### Suppliers (`/api/suppliers`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/suppliers` | List suppliers. |
| GET | `/api/suppliers/{id}` | Get one supplier. |
| POST | `/api/suppliers` | Create supplier. |
| PUT | `/api/suppliers/{id}` | Update supplier. |
| PATCH | `/api/suppliers/{id}/status` | Set status. |

### Purchase Orders (`/api/purchaseorders`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/purchaseorders` | List POs; query: companyId, status. |
| POST | `/api/purchaseorders` | Create PO (with items). |
| PATCH | `/api/purchaseorders/{id}/receive` | Mark received. |
| PATCH | `/api/purchaseorders/{id}/cancel` | Cancel PO. |

### Sales (`/api/sales`)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/sales` | Create sale (POS checkout); body: cashierId, paymentMethod, items[].productId, quantity, price. |

### Cash Sessions (`/api/cashsessions`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/cashsessions/current` | Current open session for user; query: userId. |
| GET | `/api/cashsessions` | List sessions; query: userId, status. |
| GET | `/api/cashsessions/today-stats` | Today's stats for user; query: userId. |
| POST | `/api/cashsessions/open` | Open session; body: userId, openingCash. |
| POST | `/api/cashsessions/{id}/close` | Close session; body: closingCash. |

### Dashboard (`/api/dashboard`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/dashboard/stats` | Platform or store stats (revenue, alerts, etc.); query: companyId, from, to. |
| GET | `/api/dashboard/charts` | Chart data (revenue over time); query: period, from, to, companyId. |

### Manager-only (`/api/manager`)

| Method | Path | Description |
|--------|------|-------------|
| GET/POST | `/api/manager/inventory/adjustments` | List or create stock adjustments. |
| GET/POST | `/api/manager/price-requests` | List or create price change requests. |
| PATCH | `/api/manager/price-requests/{id}/approve` \| `reject` | Approve/reject price request. |
| GET/POST | `/api/manager/discount-requests` | Discount requests; approve/reject. |
| GET | `/api/manager/price-suggestions` | Suggested prices. |
| GET/POST | `/api/manager/supplier-requests` | List or create supplier requests. |
| PATCH | `/api/manager/supplier-requests/{id}/approve` \| `reject` | Approve/reject supplier request. |
| GET/POST | `/api/manager/refund-void-requests` | List or create refund/void requests. |
| PATCH | `/api/manager/refund-void-requests/{id}/approve` \| `reject` \| `approve-disbursement` | Refund workflow. |
| GET | `/api/manager/daily-sales-verification` | Daily sales verification list. |
| PATCH | `/api/manager/daily-sales-verification/{date}/verify` | Verify a day. |
| GET/POST/PUT/DELETE | `/api/manager/expenses` | Expenses CRUD. |
| GET | `/api/manager/supplier-payments` | Supplier payments list. |
| PATCH | `/api/manager/supplier-payments/{id}/paid` | Mark payment paid. |
| GET | `/api/manager/reports/inventory-movements` | Inventory movement report. |
| GET | `/api/manager/reports/cashier-sessions` | Cashier sessions report. |
| GET | `/api/manager/reports/supplier` | Supplier report. |
| GET | `/api/manager/reports/store-sales` | Store sales report. |
| GET | `/api/manager/reports/income-breakdown` | Income breakdown. |
| GET | `/api/manager/reports/daily-sales` | Daily sales. |
| GET | `/api/manager/reports/expenses` | Expenses report. |
| GET | `/api/manager/reports/profit-loss` | P&amp;L report. |
| GET | `/api/manager/reports/tax` | Tax report. |
| GET/POST | `/api/manager/cash-flow-audit` | Cash flow audit list or create. |
| PATCH | `/api/manager/cash-flow-audit/{id}/approve` | Approve audit entry. |
| GET/POST | `/api/manager/petty-cash` | Petty cash list or create. |
| GET | `/api/manager/petty-cash/balance` | Petty cash balance. |
| PATCH | `/api/manager/petty-cash/{id}/approve` | Approve petty cash. |
| GET | `/api/manager/analytics/sales-trend` | Sales trend analytics. |
| GET | `/api/manager/analytics/pricing-impact` | Pricing impact. |
| GET | `/api/manager/analytics/waste-prediction` | Waste/expiry prediction. |

### Reports (`/api/reports`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/reports/owner/stock-in` | Stock-in report. |
| GET | `/api/reports/owner/stock-out` | Stock-out report. |
| GET | `/api/reports/owner/transactions` | Transaction oversight. |
| GET | `/api/reports/owner/refunds` | Refunds report. |
| GET | `/api/reports/owner/daily-sales` | Daily sales. |
| GET | `/api/reports/owner/tax-report` | Tax report. |
| GET | `/api/reports/owner/profit-loss` | P&amp;L. |
| GET | `/api/reports/owner/expenses` | Expenses. |
| GET | `/api/reports/owner/stock-overview` | Stock overview. |
| GET | `/api/reports/owner/expiry` | Expiry report. |
| GET | `/api/reports/owner/waste` | Waste report. |
| GET | `/api/reports/owner/transaction-oversight` | Transaction list. |
| GET | `/api/reports/owner/best-sellers` | Best sellers. |
| GET | `/api/reports/owner/worst-sellers` | Worst sellers. |
| GET | `/api/reports/financial` | Platform financial (admin). |
| GET | `/api/reports/growth` | Growth report (admin). |
| GET | `/api/reports/health` | Health report (admin). |

### Subscriptions (`/api/subscriptions`, `/api/subscriptionplans`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/subscriptionplans` | List plans; query: activeOnly. |
| POST | `/api/subscriptionplans` | Create plan (admin). |
| PUT | `/api/subscriptionplans/{id}` | Update plan (e.g. enabled modules). |
| PATCH | `/api/subscriptionplans/{id}/status` | Activate/deactivate plan. |
| GET | `/api/subscriptions/current` | Current subscription for company. |
| GET | `/api/subscriptions/history` | Subscription history. |
| POST | `/api/subscriptions` | Create subscription. |

### Audit Logs (`/api/auditlogs`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/auditlogs` | List audit logs; query: userId, companyId, from, to, module, etc. |
| POST | `/api/auditlogs/event` | Log an event (action, module, details). |

### Locations (`/api/locations`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/locations/provinces-with-cities` | Provinces and cities (e.g. for registration). |
| GET | `/api/locations/barangays` | Barangays; query: province, city. |
| GET | `/api/locations/cities` | Cities. |

### PayMongo (`/api/paymongo`)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/paymongo/pos-checkout` | POS payment checkout. |
| POST | `/api/paymongo/subscription-checkout` | Subscription payment. |
| POST | `/api/paymongo/webhook` | Webhook for payment events. |

### Health &amp; Upload

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check (connectivity). |
| POST | `/api/cloudinary/upload` | Image upload (e.g. logo, profile). |

---

## 14. Data APIs by Module

Which frontend modules call which backend APIs. **poseraApiService** is the base HTTP client; **managerApi**, **ownerApi**, and **accountingApi** wrap it and add `X-Company-Id` / `X-User-Id` where needed.

### Super Admin (Admin) modules

| Module / Submodule | Function | APIs Used |
|-------------------|----------|-----------|
| Dashboard | Platform stats, charts, alerts | `GET /api/dashboard/stats`, `GET /api/dashboard/charts` |
| User Management → Super Admin Accounts | List/create/edit/archive super admins | `GET /api/users?role=superadmin`, `POST /api/users`, `PUT /api/users/{id}`, `PATCH /api/users/{id}/status` |
| User Management → Admin Accounts | List/edit/archive owners | `GET /api/users?role=owner`, `PUT /api/users/{id}`, `PATCH /api/users/{id}/status` |
| User Management → Permission Requests | List/approve/reject | `GET /api/permissionrequests`, `PATCH /api/permissionrequests/{id}/status` |
| Store Management | List companies, view subscriptions | `GET /api/companies`, `GET /api/companies/{id}/subscriptions` |
| Subscriptions → Plans &amp; Pricing | List/create/edit plans | `GET /api/subscriptionplans`, `POST /api/subscriptionplans`, `PUT /api/subscriptionplans/{id}` |
| Subscriptions → System Modules | Toggle modules per plan | `GET /api/subscriptionplans?activeOnly=true`, `PUT /api/subscriptionplans/{id}` (enabledModules) |
| Reports → Financial / Growth / Health | Platform reports | `GET /api/reports/financial`, `GET /api/reports/growth`, `GET /api/reports/health` |
| Audit Logs | System-wide audit trail | `GET /api/auditlogs` (no company filter for admin) |
| Settings | Profile, change password, audit event | `PUT /api/users/{id}`, `POST /api/auth/change-password`, `POST /api/permissionrequests`, `POST /api/auditlogs/event` |

### Store Owner (Owner) modules

| Module / Submodule | Function | APIs Used |
|-------------------|----------|-----------|
| Dashboard | Store stats, charts | `GET /api/dashboard/stats`, `GET /api/dashboard/charts` (with companyId) |
| Employee Management | Managers, cashiers, accounting CRUD | `GET /api/users`, `POST /api/users`, `PUT /api/users/{id}`, `PATCH /api/users/{id}/status` (ownerApi) |
| Price / Discount / Supplier requests | Approve/reject manager requests | `GET /api/manager/price-requests`, `PATCH .../approve|reject`, same for discount-requests, supplier-requests |
| Categories / Brands / Suppliers | CRUD | `GET/POST/PUT/PATCH /api/categories`, `/api/brands`, `/api/suppliers` (ownerApi) |
| Purchase Orders | List, receive, cancel | `GET /api/purchaseorders`, `PATCH /api/purchaseorders/{id}/receive|cancel` |
| Subscription &amp; Billing | Current plan, history | `GET /api/subscriptions/current`, `GET /api/subscriptions/history`, `GET /api/subscriptionplans` |
| Reports (Owner) | Stock, transactions, refunds, daily sales, tax, P&amp;L, expenses, oversight, best/worst sellers | `GET /api/reports/owner/*` (stock-in, stock-out, transactions, refunds, daily-sales, tax-report, profit-loss, expenses, stock-overview, expiry, waste, transaction-oversight, best-sellers, worst-sellers) |
| Audit Logs | Store audit | `GET /api/auditlogs` (with companyId) |

### Manager modules

| Module / Submodule | Function | APIs Used |
|-------------------|----------|-----------|
| Dashboard | Revenue, low stock, POs, price requests, waste | `GET /api/dashboard/stats`, `GET /api/dashboard/charts`, `GET /api/reports/owner/stock-overview`, `GET /api/manager/price-requests`, `GET /api/purchaseorders`, `GET /api/manager/analytics/waste-prediction`, `GET /api/manager/reports/inventory-movements`, `GET /api/reports/owner/transaction-oversight` |
| Product List | Products CRUD, categories, brands | `GET/POST/PUT/PATCH /api/products`, `GET /api/brands`, `GET /api/categories` |
| Stock Overview / Expiry / Adjustment | Stock view, adjustments | `GET /api/reports/owner/stock-overview`, `GET /api/reports/owner/expiry`, `GET/POST /api/manager/inventory/adjustments` |
| Price / Discount requests | Create and list | `GET/POST /api/manager/price-requests`, `GET/POST /api/manager/discount-requests`, `GET /api/manager/price-suggestions` |
| Supplier Directory / Supplier Requests | Suppliers CRUD, request new | `GET /api/suppliers`, `GET/POST /api/manager/supplier-requests`, `PATCH .../approve|reject`, `POST/PUT/PATCH /api/suppliers` |
| Purchase Orders | List, create, receive, cancel | `GET/POST /api/purchaseorders`, `PATCH /api/purchaseorders/{id}/receive|cancel` |
| Refund &amp; Void Requests | List, create, approve, reject, approve disbursement | `GET/POST /api/manager/refund-void-requests`, `PATCH .../approve|reject|approve-disbursement` |
| Cashier Sessions | Session report | `GET /api/manager/reports/cashier-sessions` |
| Transaction Oversight | Transactions list | `GET /api/reports/owner/transaction-oversight` |
| Daily Sales Verification | List, verify | `GET /api/manager/daily-sales-verification`, `PATCH /api/manager/daily-sales-verification/{date}/verify` |
| Expenses | CRUD | `GET/POST/PUT/DELETE /api/manager/expenses` |
| Supplier Payments | List, mark paid | `GET /api/manager/supplier-payments`, `PATCH /api/manager/supplier-payments/{id}/paid` |
| Reports (Manager) | Inventory movements, income, daily sales, store sales, expenses, P&amp;L, tax | `GET /api/manager/reports/inventory-movements`, income-breakdown, daily-sales, store-sales, expenses, profit-loss, tax |
| Cash flow audit / Petty cash | List, create, approve | `GET/POST /api/manager/cash-flow-audit`, `PATCH .../approve`, `GET/POST /api/manager/petty-cash`, `GET /api/manager/petty-cash/balance`, `PATCH .../approve` |
| Analytics | Sales trend, pricing impact, waste | `GET /api/manager/analytics/sales-trend`, pricing-impact, waste-prediction |
| Settings | Profile, change password | `POST /api/permissionrequests`, `POST /api/auth/change-password` |

### Cashier modules

| Module / Submodule | Function | APIs Used |
|-------------------|----------|-----------|
| Dashboard | Today stats, session, sales trend | `GET /api/cashsessions/current`, `GET /api/cashsessions/today-stats`, `GET /api/reports/owner/transaction-oversight` (or manager report), `GET /api/manager/analytics/sales-trend` (managerApi) |
| POS | Products, create sale | `GET /api/products`, `POST /api/sales` (managerApi.getProducts, managerApi.createSale) |
| Transaction History | List transactions | `GET /api/reports/owner/transaction-oversight` (managerApi.getTransactions) |
| Returns / Refunds | List requests, create refund | `GET /api/manager/refund-void-requests`, `POST /api/manager/refund-void-requests` (managerApi) |
| Cash Session | Open/close, history, current | `GET /api/cashsessions/current`, `GET /api/cashsessions/today-stats`, `GET /api/cashsessions`, `POST /api/cashsessions/open`, `POST /api/cashsessions/{id}/close` (managerApi) |
| Reports (Sales / Returns) | Personal sales and returns | `GET /api/reports/owner/transaction-oversight`, `GET /api/manager/refund-void-requests` |
| Settings | Profile, change password | `POST /api/permissionrequests`, `POST /api/auth/change-password` |

### Accounting modules

Accounting uses **accountingApi**, which re-exports **managerApi** for: refund-void requests, purchase orders, daily sales verification, expenses, supplier payments, income/daily sales/expense/profit-loss/tax reports, cash flow audit, petty cash. Same endpoints as Manager; see Manager table above. Additionally:

| Module / Submodule | Function | APIs Used |
|-------------------|----------|-----------|
| Dashboard | Financial overview, verification status | Same report APIs as manager/owner |
| Returns Approval, PO Approval, Daily Sales Verification, Expenses, Supplier Payments | As in Manager | Same as Manager data APIs |
| Daily Sales Report, Sales Reports, Expense Reports, Profit &amp; Loss, Tax Report | Reports | `GET /api/manager/reports/daily-sales`, store-sales, expenses, profit-loss, tax; `GET /api/reports/owner/*` where applicable |
| Cash In/Out Audit, Petty Cash Management | Audit and petty cash | `GET/POST /api/manager/cash-flow-audit`, `GET/POST /api/manager/petty-cash`, balance, approve |
| Settings | Profile, change password | `POST /api/permissionrequests`, `POST /api/auth/change-password` |

### Registration &amp; Login

| Screen | Function | APIs Used |
|--------|----------|-----------|
| Login | Authenticate | `POST /api/auth/login` |
| Register | Create company + owner, get plans &amp; locations | `GET /api/subscriptionplans`, `GET /api/locations/provinces-with-cities`, `GET /api/locations/barangays`, `POST /api/auth/register` |

---

## 15. File Structure

```
IT15_POS/
|-- index.html                          # Entry HTML file
|-- package.json                        # Dependencies and scripts
|-- vite.config.js                      # Vite build configuration
|-- tailwind.config.js                  # Tailwind CSS configuration
|
|-- src/
|   |-- main.jsx                        # React entry point (BrowserRouter)
|   |-- App.jsx                         # Root component (renders AppRouter)
|   |-- index.css                       # Global styles
|   |
|   |-- routes/
|   |   |-- AppRouter.jsx               # Main router (all routes defined here)
|   |   |-- ProtectedRoute.jsx          # Generic auth check
|   |   |-- AdminProtectedRoute.jsx     # Admin-only route guard
|   |   |-- OwnerProtectedRoute.jsx     # Owner-only route guard
|   |   |-- ManagerProtectedRoute.jsx   # Manager-only route guard
|   |   |-- CashierProtectedRoute.jsx   # Cashier-only route guard
|   |   |-- AccountingProtectedRoute.jsx # Accounting-only route guard
|   |
|   |-- services/
|   |   |-- authService.js              # Authentication logic (login, logout, role checks)
|   |
|   |-- pages/
|   |   |-- LoginPage.jsx + .css        # Login form
|   |   |-- RegisterPage.jsx + .css     # Registration form (multi-step)
|   |   |-- DashboardPage.jsx + .css    # Generic dashboard (fallback)
|   |   |
|   |   |-- admin/
|   |   |   |-- AdminApp.jsx            # Admin entry (renders AdminLayout)
|   |   |   |-- AdminLayout.jsx         # Sidebar + navbar + content routing
|   |   |   |-- AdminModules.jsx        # All admin modules (Dashboard, Users, Stores, etc.)
|   |   |   |-- AdminComponents.jsx     # Shared UI: Card, Badge, IconButton, SectionHeader
|   |   |   |-- DateRangePicker.jsx     # Reusable date range picker component
|   |   |   |-- Pagination.jsx          # Reusable pagination hook + UI
|   |   |   |-- Reports.jsx             # Admin reports page
|   |   |   |-- admin-ui.css            # Admin UI styles (shared by all roles)
|   |   |   |-- AdminLayout.css         # Layout-specific styles
|   |   |   |-- AdminDashboard.css      # Dashboard-specific styles
|   |   |   |-- Reports.css             # Reports-specific styles
|   |   |
|   |   |-- owner/
|   |   |   |-- OwnerApp.jsx            # Owner entry
|   |   |   |-- OwnerLayout.jsx         # Sidebar + navbar + content routing
|   |   |   |-- OwnerDashboard.jsx      # Executive overview dashboard
|   |   |   |-- EmployeeManagement.jsx  # CRUD for managers/cashiers/accounting
|   |   |   |-- ProductManagement.jsx   # Categories and brands management
|   |   |   |-- SupplierManagement.jsx  # Suppliers and purchase history
|   |   |   |-- SubscriptionBilling.jsx # Current plan and payment history
|   |   |   |-- PermissionApproval.jsx  # Approve/reject: prices, stock, refunds
|   |   |   |-- OwnerAuditLogs.jsx      # Store audit log
|   |   |   |-- OwnerReports.jsx        # Manager/Cashier/Accounting/Analytics reports
|   |   |   |-- OwnerSettings.jsx       # Profile, security, notifications
|   |   |
|   |   |-- manager/
|   |   |   |-- ManagerApp.jsx          # Manager entry
|   |   |   |-- ManagerLayout.jsx       # Sidebar + navbar + content routing
|   |   |   |-- ManagerModules.jsx      # ALL manager modules (22 modules in one file)
|   |   |   |-- ManagerLayout.css       # Manager-specific styles
|   |   |
|   |   |-- cashier/
|   |   |   |-- CashierApp.jsx          # Cashier entry
|   |   |   |-- CashierLayout.jsx       # Sidebar + navbar + content routing
|   |   |   |-- CashierModules.jsx      # ALL cashier modules (8 modules in one file)
|   |   |   |-- CashierLayout.css       # Cashier-specific styles
|   |   |
|   |   |-- accounting/
|   |       |-- AccountingApp.jsx       # Accounting entry
|   |       |-- AccountingLayout.jsx    # Sidebar + navbar + content routing
|   |       |-- AccountingModules.jsx   # ALL accounting modules (Dashboard, Returns Approval, PO Approval,
|   |       |                           #   Daily Sales Verification, Expenses, Supplier Payments,
|   |       |                           #   Income Breakdown, Cash In/Out Audit, Petty Cash,
|   |       |                           #   Daily Sales Report, Sales Reports, Expense Reports,
|   |       |                           #   Profit & Loss, Tax Report, Settings, My Audit Log)
```

---

## 16. How to Run

### Prerequisites

- **Node.js** (version 18 or higher) and **npm** for the frontend
- **.NET 8 SDK** for the backend (IT15_Backend)
- **SQL Server** (or compatible connection string in backend `appsettings.json`)

### Backend (IT15_Backend)

```bash
cd IT15_Backend
dotnet restore
dotnet run
# API runs at the URL in launchSettings / appsettings (e.g. http://localhost:5019)
```

Set **`DefaultConnection`** in `appsettings.json` to your SQL Server. The backend does not run any seeders on startup. To **remove all demo/leftover data** (e.g. "Posera Demo Store", subscriptions, other users): set **`RunDataCleanupOnStartup`** to **`true`** in `appsettings.json`, restart the backend once, then set it back to **`false`**. This keeps only the Super Admin user (`superadmin@posera.com`) and deletes all companies, subscriptions, and other data.

### Frontend (IT15_POS)

Create **`.env.development`** (or set env) with:

- **`VITE_POSERA_API_URL`** = backend base URL (e.g. `http://localhost:5019`)

Then:

```bash
cd IT15_POS
npm install
npm run dev
# Open http://localhost:5173 (or the port Vite shows)
```

### Other Commands

**Frontend:** `npm run build`, `npm run preview`, `npm run lint`  
**Backend:** `dotnet build`, `dotnet test` (if tests exist)

### Login

1. Open the frontend in your browser.
2. Log in with **superadmin@posera.com** / **SuperAdmin@POSERA2024!** (see [Section 3](#3-user-roles--login-credentials)).
3. You are redirected to the role-specific dashboard; use the sidebar to navigate modules.

---

## Quick Reference: Who Does What?

| Action | Who Can Do It |
|--------|---------------|
| Process a sale (POS) | Cashier |
| Open/close cash session | Cashier |
| Request a refund | Cashier |
| Approve a refund | Manager or Owner |
| Escalate a refund to Owner | Manager |
| Create a stock adjustment | Manager |
| Approve a stock adjustment | Owner |
| Request a price change | Manager |
| Approve a price change | Owner |
| Add/edit products | Manager |
| Create product categories/brands | Owner |
| Create purchase orders | Manager |
| Hire/fire employees | Owner |
| Create admin accounts | Super Admin |
| Manage subscription plans | Super Admin |
| View all store transactions | Manager and Owner |
| Monitor cashier sessions | Manager |
| View platform-wide stats | Super Admin |
| View store-wide reports | Owner |
| View operational reports | Manager |
| View personal sales reports | Cashier |

---

*This documentation reflects the current state of the IT15 POS system. The frontend (IT15_POS) talks to the ASP.NET Core backend (IT15_Backend); authentication, CRUD, and reports are handled via the APIs listed in Sections 13 and 14. Data is persisted in SQL Server; only the Super Admin account is seeded by default.*
