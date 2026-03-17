# POSÉRA — Point of Sale & ERP Application
### IT15 Final Project — System Documentation

---

## Project Logo

![POSERA Logo](../IT15_POS/src/assets/posera-logo.png)

**POSÉRA** — A comprehensive cloud-based Point of Sale (POS) and Enterprise Resource Planning (ERP) platform designed for beauty retail businesses in the Philippines.

---

## Project Description

POSÉRA is a full-featured, cloud-based POS and ERP web application built specifically for beauty retail stores (cosmetics, skincare, personal care, salon supplies). The platform provides end-to-end business management — from point of sale transactions and inventory tracking to accounting, supplier management, and analytics — all accessible through a modern, responsive web interface.

### Target Audience / Users

The application is designed for **beauty retail store owners, managers, cashiers, and accounting staff** operating in the Philippines. It serves small to medium-sized businesses that need an affordable, all-in-one solution to manage their retail operations without requiring separate systems for POS, inventory, HR, and accounting.

### Potential Impact

- **For Store Owners**: Provides centralized visibility into all business operations — sales, inventory, employees, and finances — from any device, enabling data-driven decisions and reducing operational costs.
- **For Managers**: Streamlines inventory management, supplier coordination, and staff monitoring with real-time dashboards and automated notifications for low stock, expiring products, and waste risks.
- **For Cashiers**: Delivers a fast, intuitive POS interface with full product lookup, multiple payment methods (cash, GCash, PayMaya), and session-based cash accountability.
- **For Accounting Staff**: Offers a complete bookkeeping suite — journal entries, trial balance, profit & loss, balance sheet, petty cash management, and supplier payment tracking — replacing manual spreadsheets.
- **For the Broader Community**: Empowers Philippine micro and small beauty retailers to digitize their operations with a subscription-based SaaS model, reducing barriers to technology adoption.

### Technology Stack Overview

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Frontend Framework** | React | 19.2.0 | Component-based UI library |
| **Build Tool** | Vite (Rolldown) | 7.2.5 | Fast development server and production bundler |
| **CSS Framework** | Tailwind CSS | 3.4.15 | Utility-first responsive styling |
| **Charts** | Apache ECharts | 6.0.0 | Interactive dashboard visualizations |
| **PDF Generation** | jsPDF + AutoTable | 4.2.0 / 5.0.7 | Report export to PDF |
| **Icons** | Lucide React | 0.468.0 | Consistent icon system |
| **Routing** | React Router DOM | 7.13.0 | Client-side SPA navigation |
| **Backend Framework** | ASP.NET Core | 8.0 | RESTful Web API |
| **ORM** | Entity Framework Core | 8.0.11 | Database access and migrations |
| **Database** | Microsoft SQL Server | Azure SQL | Cloud-hosted relational database |
| **Authentication** | JWT Bearer Tokens | 8.0.11 | Stateless server-side authentication |
| **Password Hashing** | BCrypt.Net-Next | 4.0.3 | Secure password storage |
| **Image CDN** | Cloudinary | 1.28.0 | Product image upload and delivery |
| **Payment Gateway** | PayMongo API | Sandbox | E-wallet payments (GCash, PayMaya) |
| **API Documentation** | Swagger / OpenAPI | 6.6.2 | Interactive API explorer |
| **Deployment** | MonoVM / RunASP | Cloud | Backend hosting with Azure SQL |

### Why These Technologies Were Chosen

- **React 19 + Vite**: Chosen for fast development iteration, component reusability, and excellent developer tooling. Vite provides near-instant hot module replacement during development and optimized production builds.
- **Tailwind CSS**: Enables rapid, consistent UI development with a utility-first approach — ideal for a multi-role application with many views that must be responsive across devices.
- **ASP.NET Core 8**: Selected for its high performance, built-in security features (JWT auth, CORS, middleware pipeline), strong typing with C#, and seamless Entity Framework Core integration for database operations.
- **Azure SQL Server**: Provides enterprise-grade reliability, automatic backups, and scalability for a cloud-deployed SaaS application. EF Core's code-first migrations simplify schema evolution.
- **PayMongo API**: The leading payment gateway in the Philippines, supporting GCash and PayMaya — the most widely used e-wallet payment methods in the local market.
- **Cloudinary**: Offloads image storage and transformation (compression, format optimization) to a CDN, reducing backend storage costs and improving page load times for product images.
- **BCrypt + JWT**: Industry-standard combination — BCrypt for irreversible password hashing with configurable work factor, and JWT for stateless, scalable authentication without server-side session storage.

---

## Project Objectives

1. **Develop a unified POS and ERP platform** that consolidates point of sale, inventory management, supplier management, accounting, and employee management into a single web application — eliminating the need for multiple disconnected tools.

2. **Implement role-based access control with secure authentication** to ensure that each user (Super Admin, Owner, Manager, Cashier, Accounting) can only access features appropriate to their role, protecting sensitive business data through server-side JWT authorization and input validation.

3. **Enable real-time business intelligence and reporting** through interactive dashboards, sales analytics, inventory movement tracking, waste risk prediction, and financial statements (profit & loss, balance sheet, trial balance) — empowering data-driven decision making.

4. **Support Philippine e-wallet payment processing** by integrating the PayMongo API for GCash and PayMaya transactions alongside traditional cash payments, reflecting the local market's shift toward digital payments.

5. **Deliver a responsive, subscription-based SaaS model** that allows beauty retail businesses of any size to onboard instantly through self-service registration, with tiered subscription plans that gate feature access — making the platform scalable from a single store to multi-branch operations.

---

## API / Algorithm / Model

### External APIs

| API | Provider | Purpose | Endpoints |
|-----|----------|---------|-----------|
| **PayMongo Payment API** | PayMongo (Philippines) | E-wallet payments for POS checkout and subscription billing | `POST /api/paymongo/pos-checkout` — Creates Payment Intent → Payment Method → Attaches redirect URL for GCash/PayMaya |
| | | | `POST /api/paymongo/subscription-checkout` — Subscription plan payments via e-wallet |
| | | | `POST /api/paymongo/webhook` — Webhook listener for `payment.paid` event confirmation |
| **Cloudinary Image API** | Cloudinary | Product image upload, CDN delivery, and auto-optimization | `POST /api/cloudinary/upload` — Uploads image with `auto:eco` quality and `auto` format transformation |
| **Azure SQL Database** | Microsoft Azure | Cloud-hosted relational database for all business data | Connection via Entity Framework Core with encrypted TLS connection |

### Internal REST API

The backend exposes **22 API controllers** with **60+ endpoints** covering all business operations:

| Controller | Route | Key Functions |
|-----------|-------|---------------|
| `AuthController` | `/api/auth` | Login (JWT issuance), Register (store + owner), Change Password |
| `UsersController` | `/api/users` | Employee CRUD, role assignment, activation/deactivation |
| `CompaniesController` | `/api/companies` | Store/company management, status updates |
| `ProductsController` | `/api/products` | Product CRUD, stock tracking, image upload |
| `CategoriesController` | `/api/categories` | Product category management |
| `BrandsController` | `/api/brands` | Product brand management |
| `SuppliersController` | `/api/suppliers` | Supplier CRUD and management |
| `SalesController` | `/api/sales` | POS checkout, sale creation, inventory deduction |
| `CashSessionsController` | `/api/cashsessions` | Open/close register sessions, cash accountability |
| `PurchaseOrdersController` | `/api/purchaseorders` | Purchase order lifecycle (create, approve, receive) |
| `DashboardController` | `/api/dashboard` | Aggregated dashboard statistics and charts |
| `ReportsController` | `/api/reports` | Sales, inventory, supplier, and financial reports |
| `ManagerController` | `/api/manager` | Manager-specific endpoints (petty cash, refunds, analytics) |
| `AuditLogsController` | `/api/auditlogs` | Audit trail queries and filtering |
| `NotificationsController` | `/api/notifications` | Role-specific notification generation |
| `PermissionRequestsController` | `/api/permissionrequests` | Price change / permission request workflow |
| `SubscriptionPlansController` | `/api/subscriptionplans` | Subscription plan CRUD (Super Admin) |
| `SubscriptionsController` | `/api/subscriptions` | Company subscription management |
| `PayMongoController` | `/api/paymongo` | PayMongo payment processing |
| `CloudinaryController` | `/api/cloudinary` | Image upload proxy |
| `LocationsController` | `/api/locations` | Philippine provinces/cities reference data |
| `HealthController` | `/api/health` | Backend connectivity check |

