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
13. [File Structure](#13-file-structure)
14. [How to Run](#14-how-to-run)

---

## 1. System Overview

**IT15 POS** is a multi-role Point of Sale (POS) management system designed for retail store operations. It provides separate dashboards and modules for five distinct user roles: **Super Admin**, **Store Owner**, **Store Manager**, **Cashier**, and **Accounting**.

Each role has its own protected interface with role-specific modules. The system enforces role-based access control -- a Cashier cannot access the Owner dashboard, and vice versa. Every role has a sidebar navigation, a top navbar with notifications and profile options, and dedicated modules for their responsibilities.

### What the system does:

- **Sells products** through a Point of Sale (POS) terminal (Cashier)
- **Manages inventory** -- stock levels, expiry tracking, waste monitoring (Manager/Owner)
- **Handles employees** -- creating, editing, archiving managers/cashiers/accounting staff (Owner)
- **Manages products** -- categories, brands, pricing (Owner/Manager)
- **Processes refunds** -- request, review, approve/reject/escalate chain (Cashier -> Manager -> Owner)
- **Tracks suppliers** -- directory, purchase orders, restocking (Manager/Owner)
- **Generates reports** -- sales, inventory, financial, analytics (all roles)
- **Provides analytics** -- sales trends, pricing impact, waste-risk predictions (Manager/Owner)
- **Manages subscriptions** -- plan tiers, billing, system modules (Admin/Owner)
- **Maintains audit logs** -- complete action history per user (all roles)

---

## 2. Technology Stack

| Component | Technology |
|-----------|-----------|
| **Frontend Framework** | React 19.2 |
| **Build Tool** | Vite (rolldown-vite 7.2.5) |
| **Routing** | React Router DOM 7.13 |
| **Icons** | Lucide React 0.468 |
| **CSS** | Custom CSS with Tailwind config (utility classes + custom components) |
| **State Management** | React useState/useEffect hooks (component-level state) |
| **Authentication** | Client-side auth service with localStorage/sessionStorage |
| **Backend** | None yet (mock data -- ready for API integration) |

---

## 3. User Roles & Login Credentials

### Test Accounts

| Role | Email | Password |
|------|-------|----------|
| **Super Admin** | `admin@posera.com` | `Admin@POSERA2024!` |
| **Store Owner** | `owner@posera.com` | `Owner@POSERA2024!` |
| **Store Manager** | `manager@posera.com` | `Manager@POSERA2024!` |
| **Cashier** | `cashier@posera.com` | `Cashier@POSERA2024!` |
| **Accounting** | `accounting@posera.com` | `Accounting@POSERA2024!` |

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

1. User enters email and password on the Login page (`/login`)
2. `authService.login()` validates credentials against hardcoded accounts
3. On success, auth data (user email, name, role) is stored in:
   - `localStorage` if "Remember Me" is checked (persists across browser sessions)
   - `sessionStorage` if not checked (clears when browser closes)
4. User is redirected to their role-specific dashboard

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
   - **PayPal:** Digital payment confirmation
7. **Confirm:** Payment is confirmed, cart is cleared, transaction is recorded

### What Makes Cashier Unique

- **Only role with POS access** -- processes actual sales
- **Most limited access** -- can only see own data (own transactions, own reports)
- **Cannot** manage products, inventory, suppliers, or employees
- **Cannot** approve their own refund requests (must go through Manager/Owner)
- Manages their own **cash session** (open/close with cash counts)

---

## 10. Role: Accounting

**Purpose:** Handles financial record-keeping, tax filing, and expense tracking.

**URL Base:** `/accounting/*`

> Note: The Accounting role has a protected route but its interface modules are still in development. Currently it redirects to a basic dashboard.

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

| Module | Admin | Owner | Manager | Cashier |
|--------|:-----:|:-----:|:-------:|:-------:|
| **Dashboard** | Platform overview | Executive overview | Operational overview | Shift performance |
| **User/Employee Management** | Admins + Owners | Managers + Cashiers + Accounting | -- | -- |
| **Product Management** | -- | Categories + Brands | Product List + Pricing | -- |
| **Supplier Management** | -- | Suppliers + Purchase History | Supplier Directory + POs | -- |
| **Inventory (Stock)** | -- | Stock Overview (read-only) | Stock Overview + Adjustment | -- |
| **Inventory (Expiry)** | -- | Expiry Overview (read-only) | Expiry Monitoring + Disposal | -- |
| **Inventory (Waste)** | -- | Waste Summary (read-only) | Waste-Risk Prediction | -- |
| **POS (Point of Sale)** | -- | -- | -- | Full POS terminal |
| **Transaction History** | -- | Transaction Oversight | Transaction Oversight | Own transactions |
| **Cash Sessions** | -- | -- | Cashier Sessions monitoring | Open/Close own session |
| **Returns / Refunds** | -- | Approve (final) | Review + Approve/Escalate | Submit requests |
| **Price Changes** | -- | Approve/Reject | Submit requests | -- |
| **Stock Adjustments** | -- | Approve/Reject | Create adjustments | -- |
| **Analytics** | -- | Analytics tab in reports | Sales Trend, Pricing Impact, Waste-Risk | -- |
| **Reports** | Financial, Growth, Health | Manager, Cashier, Accounting, Analytics | Inventory, Supplier, PO, Store Sales | Sales, Returns |
| **Subscription/Billing** | Plans + System Modules | Current Plan + Payment History | -- | -- |
| **Store Management** | All stores | -- | -- | -- |
| **Audit Logs** | System-wide | Store-level | Personal | Personal |
| **Settings** | Profile, Security, Notifications | Profile, Security, Notifications | Profile, Security, Notifications | Profile, Security, Notifications |

---

## 13. File Structure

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
|   |   |   |-- InventoryManagement.jsx # Stock, expiry, waste overview (read-only)
|   |   |   |-- PermissionApproval.jsx  # Approve/reject: prices, stock, refunds
|   |   |   |-- TransactionOversight.jsx # View all store transactions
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
|   |       |-- AccountingApp.jsx       # Accounting entry (basic/placeholder)
```

---

## 14. How to Run

### Prerequisites

- **Node.js** (version 18 or higher recommended)
- **npm** (comes with Node.js)

### Steps

```bash
# 1. Navigate to the project folder
cd IT15_POS

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev

# 4. Open in browser (usually http://localhost:5173)
```

### Other Commands

```bash
# Build for production
npm run build

# Preview production build
npm run preview

# Run linter
npm run lint
```

### Login

1. Open the app in your browser
2. Use any of the test credentials from [Section 3](#3-user-roles--login-credentials)
3. You'll be redirected to the role-specific dashboard
4. Use the sidebar to navigate between modules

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

*This documentation reflects the current state of the IT15 POS system as of February 2026. The system uses mock data and client-side authentication. When a backend API is connected, all CRUD operations, authentication, and data persistence will be handled server-side.*
