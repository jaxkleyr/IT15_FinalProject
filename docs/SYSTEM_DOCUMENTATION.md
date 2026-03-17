# POSERA — Full System Documentation

> **Stack:** React 19 + Vite (Frontend) · ASP.NET Core 8 (Backend) · MySQL (Database)
> **Last Updated:** March 2026

---

## Table of Contents

1. [Login — Roles, Flow & Functions](#1-login--roles-flow--functions)
2. [Registration Page](#2-registration-page)
3. [Superadmin](#3-superadmin-role-superadmin--admin-dashboard)
4. [Admin (Store Owner)](#4-admin-store-owner-role-admin--owner-dashboard)
5. [Manager](#5-manager-role-manager--manager-dashboard)
6. [Cashier](#6-cashier-role-cashier--cashier-dashboard)
7. [Accounting](#7-accounting-role-accounting--accounting-dashboard)
8. [Cross-Role Data Flow Diagram](#8-cross-role-data-flow)

---

## 1. Login — Roles, Flow & Functions

### 1.1 Roles in the System

| Role | Display Name | Dashboard Path | Who Creates Them |
|------|-------------|----------------|-----------------|
| `superadmin` | Super Admin | `/admin/dashboard` | Seeded in the database (`Program.cs`) |
| `admin` | Admin / Store Owner | `/owner/dashboard` | Created by Superadmin OR by registering a new store |
| `manager` | Manager | `/manager/dashboard` | Created by Admin (Store Owner) |
| `cashier` | Cashier | `/cashier/dashboard` | Created by Admin (Store Owner) |
| `accounting` | Accounting | `/accounting/dashboard` | Created by Admin (Store Owner) |

### 1.2 Login Flow (Step by Step)

```
User opens /login
      │
      ▼
Fills email + password (min 12 chars enforced by frontend)
      │
      ▼
Frontend → POST /api/auth/login
      │
      ▼
Backend (AuthController):
  1. Looks up user by email (case-insensitive)
  2. Checks IsActive flag — returns 401 "Account is inactive" if false
  3. Verifies password against BCrypt hash
  4. Writes AuditLog record (ModuleName="Auth", ActionType="Login")
  5. Returns LoginResponse: { UserId, Email, FullName, Role, CompanyId, MustChangePassword }
      │
      ▼
Frontend receives response:
  1. Stores local JWT in localStorage (authService)
  2. Saves "Remember Me" email preference
  3. Applies user's theme + font size preferences (themeService)
  4. Logs LOGIN_SUCCESS via activityLogger
      │
      ▼
Role-based redirect:
  superadmin  →  /admin/dashboard
  admin       →  /owner/dashboard
  manager     →  /manager/dashboard
  accounting  →  /accounting/dashboard
  cashier     →  /cashier/dashboard
```

### 1.3 Key Login Features

| Feature | Detail |
|---------|--------|
| **Remember Me** | Saves email to `it15pos_remember_me` + `it15pos_remembered_email` in localStorage |
| **Password Validation** | Minimum 12 characters enforced on the frontend |
| **Input Sanitization** | `validationService.sanitizeText()` strips script tags and special chars before the API call |
| **Audit Logging** | Every successful login writes a row in the `AuditLogs` table with the user ID and company ID |
| **Theme on Login** | `themeService.setUser(email)` applies the user's saved dark/light theme and font size |
| **Inactive Account** | If `IsActive = false` in the DB, login is blocked with a clear message |
| **Google Login** | Demo button exists; calls `authService.loginWithGoogle()` and logs in as the demo superadmin |
| **Failed Login** | Clears the email/password fields, logs `LOGIN_FAILED` in the activity log |
| **X-Company-Id header** | All API calls include this header (set from `authService.getCompanyId()`), scoping all data to the correct store |

### 1.4 Token / Session Architecture

The system does **not** use server-side sessions or JWTs from the backend. Instead:
- The backend returns plain user data (`LoginResponse`)
- The frontend (`authService`) generates and stores a **local JWT** in localStorage
- Every API request reads `getCompanyId()` from this local token and sends it as the `X-Company-Id` header
- The backend reads `X-Company-Id` (or falls back via `GetCompanyIdForReportsAsync()`) to scope all DB queries

---

## 2. Registration Page

### 2.1 Purpose

The Registration Page (`/register`) is a **4-step wizard** for new store owners to onboard and create their company + admin account in one flow. Superadmin does **not** need to manually create the store.

### 2.2 Four Steps

#### Step 1 — Account & Owner (Core Identity)
| Field | Rule |
|-------|------|
| Store Name | Required, max 50 chars |
| Owner Full Name | Required, max 60 chars |
| Business Email | Required, valid email format, must be unique across Users table |
| Phone Number | Normalized to 11-digit PH format (09XXXXXXXXX) |
| Password | Min 8 chars, confirmed with a second field |

#### Step 2 — Store Address & Contact
| Field | Notes |
|-------|-------|
| Province / City | Loaded from `/api/locations/provinces-with-cities` |
| Barangay | Loaded dynamically based on province + city selection |
| Street, ZIP Code | Manual entry; ZIP auto-fills for Metro Manila, Cebu, Davao, Laguna |
| Store Contact Number | Separate from owner phone; normalized to 11 digits |
| Store Contact Email | Defaults to Business Email if left empty |
| Country | Auto-filled as "Philippines" |

#### Step 3 — Branding
| Field | Notes |
|-------|-------|
| Store Logo | Uploaded to Cloudinary via `/api/cloudinary/upload`; URL stored in DB |
| Receipt Display Name | Name shown on customer receipts |
| Profile Photo | Optional owner photo |

#### Step 4 — Subscription Plan & Consent
| Field | Notes |
|-------|-------|
| Subscription Plan | Loaded from `/api/subscriptionplans` (active plans only); defaults to Free if available |
| Accept Terms | Required checkbox |
| Accept Privacy Policy | Required checkbox |
| Marketing Consent | Optional |

### 2.3 What Happens on Submit

```
Frontend → POST /api/auth/register
      │
      ▼
Backend (AuthController):
  1. Validates all fields (lengths, formats, required)
  2. Checks email uniqueness in Users table
  3. Checks contact email uniqueness in Companies table
  4. Normalizes contact numbers to PH format
  5. Opens DB transaction:
     a. Creates Company record (store name, address, contact, logo, status="active")
     b. Creates User record (role="admin", CompanyId=new company, BCrypt-hashed password)
     c. Creates Subscription record linked to chosen plan + new company
  6. Commits transaction → all 3 records created atomically
  7. Returns 201 Created
      │
      ▼
Frontend: redirects to /login with success message banner
```

### 2.4 Impact of Registration

- Creates 1 **Company** row (visible to Superadmin in Store Management)
- Creates 1 **User** row (role=`admin`, visible to Superadmin in User Management)
- Creates 1 **Subscription** row (ties the store to a plan; unlocks or restricts modules)
- The new Admin can immediately log in and start using the system
- The store appears in Superadmin's dashboard KPIs (Total Stores, Active Subscriptions)

---

## 3. Superadmin (Role: `superadmin` → `/admin/dashboard`)

The Superadmin is the **platform-level administrator**. They manage all registered stores, all admin user accounts, subscription plans, and system-wide settings. They do **not** manage inventory, products, or POS transactions — that is the store's concern.

---

### 3.1 Dashboard

**Route:** `/admin/dashboard`

**What it shows:**
- **Total Stores** — count of all registered companies in the DB
- **Active Subscriptions** — companies with a currently active subscription plan
- **Monthly Revenue** — aggregate subscription revenue for the current month
- **System Alerts** — flagged issues (e.g., expired subscriptions, inactive stores)
- **Revenue Bar Chart** — subscription income grouped by daily / monthly / annual period
- **Store Signups Chart** — new store registrations over time
- **Subscriptions by Plan (Pie Chart)** — how many stores are on each plan

**Data Source:** `GET /api/dashboard/stats` and `GET /api/dashboard/charts?period=...`

**Impact:** Gives Superadmin an at-a-glance view of the platform's financial performance and growth. Revenue data here tracks subscription fees, not store sales.

---

### 3.2 User Management

**Route:** `/admin/users`

Three sub-tables accessible via tabs:

#### Sub-tab: Admin Accounts
- Lists all users with `role = 'superadmin'`
- **Create:** Open form → enter lastname, firstname, middlename, email, contact number → system auto-generates password `Posera@2026!` and sends it to the new admin
- **Edit:** Update name, email, contact number
- **Archive/Unarchive:** Toggles `isActive` in the Users table
- **Data:** `GET /api/users?role=admin` · `POST /api/users` · `PATCH /api/users/{id}`
- **Impact:** Controls who can access the Superadmin dashboard

#### Sub-tab: Store Owners
- Lists all users with `role = 'admin'` (one per registered store)
- **View:** Opens a read-only detail modal showing store info
- **Edit:** Update owner's profile (name, contact, profile image via Cloudinary)
- **Archive:** Deactivates the owner account — blocks their login
- **Data:** `GET /api/users?role=owner`
- **Impact:** Archiving an owner prevents the store admin from logging in but does **not** delete their store data

#### Sub-tab: Permission Requests
- Lists pending requests submitted by store admins (e.g., requesting special access)
- **Approve / Reject:** Directly updates the request status in `PermissionRequests` table
- **Data:** `GET /api/permission-requests`
- **Impact:** Approval grants requested access; rejection with a reason notifies the requester

---

### 3.3 Store Management

**Route:** `/admin/stores`

**Two-panel layout:**
- **Left panel:** List of all registered companies with store code, owner name, plan, status, and last 30-day revenue
- **Right panel:** Detailed view of the selected store

**Actions:**
- **Filter by status:** Active / Inactive / Suspended
- **Search:** By store name
- **Subscription History:** Opens a modal showing all past subscriptions for that store (`GET /api/companies/{id}/subscriptions`)
- **Export PDF:** Full store list

**Data Source:** `GET /api/companies`

**What each store record shows:** Store code, owner name + email, address, plan name, subscription status, join date, last activity, number of active users, 30-day revenue, and logo

**Impact:** Superadmin can monitor which stores are active, which subscriptions are about to expire, and which stores are generating revenue. This is a read-only oversight view — no CRUD on the store itself (stores are created via Registration; subscriptions are managed via Subscriptions module).

---

### 3.4 Subscription Plans

**Route:** `/admin/subscriptions`

**What it manages:** The plan catalog that is offered to stores during registration and renewal.

| Field | Description |
|-------|-------------|
| Plan Name | e.g., Free, Basic, Premium, Enterprise |
| Price | Monthly fee in PHP; ₱0 for Free |
| Duration Days | e.g., 14 days for Free Trial, 30 days for monthly |
| Enabled Modules | Comma-separated module keys that this plan unlocks |
| Active / Archived | Only active plans appear on the Registration page |

**Actions:**
- **Create Plan** — adds a new row to `SubscriptionPlans` table
- **Edit Plan** — updates plan details; changes affect all future subscriptions using this plan
- **Archive / Restore** — archived plans still exist for historical records but no longer appear on registration

**Data Source:** `GET /api/subscriptionplans` · `POST /api/subscriptionplans` · `PATCH /api/subscriptionplans/{id}`

**Impact:** Plan configuration directly controls what features a store can access. If the `inventory` module key is removed from a plan, stores on that plan lose access to the Inventory modules without needing code changes.

---

### 3.5 System Modules

**Route:** `/admin/system-modules`

**What it does:** Maps specific feature modules to each subscription plan using a toggle interface.

**Module List (8 modules):**

| Key | Label |
|-----|-------|
| `dashboard` | Dashboard & KPIs |
| `user_mgmt` | User Management & Permissions |
| `store_mgmt` | Store Management (Categories, Brands, Suppliers) |
| `inventory` | Inventory & Products |
| `sales` | Sales & POS Terminal |
| `purchases` | Purchases & Stock-In |
| `reports` | Reports & Analytics |
| `audit` | Audit Logs & Approvals |

**How it works:**
1. Select a plan from the dropdown
2. Toggle modules on/off with checkboxes
3. Save — updates `enabled_modules` column in `SubscriptionPlans` table as a comma-separated string of module keys

**Impact:** This is the **feature gate** for the entire platform. A store on the Free plan with only `dashboard` and `sales` enabled will see a sidebar that only shows Dashboard and POS — all other routes redirect to a "not included in your plan" screen.

---

### 3.6 Reports

**Route:** `/admin/reports`

Three sub-views:

| Type | API Endpoint | Data Shown |
|------|-------------|------------|
| Financial Reports | `GET /api/reports/financial` | Total revenue across all stores, tax collected, payout amounts, revenue trend chart |
| User Growth Analytics | `GET /api/reports/growth` | New signups over time, churn rate, active user count, chart |
| System Health Status | `GET /api/reports/health` | Server uptime, API error rates, database connection health |

**Impact:** Gives Superadmin a macro view of platform performance. Financial reports are used for understanding platform-wide subscription income.

---

### 3.7 Audit Logs

**Route:** `/admin/audit-logs` and `/admin/my-audit-log`

**System Audit Logs (`type = 'system'`):**
- Shows **all** audit log entries across all companies
- Can filter by company, date range, search by user name or action
- API: `GET /api/audit-logs` (all stores)

**My Audit Log (`type = 'personal'`):**
- Shows only the logged-in Superadmin's own actions
- API: `GET /api/audit-logs?userId={id}`

**Data Source:** The `AuditLogs` table is written to by every significant action in the system (login, CRUD operations, approvals, exports)

**Impact:** Complete non-repudiation trail. Any action taken by any user across any store is traceable here.

---

### 3.8 Settings

**Route:** `/admin/settings`

Five tabs:

| Tab | What it does |
|-----|-------------|
| Profile | Update name, email, contact number, profile picture (Cloudinary) |
| Security | Change password (verifies current password, min 12 chars) |
| Notifications | Toggle email alerts, security notifications, report digest, marketing emails; saved to `notificationsService` in localStorage |
| Preferences | UI preferences: theme (dark/light), font size, date format, language |
| Account Status | Deactivate own account |

---

## 4. Admin (Store Owner) (Role: `admin` → `/owner/dashboard`)

The Admin is the **store-level owner**. They see the overall performance of their own store, manage suppliers and inventory, oversee transactions, approve permission requests, and manage their subscription billing. They cannot access other stores' data.

---

### 4.1 Dashboard

**Route:** `/owner/dashboard`

**What it shows:**
- Revenue KPI (total sales for the period)
- Profit KPI (revenue minus cost of goods)
- Inventory health (products, low stock count, out-of-stock)
- Employee activity (active staff count, recent actions)
- Revenue vs Profit charts (bar + line)
- Top-selling products pie chart

**Data Source:** `ownerApiService` → `/api/dashboard/owner-stats` scoped by `companyId`

**Impact:** Real-time executive view of the store's financial and operational health. Auto-refreshes every 60 seconds and listens for POS sale events for instant updates.

---

### 4.2 Inventory Management

**Route:** `/owner/inventory`

Three sub-views (mock data for display; live data from backend in production):

| Sub-view | What it shows |
|----------|--------------|
| Stock Overview | All products with SKU, quantity, min stock level, cost/selling price, status (In Stock / Low Stock / Out of Stock) |
| Expiry Monitoring | Products with expiry dates, days remaining, criticality level |
| Waste Summary | Disposed/damaged/expired items with reason, quantity, cost value, handler name |

**Impact:** Owner can identify items that need restocking or disposal, preventing spoilage losses and stockouts.

---

### 4.3 Product Management

**Route:** `/owner/products`

- View all products for their store
- Add, Edit, Archive products
- Data: product name, brand, category, cost price, selling price, stock quantity, expiry date
- Connected to the Inventory and POS — product data here drives what cashiers see in the POS terminal

---

### 4.4 Employee Management

**Route:** `/owner/employees`

- Create staff accounts for their store: Manager, Cashier, Accounting roles
- Set username, password, role assignment
- Activate / deactivate employees
- **This is how Managers, Cashiers, and Accounting staff are created** — they are Users with `role=manager/cashier/accounting` and the same `CompanyId` as the store

**Data Impact:** Creating a user here makes them visible in the manager's Cashier Sessions module and in audit logs. Their credentials allow them to log in to the appropriate role dashboard.

---

### 4.5 Supplier Management

**Route:** `/owner/suppliers` and `/owner/suppliers/purchase-history`

**Supplier Directory:**
- Full CRUD: create, edit, archive/restore suppliers
- Fields: supplier name, contact person, email, contact number, address
- Active suppliers appear in the Manager's supplier dropdown for purchase orders

**Purchase History:**
- Lists all purchase orders linked to each supplier
- Shows PO number, items count, total amount, status (Pending / Received / Cancelled), dates

**Data Source:** `ownerApiService` → `/api/suppliers` and `/api/purchase-orders`

**Impact:** Centralizing suppliers here ensures managers use pre-approved vendors. Owner controls the vendor list; managers can only request new suppliers (subject to owner approval).

---

### 4.6 Transaction Oversight

**Route:** `/owner/transactions`

- Full list of all POS transactions for the store
- KPI cards: total today's revenue, total transactions, avg order value, refunds/voids
- Filter by status (Completed, Refunded, Voided), payment method, date range
- Click any row to view full line items and payment breakdown

**Note:** This page currently uses mock data (static array in the file) for display demonstration purposes.

**Impact:** Owner can audit what cashiers are ringing up, identify suspicious void/refund patterns, and verify daily sales.

---

### 4.7 Permission Approvals

**Route:** `/owner/approvals`

Three sub-views:

| Sub-view | Connected To | What it handles |
|----------|-------------|-----------------|
| Price Change Requests | Manager `PriceAdjustmentModule` | Manager submits a price change request for a product; owner approves/rejects |
| Discount Requests | Manager modules | Requests for special discount authorization |
| Supplier Requests | Manager `SupplierListModule` | Manager requests to add a new supplier; owner approves → supplier appears in the approved list |

**Flow:**
1. Manager submits a request (via their module)
2. Owner sees it here with status **Pending**
3. Owner clicks Approve or Reject directly
4. No confirm modal — immediate API call then list refetches
5. Manager's module shows the updated status

**Impact:** This is the **dual-control gate** for pricing and vendor changes. No manager can unilaterally change product prices or add suppliers without owner sign-off.

---

### 4.8 Reports

**Route:** `/owner/reports`

- Sales reports, revenue summaries, profit trends
- Inventory movement, waste/loss reporting
- Data filtered by the store's `companyId`

---

### 4.9 Subscription & Billing

**Route:** `/owner/subscription`

- Shows current plan (name, price, features, expiry date)
- Subscription renewal / upgrade options
- Billing history

---

### 4.10 Audit Logs

**Route:** `/owner/audit-logs`

- Shows all audit trail entries for the owner's store
- Can filter by date, action type, user

---

### 4.11 Settings

**Route:** `/owner/settings`

- Profile update (name, email, contact, photo)
- Password change
- Store profile settings (store name, logo, receipt display name)
- Notification preferences
- UI preferences (theme, font size)

---

## 5. Manager (Role: `manager` → `/manager/dashboard`)

The Manager is the **day-to-day operational lead** for the store. They manage inventory, purchase orders, staff sessions, pricing requests, and oversight reports. They submit requests upward (to Owner for approval) and respond to requests from below (approving cashier refunds).

---

### 5.1 Dashboard

**Route:** `/manager/dashboard`

**What it shows:**
- Today's total sales (live from DB)
- Pending approvals count (refunds, price requests)
- Low stock alerts (products below min threshold)
- Upcoming expiries
- Revenue bar chart (daily/weekly/monthly)
- AI-generated insights (trend summaries)

**Data Source:** `managerApi.getDashboard()` → `GET /api/manager/dashboard`

**Impact:** Real-time operational pulse. Auto-refreshes every 60s and updates instantly when a cashier completes a sale (`POS_SALE_COMPLETED_EVENT`).

---

### 5.2 Product Management → Product List

**Route:** `/manager/products/list`

**What it does:** Full product catalog CRUD for the store.

| Action | Detail |
|--------|--------|
| Add Product | Name, brand, category, cost price, selling price, current stock, min stock level, expiry date, product image (Cloudinary) |
| Edit Product | Update any field above |
| Archive | Hides product from POS and inventory; data preserved |
| View Details | Read-only modal |

**Data Source:** `GET /api/manager/products` (company-scoped)

**Connected to:** POS Module (cashiers see this product list), Stock Overview, Waste Risk, Expiry Monitoring

**Impact:** Every product added here immediately becomes available to cashiers in the POS terminal. Archived products disappear from POS but remain in historical transaction data.

---

### 5.3 Product Management → Stock Overview

**Route:** `/manager/products/stock`

**What it shows:**
- Current stock for every product
- Min stock level and suggested reorder quantity
- Status per product: Normal / Low / Critical
- Expiry date
- Suggested action: Adequate / Reorder Soon / Restock Urgently

**Actions:**
- **Quick Adjust Stock** — opens adjust modal (type: Correction/Damage/Expired, qty change, reason)
- **Quick Restock PO** — pre-fills a Purchase Order for this product

**Connected to:** Purchase Order Module (Quick Restock navigates there), Stock Adjustment Module, Waste Risk Module

**Impact:** Manager's primary tool for preventing stockouts. Critical items drive the `lowStockItems` array used in POS alert banners and dashboard KPIs.

---

### 5.4 Product Management → Stock Adjustment

**Route:** `/manager/products/adjustments`

**What it does:** Records all manual stock changes that are NOT from a purchase order or sale.

| Adjustment Type | Use Case |
|----------------|----------|
| Correction | Fixing a stock count error after physical count |
| Damage | Writing off damaged/broken items |
| Expired | Removing expired stock from available inventory |

**Data goes to:** `Adjustments` table in DB; immediately updates `current_stock` in `Inventory`

**Impact:** Creates a paper trail for every inventory discrepancy. Used by Accounting in expense and waste analysis reports.

---

### 5.5 Product Management → Expiry Monitoring

**Route:** `/manager/products/expiry`

- Lists products sorted by expiry date (closest first)
- Status: Critical (≤7 days), Near Expiry (≤30 days), Good (>30 days)
- Shows estimated loss value (qty × cost price) for items near expiry

**Connected to:** Waste Risk Module (feeds the same data), Stock Adjustment Module (link to write off expired items)

**Impact:** Allows proactive markdown pricing or disposal before expiry, reducing waste costs.

---

### 5.6 Inventory → Purchase Orders

**Route:** `/manager/inventory/purchase-orders`

**What it does:** Create and manage purchase orders to restock inventory from suppliers.

**Create PO flow:**
1. Select a supplier (from approved supplier list)
2. Add line items: pick product, quantity, cost price per unit
3. Submit → PO status = `Pending`
4. **Quick Restock:** auto-fills low-stock items from the Stock Overview

**PO Lifecycle:**
```
Pending → Received (Manager marks as received → stock increases in Inventory)
Pending → Cancelled
```

**Data goes to:** `PurchaseOrders` + `PurchaseOrderItems` tables → picked up by Accounting's PO Approval and Supplier Payments modules

**Impact:** Every received PO automatically adds stock. The PO's total amount becomes a payable to the supplier, tracked by Accounting.

---

### 5.7 Inventory → Purchase Order Report

**Route:** `/manager/inventory/po-report`

- Aggregated view of all purchase orders by status, supplier, and date range
- Shows total spend per supplier, fulfillment rate, delivery time trends
- Export to PDF

---

### 5.8 Inventory → Supplier List

**Route:** `/manager/inventory/suppliers`

**Two sections:**

**Approved Suppliers:**
- Read-only directory of all suppliers approved by the Owner
- Used for: PO supplier selection, quick contact info lookup

**Supplier Requests:**
- Manager can submit a request to add a new supplier (name, contact, address, reason)
- Status: Pending → Approved / Rejected (Owner decides in Permission Approvals)
- Once approved, the supplier appears in the main supplier list

**Connected to:** Owner's Permission Approvals (Supplier Requests sub-view), Purchase Order Module (supplier dropdown)

**Impact:** Enforces vendor control — managers cannot add suppliers directly; they must request Owner approval.

---

### 5.9 Sales Oversight → Transaction Oversight

**Route:** `/manager/sales/transactions`

- Full list of all POS transactions (live data): sale ID, cashier, date, total, payment method, status
- Filter by status (Completed, Refunded, Voided), date range, search
- Click to view full line items
- Auto-refreshes every 30 seconds

**Connected to:** Cashier POS Module (source of data), Accounting Transaction Reports

**Impact:** Manager's primary tool for transaction monitoring. Identifies unusual voids, high-value refunds, or cashier errors in real time.

---

### 5.10 Sales Oversight → Sales Trend

**Route:** `/manager/sales/trend`

- Daily / Weekly / Monthly revenue chart
- KPI cards: total revenue, transaction count, average order value
- Best-selling products list
- Auto-refreshes every 30 seconds

**Data Source:** `GET /api/manager/sales/trend?period=...`

**Impact:** Identifies peak/slow periods for staffing and purchasing decisions.

---

### 5.11 Sales Oversight → Store Sales Report

**Route:** `/manager/sales/store-report`

- Detailed aggregated sales report for the full store period
- Breakdown by product, category, and cashier
- Export to PDF

---

### 5.12 Sales Oversight → Inventory Movement Report

**Route:** `/manager/sales/inventory-movement`

- Shows stock-in (from POs) vs stock-out (from sales + adjustments) over time
- Net movement per product

---

### 5.13 Staff → Cashier Sessions

**Route:** `/manager/staff/cashier-sessions`

- Lists all open and closed cashier sessions
- Per session: cashier name, open time, close time, opening cash, closing cash, expected in drawer, variance
- KPI cards: active sessions, total cashiers on shift, total sales in open sessions
- Auto-refreshes every 30 seconds

**Data Source:** `GET /api/manager/cash-sessions`

**Connected to:** Cashier's Cash Session Module (source), Accounting Cash In/Out Audit

**Impact:** Manager can immediately see if a cashier has a cash shortage (negative variance) before they close their session.

---

### 5.14 Staff → Refund/Void Requests

**Route:** `/manager/staff/refund-requests`

- Cashiers submit refund requests here for manager approval
- Manager can Approve or Reject with a reason
- Auto-refreshes every 20 seconds

**Flow:**
```
Cashier submits refund request in RefundModule
       ↓
Appears here as Pending
       ↓
Manager Approves → status = Approved, appearing in Accounting's Returns Approval
Manager Rejects  → Cashier sees Rejected status on their refund list
```

**Impact:** Dual-control on refunds — cashier cannot issue refunds independently; requires manager authorization. After manager approval, Accounting handles the cash disbursement.

---

### 5.15 Analytics → Waste Risk

**Route:** `/manager/analytics/waste-risk`

- Products at risk of expiring within 90 days
- Estimated loss = current stock × cost price
- Auto-refreshes every 30 seconds

**Connected to:** Expiry Monitoring (same underlying data), Accounting expense reports (waste is an expense)

**Impact:** Financial visibility into potential inventory spoilage. Manager can decide to run promotions or request stock write-offs before the loss materializes.

---

### 5.16 Analytics → Waste Risk Prediction

**Route:** `/manager/analytics/waste-prediction`

- AI-driven prediction of future waste based on current stock, expiry, and sales velocity
- Suggests optimal stock quantities to minimize waste

---

### 5.17 Analytics → Pricing Impact

**Route:** `/manager/analytics/pricing-impact`

- Shows the financial impact of potential price changes on revenue and margin
- Used to validate price adjustment requests before submitting to Owner

---

### 5.18 Pricing → Price Adjustment Requests

**Route:** `/manager/pricing/requests`

**Two sections:**

**Analytics-Driven Suggestions:**
- System-generated recommendations (e.g., "Raise price of Product X by 5% — sales velocity supports it")
- Manager clicks Submit → sends directly to Owner's Permission Approvals as a Pending request

**Custom Requests:**
- Manager manually specifies: product, current price, requested price, justification
- Also goes to Owner for approval

**Status Tracking:** All submitted requests listed with their current status (Pending / Approved / Rejected)

**Data goes to:** `PermissionRequests` table → Owner's Approvals module

**Impact:** Removes unauthorized price changes from the system entirely. All price change requests are documented, reviewable, and either approved or rejected by the Owner.

---

### 5.19 Manager Audit Log

**Route:** `/manager/audit-log`

- Manager's own activity log (their actions only)
- Date range filter, search

---

### 5.20 Manager Settings

**Route:** `/manager/settings`

- Profile update, password change, notification preferences, UI preferences (theme, font)

---

## 6. Cashier (Role: `cashier` → `/cashier/dashboard`)

The Cashier is the **frontline sales operator**. Their world is the POS terminal, cash session management, transaction history, and refund requests. They cannot manage products, adjust stock, or see financial reports.

---

### 6.1 Dashboard

**Route:** `/cashier/dashboard`

**What it shows:**
- Today's sales count and total revenue (their session)
- Current session status (Open / Closed)
- Pending refund request statuses
- Quick links to POS and Cash Session

**Impact:** At-a-glance view of the session's performance before and during their shift.

---

### 6.2 POS Terminal

**Route:** `/cashier/pos`

This is the **core transaction processing module**.

**Features:**

| Feature | Detail |
|---------|--------|
| Product Browsing | Browse by category (top-level) and sub-category; grid view of products with price and stock |
| Search | Real-time search by product name |
| Cart | Add items to cart with +/- quantity controls; shows subtotal per item, final total |
| Payment Modal | Supports Cash (change calculation), GCash (PayMongo redirect), and Card (cardholder + last 4 digits) |
| Receipt | Auto-generated receipt after successful payment |
| Lock Screen | Cashier can lock the POS to prevent unauthorized use while away |

**Payment Flow:**
```
Cashier builds cart → clicks Checkout
       ↓
Payment Modal opens (Cash / GCash / Card)
       ↓
Cash: enter amount received → change auto-calculated → Confirm
GCash: PayMongo payment link generated → customer completes on device → Confirm
Card: capture cardholder name + last 4 digits → Confirm
       ↓
POST /api/manager/sales (creates Sale + SaleItems in DB, decrements stock)
       ↓
Receipt displayed; POS_SALE_COMPLETED_EVENT fired
  → Manager Dashboard updates instantly
  → Accounting Dashboard updates instantly
```

**Data goes to:**
- `Sales` table (sale ID, cashier, session ID, total, payment method, date, status)
- `SaleItems` table (each product, qty, original price, applied price)
- `Inventory` table (current_stock decremented per item sold)

**Impact:** Every sale creates the core financial record that flows through to all reporting modules (Accounting, Manager Reports, Owner Dashboard). Stock is automatically decremented.

---

### 6.3 Cash Session

**Route:** `/cashier/sessions`

**What it does:** Manages the physical cash drawer for each cashier's shift.

**Open Session:**
- Enter opening cash amount (money placed in drawer at start of shift)
- Creates a `CashSession` record with `status = 'Open'`

**Close Session:**
- Enter closing cash count
- System shows **Expected in Drawer** = opening cash + cash sales during session
- **Variance** = closing count − expected (positive = overage, negative = shortage)
- Creates a session record with `status = 'Closed'`
- Variance is visible to Manager in Cashier Sessions module

**Session History:**
- All past sessions listed with date, opening/closing amounts, sales count, variance

**Data goes to:** `CashSessions` table → Manager Cashier Sessions Module, Accounting Cash In/Out Audit

**Impact:** Creates accountability for physical cash. Any unexplained variance is immediately visible to the Manager and Accounting.

---

### 6.4 Transaction History

**Route:** `/cashier/transactions`

- Lists all transactions processed in the current cashier's sessions
- Filter by status (Completed, Refunded, Voided), date range, payment method
- Click any transaction to view full line items
- Print receipt for any past transaction

**Auto-refreshes** when a new sale is completed (`POS_SALE_COMPLETED_EVENT`)

**Data Source:** `GET /api/manager/transactions` (filtered by the cashier's user ID)

**Impact:** Gives cashiers a way to look up past receipts for customer inquiries, helping them handle return requests by retrieving the original transaction.

---

### 6.5 Refund Module

**Route:** `/cashier/refunds`

**What it does:** Submit customer return / refund requests.

**Submit Refund flow:**
1. Enter Sale ID (original transaction reference)
2. Enter refund amount and reason
3. Submit → creates a `RefundRequests` record with `status = 'Pending'`

**Status tracking:**
| Status | Meaning |
|--------|---------|
| Pending | Submitted, awaiting manager review |
| Approved | Manager authorized — awaiting Accounting cash disbursement |
| Rejected | Manager declined (reason shown) |
| Refund Issued | Accounting completed the payout |

**Auto-refreshes every 15 seconds** so cashier sees approval instantly.

**Connected to:** Manager's Refund/Void Requests, Accounting's Returns Approval

**Impact:** Ensures every refund is documented and authorized. Cashier cannot hand back money without Manager + Accounting sign-off.

---

### 6.6 Product Lookup

**Route:** `/cashier/products`

- Search products by name without opening the full POS
- Quickly check price, stock count, brand, category
- Navigate to POS with the product pre-queried

**Impact:** Customer-facing price check tool — cashier can answer price inquiries without disrupting an active checkout.

---

### 6.7 Reports

**Route:** `/cashier/reports`

- Summary of the cashier's own sales for a given date range
- Total items sold, total revenue, payment method breakdown
- Export to PDF

---

### 6.8 Audit Log

**Route:** `/cashier/audit-log`

- Cashier's own activity log (login, sales, session open/close, refund submissions)

---

### 6.9 Settings

**Route:** `/cashier/settings`

- Profile update, password change, UI preferences (theme, font size)

---

## 7. Accounting (Role: `accounting` → `/accounting/dashboard`)

The Accounting role is the **financial control and verification layer** for the store. They approve purchase orders, verify daily sales, track expenses, manage petty cash, produce financial statements, and ensure the books are reconciled. All their data is company-scoped.

---

### 7.1 Dashboard

**Route:** `/accounting/dashboard`

**What it shows:**
- Total Revenue (from sales)
- Total Expenses (recorded expenses)
- Net Profit = Revenue − Expenses
- Pending Approvals count (POs waiting approval)
- Supplier Payments balance (total owed to suppliers)
- Petty Cash balance
- Revenue chart (daily/monthly/annual)
- Quick-access approval summary and expense breakdown

**Data Sources:** Sales report, expense report, P&L API, supplier payments, petty cash balance — all from `managerApi`

**Impact:** Real-time financial command center. Auto-refreshes every 60s and updates on POS sales events.

---

### 7.2 Approvals → Purchase Order Approval

**Route:** `/accounting/approvals/purchase-orders`

**What it does:** Accounting reviews all purchase orders before payment is processed.

| PO Status (from Manager) | What Accounting sees |
|--------------------------|---------------------|
| Pending | Awaiting approval |
| Received (Manager marked) | Shown as "Approved" — supplier owes payment |
| Cancelled | Shown as "Rejected" |

**Actions:**
- **Approve** — stamps approval, adds a note, changes status
- **Reject** — blocks the PO from proceeding to payment

**Connected to:** Manager's Purchase Order Module (source), Supplier Payments Module (destination)

**Impact:** Creates the payable record that leads to a supplier payment entry. Approved POs automatically appear in Supplier Payments as "Unpaid".

---

### 7.3 Approvals → Returns Approval

**Route:** `/accounting/approvals/returns`

**What it does:** Second-stage approval of refunds. After Manager approves a refund, Accounting does the final cash disbursement.

| Refund Status | Who sees it |
|---------------|------------|
| Pending (Manager) | Manager's queue |
| Pending Disbursement | Accounting's queue |
| Paid | Refund issued by Accounting |
| Rejected | Declined at either stage |

**Actions:** Mark as Paid (cash has been given to customer), or Reject at this stage

**Impact:** Dual-control on all cash outflows for refunds. No refund is paid without both Manager and Accounting authorization.

---

### 7.4 Daily Sales Verification

**Route:** `/accounting/verification/daily-sales`

**What it does:** Compares system-recorded POS sales (`Sales` table) against the physical cash count from cashier sessions.

| Column | Source |
|--------|--------|
| Date | Sales date |
| POS Total | Sum of completed sales from DB |
| Cash Count | Cashier's closing cash reconciliation |
| Variance | POS Total − Cash Count |
| Status | Matched / Discrepancy |

**Actions:**
- **Verify** — Accounting confirms the figures are correct; marks row as Verified with their name + timestamp
- **Reject** — Flags the record as Rejected (e.g., investigation needed); requires a resolution note
- Pending/Discrepancy rows always sort to the top

**Impact:** Core internal control. Discrepancies trigger investigation. Verified records serve as the daily closing confirmation that feeds into financial reporting.

---

### 7.5 Financials → Expenses

**Route:** `/accounting/financials/expenses`

**What it does:** Track all operational expenses for the store.

| Field | Detail |
|-------|--------|
| Category | Utilities, Supplies, Salaries, Logistics, Maintenance, Rent, Miscellaneous |
| Description | Free text |
| Amount | PHP amount |
| Payment Method | Cash, Bank Transfer, Petty Cash, Check |
| Receipt | Optional image (uploaded to Cloudinary) |
| Status | Pending / Paid / Unpaid |

**Actions:** Add new expense, Edit existing, View receipt image, Filter by category/status/date

**Data goes to:** `Expenses` table → P&L Module (as total expenses), Tax Report (as input VAT), Balance Sheet (as liabilities/equity adjustment)

**Impact:** Feeds directly into Profit & Loss and Tax calculations. Every expense reduces net profit.

---

### 7.6 Financials → Supplier Payments

**Route:** `/accounting/financials/supplier-payments`

**What it does:** Tracks amounts owed to suppliers for received purchase orders.

| Status | Meaning |
|--------|---------|
| Unpaid | PO received but not yet paid |
| Overdue | Payment past due date |
| Paid | Payment confirmed with reference number |

**Action — Mark as Paid:** Enter a payment reference number → status updates to Paid

**Sort Order:** Overdue → Unpaid → Paid (urgent items always on top)

**Connected to:** Purchase Order Approval (source), Supplier Payments creates AR/AP entries

**Impact:** Ensures all vendor obligations are tracked and settled. Unpaid/overdue amounts are reflected in the Balance Sheet as accounts payable.

---

### 7.7 Financials → Petty Cash Management

**Route:** `/accounting/cashflow/petty-cash`

**What it does:** Manages a small cash fund for minor day-to-day expenses.

**Balance Card:** Shows current balance vs. ceiling (default ₱5,000)

**Log Expense:**
- Description, amount, requested by, receipt image (optional)
- Creates an entry with `status = 'Pending'`

**Replenish Fund:**
- Transfer amount from main cash fund to petty cash
- Source, note, amount

**Approve / Reject:**
- Accounting themselves approve or reject each pending entry
- Approve: balance decrements by the expense amount
- Reject: entry marked as Rejected, balance unchanged

**Status flow:**
```
Log Expense → Pending → Approve (balance decreases) or Reject
Replenish   → Pending → Approve (balance increases) or Reject
```

**Data goes to:** `PettyCash` table → Petty Cash Report, Accounting Dashboard balance card

**Impact:** Keeps petty cash accountable with full audit trail. All disbursements require Accounting approval, preventing uncontrolled cash leakage.

---

### 7.8 Financials → Cash In/Out Audit

**Route:** `/accounting/cashflow/cash-audit`

**What it does:** Records and tracks significant manual cash movements outside of regular POS sales.

| Type | Example |
|------|---------|
| Cash In | Bank deposit received, cash replenishment of drawer |
| Cash Out | Bank deposit made, large cash payment to vendor |

**Fields:** Type, Amount, Description, Justification, Authorized By

**impact:** Creates an audit trail for cash movements not captured by POS or petty cash. Feeds into the Bank Reconciliation process.

---

### 7.9 Financials → Bank Reconciliation

**Route:** `/accounting/cashflow/bank-recon`

**What it does:** Manual worksheet to reconcile the **Bank Statement Balance** with the **Book (General Ledger) Balance**.

**Four adjustment lists:**

| List | Sign | Description |
|------|------|-------------|
| Outstanding Deposits | + | Deposits recorded in books but not yet cleared by bank |
| Outstanding Payments | − | Checks issued but not yet cleared by bank |
| Bank Charges | − | Fees charged by bank not yet recorded in books |
| Bank Credits | + | Interest/credits added by bank not yet recorded in books |

**Formula displayed:**
```
Bank Side:  Bank Balance + Outstanding Deposits − Outstanding Payments = Adjusted Bank Balance
Book Side:  Book Balance − Bank Charges + Bank Credits = Adjusted Book Balance
```

**Reconciliation Check:** Compares both adjusted balances; shows ✓ Reconciled or ✗ difference amount

**Data persistence:** Saved to `localStorage` per company ID; manual Save button with "Saved ✓" flash; also Export to PDF

**Impact:** The cornerstone of accounting internal controls. Must be performed monthly. Identifies timing differences and errors between the store's records and the bank's records.

---

### 7.10 Reports → Profit & Loss

**Route:** `/accounting/reports/profit-loss`

- Revenue vs. Expenses side by side with bar chart
- Net Profit calculation and gross/net margin percentages
- Period selector: monthly / quarterly / annual
- Date range filter

**Data Source:** `GET /api/manager/reports/profit-loss`

**Impact:** Primary financial performance report. Used for owner decision-making, tax preparation, and investor reporting.

---

### 7.11 Reports → Tax Report

**Route:** `/accounting/reports/tax`

| Field | How it's calculated |
|-------|-------------------|
| Taxable Sales | Sum of completed POS sales (VAT-inclusive) |
| Output VAT | Taxable Sales × 12% |
| Input VAT | VAT on purchases (from POs and expenses) |
| Net VAT Payable | Output VAT − Input VAT |

**Period selector:** monthly / quarterly / annual

**Impact:** Produces the data needed for BIR (Bureau of Internal Revenue) VAT filings for Philippine businesses.

---

### 7.12 Reports → Sales Reports

**Route:** `/accounting/reports/sales`

- Daily / Weekly / Monthly sales aggregates
- Revenue per category, per product, per cashier
- Export to PDF

---

### 7.13 Reports → Income Breakdown

**Route:** `/accounting/reports/income`

- Revenue broken down by payment method (Cash, GCash, Card)
- Shows what percentage of income comes from each payment channel

---

### 7.14 Reports → Daily Sales Report

**Route:** `/accounting/reports/daily-sales`

- Per-day summary view of sales (date, total transactions, total revenue, total returned, net revenue)

---

### 7.15 Reports → Expense Reports

**Route:** `/accounting/reports/expenses`

- Aggregated expenses by category and date range
- Chart of expenses over time
- Total vs. budget comparison

---

### 7.16 Reports → Petty Cash Report

**Route:** `/accounting/reports/petty-cash`

- Total replenished, total expenses, net balance, count of pending entries
- Full entry list with date, category, amount, status

---

### 7.17 General Ledger → Chart of Accounts

**Route:** `/accounting/ledger/chart-of-accounts`

- Manual ledger for creating and organizing account codes
- Accounts organized by type: Asset, Liability, Equity, Revenue, Expense
- Account code, name, type, balance
- Data stored in `localStorage` per company ID (`posera_acct_coa_{companyId}`)

**Impact:** Foundation for double-entry bookkeeping. Used in conjunction with Journal Entries.

---

### 7.18 General Ledger → Journal Entries

**Route:** `/accounting/ledger/journal-entries`

- Record manual double-entry journal entries
- Debit and Credit columns must balance to zero before saving
- Each entry: date, description, debit accounts, credit accounts, memo
- Data stored in `localStorage` per company ID (`posera_acct_journal_{companyId}`)

**Connected to:** Chart of Accounts (account codes referenced), Trial Balance (journals aggregate here)

**Impact:** Allows accounting staff to record non-POS transactions (depreciation, accruals, corrections) properly.

---

### 7.19 Financial Reports → Balance Sheet

**Route:** `/accounting/reports/balance-sheet`

**What it shows:**
```
Assets    = Cash (petty cash) + Accounts Receivable + Inventory (from POs)
Liabilities = Accounts Payable (unpaid supplier payments)
Equity    = Assets − Liabilities (calculated)
```

**Data Source:** Live — pulls from supplier payments, petty cash balance, and P&L APIs

**Impact:** Snapshot of the store's financial position at any point in time. Assets must equal Liabilities + Equity.

---

### 7.20 Financial Reports → Trial Balance

**Route:** `/accounting/reports/trial-balance`

- Aggregates all accounts with their debit/credit balances
- Total Debits must equal Total Credits for the books to be in balance
- Data mapped from P&L report (Revenue → Credit, Expenses → Debit)

**Impact:** Verification step before producing the formal Balance Sheet and P&L. An unbalanced trial balance indicates a recording error.

---

### 7.21 Financial Tracking → AP Aging

**Route:** `/accounting/tracking/ap-aging`

- Accounts Payable aging analysis of supplier payments
- Groups unpaid payables by age bucket: Current (0-30 days), 31-60 days, 61-90 days, 90+ days
- Shows which vendor invoices are overdue and by how much

**Data Source:** Live from supplier payments API

**Impact:** Prioritizes which vendor payments are most urgent to avoid supplier relationship damage or late penalties.

---

### 7.22 Asset Management → Fixed Assets Registry

**Route:** `/accounting/assets/fixed-assets`

- Register and track major physical assets (equipment, furniture, computers)
- Fields: asset name, category, purchase date, purchase cost, useful life (years), depreciation method
- Auto-calculates annual depreciation and net book value
- Data stored in `localStorage` per company ID (`posera_acct_assets_{companyId}`)

**Depreciation Methods:** Straight-Line, Declining Balance, Sum of Years Digits

**Impact:** Tracks long-term asset value for Balance Sheet reporting and depreciation expense entries.

---

### 7.23 Accounting Audit Log

**Route:** `/accounting/audit-log`

- Accounting user's own activity log (approvals, verifications, entries made)

---

### 7.24 Accounting Settings

**Route:** `/accounting/settings`

- Profile update, password change, UI preferences

---

## 8. Cross-Role Data Flow

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        POSERA SYSTEM DATA FLOW                           │
└──────────────────────────────────────────────────────────────────────────┘

[Register]  ──────────────────▶  Creates Company + Admin User + Subscription
                                           │
               ┌───────────────────────────┘
               ▼
[ADMIN (Owner)]
   │  Creates: Manager, Cashier, Accounting users (EmployeeManagement)
   │  Manages: Suppliers, Products (master list)
   │  Approves: Price Change Requests, Supplier Requests (from Manager)
   │
   ├── [MANAGER] ──────────────────────────────────────────────────────────▶
   │      │  Manages: Products, Stock, Purchase Orders
   │      │  Monitors: Transactions (from Cashier), Cash Sessions
   │      │  Submits: Price Requests, Supplier Requests → Owner
   │      │  Approves: Refund Requests → Accounting
   │      │
   │   [CASHIER] ────────────────────────────────────────────────────▶
   │         │  Processes: Sales (POS) → Sales + SaleItems + Stock decrement
   │         │  Manages: Cash Sessions (open/close → variance tracked)
   │         │  Submits: Refund Requests → Manager → Accounting
   │         │
   │         └── SALES DATA ──────────────────────────────────────────────▶
   │                   │
   │                   ▼
   └──────▶ [ACCOUNTING] ──────────────────────────────────────────────────
               │  Verifies: Daily Sales (POS total vs cash count)
               │  Approves: Purchase Orders (from Manager)
               │  Disburses: Refunds (after Manager approval)
               │  Records: Expenses, Cash In/Out, Petty Cash
               │  Pays: Suppliers (after PO approval)
               │  Produces: P&L, Tax, Balance Sheet, Trial Balance, Bank Recon
               │
               └── [SUPERADMIN views platform-wide aggregates across ALL stores]
```

### Key Data Relationships

| Data Created By | Consumed By |
|----------------|-------------|
| Cashier — POS Sales | Manager Dashboard, Manager Transaction Oversight, Accounting Daily Verification, P&L Report, Tax Report |
| Cashier — Cash Sessions | Manager Cashier Sessions, Accounting Cash In/Out Audit |
| Cashier — Refund Request | Manager Refund Requests (approve/reject) → Accounting Returns Approval (disburse) |
| Manager — Purchase Orders | Accounting PO Approval → Supplier Payments |
| Manager — Price Requests | Owner Permission Approvals |
| Manager — Supplier Requests | Owner Permission Approvals → Approved Supplier List |
| Manager — Stock Adjustments | Inventory levels, Waste Risk, Accounting Expense Reports |
| Accounting — Expenses | P&L Report, Tax Report, Balance Sheet |
| Accounting — Verified Daily Sales | Audit trail, closing records |
| Registration — New Store | Superadmin Dashboard KPIs, Store Management |
| Superadmin — Subscription Plans | Registration page plan options, module access gate |

---

*End of Documentation*