### Algorithms and Analytical Models

| Algorithm / Model | Location | Purpose |
|-------------------|----------|---------|
| **Analytics Engine — Risk Scoring** | `analyticsEngine.js` | Calculates inventory risk scores based on stock levels, expiry dates, and sales velocity to prioritize restocking and waste prevention |
| **Time-Series Forecasting** | `analyticsEngine.js` | Projects future sales trends using historical transaction data for demand planning |
| **Dynamic Pricing Suggestions** | `analyticsEngine.js` | Suggests price adjustments based on competitor data, demand patterns, and margin targets |
| **Waste Risk Prediction** | `WasteRiskPredictionModule` | Predicts product waste probability using expiry dates, current stock levels, and historical sales rates |
| **BCrypt Password Hashing** | `AuthController.cs` | Adaptive hashing algorithm (work factor 10) for secure, irreversible password storage |
| **JWT Token Generation** | `AuthController.cs` | HMAC-SHA256 signed JSON Web Tokens with claims-based identity (user ID, role, company) |
| **Subscription Module Gating** | `SubscriptionModuleAuthorizationMiddleware.cs` | Runtime algorithm that maps API paths to module keys and validates against the company's active subscription plan |

---

## Security Features

### 1. Authentication and Authorization

| Feature | Implementation | Details |
|---------|---------------|---------|
| **Server-Side JWT Authentication** | `Microsoft.AspNetCore.Authentication.JwtBearer` | Tokens signed with HMAC-SHA256, validated on every request (issuer, audience, lifetime, signing key) |
| **JWT Claims-Based Identity** | `AuthController.GenerateJwt()` | Tokens carry `sub` (userId), `email`, `role`, `companyId`, `fullName`, and unique `jti` |
| **Token Expiration** | `appsettings.json` | Access tokens expire after 480 minutes (8 hours); refresh tokens after 7 days |
| **Role-Based Authorization** | `[Authorize]` attribute | All API controllers require valid JWT except login, register, health check, and locations |
| **Password Hashing** | BCrypt.Net-Next (work factor 10) | Irreversible adaptive hashing — password verification without storing plaintext |
| **Default Password Detection** | `AuthController.Login()` | Detects default passwords and sets `MustChangePassword` flag to force password change |
| **Frontend Route Guards** | `ProtectedRoute`, `AdminProtectedRoute`, etc. | Client-side route protection prevents unauthorized navigation to role-specific pages |

### 2. Input Validation

| Feature | Implementation | Details |
|---------|---------------|---------|
| **Server-Side Input Validation** | All controllers | Null checks, length limits, type validation, and business rule enforcement on every endpoint |
| **Sales Validation** | `SalesController.CreateSale()` | Validates quantity > 0, price >= 0, stock availability, cashier existence, company ownership |
| **Registration Validation** | `AuthController.Register()` | Email uniqueness, password minimum length, store name/email/address length limits, phone number normalization |
| **XSS Sanitization** | `validationService.js` | Strips dangerous HTML tags (`<script>`, `<iframe>`, `<object>`, `<embed>`), `on*` event handlers, and `javascript:` protocols |
| **SQL Injection Detection** | `validationService.js` | Pattern matching for `SELECT/INSERT/UPDATE/DELETE/DROP/UNION/EXEC/WAITFOR` keywords |
| **Password Strength** | `validationService.js` | Minimum 12 characters, uppercase, lowercase, digit, special character, no 4+ repeated characters, common password blocklist |
| **Email/Phone Validation** | `validationService.js` | Format validation for email addresses and Philippine phone numbers (09XXXXXXXXX) |

### 3. Rate Limiting and Brute-Force Protection

| Feature | Implementation | Details |
|---------|---------------|---------|
| **Server-Side Login Rate Limiting** | `LoginRateLimitMiddleware.cs` | Max 5 failed login attempts per IP within 10-minute window |
| **Account Lockout** | `LoginRateLimitMiddleware.cs` | 5-minute lockout after threshold exceeded; returns HTTP 429 with `Retry-After` header |
| **Client-Side Rate Limiting** | `authService.js` | Additional client-side attempt tracking as defense-in-depth |

### 4. Security Headers

| Header | Value | Purpose |
|--------|-------|---------|
| `X-Content-Type-Options` | `nosniff` | Prevents MIME type sniffing attacks |
| `X-Frame-Options` | `DENY` | Prevents clickjacking via iframe embedding |
| `X-XSS-Protection` | `1; mode=block` | Enables browser XSS filtering |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Controls referrer information leakage |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Disables unnecessary browser APIs |

### 5. Logging and Monitoring

| Feature | Implementation | Details |
|---------|---------------|---------|
| **Audit Log Database Table** | `AuditLogs` table | Records UserId, CompanyId, ModuleName, SubmoduleName, ActionType, ReferenceId, Details, CreatedAt |
| **Login Audit** | `AuthController.Login()` | Every login attempt is recorded with timestamp and user email |
| **Client-Side Activity Logger** | `activityLogger.js` | Tracks Auth, Product, Transaction, Inventory, Account, Finance, Supplier, Approval, Settings actions |
| **Global Exception Handler** | `GlobalExceptionMiddleware.cs` | Catches all unhandled exceptions, returns structured JSON error (not stack traces), logs to server |
| **React Error Boundary** | `ErrorBoundary.jsx` | Catches client-side rendering errors, shows friendly fallback UI with retry option |

### 6. Data Protection

| Feature | Implementation | Details |
|---------|---------------|---------|
| **Encrypted Database Connection** | Azure SQL TLS | `Encrypt=True; TrustServerCertificate=False` in connection string |
| **CORS Whitelist** | `Program.cs` | Only specific origins allowed (localhost dev ports, production domain) |
| **Subscription-Based Feature Gating** | `SubscriptionModuleAuthorizationMiddleware.cs` | Prevents access to features not included in the company's subscription plan |
| **Company Data Isolation** | All controllers | Queries scoped by `CompanyId` header — users can only access their own company's data |

---

## Target Users

| # | Role | Description | Access Level |
|---|------|-------------|-------------|
| 1 | **Super Admin** | System administrator who manages all stores, users, and subscription plans across the platform | Full system access — all stores, all data |
| 2 | **Store Owner** | Business owner who registered their store, manages employees, products, suppliers, and monitors business performance | Full access within their own store/company |
| 3 | **Manager** | Store manager handling day-to-day operations — inventory, purchase orders, pricing, and staff monitoring | Operational access — inventory, suppliers, POs, reports, cashier oversight |
| 4 | **Cashier** | Front-line staff processing sales transactions at the POS terminal | POS terminal, cash sessions, transaction history, refund requests |
| 5 | **Accounting** | Financial staff managing bookkeeping, reports, petty cash, and purchase order approvals | Accounting modules — journal entries, financial statements, expenses, AP aging |

---

## Sub-Systems / Management Transaction Modules

### 1. Sales Processing Module
- **Full POS terminal interface** with product search, barcode-style lookup, and cart management
- **Multiple payment methods**: Cash, GCash (via PayMongo API), PayMaya (via PayMongo API)
- **Real-time inventory deduction** on sale completion — stock automatically decremented per line item
- **Transaction history** — view all completed sales with filtering by date, cashier, and payment method
- **Refund/void request workflow** — cashier submits refund request, manager/owner approves or denies
- **Transaction oversight** — managers can monitor all live and past transactions across cashiers
- **Input validation** — server-side checks for quantity > 0, price ≥ 0, stock availability, cashier and company ownership

### 2. Receipt Generation Module
- **Digital receipt generation** for every completed sale — includes store name, items, quantities, prices, totals, payment method, and date/time
- **PDF receipt export** via jsPDF + AutoTable — downloadable and printable directly from transaction history
- **Store-branded headers** — receipts include company name, address, and contact information via `PrintStoreHeader` component
- **PDF export across all reports** — sales reports, inventory reports, financial statements, and audit logs can all be exported to formatted PDF documents
- **Batch export** — export filtered report data to shareable PDF files

### 3. Data Trend and Income Analytics Module
- **Role-specific dashboards** — each role (Super Admin, Owner, Manager, Cashier, Accounting) sees relevant KPIs and interactive charts
- **Sales trend analysis** — time-series line charts showing daily, weekly, and monthly revenue with historical trend visualization powered by Apache ECharts
- **Time-series forecasting** — projects future sales trends using historical transaction data for demand planning (`analyticsEngine.js`)
- **Income breakdown** — categorized revenue analysis by product category, brand, and payment method
- **Top products and categories** — best-seller rankings and category performance comparisons
- **Revenue charts** — bar, line, and pie charts for daily, weekly, and monthly revenue distribution
- **Inventory analytics** — stock health overview, category distribution, and stock-to-sales ratio analysis
- **Risk scoring** — calculates inventory risk scores based on stock levels, expiry dates, and sales velocity (`analyticsEngine.js`)

### 4. Cash Management Module
- **Cash session management** — cashiers open and close register sessions with starting cash amount, expected vs. actual cash counts at close
- **Petty cash management** — fund, replenish, and expense petty cash with full audit trail and balance tracking
- **Cash in/out audit** — tracks all cash movements (deposits, withdrawals, replenishments) within each session and across the store
- **Cash accountability** — session-level reconciliation showing discrepancies between expected and actual cash
- **Bank reconciliation** — match bank statements with system transaction records for accounting verification

### 5. POS Reporting Module
- **Store sales performance reports** — total sales, average ticket size, sales by cashier, sales by payment method
- **Daily sales reports & verification** — cashier-level sales reconciliation matched against cash sessions
- **Inventory movement reports** — tracks all stock changes (sales deductions, PO receipts, manual adjustments) over time
- **Supplier reports** — supplier performance, delivery tracking, and purchase order spending analysis
- **Purchase order reports** — PO lifecycle tracking, spending by supplier and period, received vs. ordered quantities
- **Cashier session reports** — individual cashier performance and session summaries
- **PDF export for all reports** — every report module generates downloadable PDF documents via jsPDF + AutoTable with store-branded headers

### 6. Dynamic Pricing Recommendation Module
- **Dynamic pricing suggestions** — algorithm in `analyticsEngine.js` suggests price adjustments based on competitor data, demand patterns, and margin targets
- **Price adjustment management** — managers can apply recommended price changes or set custom prices with audit trail
- **Pricing impact analysis** — visualizes the effect of past price changes on sales volume and revenue
- **Competitor price comparison** — simulated market price data from `marketPriceService.js` for benchmark comparison
- **Permission request workflow** — cashiers and managers submit price change requests; owners review and approve/deny with full audit logging

### 7. Waste Risk Prediction Module
- **Waste risk prediction algorithm** — predicts product waste probability using expiry dates, current stock levels, and historical sales rates (`WasteRiskPredictionModule`)
- **Expiry monitoring dashboard** — tracks product expiry dates with color-coded alerts (critical, warning, safe)
- **Risk scoring engine** — calculates composite inventory risk scores combining stock age, days until expiry, and sales velocity (`analyticsEngine.js`)
- **Low stock notifications** — automatic alerts when stock falls below configurable thresholds
- **Waste risk visualization** — interactive charts showing at-risk inventory distribution by category and urgency level
- **Proactive restocking suggestions** — prioritizes products for restocking or clearance based on risk score

### 8. Accounting & Financial Reporting Module
- **Chart of Accounts** — standard account structure for bookkeeping (assets, liabilities, equity, revenue, expenses)
- **Journal Entries** — manual and automated journal entry creation and management
- **Trial Balance** — real-time trial balance generation from all journal entries
- **Balance Sheet** — assets, liabilities, and equity statement
- **Profit & Loss Statement** — revenue and expense breakdown by period
- **Income Breakdown** — detailed revenue categorization by product category and payment type
- **Expense Management** — track and categorize business expenses (operating, administrative, cost of goods)
- **Tax Report** — tax liability calculations based on sales and expenses
- **Supplier Payment Tracking** — monitors outstanding payments, payment history, and amounts owed to suppliers
- **Purchase Order Approval** — accounting staff reviews and approves purchase orders for payment
- **Returns Approval** — accounting staff reviews and approves customer return/refund requests
- **Fixed Assets Tracking** — asset register with depreciation tracking
- **Accounts Payable Aging** — AP aging analysis by supplier with aging buckets (30/60/90 days)
- **Petty Cash Reports** — fund usage, replenishment history, and balance reports

### 9. Subscription & Module Management
- **Tiered subscription plans** with feature gating — modules unlocked per plan level (Free, Basic, Premium, Enterprise)
- **PayMongo integration** for subscription payments via GCash / PayMaya e-wallets
- **Subscription lifecycle management** — trial → active → expired with automatic status tracking
- **Module access control** — `SubscriptionModuleAuthorizationMiddleware` maps API paths to module keys (`user_mgmt`, `store_mgmt`, `inventory`, `sales`, `purchases`, `reports`, `audit`) and blocks access for modules not in the active plan
- **Plan management by Super Admin** — create, edit, activate/deactivate subscription plans with custom pricing and feature sets
- **Automatic Free trial assignment** on new store registration
- **Store management** — Super Admin can view, activate, and deactivate all registered stores
- **User management** — Super Admin manages all users across all stores (create, deactivate, role changes)
- **Global audit logs** — system-wide activity monitoring across all stores and users
- **Employee management** — Owner creates Manager, Cashier, and Accounting users with role assignment
- **Role-specific notifications** — Owner (permission requests, subscription alerts), Manager (low stock, PO updates, refund requests), Cashier (session reminders), Accounting (PO approvals, payment reminders)
- **Comprehensive audit logging** — every create, update, delete, and login action recorded with user, company, module, and timestamp

---

## Type of Users / Role-Based Access

### 1. System Administrator (Super Admin)
- **Username:** `superadmin@posera.com`
- **Password:** `SuperAdmin@POSERA2024!`
- **Access:** Full system — all stores, users, subscription plans, global audit logs, system reports
- **Route:** `/admin/*`

### 2. Store Owner
- **Username:** *(Created during store registration — e.g. `owner@storename.com`)*
- **Password:** *(Set during registration — minimum 8 characters)*
- **Access:** Full store — employee management, products, suppliers, subscriptions, reports, audit logs, permission approvals
- **Route:** `/owner/*`

### 3. Manager
- **Username:** *(Created by the Store Owner — e.g. `manager@storename.com`)*
- **Password:** *(Set by the Owner on creation)*
- **Access:** Inventory, suppliers, purchase orders, pricing, sales oversight, cashier sessions, refund approvals, reports
- **Route:** `/manager/*`

### 4. Cashier
- **Username:** *(Created by the Store Owner — e.g. `cashier@storename.com`)*
- **Password:** *(Set by the Owner on creation)*
- **Access:** POS terminal, cash sessions, transaction history, product lookup, refund requests, cashier reports
- **Route:** `/cashier/*`

### 5. Accounting Staff
- **Username:** *(Created by the Store Owner — e.g. `accounting@storename.com`)*
- **Password:** *(Set by the Owner on creation)*
- **Access:** Full accounting suite — journal entries, financial statements, expenses, petty cash, PO approvals, AP aging, bank reconciliation
- **Route:** `/accounting/*`

---

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Client Browser                        │
│          React 19 SPA (Tailwind CSS + ECharts)          │
│    Served from backend wwwroot/ (SPA fallback)          │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTPS (JWT Bearer Token)
                       ▼
┌─────────────────────────────────────────────────────────┐
│              ASP.NET Core 8.0 Web API                   │
│     https://posera-backend.runasp.net                   │
│                                                         │
│  Middleware Pipeline:                                   │
│  1. GlobalExceptionMiddleware                           │
│  2. SecurityHeadersMiddleware                           │
│  3. LoginRateLimitMiddleware                            │
│  4. CORS                                                │
│  5. Authentication (JWT Bearer)                         │
│  6. Authorization ([Authorize] on controllers)          │
│  7. SubscriptionModuleAuthorizationMiddleware           │
└────────┬────────────────────┬───────────────────────────┘
         │                    │
         ▼                    ▼
┌─────────────────┐   ┌──────────────────┐
│   Azure SQL     │   │   External APIs   │
│   Database      │   │                  │
│   (POSERA)      │   │  • PayMongo      │
│   24 Tables     │   │  • Cloudinary    │
└─────────────────┘   └──────────────────┘
```

---

## Database Schema (24 Tables)

| Table | Purpose |
|-------|---------|
| `Users` | All user accounts (all roles) |
| `Companies` | Registered stores/companies |
| `Products` | Product catalog per company |
| `Categories` | Product categories |
| `Brands` | Product brands |
| `Suppliers` | Supplier records |
| `Sales` | Sale transaction headers |
| `SaleItems` | Sale line items (products per sale) |
| `Refunds` | Refund/void records |
| `CashSessions` | Cash register open/close sessions |
| `PurchaseOrders` | Purchase order headers |
| `PurchaseOrderItems` | PO line items |
| `SupplierPayments` | Payments to suppliers |
| `SupplierRequests` | Supplier-related requests |
| `PermissionRequests` | Price change / permission workflows |
| `PettyCashFunds` | Petty cash transactions |
| `Subscriptions` | Company subscription records |
| `SubscriptionPlans` | Available subscription tiers |
| `AuditLogs` | System-wide audit trail |
| `Notifications` | User notifications |
| `NotificationPreferences` | Per-user notification settings |
| `Locations` | Reference data (provinces/cities) |
| `StockAdjustments` | Manual stock corrections |
| `InventoryMovements` | Stock change history |

---

## API Functions / Features — Screenshots and Descriptions

> **Note:** Each screenshot label corresponds to the source code file. Replace `[Screenshot]` placeholders with actual captured screenshots.

---

### Screen 1: Login Page

**Label:** `LoginPage.jsx` — User Authentication Screen

`[Screenshot: Login Page]`

**Source Code:** `src/pages/LoginPage.jsx`

**Description:**
The Login Page is the entry point for all system users. It presents a clean form with email and password fields, a "Remember Me" checkbox, and a login button. The password field includes a show/hide toggle for user convenience.

**How It Works:**
1. User enters their email address and password (minimum 12 characters enforced by frontend validation).
2. All inputs are sanitized through `validationService.sanitizeText()` to prevent XSS attacks before submission.
3. The frontend sends a `POST /api/auth/login` request to the backend `AuthController`.
4. The backend looks up the user by email (case-insensitive), checks the `IsActive` flag, and verifies the password against the stored BCrypt hash.
5. On success, the backend generates a signed JWT token (HMAC-SHA256) containing the user's ID, email, role, and company ID, then returns it alongside user info.
6. The frontend stores the JWT token and redirects based on the user's role:
   - `superadmin` → `/admin/dashboard`
   - `owner` → `/owner/dashboard`
   - `manager` → `/manager/dashboard`
   - `cashier` → `/cashier/dashboard`
   - `accounting` → `/accounting/dashboard`
7. If the user logs in with a default/temporary password, the system sets `MustChangePassword = true` to prompt a password change.

---

### Screen 2: Registration Page (Multi-Step Wizard)

**Label:** `RegisterPage.jsx` — Store Registration Wizard

`[Screenshot: Registration Page — Step 1: Account Info]`
`[Screenshot: Registration Page — Step 2: Store Address]`
`[Screenshot: Registration Page — Step 3: Branding & Plan]`
`[Screenshot: Registration Page — Step 4: Legal Consent]`

**Source Code:** `src/pages/RegisterPage.jsx`

**Description:**
A 4-step onboarding wizard that allows new store owners to register their business. Each step collects specific information with real-time validation before allowing progression to the next step.

**How It Works:**
1. **Step 1 — Account Info:** User enters store name, business email, phone number, owner name, and password (with confirmation). Fields are validated for length, format, and uniqueness.
2. **Step 2 — Store Address:** User selects region from a cascading dropdown powered by the **PSGC Cloud API** (`https://psgc.cloud/api/v2`). Province auto-populates based on region (hidden for NCR), city/municipality loads from province, and barangay loads from city — all as searchable dropdowns. Street and ZIP code are filled manually (ZIP auto-fills from PSGC data when available).
3. **Step 3 — Branding:** User uploads a store logo (sent to Cloudinary via `POST /api/cloudinary/upload` with `[AllowAnonymous]`), selects a subscription plan from available tiers (fetched from `GET /api/subscriptionplans` with `[AllowAnonymous]`).
4. **Step 4 — Consent:** User accepts terms of service, privacy policy, and optional marketing communications.
5. On submission, `POST /api/auth/register` creates the Company record, Owner user account (with BCrypt-hashed password), assigns the selected subscription plan, and logs the registration in the audit trail — all within a database transaction with rollback on failure.
6. On success, the user is redirected to the Login Page with a success message.

---

### Screen 3: Super Admin Dashboard

**Label:** `AdminDashboard.jsx` → `DashboardModule.jsx` — Platform-Wide Analytics

`[Screenshot: Super Admin Dashboard]`

**Source Code:** `src/pages/admin/AdminDashboard.jsx` → `src/pages/admin/modules/DashboardModule.jsx`

**Description:**
The Super Admin Dashboard provides a platform-wide executive overview. It displays KPI stat cards (total stores, active subscriptions, system alerts, revenue trends) and interactive charts powered by Apache ECharts — including bar charts for revenue, line charts for store signups over time, and pie charts for subscription plan distribution.

**How It Works:**
1. On mount, the dashboard fetches aggregated statistics from `GET /api/dashboard/stats` and chart data from `GET /api/dashboard/charts`.
2. A date range picker and granularity filter (Daily / Monthly / Annual) allow the admin to adjust the reporting period.
3. Charts render using `EChartsBar`, `EChartsLine`, and `EChartsPie` components with responsive sizing.
4. The "Export PDF" button switches charts to a light theme for print readability, captures the dashboard, and generates a downloadable PDF via jsPDF.
5. A manual "Refresh" button re-fetches all data from the backend.

---

### Screen 4: Store Management (Super Admin)

**Label:** `StoreManagement.jsx` → `StoreManagementModule.jsx` — Tenant Management

`[Screenshot: Store Management — Store List and Detail View]`

**Source Code:** `src/pages/admin/StoreManagement.jsx` → `src/pages/admin/modules/StoreManagementModule.jsx`

**Description:**
A two-panel layout where the left panel shows a searchable, filterable list of all registered stores, and the right panel displays detailed information about the selected store — including owner name, email, location, current subscription plan, revenue (last 30 days), active users count, and store logo.

**How It Works:**
1. The page fetches all companies via `GET /api/companies` and renders them in a paginated table (10 per page).
2. Clicking a store loads its detail view with owner info, subscription history, and activity metrics.
3. A "Subscription History" modal shows the full billing history for that store.
4. Search and status filter (Active / Inactive / All) allow quick navigation across tenants.
5. Export PDF generates a formatted store report.

---

### Screen 5: Owner Dashboard

**Label:** `OwnerDashboard.jsx` — Store Owner Analytics

`[Screenshot: Owner Dashboard]`

**Source Code:** `src/pages/owner/OwnerDashboard.jsx`

**Description:**
The Owner Dashboard provides store-scoped KPIs: revenue, sales count, alerts, employee count, inventory levels, and trends. Interactive ECharts visualizations show revenue trends, profit margins, category breakdowns, and employee activity.

**How It Works:**
1. All data is scoped to the owner's `CompanyId` via the `X-Company-Id` header sent with every API request.
2. KPI cards display real-time metrics fetched from the dashboard API endpoints.
3. Charts support date range filtering (daily, monthly, annual) with a period selector dropdown.
4. The dashboard auto-refreshes when a `POS_SALE_COMPLETED_EVENT` fires (triggered when a cashier completes a sale), ensuring owners see live updates.
5. Export PDF and manual Refresh buttons are available in the toolbar.

---

### Screen 6: Employee Management (Owner)

**Label:** `EmployeeManagement.jsx` — Staff Administration

`[Screenshot: Employee Management — Managers Tab]`
`[Screenshot: Employee Management — Permission Requests Tab]`

**Source Code:** `src/pages/owner/EmployeeManagement.jsx`

**Description:**
Tab-based interface for managing all store employees. Tabs include Managers, Cashiers, Accounting, and Permission Requests. Each tab shows a data table with columns for name, email, contact, role, status, and creation date. The toolbar provides search, status filter, refresh, export PDF, and an "Add Employee" button.

**How It Works:**
1. The owner navigates between employee role tabs (Managers / Cashiers / Accounting) — each fetches its data from `GET /api/users` filtered by role.
2. Clicking "Add Employee" opens a modal form for creating a new user with fields for name, email, contact number, role (pre-selected based on current tab), and initial password.
3. The employee creation request is sent via `POST /api/users` — the backend hashes the password with BCrypt and associates the user with the owner's company.
4. Edit, archive, and restore actions are available per row via action icons.
5. The **Permission Requests** tab displays pending requests from subordinates (e.g., price change requests). The owner can view request details — showing a comparison of current vs. requested data — and approve or reject with a single click, which triggers `PUT /api/permissionrequests/{id}/approve` or `/reject`.

---

### Screen 7: Product & Category Management (Owner)

**Label:** `ProductManagement.jsx` — Categories and Brands

`[Screenshot: Product Management — Categories View]`
`[Screenshot: Product Management — Brands View]`

**Source Code:** `src/pages/owner/ProductManagement.jsx`

**Description:**
Two-view interface toggling between Categories and Brands. Each view shows a data table with name, description, product count, status, and creation date. Supports full CRUD operations with search, status filtering, and date range selection.

**How It Works:**
1. Categories are fetched from `GET /api/categories` and brands from `GET /api/brands`, both scoped to the owner's company.
2. Create/Edit modals allow the owner to add or modify categories/brands with name and description fields.
3. Archive/Restore toggles the item's status with a confirmation dialog.
4. The product count column shows how many products reference each category/brand.
5. Pagination handles 10 items per page with status filter support (All / Active / Archived).

---

### Screen 8: POS Terminal (Cashier)

**Label:** `POSModule.jsx` — Point of Sale Checkout

`[Screenshot: POS Terminal — Product Grid and Cart]`
`[Screenshot: POS Terminal — Payment Modal (Cash)]`
`[Screenshot: POS Terminal — Payment Modal (GCash)]`

**Source Code:** `src/pages/cashier/modules/POSModule.jsx`

**Description:**
The core POS interface where cashiers process sales. The left panel displays a searchable product grid, and the right panel shows the cart with item quantities, prices, and a total. Payment is processed through a modal supporting Cash, GCash, and Card methods.

**How It Works:**
1. Products are loaded from `GET /api/products` (company-scoped). The cashier searches and clicks products to add them to the cart.
2. Cart management allows quantity adjustments (+ / −), item removal, and total clear.
3. Clicking "Checkout" opens the **PaymentModal** with three payment method tabs:
   - **Cash:** Cashier enters amount received; the system calculates change and validates sufficiency.
   - **GCash:** Cashier enters customer's GCash number. The frontend calls `POST /api/paymongo/pos-checkout`, which creates a PayMongo Payment Intent → Payment Method → Attaches, and returns a redirect URL. The customer completes payment on PayMongo's hosted page.
   - **Card:** Cashier enters cardholder name and last 4 digits as metadata.
4. On completion, `POST /api/sales` creates the sale record, deducts inventory for each line item, and returns the sale confirmation.
5. A `POS_SALE_COMPLETED_EVENT` is dispatched so dashboards and reports auto-refresh.

---

### Screen 9: Cash Session Management (Cashier)

**Label:** `CashSessionModule.jsx` — Cash Drawer Sessions

`[Screenshot: Cash Session — Open Session Modal]`
`[Screenshot: Cash Session — Close Session with Variance]`

**Source Code:** `src/pages/cashier/modules/CashSessionModule.jsx`

**Description:**
Cashiers open a cash session by entering the starting float amount. At shift end, they close the session by counting the actual cash in the drawer. The system calculates the variance (over/short) automatically.

**How It Works:**
1. Clicking "Open Session" presents a modal where the cashier enters the opening float (e.g., ₱5,000).
2. The system calls `POST /api/cashsessions` to create the session record and associates it with the current cashier.
3. During the shift, all cash sales are tracked against this session.
4. Clicking "Close Session" shows the expected-in-drawer amount (opening float + cash sales), and the cashier enters the actual counted amount.
5. Variance = Actual − Expected is computed and displayed (positive = over, negative = short).
6. The close request is sent via `PUT /api/cashsessions/{id}/close` with the counted amount and optional notes.
7. A session history table shows all past sessions with pagination.

---

### Screen 10: Transaction History (Cashier)

**Label:** `TransactionsModule.jsx` — Sales Transaction Log

`[Screenshot: Transaction History with Detail Modal]`

**Source Code:** `src/pages/cashier/modules/TransactionsModule.jsx`

**Description:**
Searchable, paginated list of all completed sales for the current cashier. Each transaction row shows the sale ID, date, total, and payment method. Clicking a row opens a detail modal with full line-item breakdown.

**How It Works:**
1. Transactions are fetched and filtered by the cashier's user ID and company ID.
2. Search (sanitized via `validationService`) and date range picker filter results.
3. The Transaction Details modal shows: Transaction ID (monospace), all line items with original and sale prices (discount display: ~~₱150~~ → ₱120), subtotal, discounts, and grand total.
4. Print receipt button generates a formatted PDF for the selected transaction.
5. Auto-refreshes when `POS_SALE_COMPLETED_EVENT` fires (new sale completed).

---

### Screen 11: Refund Request Management (Cashier)

**Label:** `RefundModule.jsx` — Refund/Void Processing

`[Screenshot: Refund Requests List]`
`[Screenshot: Refund Detail Modal]`

**Source Code:** `src/pages/cashier/modules/RefundModule.jsx`

**Description:**
Cashiers create refund requests by selecting a completed sale, entering the refund amount and reason. The request enters a multi-step approval workflow: Pending → Approved (by Manager) → Refund Issued (by Accounting) or Rejected.

**How It Works:**
1. Cashier clicks "New Refund Request" and looks up the original sale by ID.
2. They enter the refund amount and reason, then submit via `POST /api/manager/refunds`.
3. The request appears with "Pending" status in the refund table.
4. A 15-second auto-refresh interval polls the server so the cashier sees approval/rejection updates quickly.
5. The status filter allows viewing All / Pending / Approved / Rejected / Issued refunds.
6. The Refund Detail modal shows the sale ID, refund amount (in red), reason, who approved it, and the current status badge.

---

### Screen 12: Product Catalog Management (Manager)

**Label:** `ProductListModule.jsx` — Inventory Product Catalog

`[Screenshot: Product List with Add/Edit Modal]`

**Source Code:** `src/pages/manager/modules/ProductListModule.jsx`

**Description:**
Full product catalog management for managers. Displays all products in a searchable, paginated table with status filtering. Supports CRUD operations — add, edit, view, and archive products — with Cloudinary image upload.

**How It Works:**
1. Products are loaded from `GET /api/products` scoped to the manager's company.
2. The Add/Edit modal form includes: product name, category (dropdown from `GET /api/categories`), brand (dropdown from `GET /api/brands`), cost price, selling price, current stock, reorder level, expiry date, and product image upload.
3. Image upload sends the file to `POST /api/cloudinary/upload`, which uploads to Cloudinary with `auto:eco` quality optimization and returns the CDN URL.
4. Product creation/update is sent via `POST /api/products` or `PUT /api/products/{id}`.
5. Archive/Restore toggles product status between Active and Archived with confirmation.
6. Toast notifications confirm success or display error messages.

---

### Screen 13: Purchase Order Management (Manager)

**Label:** `PurchaseOrderModule.jsx` — Purchase Order Lifecycle

`[Screenshot: Purchase Order List with Status Filter]`
`[Screenshot: Create Purchase Order Modal]`

**Source Code:** `src/pages/manager/modules/PurchaseOrderModule.jsx`

**Description:**
Manages the full purchase order lifecycle: create, approve, receive, and cancel. Features a "Quick Restock" option that auto-fills PO line items from products flagged as low-stock or critical.

**How It Works:**
1. The PO list is loaded from `GET /api/purchaseorders` with status filter (All / Pending / Approved / Received / Cancelled).
2. **Create PO:** Manager selects a supplier from a dropdown, then adds multi-line items — selecting product, quantity, and cost price per line. Lines can be added or removed dynamically.
3. **Quick Restock:** Clicking this button auto-fills the PO form with products whose stock is below reorder level (fetched from `GET /api/products` with inventory flags).
4. Submitting the PO creates it via `POST /api/purchaseorders` with all line items.
5. **Receive PO:** When goods arrive, the manager clicks "Receive" which calls `PUT /api/purchaseorders/{id}/receive` — this updates the PO status and increments product stock levels.
6. **Cancel PO:** Sets status to "Cancelled" with audit log entry.
7. **Supplier Request:** If the needed supplier isn't in the system, the manager can submit a new supplier request inline via the supplier request modal.

---

### Screen 14: Sales Trend Analysis (Manager)

**Label:** `SalesTrendModule.jsx` — Revenue Analytics

`[Screenshot: Sales Trend — Daily View with Bar Chart]`

**Source Code:** `src/pages/manager/modules/SalesTrendModule.jsx`

**Description:**
Visual sales analytics showing revenue, transaction count, and average order value across configurable time periods. A bar chart powered by ECharts displays the time-series data, and KPI cards summarize the key metrics.

**How It Works:**
1. The manager selects a period: Daily (last 30 days), Weekly (by day of week), or Monthly (last 6 months).
2. Data is fetched from `GET /api/manager/sales-trend?period={period}` scoped to the manager's company.
3. Four KPI cards display: number of days in period, total revenue (₱), transaction count, and average order value (₱).
4. The `EChartsBar` chart renders the time-series data with responsive sizing.
5. A best-selling products list ranks products by sales volume for the selected period.
6. Auto-refreshes every 30 seconds to capture new sales data.

---

### Screen 15: Dynamic Pricing Recommendations (Manager)

**Label:** `PriceAdjustmentModule.jsx` — AI-Powered Price Suggestions

`[Screenshot: Dynamic Pricing — Analytics Suggestions Table]`
`[Screenshot: Dynamic Pricing — Price Request Submission]`

**Source Code:** `src/pages/manager/modules/PriceAdjustmentModule.jsx`

**Description:**
Displays algorithm-generated price adjustment suggestions based on competitor data, demand patterns, and margin targets. Managers can submit suggestions as formal price change requests to the store owner for approval, or create custom requests.

**How It Works:**
1. The **Analytics Suggestions** table is populated from `analyticsEngine.js` — the algorithm scores each product against demand velocity, competitor benchmark prices (from `marketPriceService.js`), and profit margin targets.
2. Each suggestion shows the current price, recommended price, direction arrow (↑ increase / ↓ decrease), and the analytics rationale.
3. Clicking "Submit" on a suggestion creates a formal price request via `POST /api/permissionrequests` with type `price_change`.
4. The **Price Requests** table shows all submitted requests with status filter (Pending / Approved / Rejected).
5. The store owner reviews and approves/rejects requests from their Permission Approval screen.
6. Approved price changes are applied to the product's selling price.

---

### Screen 16: Waste Risk Prediction (Manager)

**Label:** `WasteRiskModule.jsx` — Product Expiry and Loss Forecasting

`[Screenshot: Waste Risk Dashboard — At-Risk Products]`

**Source Code:** `src/pages/manager/modules/WasteRiskModule.jsx`

**Description:**
Waste prediction analytics showing products that are expiring within 90 days, with estimated monetary loss. Stat cards display the total number of at-risk products and the estimated total loss in Philippine Peso.

**How It Works:**
1. Data is fetched from `GET /api/manager/waste-risk` which returns products with expiry dates within the next 90 days.
2. The **estimated loss** for each product is calculated as: `Current Stock × Cost Price`.
3. Stat cards aggregate: total at-risk product count and total estimated loss (₱).
4. The data table shows: product name, expiry date, current stock, cost price, and estimated loss — with search and date filtering.
5. Auto-refreshes every 30 seconds to capture inventory changes.
6. This data feeds into the Dynamic Pricing module — products nearing expiry may be flagged for clearance pricing.

---

### Screen 17: Profit & Loss Statement (Accounting)

**Label:** `ProfitLossModule.jsx` — Income Statement

`[Screenshot: Profit & Loss Statement with Chart]`

**Source Code:** `src/pages/accounting/modules/ProfitLossModule.jsx`

**Description:**
A formal Profit & Loss statement showing revenue line items, expense line items, and computed totals. Includes gross margin %, net margin %, and an ECharts bar chart comparing revenue vs. expenses visually.

**How It Works:**
1. Data is fetched from `GET /api/reports/profit-loss?from={date}&to={date}` scoped to the company.
2. Revenue items (product sales by category) and expense items (supplier payments, petty cash expenses, operating costs) are displayed in separate sections.
3. The system computes: Total Revenue, Total Expenses, Net Profit, Gross Margin %, and Net Margin %.
4. Period selector allows monthly, quarterly, or annual views with date range customization.
5. The `EChartsBar` chart provides a visual side-by-side comparison of revenue vs. expenses.
6. Export PDF generates a formatted income statement document.

---

### Screen 18: Balance Sheet (Accounting)

**Label:** `BalanceSheetModule.jsx` — Assets, Liabilities & Equity Statement

`[Screenshot: Balance Sheet — Formal Accounting Statement]`

**Source Code:** `src/pages/accounting/modules/BalanceSheetModule.jsx`

**Description:**
A formal balance sheet following the accounting equation: **Assets = Liabilities + Equity**. Displays line-item rows with proper indentation, bold section headers, and formatted currency values.

**How It Works:**
1. The module aggregates data from three API sources:
   - **Assets:** Petty cash balance (`GET /api/manager/petty-cash/balance`) + sales revenue from P&L report
   - **Liabilities:** Unpaid supplier payments (`GET /api/manager/supplier-payments`)
   - **Equity:** Net profit derived from the P&L statement (`GET /api/reports/profit-loss`)
2. Section titles (Assets, Liabilities, Equity) are rendered with purple accent styling.
3. The "As of" date selector controls the reporting date.
4. The balance equation is validated visually (Assets should equal Liabilities + Equity).
5. Export PDF produces a formal accounting document.

---

### Screen 19: Petty Cash Management (Accounting)

**Label:** `PettyCashManagementModule.jsx` — Fund Tracking

`[Screenshot: Petty Cash — Balance and Transactions]`
`[Screenshot: Petty Cash — Add Expense Modal with Receipt Upload]`

**Source Code:** `src/pages/accounting/modules/PettyCashManagementModule.jsx`

**Description:**
Full petty cash fund management — view balance, log expenses (with optional receipt image upload), replenish from the main fund, and approve/decline pending requests. A ceiling limit (default ₱5,000) is enforced.

**How It Works:**
1. Current balance and transaction history are loaded from `GET /api/manager/petty-cash` and `GET /api/manager/petty-cash/balance`.
2. **Add Expense:** The accounting staff enters description, amount, requestedBy name, and optionally uploads a receipt image (sent to Cloudinary via `POST /api/cloudinary/upload`).
3. **Replenish:** Enters replenishment amount and source (Main Cash Fund) with an optional note.
4. Pending expense requests can be approved or declined by authorized staff with confirmation modals.
5. The status filter (All / Expense / Replenished / Pending / Approved / Rejected) narrows the transaction view.
6. Pagination handles 10 transactions per page.

---

### Screen 20: Journal Entries (Accounting)

**Label:** `JournalEntriesModule.jsx` — General Ledger Entries

`[Screenshot: Journal Entries — Entry List and Add Entry Modal]`

**Source Code:** `src/pages/accounting/modules/JournalEntriesModule.jsx`

**Description:**
Manual general ledger adjustment interface for recording depreciation, accruals, corrections, and other accounting entries. Enforces double-entry bookkeeping — debits must equal credits.

**How It Works:**
1. Entries are stored in localStorage per company (key: `posera_acct_journal_{companyId}`).
2. The **Add Entry** modal requires: date, reference number, description, and multi-line debit/credit rows.
3. Each line specifies an account name and amount. Lines can be added or removed dynamically.
4. A real-time balance indicator shows whether Debits = Credits — the "Save" button is disabled if the entry is unbalanced or totals zero.
5. Saved entries appear in the searchable, paginated table with date filtering.
6. View detail and Delete actions are available per entry.

---

### Screen 21: Subscription & Billing (Owner)

**Label:** `SubscriptionBilling.jsx` — Plan Management and Payment

`[Screenshot: Subscription Billing — Plan Selection and PayMongo Checkout]`

**Source Code:** `src/pages/owner/SubscriptionBilling.jsx`

**Description:**
Store owners view their current subscription plan, browse available plan tiers, and upgrade/renew via PayMongo e-wallet payment (GCash/PayMaya).

**How It Works:**
1. Current subscription status is fetched from `GET /api/subscriptions/current`.
2. Available plans are loaded from `GET /api/subscriptionplans` and displayed as selectable cards.
3. Clicking "Subscribe" or "Upgrade" initiates a PayMongo checkout via `POST /api/paymongo/subscription-checkout`, which creates a Payment Intent for the plan price.
4. The user is redirected to PayMongo's hosted payment page to complete the e-wallet transaction.
5. PayMongo sends a webhook (`POST /api/paymongo/webhook`) on `payment.paid`, which activates the subscription.
6. The `SubscriptionModuleAuthorizationMiddleware` then gates API access based on the new plan's included modules.

---

## Security Features — Screenshots and Descriptions

> **Note:** Replace `[Screenshot]` placeholders with actual captured screenshots of each security feature in action.

---

### Security Screen 1: Input Sanitization (XSS Prevention)

**Label:** `validationService.js` — Client-Side Input Sanitization

`[Screenshot: Login form with sanitized input / Console showing sanitization in action]`

**Source Code:** `src/services/validationService.js`

**Description:**
The `validationService` provides comprehensive client-side input sanitization to prevent Cross-Site Scripting (XSS) attacks. Every user input field across the application passes through these sanitization functions before processing.

**How It Works:**
1. **`sanitizeHTML(input)`** — Strips dangerous HTML tags (`<script>`, `<iframe>`, `<object>`, `<embed>`, `<link>`, `<meta>`, `<style>`, `<base>`), removes all `on*` event handler attributes (e.g., `onclick`, `onload`), blocks `javascript:` and `expression()` protocols, and encodes remaining HTML entities.
2. **`sanitizeText(input)`** — Removes all HTML tags entirely, strips angle brackets and quotes, then trims whitespace. Used for plain-text input fields like search bars and form fields.
3. **`sanitizeURL(input)`** — Blocks `javascript:`, `vbscript:`, and `data:` protocol URLs. Validates that the URL has a proper format before allowing it.
4. **`sanitizeNumber(input)`** — Strips all non-numeric characters, preventing injection through numeric fields.
5. **`sanitizeObject(obj)`** — Recursively sanitizes all string values in nested objects and arrays — used for sanitizing entire form payloads before submission.
6. **`detectSQLInjection(input)`** — Pattern-matches against common SQL injection keywords (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `DROP`, `UNION`, `EXEC`, `WAITFOR`, `BENCHMARK`, `SLEEP`) and returns `true` if a threat is detected.

**Applied in:** `LoginPage.jsx` (email/password), `RegisterPage.jsx` (all fields), `TransactionsModule.jsx` (search), and all other form components.

---

### Security Screen 2: Password Strength Validation

**Label:** `validationService.js` — Password Policy Enforcement

`[Screenshot: Registration form showing password strength requirements]`

**Source Code:** `src/services/validationService.js` (password validation section)

**Description:**
The system enforces strong password requirements on all password creation and change forms. Passwords are validated on both the client and server sides.

**How It Works:**
1. **Minimum 12 characters** — passwords shorter than 12 characters are rejected.
2. **Character requirements** — must contain at least one uppercase letter, one lowercase letter, one digit, and one special character (`!@#$%^&*` etc.).
3. **No repeated characters** — rejects passwords with 4 or more consecutive identical characters (e.g., `aaaa`).
4. **Common password blocklist** — rejects commonly used passwords (e.g., `password123`, `qwerty12345`).
5. **Visual feedback** — the registration form shows real-time password strength indicators as the user types.
6. **Server-side enforcement** — `AuthController.ChangePassword()` enforces a minimum of 12 characters on the backend, providing defense-in-depth.

---

### Security Screen 3: JWT Authentication Flow

**Label:** `AuthController.cs` + `Program.cs` — Server-Side JWT Generation and Validation

`[Screenshot: Network tab showing JWT token in Authorization header]`
`[Screenshot: Swagger showing [Authorize] lock icons on endpoints]`

**Source Code (Backend):** `Controllers/AuthController.cs` — `GenerateJwt()` method
**Source Code (Frontend):** `src/services/authService.js` — token storage and header injection

**Description:**
The system uses JSON Web Tokens (JWT) for stateless, server-side authentication. Tokens are generated on the backend, returned to the frontend on login, and included as a Bearer token in all subsequent API requests.

**How It Works:**
1. **Token Generation (Server):** On successful login, `AuthController.GenerateJwt()` creates a JWT containing:
   - `sub` — User ID
   - `email` — User email
   - `role` — User role (superadmin, owner, manager, cashier, accounting)
   - `companyId` — Associated company ID
   - `fullName` — Display name
   - `jti` — Unique token ID (prevents replay attacks)
2. **Token Signing:** The token is signed using HMAC-SHA256 with a server-side secret key configured in `appsettings.json`.
3. **Token Validation (Middleware):** `Program.cs` registers `JwtBearerDefaults.AuthenticationScheme` with validation parameters:
   - `ValidateIssuer = true` (issuer: `PoseraBackend`)
   - `ValidateAudience = true` (audience: `PoseraFrontend`)
   - `ValidateLifetime = true` (expiry: 480 minutes / 8 hours)
   - `ValidateIssuerSigningKey = true`
   - `ClockSkew = 1 minute`
4. **Authorization Enforcement:** Every controller except `AuthController` (login/register), `HealthController`, and `LocationsController` has the `[Authorize]` attribute, requiring a valid JWT.
5. **Frontend Token Handling:** `authService.js` stores the server-returned JWT and includes it as `Authorization: Bearer {token}` in all API requests via `poseraApiService.js`.

---

### Security Screen 4: Login Rate Limiting (Brute-Force Protection)

**Label:** `LoginRateLimitMiddleware.cs` — Server-Side Rate Limiting

`[Screenshot: HTTP 429 Too Many Requests response after failed login attempts]`

**Source Code:** `IT15_Backend/Middleware/LoginRateLimitMiddleware.cs`

**Description:**
Server-side middleware that prevents brute-force login attacks by tracking failed login attempts per IP address and temporarily locking out IPs that exceed the threshold.

**How It Works:**
1. The middleware intercepts only `POST /api/auth/login` requests — all other routes pass through unaffected.
2. Failed login attempts (HTTP 401 responses) are tracked per IP address in a thread-safe `ConcurrentDictionary` using the key `login:{ipAddress}`.
3. **Attempt Window:** Failed attempts are counted within a 10-minute rolling window. After the window expires, the counter resets automatically.
4. **Lockout Threshold:** After **5 failed attempts** within the window, the IP is locked out for **5 minutes**.
5. **During Lockout:** The middleware returns `HTTP 429 Too Many Requests` with a JSON body containing the lockout message and a `Retry-After` header indicating how many seconds remain.
6. **On Successful Login:** The counter for that IP is immediately cleared (HTTP 200 response), allowing normal access to resume.
7. **No Database Required:** The rate limiter uses in-memory storage, making it fast and zero-latency.

---

### Security Screen 5: Security Response Headers

**Label:** `SecurityHeadersMiddleware.cs` — HTTP Security Headers

`[Screenshot: Browser DevTools showing security headers on API response]`

**Source Code:** `IT15_Backend/Middleware/SecurityHeadersMiddleware.cs`

**Description:**
Every HTTP response from the backend includes hardened security headers that protect against common web vulnerabilities.

**How It Works:**
The middleware adds the following headers to every response before it reaches the client:

| Header | Value | Protection |
|--------|-------|------------|
| `X-Content-Type-Options` | `nosniff` | Prevents the browser from MIME-sniffing a response away from the declared content type — stops attacks where a malicious file is disguised as a different type |
| `X-Frame-Options` | `DENY` | Prevents the application from being embedded in `<iframe>`, `<frame>`, or `<object>` tags on other sites — blocks clickjacking attacks |
| `X-XSS-Protection` | `1; mode=block` | Enables the browser's built-in XSS filter and blocks the page entirely if an attack is detected (legacy protection for older browsers) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Controls how much referrer information is sent with requests — sends only the origin (not the full URL path) for cross-origin requests, preventing URL leakage |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Disables browser access to camera, microphone, and geolocation APIs — the POS application doesn't need these, so disabling them reduces the attack surface |

---

### Security Screen 6: Global Exception Handler

**Label:** `GlobalExceptionMiddleware.cs` — Graceful Error Handling

`[Screenshot: JSON error response instead of stack trace / raw error]`

**Source Code:** `IT15_Backend/Middleware/GlobalExceptionMiddleware.cs`

**Description:**
Catches all unhandled exceptions across the entire backend API and returns a structured JSON error response instead of exposing raw stack traces, connection resets, or blank error pages.

**How It Works:**
1. The middleware wraps the entire request pipeline in a `try/catch` block.
2. If any unhandled exception occurs during request processing, it is caught before reaching the client.
3. The exception details are logged to the server via `ILogger<GlobalExceptionMiddleware>` for debugging by developers.
4. The client receives a clean `HTTP 500 Internal Server Error` JSON response:
   ```json
   {
     "message": "An unexpected error occurred.",
     "detail": "Brief error description",
     "path": "/api/endpoint-that-failed"
   }
   ```
5. Raw stack traces and internal exception details are **never** exposed to the client — this prevents information leakage that attackers could exploit.

---

### Security Screen 7: React Error Boundary (Frontend Crash Protection)

**Label:** `ErrorBoundary.jsx` — Client-Side Error Recovery

`[Screenshot: ErrorBoundary fallback UI — "Something went wrong" screen]`

**Source Code:** `src/components/ErrorBoundary.jsx`

**Description:**
A React class component that catches rendering errors in any child component and displays a friendly fallback UI instead of a blank white screen.

**How It Works:**
1. `ErrorBoundary` wraps the entire `<AppRouter />` in `App.jsx`, catching any unhandled rendering error in the component tree.
2. When an error occurs, `getDerivedStateFromError()` sets the error state, and `componentDidCatch()` logs the error and component stack to the browser console.
3. The fallback UI displays:
   - A ⚠️ warning icon
   - "Something went wrong" heading
   - "An unexpected error occurred" description
   - **"Try Again"** button — resets the error state and attempts to re-render the component tree
   - **"Reload Page"** button — performs a full page reload as a last resort
4. The fallback is styled with a dark theme (background: `#1a1a2e`) consistent with the application's design.
5. This prevents the entire application from crashing — only the failed component tree is replaced with the fallback.

---

### Security Screen 8: Role-Based Frontend Route Guards

**Label:** `ProtectedRoute.jsx`, `AdminProtectedRoute.jsx` — Client-Side Authorization

`[Screenshot: Redirect to login when accessing protected route without auth]`

**Source Code:** `src/routes/ProtectedRoute.jsx`, `src/routes/AdminProtectedRoute.jsx`, and role-specific variants

**Description:**
Frontend route guards that prevent unauthorized navigation to role-specific pages. Each protected route checks both authentication status and role before rendering the target component.

**How It Works:**
1. **`ProtectedRoute`** — Base guard that checks `authService.isAuthenticated()`. If not authenticated, redirects to `/login`.
2. **`AdminProtectedRoute`** — Extends base guard to also check `role === 'superadmin' || role === 'admin'`. Unauthorized roles are redirected to their own dashboard.
3. **`OwnerProtectedRoute`**, **`ManagerProtectedRoute`**, **`CashierProtectedRoute`**, **`AccountingProtectedRoute`** — Each checks for its specific role.
4. These guards provide **client-side defense-in-depth** — even if a user manually modifies the URL, they cannot access another role's pages.
5. **Server-side enforcement** is the true authority — the `[Authorize]` attribute on backend controllers rejects API calls from unauthorized roles regardless of frontend routing.

---

### Security Screen 9: Audit Logging and Monitoring

**Label:** `AuditLogs` Table + `activityLogger.js` — Comprehensive Activity Trail

`[Screenshot: Audit Log page showing login and action entries]`

**Source Code (Backend):** `Controllers/AuditLogsController.cs` — audit log queries
**Source Code (Frontend):** `src/services/activityLogger.js` — client-side event submission

**Description:**
Every significant action in the system is recorded in the `AuditLogs` database table with full context — who did it, what they did, when, and in which module. Both frontend and backend contribute audit events.

**How It Works:**
1. **Backend audit events** are written directly in controllers:
   - Login attempts (successful and failed) — `AuthController`
   - Store registration — `AuthController.Register()`
   - Password changes — `AuthController.ChangePassword()`
   - Product, employee, and supplier CRUD operations
2. **Frontend audit events** are sent via `activityLogger.js` which calls `POST /api/auditlogs` with:
   - `ModuleName` — Auth, Product, Transaction, Inventory, Account, Finance, Supplier, Approval, Settings, Admin
   - `ActionType` — LOGIN_SUCCESS, LOGIN_FAILED, CREATE, UPDATE, DELETE, VIEW, EXPORT
   - `Details` — Human-readable description of the action
3. **Audit Log UI** is available to every role:
   - Super Admin → Global audit logs across all stores
   - Owner → Store-scoped audit logs
   - Manager / Cashier / Accounting → Role-scoped "My Audit Log"
4. Logs are searchable, filterable by date range and module, and exportable to PDF.

---

### Security Screen 10: Subscription-Based Feature Gating

**Label:** `SubscriptionModuleAuthorizationMiddleware.cs` — Module Access Control

`[Screenshot: HTTP 403 Forbidden response when accessing a gated module]`

**Source Code:** `IT15_Backend/Middleware/SubscriptionModuleAuthorizationMiddleware.cs`

**Description:**
Server-side middleware that enforces subscription-based access control. Each API path is mapped to a module key, and the middleware checks whether the company's active subscription plan includes that module.

**How It Works:**
1. The middleware maps API paths to module keys:
   - `/api/users`, `/api/permissionrequests` → `user_mgmt`
   - `/api/categories`, `/api/brands`, `/api/suppliers` → `store_mgmt`
   - `/api/products` → `inventory`
   - `/api/sales`, `/api/cashsessions` → `sales`
   - `/api/purchaseorders` → `purchases`
   - `/api/reports`, `/api/dashboard` → `reports`
   - `/api/auditlogs` → `audit`
2. For each incoming request, the middleware:
   - Extracts the `CompanyId` from request headers
   - Looks up the company's active subscription in the database
   - Checks whether the subscription plan includes the required module key
3. **If the module is included:** The request proceeds normally to the controller.
4. **If the module is NOT included:** The middleware returns `HTTP 403 Forbidden` with a message indicating which module is required and suggesting a plan upgrade.
5. **Exempt paths** (no subscription check): `/api/auth`, `/api/subscriptions`, `/api/subscriptionplans`, `/api/health`

---

*Document generated: March 2026*
*POSÉRA v1.0 — IT15 Final Project*
