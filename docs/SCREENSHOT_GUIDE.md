# POSÉRA — Screenshot Guide
## Prototype Documentation: Frontend & Backend
**IT15 Final Project**

> **How to use this guide:**
> Each section tells you exactly what to navigate to, what state the screen should be in, and what to capture. Take screenshots in the order listed. For each `[SCREENSHOT]` marker, that is one image to capture and label accordingly.

---

## TABLE OF CONTENTS

**PART A — FRONTEND PROTOTYPE SCREENSHOTS**
1. [Login Page](#1-login-page)
2. [Registration Wizard — Step 1](#2-registration-wizard--step-1-account-info)
3. [Registration Wizard — Step 2](#3-registration-wizard--step-2-store-address)
4. [Registration Wizard — Step 3](#4-registration-wizard--step-3-branding--plan)
5. [Registration Wizard — Step 4](#5-registration-wizard--step-4-legal-consent)
6. [Super Admin Dashboard](#6-super-admin-dashboard)
7. [Store Management (Super Admin)](#7-store-management-super-admin)
8. [User Management (Super Admin)](#8-user-management-super-admin)
9. [Subscription Plans Management (Super Admin)](#9-subscription-plans-management-super-admin)
10. [Global Audit Logs (Super Admin)](#10-global-audit-logs-super-admin)
11. [Super Admin Reports](#11-super-admin-reports)
12. [Owner Dashboard](#12-owner-dashboard)
13. [Employee Management — Staff Tabs](#13-employee-management--staff-tabs)
14. [Employee Management — Permission Requests](#14-employee-management--permission-requests)
15. [Product & Category Management — Categories](#15-product--category-management--categories)
16. [Product & Category Management — Brands](#16-product--category-management--brands)
17. [Supplier Management (Owner)](#17-supplier-management-owner)
18. [Subscription & Billing](#18-subscription--billing)
19. [Owner Reports](#19-owner-reports)
20. [Manager Dashboard](#20-manager-dashboard)
21. [Product Catalog Management (Manager)](#21-product-catalog-management-manager)
22. [Stock Overview & Adjustment](#22-stock-overview--adjustment)
23. [Purchase Order Management — List](#23-purchase-order-management--list)
24. [Purchase Order Management — Create Modal](#24-purchase-order-management--create-modal)
25. [Supplier Management (Manager)](#25-supplier-management-manager)
26. [Sales Trend Analysis](#26-sales-trend-analysis)
27. [Dynamic Pricing Recommendations](#27-dynamic-pricing-recommendations)
28. [Waste Risk Prediction](#28-waste-risk-prediction)
29. [Expiry Monitoring](#29-expiry-monitoring)
30. [Transaction Oversight (Manager)](#30-transaction-oversight-manager)
31. [Refund & Void Request Management (Manager)](#31-refund--void-request-management-manager)
32. [Cashier Sessions Overview (Manager)](#32-cashier-sessions-overview-manager)
33. [POS Terminal — Product Grid & Cart](#33-pos-terminal--product-grid--cart)
34. [POS Terminal — Cash Payment Modal](#34-pos-terminal--cash-payment-modal)
35. [POS Terminal — GCash Payment Modal](#35-pos-terminal--gcash-payment-modal)
36. [Cash Session Management — Open Session](#36-cash-session-management--open-session)
37. [Cash Session Management — Close Session](#37-cash-session-management--close-session)
38. [Transaction History (Cashier)](#38-transaction-history-cashier)
39. [Refund Request Management (Cashier)](#39-refund-request-management-cashier)
40. [Product Lookup (Cashier)](#40-product-lookup-cashier)
41. [Cashier Dashboard](#41-cashier-dashboard)
42. [Cashier Reports](#42-cashier-reports)
43. [Accounting Dashboard](#43-accounting-dashboard)
44. [Profit & Loss Statement](#44-profit--loss-statement)
45. [Balance Sheet](#45-balance-sheet)
46. [Petty Cash Management](#46-petty-cash-management)
47. [Journal Entries](#47-journal-entries)
48. [Trial Balance](#48-trial-balance)
49. [Chart of Accounts](#49-chart-of-accounts)
50. [Income Breakdown](#50-income-breakdown)
51. [Tax Report](#51-tax-report)
52. [Supplier Payments (Accounting)](#52-supplier-payments-accounting)
53. [AP Aging Report](#53-ap-aging-report)
54. [Fixed Assets Tracking](#54-fixed-assets-tracking)
55. [Purchase Order Approval (Accounting)](#55-purchase-order-approval-accounting)
56. [Returns Approval (Accounting)](#56-returns-approval-accounting)
57. [Bank Reconciliation](#57-bank-reconciliation)
58. [Daily Sales Verification (Accounting)](#58-daily-sales-verification-accounting)
59. [Expense Reports (Accounting)](#59-expense-reports-accounting)
60. [Cash In/Out Audit](#60-cash-inout-audit)

**PART B — BACKEND PROTOTYPE SCREENSHOTS (SOURCE CODE)**
61. [AuthController — Login & Register](#61-authcontroller--login--register)
62. [AuthController — JWT Generation](#62-authcontroller--jwt-generation)
63. [ProductsController](#63-productscontroller)
64. [SalesController](#64-salescontroller)
65. [PurchaseOrdersController](#65-purchaseorderscontroller)
66. [ManagerController — Waste Risk & Sales Trend](#66-managercontroller--waste-risk--sales-trend)
67. [ReportsController — Profit & Loss](#67-reportscontroller--profit--loss)
68. [PayMongoController](#68-paymongocontroller)
69. [SubscriptionsController + Middleware](#69-subscriptionscontroller--middleware)
70. [AppDbContext — Database Models](#70-appdbcontext--database-models)
71. [analyticsEngine.js — Dynamic Pricing Algorithm](#71-analyticsenginejs--dynamic-pricing-algorithm)
72. [validationService.js — Input Sanitization](#72-validationservicejs--input-sanitization)
73. [Program.cs — Middleware Pipeline](#73-programcs--middleware-pipeline)

---

## PART A — FRONTEND PROTOTYPE SCREENSHOTS

---

### 1. Login Page

**Image Label:** `Fig. 1 — LoginPage.jsx: User Authentication Screen`

**Source Code File:** `IT15_POS/src/pages/LoginPage.jsx`

**What to Screenshot:**
- Navigate to the app's root URL (e.g., `http://localhost:5173/`)
- The screen should show the full login form with the POSÉRA branding, email field, password field, "Remember Me" checkbox, and login button
- Take one screenshot of the **idle/empty** form
- Take a second screenshot showing the **password visibility toggle** (click the eye icon so the password field switches to text)

**[SCREENSHOT 1A] Label:** `Login Page — Default State`
**[SCREENSHOT 1B] Label:** `Login Page — Password Visible Toggle`

**Description for Graders:**
The Login Page is the entry point for all system users. It provides email/password authentication with a show/hide password toggle and a "Remember Me" option. All inputs are sanitized via `validationService.sanitizeText()` before submission to prevent XSS attacks.

**APIs Used:**
| API | Role |
|-----|------|
| `POST /api/auth/login` | Authenticates credentials, returns signed JWT token |
| `validationService.sanitizeText()` | Client-side XSS prevention before form submission |

---

### 2. Registration Wizard — Step 1: Account Info

**Image Label:** `Fig. 2 — RegisterPage.jsx: Registration Wizard Step 1 (Account Info)`

**Source Code File:** `IT15_POS/src/pages/RegisterPage.jsx`

**What to Screenshot:**
- Click "Register" or navigate to `/register`
- Fill in: Store Name, Business Email, Phone Number, Owner Name, Password, Confirm Password
- Capture the form with sample data filled in (use dummy data)
- Show the **password strength indicator** (type a strong password to display the visual strength bar)

**[SCREENSHOT 2A] Label:** `Registration — Step 1: Account Info (Filled)`

**Description for Graders:**
Step 1 collects the business identity and owner credentials. Password validation enforces a minimum of 12 characters with uppercase, lowercase, numeric, and special character requirements shown via real-time strength feedback.

**APIs Used:**
| API | Role |
|-----|------|
| `validationService.validatePassword()` | Real-time password strength enforcement |
| `validationService.sanitizeText()` | Input sanitization on all fields |

---

### 3. Registration Wizard — Step 2: Store Address

**Image Label:** `Fig. 3 — RegisterPage.jsx: Registration Wizard Step 2 (Store Address)`

**Source Code File:** `IT15_POS/src/pages/RegisterPage.jsx`

**What to Screenshot:**
- Proceed to Step 2 of the registration wizard
- Open one of the cascading dropdowns (Region or City) to show the searchable dropdown populated with Philippine locations
- Capture the form with a region selected and the province/city dropdowns visible

**[SCREENSHOT 3A] Label:** `Registration — Step 2: Store Address (Cascading PSGC Dropdowns)`

**Description for Graders:**
Step 2 uses the Philippine Standard Geographic Code (PSGC) Cloud API to power cascading location dropdowns. When a Region is selected, Provinces auto-populate; selecting a Province populates Cities; selecting a City populates Barangays — all as searchable dropdowns.

**APIs Used:**
| API | Role |
|-----|------|
| `https://psgc.cloud/api/v2/regions` | Fetches all Philippine regions |
| `https://psgc.cloud/api/v2/provinces` | Fetches provinces for selected region |
| `https://psgc.cloud/api/v2/cities-municipalities` | Fetches cities/municipalities |
| `https://psgc.cloud/api/v2/barangays` | Fetches barangays for selected city |

---

### 4. Registration Wizard — Step 3: Branding & Plan

**Image Label:** `Fig. 4 — RegisterPage.jsx: Registration Wizard Step 3 (Branding & Plan Selection)`

**Source Code File:** `IT15_POS/src/pages/RegisterPage.jsx`

**What to Screenshot:**
- Proceed to Step 3
- Capture the subscription plan cards displayed (Free, Basic, Premium, Enterprise tiers)
- If possible, upload a store logo and show the logo preview after upload
- Show a plan card in the **selected/highlighted** state (click one)

**[SCREENSHOT 4A] Label:** `Registration — Step 3: Plan Selection (Cards Displayed)`
**[SCREENSHOT 4B] Label:** `Registration — Step 3: Logo Uploaded (Preview)`

**Description for Graders:**
Step 3 lets the registrant upload a store logo (via Cloudinary CDN) and select their subscription plan tier. Plans are fetched live from the backend and displayed as selectable cards with pricing and feature lists.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/subscriptionplans` | Fetches available plan tiers (anonymous access) |
| `POST /api/cloudinary/upload` | Uploads store logo to Cloudinary CDN, returns image URL |

---

### 5. Registration Wizard — Step 4: Legal Consent

**Image Label:** `Fig. 5 — RegisterPage.jsx: Registration Wizard Step 4 (Legal Consent & Submit)`

**Source Code File:** `IT15_POS/src/pages/RegisterPage.jsx`

**What to Screenshot:**
- Proceed to Step 4
- Show the Terms of Service and Privacy Policy consent checkboxes
- Capture with all checkboxes checked and the **Submit** button active/enabled

**[SCREENSHOT 5A] Label:** `Registration — Step 4: Legal Consent (All Checked, Ready to Submit)`

**Description for Graders:**
The final step requires explicit consent to Terms of Service and Privacy Policy. The Submit button remains disabled until mandatory checkboxes are checked. On submission, `POST /api/auth/register` creates the Company and Owner records in a single database transaction with automatic rollback on failure.

**APIs Used:**
| API | Role |
|-----|------|
| `POST /api/auth/register` | Creates Company, Owner user, assigns subscription plan in one DB transaction |

---

### 6. Super Admin Dashboard

**Image Label:** `Fig. 6 — AdminDashboard.jsx → DashboardModule.jsx: Platform-Wide Analytics`

**Source Code File:** `IT15_POS/src/pages/admin/AdminDashboard.jsx` → `IT15_POS/src/pages/admin/modules/DashboardModule.jsx`

**What to Screenshot:**
- Log in as `superadmin@posera.com`
- Navigate to the Admin Dashboard (default landing page after login)
- Capture the **full dashboard** showing KPI cards and all charts
- Change the granularity filter to "Monthly" and capture the updated chart view

**[SCREENSHOT 6A] Label:** `Super Admin Dashboard — KPI Cards and Revenue Charts`
**[SCREENSHOT 6B] Label:** `Super Admin Dashboard — Monthly Granularity View`

**Description for Graders:**
The Super Admin Dashboard provides a real-time platform-wide overview of all registered stores. KPI cards show total stores, active subscriptions, revenue, and alerts. Interactive ECharts visualizations include revenue bar charts, store signup trend line charts, and subscription distribution pie charts with configurable daily/monthly/annual granularity.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/dashboard/stats` | Fetches platform-wide KPI figures (store count, subscriptions, revenue) |
| `GET /api/dashboard/charts` | Returns chart datasets for bar, line, and pie visualizations |
| Apache ECharts (library) | Renders `EChartsBar`, `EChartsLine`, `EChartsPie` components |
| jsPDF (library) | Generates downloadable PDF from the dashboard layout |

---

### 7. Store Management (Super Admin)

**Image Label:** `Fig. 7 — StoreManagement.jsx → StoreManagementModule.jsx: Tenant Management`

**Source Code File:** `IT15_POS/src/pages/admin/StoreManagement.jsx` → `IT15_POS/src/pages/admin/modules/StoreManagementModule.jsx`

**What to Screenshot:**
- Navigate to Store Management from the Admin sidebar
- Capture the **two-panel layout**: left panel (store list with search bar) and right panel (selected store detail)
- Click on a store to populate the right detail panel, then capture that state
- Open the "Subscription History" modal for one store and capture it

**[SCREENSHOT 7A] Label:** `Store Management — Two-Panel Layout (Store List + Detail)`
**[SCREENSHOT 7B] Label:** `Store Management — Subscription History Modal`

**Description for Graders:**
Provides tenant management for all registered stores. The left panel shows a searchable, filterable list of all companies. The right panel displays the selected store's owner info, location, current subscription plan, revenue, and user count. The Subscription History modal shows the full billing record.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/companies` | Fetches all registered stores for the list panel |
| `GET /api/subscriptions?companyId={id}` | Retrieves subscription history for selected store |

---

### 8. User Management (Super Admin)

**Image Label:** `Fig. 8 — UserManagement.jsx: Platform-Wide User Administration`

**Source Code File:** `IT15_POS/src/pages/admin/UserManagement.jsx`

**What to Screenshot:**
- Navigate to User Management from the Admin sidebar
- Capture the user table with multiple users visible (search bar, filter dropdowns, paginated table)
- If possible, open the "Add/Edit User" modal and capture it

**[SCREENSHOT 8A] Label:** `User Management — User Table with Search and Filters`
**[SCREENSHOT 8B] Label:** `User Management — Add/Edit User Modal`

**Description for Graders:**
The Super Admin can view, create, deactivate, and assign roles to all users across all stores from this central management screen.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/users` | Retrieves all users across all companies |
| `POST /api/users` | Creates a new user account |
| `PUT /api/users/{id}` | Updates user details or status |

---

### 9. Subscription Plans Management (Super Admin)

**Image Label:** `Fig. 9 — SubscriptionManagement.jsx → SubscriptionPlansModule.jsx: Plan Administration`

**Source Code File:** `IT15_POS/src/pages/admin/SubscriptionManagement.jsx` → `IT15_POS/src/pages/admin/modules/SubscriptionPlansModule.jsx`

**What to Screenshot:**
- Navigate to Subscription Plans from the Admin sidebar
- Capture the plan cards/table showing Free, Basic, Premium, Enterprise tiers
- Open the "Add Plan" or "Edit Plan" modal and capture it showing feature toggles and pricing fields

**[SCREENSHOT 9A] Label:** `Subscription Plans Management — Plan Tiers List`
**[SCREENSHOT 9B] Label:** `Subscription Plans Management — Edit Plan Modal (Feature Toggles)`

**Description for Graders:**
Super Admin controls all subscription plan definitions — pricing, included modules, and active/inactive status. Module toggles directly affect which features each plan tier unlocks for subscribing stores.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/subscriptionplans` | Fetches all plan definitions |
| `POST /api/subscriptionplans` | Creates a new subscription plan |
| `PUT /api/subscriptionplans/{id}` | Updates plan pricing, features, or active status |

---

### 10. Global Audit Logs (Super Admin)

**Image Label:** `Fig. 10 — AuditLogs.jsx → GlobalAuditLogsModule.jsx: System-Wide Audit Trail`

**Source Code File:** `IT15_POS/src/pages/admin/AuditLogs.jsx` → `IT15_POS/src/pages/admin/modules/GlobalAuditLogsModule.jsx`

**What to Screenshot:**
- Navigate to Audit Logs from the Admin sidebar
- Capture the paginated audit log table showing action, user, module, timestamp columns
- Show the date range filter applied (set a custom date range) and capture the filtered result

**[SCREENSHOT 10A] Label:** `Global Audit Logs — Full System Activity Log`

**Description for Graders:**
Every create, update, delete, and login action across all stores is recorded here. Searchable and filterable by date range, company, and action type. This provides full accountability for all system activity.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/auditlogs` | Fetches all system-wide audit log entries |

---

### 11. Super Admin Reports

**Image Label:** `Fig. 11 — Reports.jsx → ReportsModule.jsx: Platform Reports`

**Source Code File:** `IT15_POS/src/pages/admin/Reports.jsx` → `IT15_POS/src/pages/admin/modules/ReportsModule.jsx`

**What to Screenshot:**
- Navigate to Reports from the Admin sidebar
- Capture the report view with a chart or table visible
- Click "Export PDF" (if available) to show the export button and capture it

**[SCREENSHOT 11A] Label:** `Super Admin Reports — Platform-Wide Report View`

**Description for Graders:**
Platform-level reports aggregating data across all stores. Exportable as PDF for offline distribution.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/reports/*` | Report data endpoints for platform summaries |
| jsPDF + AutoTable | Generates branded PDF export |

---

### 12. Owner Dashboard

**Image Label:** `Fig. 12 — OwnerDashboard.jsx: Store Owner Analytics`

**Source Code File:** `IT15_POS/src/pages/owner/OwnerDashboard.jsx`

**What to Screenshot:**
- Log in as a Store Owner
- Capture the full owner dashboard showing KPI cards (revenue, sales count, alerts, employee count) and charts
- Change the period filter (e.g., switch from Daily to Monthly) and capture the updated view

**[SCREENSHOT 12A] Label:** `Owner Dashboard — KPI Cards and Revenue Charts`
**[SCREENSHOT 12B] Label:** `Owner Dashboard — Monthly Period View`

**Description for Graders:**
The Owner Dashboard surfaces store-scoped KPIs and analytics. All data is company-isolated via the `X-Company-Id` request header. The dashboard auto-refreshes when any cashier completes a sale (`POS_SALE_COMPLETED_EVENT`), providing near-real-time visibility.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/dashboard/stats` | Returns revenue, sales count, employee count, alerts (scoped to company) |
| `GET /api/dashboard/charts` | Returns chart datasets for selected time period |
| `X-Company-Id` header | Tenant isolation — all API calls are scoped to this company |
| Apache ECharts | Renders bar, line, pie chart components |
| `POS_SALE_COMPLETED_EVENT` | Browser event triggering automatic dashboard refresh |

---

### 13. Employee Management — Staff Tabs

**Image Label:** `Fig. 13 — EmployeeManagement.jsx: Staff Administration (Manager/Cashier/Accounting Tabs)`

**Source Code File:** `IT15_POS/src/pages/owner/EmployeeManagement.jsx`

**What to Screenshot:**
- Navigate to Employee Management
- Capture the **Managers tab** showing the employee data table with name, email, role, status columns
- Click "Add Employee" to open the modal and capture the **Add Employee form** (fill in sample data)
- Capture the **edit/archive action icons** on a row (hover over a row to reveal action buttons)

**[SCREENSHOT 13A] Label:** `Employee Management — Managers Tab (Staff Table)`
**[SCREENSHOT 13B] Label:** `Employee Management — Add Employee Modal`

**Description for Graders:**
The Owner manages all staff from this tabbed interface. Each tab (Managers / Cashiers / Accounting) shows role-filtered employees. Adding a new employee creates a user account with a BCrypt-hashed password in the backend, automatically associated with the owner's company.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/users?role=manager` | Fetches employees filtered by role |
| `POST /api/users` | Creates new employee account with BCrypt password hashing |
| `PUT /api/users/{id}` | Updates employee details |
| `PUT /api/users/{id}/archive` | Archives (soft-deletes) an employee |

---

### 14. Employee Management — Permission Requests

**Image Label:** `Fig. 14 — EmployeeManagement.jsx: Permission Requests Tab (Approval Workflow)`

**Source Code File:** `IT15_POS/src/pages/owner/EmployeeManagement.jsx`

**What to Screenshot:**
- Click the **Permission Requests** tab within Employee Management
- Capture the requests table showing pending requests with request type, requestor, and status
- Click on a pending request row to open the **detail/comparison view** — showing current vs. requested price — and capture it
- Show the **Approve** and **Reject** buttons visible on the detail view

**[SCREENSHOT 14A] Label:** `Permission Requests — Pending Requests Table`
**[SCREENSHOT 14B] Label:** `Permission Requests — Request Detail (Current vs. Requested Price Comparison)`

**Description for Graders:**
Managers submit price change requests that arrive here for owner review. The detail view shows a side-by-side comparison of the current vs. proposed value. Owner approves or rejects with one click, which triggers the backend workflow and updates the product price if approved.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/permissionrequests` | Fetches all pending permission requests for this company |
| `PUT /api/permissionrequests/{id}/approve` | Approves the request and applies the change |
| `PUT /api/permissionrequests/{id}/reject` | Rejects the request with audit log entry |

---

### 15. Product & Category Management — Categories

**Image Label:** `Fig. 15 — ProductManagement.jsx: Category Management View`

**Source Code File:** `IT15_POS/src/pages/owner/ProductManagement.jsx`

**What to Screenshot:**
- Navigate to Product Management (Owner menu)
- Ensure the **Categories** view is active (toggle between Categories / Brands)
- Capture the categories table showing name, description, product count, status, created date
- Open the **Add/Edit Category modal** and capture it

**[SCREENSHOT 15A] Label:** `Product Management — Categories View (Table)`
**[SCREENSHOT 15B] Label:** `Product Management — Add/Edit Category Modal`

**Description for Graders:**
Owners manage the category taxonomy for their product catalog. Each category shows how many products reference it. Archive/Restore toggles active status. Pagination handles 10 items per page.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/categories` | Fetches all categories scoped to this company |
| `POST /api/categories` | Creates a new category |
| `PUT /api/categories/{id}` | Updates category name/description |
| `PUT /api/categories/{id}/archive` | Archives a category |

---

### 16. Product & Category Management — Brands

**Image Label:** `Fig. 16 — ProductManagement.jsx: Brand Management View`

**Source Code File:** `IT15_POS/src/pages/owner/ProductManagement.jsx`

**What to Screenshot:**
- Toggle to the **Brands** view within Product Management
- Capture the brands table
- Open the **Add/Edit Brand modal**

**[SCREENSHOT 16A] Label:** `Product Management — Brands View (Table)`
**[SCREENSHOT 16B] Label:** `Product Management — Add/Edit Brand Modal`

**Description for Graders:**
Same CRUD functionality as Categories but scoped to brand records. Product count column shows how many products belong to each brand.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/brands` | Fetches all brands for this company |
| `POST /api/brands` | Creates a new brand |
| `PUT /api/brands/{id}` | Updates brand details |

---

### 17. Supplier Management (Owner)

**Image Label:** `Fig. 17 — SupplierManagement.jsx: Supplier Directory`

**Source Code File:** `IT15_POS/src/pages/owner/SupplierManagement.jsx`

**What to Screenshot:**
- Navigate to Supplier Management
- Capture the supplier table showing supplier name, contact person, phone, email, status
- Open the **Add/Edit Supplier modal**

**[SCREENSHOT 17A] Label:** `Supplier Management — Supplier Directory Table`
**[SCREENSHOT 17B] Label:** `Supplier Management — Add/Edit Supplier Modal`

**Description for Graders:**
Centralizes all supplier records for the store. Suppliers are referenced during Purchase Order creation by managers.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/suppliers` | Fetches all suppliers for this company |
| `POST /api/suppliers` | Creates a new supplier record |
| `PUT /api/suppliers/{id}` | Updates supplier details |

---

### 18. Subscription & Billing

**Image Label:** `Fig. 18 — SubscriptionBilling.jsx: Plan Management and PayMongo Checkout`

**Source Code File:** `IT15_POS/src/pages/owner/SubscriptionBilling.jsx`

**What to Screenshot:**
- Navigate to Subscription & Billing (Owner menu)
- Capture the current subscription status card at the top, plus the available plan cards below
- Click "Subscribe" or "Upgrade" to show the plan selection highlighted and the checkout button active

**[SCREENSHOT 18A] Label:** `Subscription Billing — Current Plan Status and Plan Tier Cards`
**[SCREENSHOT 18B] Label:** `Subscription Billing — Plan Selected, Ready to Checkout`

**Description for Graders:**
Owners manage their subscription from this screen. Selecting a plan and clicking Subscribe initiates a PayMongo Payment Intent. The user is redirected to PayMongo's hosted page to complete GCash/PayMaya payment. On `payment.paid` webhook confirmation, the subscription activates automatically.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/subscriptions/current` | Returns current subscription status and plan details |
| `GET /api/subscriptionplans` | Returns all available plan tiers for selection |
| `POST /api/paymongo/subscription-checkout` | Creates PayMongo Payment Intent for selected plan |
| `POST /api/paymongo/webhook` | Receives `payment.paid` event to activate subscription |
| PayMongo API (external) | Processes GCash / PayMaya e-wallet payments |

---

### 19. Owner Reports

**Image Label:** `Fig. 19 — OwnerReports.jsx: Owner-Level Reports`

**Source Code File:** `IT15_POS/src/pages/owner/OwnerReports.jsx`

**What to Screenshot:**
- Navigate to Reports (Owner menu)
- Capture the reports view showing available report options or a generated report

**[SCREENSHOT 19A] Label:** `Owner Reports — Report View`

**Description for Graders:**
Owners access store-level reports including sales performance, inventory summaries, and financial overviews. All reports are exportable as PDF.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/reports/*` | Company-scoped report endpoints |
| jsPDF + AutoTable | PDF export with store-branded headers |

---

### 20. Manager Dashboard

**Image Label:** `Fig. 20 — ManagerDashboardModule.jsx: Store Manager Analytics`

**Source Code File:** `IT15_POS/src/pages/manager/modules/ManagerDashboardModule.jsx`

**What to Screenshot:**
- Log in as a Manager
- Capture the Manager Dashboard — KPI cards (low stock alerts, pending POs, revenue, transactions)
- Show any charts visible on the dashboard

**[SCREENSHOT 20A] Label:** `Manager Dashboard — KPI Cards and Charts`

**Description for Graders:**
The Manager Dashboard surfaces operational metrics: inventory alerts, pending purchase orders, sales figures, and cashier session status. Feeds data from multiple backend endpoints.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/dashboard/stats` | Revenue and operational KPIs (company-scoped) |
| `GET /api/products?lowStock=true` | Products below reorder threshold for alerts |
| `GET /api/purchaseorders?status=pending` | Pending PO count |

---

### 21. Product Catalog Management (Manager)

**Image Label:** `Fig. 21 — ProductListModule.jsx: Inventory Product Catalog`

**Source Code File:** `IT15_POS/src/pages/manager/modules/ProductListModule.jsx`

**What to Screenshot:**
- Navigate to Products (Manager menu)
- Capture the product table with multiple products visible — showing name, category, brand, cost, selling price, stock, status
- Open the **Add Product modal** (click "Add Product") and capture it showing all form fields including the product image upload area
- Capture the **image upload result** — after choosing an image, show the preview thumbnail in the modal

**[SCREENSHOT 21A] Label:** `Product Catalog — Product List Table (Manager View)`
**[SCREENSHOT 21B] Label:** `Product Catalog — Add/Edit Product Modal (All Fields)`
**[SCREENSHOT 21C] Label:** `Product Catalog — Product Image Uploaded (Preview in Modal)`

**Description for Graders:**
Managers maintain the full product catalog. The modal handles image uploads to Cloudinary CDN (returns optimized image URL), category/brand dropdowns fetch live data, and all changes are reflected in the POS terminal immediately.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/products` | Fetches all products for this company |
| `GET /api/categories` | Populates the category dropdown in modal |
| `GET /api/brands` | Populates the brand dropdown in modal |
| `POST /api/cloudinary/upload` | Uploads product image; returns CDN URL with `auto:eco` optimization |
| `POST /api/products` | Creates new product |
| `PUT /api/products/{id}` | Updates existing product |

---

### 22. Stock Overview & Adjustment

**Image Label:** `Fig. 22 — StockOverviewModule.jsx + StockAdjustmentModule.jsx: Inventory Stock Management`

**Source Code File:** `IT15_POS/src/pages/manager/modules/StockOverviewModule.jsx` / `StockAdjustmentModule.jsx`

**What to Screenshot:**
- Navigate to Stock Overview (Manager menu → Inventory section)
- Capture the stock overview table showing products with stock health indicators (critical / low / normal)
- Navigate to Stock Adjustments and capture the adjustment form/log

**[SCREENSHOT 22A] Label:** `Stock Overview — Inventory Health Dashboard`
**[SCREENSHOT 22B] Label:** `Stock Adjustment — Manual Stock Correction Log`

**Description for Graders:**
Provides visual inventory health status for all products. Color-coded risk indicators (critical/low/normal) highlight items requiring immediate attention. Manual stock adjustments are logged for audit purposes.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/products` | Product data including current stock and reorder levels |
| `analyticsEngine.js` | Calculates risk scores combining stock levels, expiry proximity, and sales velocity |

---

### 23. Purchase Order Management — List

**Image Label:** `Fig. 23 — PurchaseOrderModule.jsx: Purchase Order List with Status Filter`

**Source Code File:** `IT15_POS/src/pages/manager/modules/PurchaseOrderModule.jsx`

**What to Screenshot:**
- Navigate to Purchase Orders (Manager menu)
- Capture the PO list table showing PO number, supplier, date, total, status
- Show the **status filter dropdown** open (click the filter) to display: All / Pending / Approved / Received / Cancelled
- Select "Pending" and capture filtered results

**[SCREENSHOT 23A] Label:** `Purchase Orders — List with Status Filter`
**[SCREENSHOT 23B] Label:** `Purchase Orders — Filtered to Pending Status`

**Description for Graders:**
Manages the full purchase order lifecycle. Status filter lets managers quickly find orders requiring action. Each row has action buttons for Receive (increments stock) or Cancel.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/purchaseorders` | Fetches all POs (filterable by status) |
| `PUT /api/purchaseorders/{id}/receive` | Marks PO as received; increments product stock quantities |
| `PUT /api/purchaseorders/{id}/cancel` | Cancels PO with audit log |

---

### 24. Purchase Order Management — Create Modal

**Image Label:** `Fig. 24 — PurchaseOrderModule.jsx: Create Purchase Order Modal`

**Source Code File:** `IT15_POS/src/pages/manager/modules/PurchaseOrderModule.jsx`

**What to Screenshot:**
- Click "Create PO" to open the Create Purchase Order modal
- Fill in: select a supplier, add 2–3 line items (product, quantity, unit cost)
- Capture the modal with multiple line items visible showing the dynamic add/remove rows
- Click "Quick Restock" and capture the auto-populated PO form (if you have low-stock products)

**[SCREENSHOT 24A] Label:** `Create Purchase Order — Multi-Line Item Form`
**[SCREENSHOT 24B] Label:** `Create Purchase Order — Quick Restock Auto-Fill`

**Description for Graders:**
The Create PO modal supports dynamic multi-line items. "Quick Restock" automatically fills the form with products below their reorder threshold, saving time during restocking workflows.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/suppliers` | Populates supplier dropdown |
| `GET /api/products?lowStock=true` | Returns low-stock products for Quick Restock auto-fill |
| `POST /api/purchaseorders` | Creates PO with all line items in one request |

---

### 25. Supplier Management (Manager)

**Image Label:** `Fig. 25 — SupplierListModule.jsx: Manager Supplier View`

**Source Code File:** `IT15_POS/src/pages/manager/modules/SupplierListModule.jsx`

**What to Screenshot:**
- Navigate to Suppliers (Manager menu)
- Capture the supplier table
- If there is a "Request New Supplier" modal, open it and capture that

**[SCREENSHOT 25A] Label:** `Supplier Management (Manager) — Supplier List`
**[SCREENSHOT 25B] Label:** `Supplier Management — Request New Supplier Modal`

**Description for Graders:**
Managers can view existing suppliers and submit requests to add new ones. New supplier requests are reviewed by the Owner before being confirmed in the system.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/suppliers` | Fetches supplier list |
| `POST /api/manager/supplier-requests` | Submits a new supplier request for owner approval |

---

### 26. Sales Trend Analysis

**Image Label:** `Fig. 26 — SalesTrendModule.jsx: Revenue Analytics with Bar Chart`

**Source Code File:** `IT15_POS/src/pages/manager/modules/SalesTrendModule.jsx`

**What to Screenshot:**
- Navigate to Sales Trend (Manager menu → Reports/Analytics section)
- Capture the screen with the ECharts bar chart visible and all 4 KPI cards (Days, Revenue, Transactions, Avg Order Value)
- Change the period selector (e.g., switch to "Weekly") and capture the updated chart
- Scroll down to capture the **Best-Selling Products** list if visible below the chart

**[SCREENSHOT 26A] Label:** `Sales Trend — Daily Revenue Bar Chart + KPI Cards`
**[SCREENSHOT 26B] Label:** `Sales Trend — Weekly Period View`
**[SCREENSHOT 26C] Label:** `Sales Trend — Best-Selling Products List`

**Description for Graders:**
Visual sales analytics with configurable time-period granularity. The ECharts bar chart renders time-series revenue data. KPI cards summarize key metrics. The best-selling products list ranks items by sales volume for the selected period. Auto-refreshes every 30 seconds.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/manager/sales-trend?period={period}` | Returns time-series sales data for selected period (Daily/Weekly/Monthly) |
| Apache ECharts (`EChartsBar`) | Renders the responsive revenue bar chart |

---

### 27. Dynamic Pricing Recommendations

**Image Label:** `Fig. 27 — PriceAdjustmentModule.jsx: AI-Powered Price Suggestions`

**Source Code File:** `IT15_POS/src/pages/manager/modules/PriceAdjustmentModule.jsx`

**What to Screenshot:**
- Navigate to Dynamic Pricing / Price Adjustment (Manager menu)
- Capture the **Analytics Suggestions table** showing products with current price, recommended price, direction arrow (↑/↓), and rationale
- Click "Submit" on one suggestion to show the confirmation or the price request form, and capture it
- Capture the **Price Requests tab** showing submitted requests with status badges (Pending / Approved / Rejected)

**[SCREENSHOT 27A] Label:** `Dynamic Pricing — Algorithm Suggestions Table (↑/↓ Recommendations)`
**[SCREENSHOT 27B] Label:** `Dynamic Pricing — Submit Price Change Request`
**[SCREENSHOT 27C] Label:** `Dynamic Pricing — Price Requests Status Table`

**Description for Graders:**
The analytics algorithm (`analyticsEngine.js`) scores each product against demand velocity, competitor benchmark prices (`marketPriceService.js`), and margin targets to generate price recommendations. Managers submit these as formal price requests requiring owner approval through the Permission Request workflow.

**APIs Used / Algorithms:**
| API / Algorithm | Role |
|-----------------|------|
| `analyticsEngine.js` | Computes demand velocity, margin score, and competitor gap to generate price suggestions |
| `marketPriceService.js` | Provides simulated competitor benchmark prices for comparison |
| `POST /api/permissionrequests` | Creates a price_change permission request for owner review (type: `price_change`) |
| `GET /api/permissionrequests` | Fetches all submitted requests with approval status |

---

### 28. Waste Risk Prediction

**Image Label:** `Fig. 28 — WasteRiskModule.jsx: Product Expiry and Loss Forecasting`

**Source Code File:** `IT15_POS/src/pages/manager/modules/WasteRiskModule.jsx`

**What to Screenshot:**
- Navigate to Waste Risk (Manager menu)
- Capture the **stat cards** at the top: Total At-Risk Products count and Estimated Total Loss (₱)
- Capture the **data table** showing product name, expiry date, current stock, cost price, estimated loss per row
- Apply a **date filter** to narrow the results and capture filtered view

**[SCREENSHOT 28A] Label:** `Waste Risk Dashboard — Stat Cards (Total At-Risk + Estimated Loss)`
**[SCREENSHOT 28B] Label:** `Waste Risk Dashboard — At-Risk Products Table with Expiry Dates`

**Description for Graders:**
Predicts potential inventory loss from products expiring within 90 days. Estimated loss per product = Current Stock × Cost Price. Managers use this to flag products for clearance pricing in the Dynamic Pricing module. Auto-refreshes every 30 seconds.

**APIs Used / Algorithms:**
| API / Algorithm | Role |
|-----------------|------|
| `GET /api/manager/waste-risk` | Returns products with expiry dates within the next 90 days |
| `analyticsEngine.js` | Risk score calculation combining stock age, days to expiry, and sales velocity |
| Loss Formula: `Stock × Cost Price` | Estimates monetary exposure for each at-risk product |

---

### 29. Expiry Monitoring

**Image Label:** `Fig. 29 — ExpiryMonitoringModule.jsx: Product Expiry Tracker`

**Source Code File:** `IT15_POS/src/pages/manager/modules/ExpiryMonitoringModule.jsx`

**What to Screenshot:**
- Navigate to Expiry Monitoring (Manager menu)
- Capture the table showing products with color-coded expiry alerts (critical = red, warning = yellow, safe = green)
- Show the search or filter applied to focus on critical items

**[SCREENSHOT 29A] Label:** `Expiry Monitoring — Color-Coded Expiry Alert Table`

**Description for Graders:**
Tracks all product expiry dates with color-coded urgency alerts. Critical items (expiring within 7 days) are highlighted in red, warning items (7–30 days) in yellow. Helps managers prioritize clearance or disposal decisions.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/products` | Product data including expiry dates for alert calculation |

---

### 30. Transaction Oversight (Manager)

**Image Label:** `Fig. 30 — TransactionOversightModule.jsx: Sales Transaction Oversight`

**Source Code File:** `IT15_POS/src/pages/manager/modules/TransactionOversightModule.jsx`

**What to Screenshot:**
- Navigate to Transaction Oversight (Manager menu)
- Capture the transactions table showing all sales across all cashiers
- Click a transaction to open the **detail modal** and capture it

**[SCREENSHOT 30A] Label:** `Transaction Oversight — All Transactions Table`
**[SCREENSHOT 30B] Label:** `Transaction Oversight — Transaction Detail Modal`

**Description for Graders:**
Gives managers a full view of all completed sales across all cashiers in the store, with sale details including line items, payment method, and cashier identity.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/sales` | Fetches all company-scoped completed transactions |

---

### 31. Refund & Void Request Management (Manager)

**Image Label:** `Fig. 31 — RefundVoidRequestModule.jsx: Refund Approval Workflow`

**Source Code File:** `IT15_POS/src/pages/manager/modules/RefundVoidRequestModule.jsx`

**What to Screenshot:**
- Navigate to Refunds (Manager menu)
- Capture the refund requests table showing status badges (Pending / Approved / Rejected)
- Click a Pending request to show the **detail/approve modal** with Approve and Reject buttons visible

**[SCREENSHOT 31A] Label:** `Refund Management (Manager) — Requests Table with Status Badges`
**[SCREENSHOT 31B] Label:** `Refund Management — Approve/Reject Decision Modal`

**Description for Graders:**
Managers handle the first approval step of the refund workflow. Pending cashier refund requests arrive here for review. Approving sends the request to accounting staff for final disbursement.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/manager/refunds` | Fetches all refund requests for this company |
| `PUT /api/manager/refunds/{id}/approve` | Approves refund — advances to accounting for issuance |
| `PUT /api/manager/refunds/{id}/reject` | Rejects the refund request |

---

### 32. Cashier Sessions Overview (Manager)

**Image Label:** `Fig. 32 — CashierSessionsModule.jsx: Cashier Session Monitoring`

**Source Code File:** `IT15_POS/src/pages/manager/modules/CashierSessionsModule.jsx`

**What to Screenshot:**
- Navigate to Cashier Sessions (Manager menu)
- Capture the sessions table showing cashier name, open time, close time, opening float, expected cash, actual cash, variance

**[SCREENSHOT 32A] Label:** `Cashier Sessions Overview — Session History Table (Manager View)`

**Description for Graders:**
Managers view all cash sessions from all cashiers. Variance column highlights any over/short discrepancies for follow-up.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/cashsessions` | Fetches all cash sessions for the company |

---

### 33. POS Terminal — Product Grid & Cart

**Image Label:** `Fig. 33 — POSModule.jsx: POS Terminal (Product Grid + Cart)`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/POSModule.jsx`

**What to Screenshot:**
- Log in as a Cashier
- Navigate to the POS Terminal (default/primary cashier screen)
- Add 2–3 products to the cart so the right cart panel is populated
- Capture the **full POS layout**: left panel (product grid with search bar) + right panel (cart with quantities and total)
- Use the search bar to search for a product and capture the **filtered product grid**

**[SCREENSHOT 33A] Label:** `POS Terminal — Product Grid and Cart (Items Added)`
**[SCREENSHOT 33B] Label:** `POS Terminal — Product Search (Filtered Grid)`

**Description for Graders:**
The core POS interface. Left panel shows a searchable product grid; right panel shows cart with quantity controls (+/−), item removal, and running total. The cashier cannot checkout without an active cash session open.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/products` | Loads all active products for the product grid (company-scoped) |

---

### 34. POS Terminal — Cash Payment Modal

**Image Label:** `Fig. 34 — POSModule.jsx: Payment Modal — Cash Method`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/POSModule.jsx`

**What to Screenshot:**
- With items in the cart, click "Checkout"
- Select the **Cash** tab in the Payment Modal
- Enter an amount received (e.g., type ₱500 when total is ₱350) to trigger the change calculation
- Capture the modal showing: amount tendered input, calculated change, and the "Complete Sale" button

**[SCREENSHOT 34A] Label:** `POS — Cash Payment Modal (Amount Tendered + Change Calculated)`

**Description for Graders:**
The Cash payment tab calculates change automatically. If the entered amount is less than the total, the "Complete Sale" button remains disabled with a validation error, preventing under-tendered transactions.

**APIs Used:**
| API | Role |
|-----|------|
| `POST /api/sales` | Creates sale record, deducts stock per line item, returns confirmation |
| `POS_SALE_COMPLETED_EVENT` | Browser custom event dispatched post-sale to trigger dashboard refresh |

---

### 35. POS Terminal — GCash Payment Modal

**Image Label:** `Fig. 35 — POSModule.jsx: Payment Modal — GCash Method`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/POSModule.jsx`

**What to Screenshot:**
- In the Checkout modal, click the **GCash** tab
- Enter a sample GCash number (e.g., `09171234567`)
- Capture the modal showing the GCash number input field and the "Process GCash Payment" button

**[SCREENSHOT 35A] Label:** `POS — GCash Payment Modal (GCash Number Input)`

**Description for Graders:**
GCash payment creates a PayMongo Payment Intent server-side, then returns a redirect URL for the customer to complete payment on PayMongo's hosted page.

**APIs Used:**
| API | Role |
|-----|------|
| `POST /api/paymongo/pos-checkout` | Creates PayMongo Payment Intent → Payment Method → Attaches; returns redirect URL |
| PayMongo API (external) | Processes GCash e-wallet payment on hosted page |

---

### 36. Cash Session Management — Open Session

**Image Label:** `Fig. 36 — CashSessionModule.jsx: Open Cash Session Modal`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/CashSessionModule.jsx`

**What to Screenshot:**
- Navigate to Cash Session (Cashier menu)
- Click "Open Session" to show the **Open Session modal**
- Enter a starting float amount (e.g., ₱5,000)
- Capture the modal with the float amount entered

**[SCREENSHOT 36A] Label:** `Cash Session — Open Session Modal (Starting Float Entry)`

**Description for Graders:**
Cashiers must open a cash session before processing any sales. The starting float is recorded as the opening balance for the session. All cash sales during the shift are tracked against this session.

**APIs Used:**
| API | Role |
|-----|------|
| `POST /api/cashsessions` | Creates a new cash session record with the opening float and cashier ID |

---

### 37. Cash Session Management — Close Session

**Image Label:** `Fig. 37 — CashSessionModule.jsx: Close Session with Variance Calculation`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/CashSessionModule.jsx`

**What to Screenshot:**
- If there is an open session, click "Close Session"
- Capture the **Close Session modal** showing:
  - Expected cash in drawer (opening float + cash sales)
  - Actual cash count input field (enter an amount)
  - Variance calculated and displayed (shown as + or - amount)
- Capture the **session history table** below the close button showing past sessions

**[SCREENSHOT 37A] Label:** `Cash Session — Close Session Modal (Expected vs. Actual + Variance)`
**[SCREENSHOT 37B] Label:** `Cash Session — Session History Table`

**Description for Graders:**
At shift end, cashiers count physical cash and enter the actual amount. Variance = Actual − Expected is computed instantly. Positive variance = over; negative = short. Session history shows all previous sessions with pagination.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/cashsessions` | Fetches session list and current open session |
| `PUT /api/cashsessions/{id}/close` | Closes session; records actual cash count, computes variance |

---

### 38. Transaction History (Cashier)

**Image Label:** `Fig. 38 — TransactionsModule.jsx: Sales Transaction Log`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/TransactionsModule.jsx`

**What to Screenshot:**
- Navigate to Transaction History (Cashier menu)
- Capture the **transactions table** showing Sale ID, date/time, total amount, payment method
- Click a transaction row to open the **Transaction Details modal** and capture it showing:
  - Transaction ID in monospace font
  - Line items with strikethrough original price and final price (if discounted)
  - Subtotal, discount, and grand total
  - Print Receipt button

**[SCREENSHOT 38A] Label:** `Transaction History — Paginated Transaction Log`
**[SCREENSHOT 38B] Label:** `Transaction History — Transaction Detail Modal (Line Items + Totals)`

**Description for Graders:**
Searchable, paginated history of all transactions processed by the logged-in cashier. The detail modal provides a full itemized breakdown. The Print Receipt button generates a formatted PDF receipt via jsPDF.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/sales` | Fetches all sales filtered by cashier's user ID and company ID |
| `validationService.sanitizeText()` | Sanitizes search query before API call |
| jsPDF (library) | Generates printable PDF receipt |
| `POS_SALE_COMPLETED_EVENT` | Auto-refresh trigger when a new sale is completed |

---

### 39. Refund Request Management (Cashier)

**Image Label:** `Fig. 39 — RefundModule.jsx: Refund Request Submission`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/RefundModule.jsx`

**What to Screenshot:**
- Navigate to Refunds (Cashier menu)
- Capture the **refund table** showing existing requests with status badges
- Click "New Refund Request" to open the creation form — enter a Sale ID, refund amount, and reason — and capture the modal
- Show the **Refund Detail modal** — click on an existing refund row — to capture sale ID, refund amount (in red text), reason, approver, and status badge

**[SCREENSHOT 39A] Label:** `Refund Requests — Request List with Status Badges`
**[SCREENSHOT 39B] Label:** `Refund Requests — New Request Form (Sale ID + Amount + Reason)`
**[SCREENSHOT 39C] Label:** `Refund Requests — Detail Modal (Amount in Red, Status Badge)`

**Description for Graders:**
Cashiers initiate refund requests tied to a completed sale. The multi-step approval workflow is: Pending → Approved (Manager) → Refund Issued (Accounting) or Rejected. A 15-second auto-refresh ensures cashiers see status updates promptly.

**APIs Used:**
| API | Role |
|-----|------|
| `POST /api/manager/refunds` | Submits new refund request |
| `GET /api/manager/refunds` | Fetches all refund requests for this cashier |

---

### 40. Product Lookup (Cashier)

**Image Label:** `Fig. 40 — ProductLookupModule.jsx: Product Information Lookup`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/ProductLookupModule.jsx`

**What to Screenshot:**
- Navigate to Product Lookup (Cashier menu)
- Search for a product by name and capture the **search results showing product details** (price, stock, category, image thumbnail)

**[SCREENSHOT 40A] Label:** `Product Lookup — Search Results with Product Details`

**Description for Graders:**
Allows cashiers to check product details (price, stock availability, description) without leaving the cashier interface — useful for answering customer questions.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/products?search={term}` | Returns matching products for the search query |

---

### 41. Cashier Dashboard

**Image Label:** `Fig. 41 — CashierDashboardModule.jsx: Cashier Personal Dashboard`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/CashierDashboardModule.jsx`

**What to Screenshot:**
- Navigate to Dashboard (Cashier menu)
- Capture the dashboard showing personal KPI cards (today's transactions, today's revenue, session status)

**[SCREENSHOT 41A] Label:** `Cashier Dashboard — Personal KPI Cards`

**Description for Graders:**
Gives cashiers a quick view of their personal performance metrics for the current shift — total transactions, revenue processed, and current session status.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/dashboard/stats` | Returns cashier-scoped metrics for current session |

---

### 42. Cashier Reports

**Image Label:** `Fig. 42 — CashierReportsModule.jsx: Cashier-Level Reports`

**Source Code File:** `IT15_POS/src/pages/cashier/modules/CashierReportsModule.jsx`

**What to Screenshot:**
- Navigate to Reports (Cashier menu)
- Capture the available reports (session summary, daily sales report)
- Click "Export PDF" and capture the export button state

**[SCREENSHOT 42A] Label:** `Cashier Reports — Session and Sales Summary Reports`

**Description for Graders:**
Cashier-level reports scoped to the logged-in cashier's sessions and transactions. Exportable as PDF for shift handover or audit.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/cashsessions` | Session data for session summary report |
| `GET /api/sales` | Sales data for cashier daily report |
| jsPDF + AutoTable | PDF generation |

---

### 43. Accounting Dashboard

**Image Label:** `Fig. 43 — AccountingDashboardModule.jsx: Accounting Overview`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/AccountingDashboardModule.jsx`

**What to Screenshot:**
- Log in as Accounting Staff
- Capture the accounting dashboard KPI cards (P&L summary, pending PO approvals, refund requests, petty cash balance)

**[SCREENSHOT 43A] Label:** `Accounting Dashboard — Financial KPI Overview`

**Description for Graders:**
Accounting staff see a financial summary dashboard with key metrics: profitability, pending approvals, and cash balances, giving a quick operational overview before diving into detailed reports.

---

### 44. Profit & Loss Statement

**Image Label:** `Fig. 44 — ProfitLossModule.jsx: Income Statement`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/ProfitLossModule.jsx`

**What to Screenshot:**
- Navigate to P&L (Accounting menu)
- Set a date range (e.g., current month) and capture the **full P&L layout**:
  - Revenue section with line items
  - Expense section with line items
  - Net Profit, Gross Margin %, and Net Margin % computed totals
- Capture the **ECharts bar chart** comparing Revenue vs. Expenses

**[SCREENSHOT 44A] Label:** `Profit & Loss — Revenue and Expense Line Items`
**[SCREENSHOT 44B] Label:** `Profit & Loss — Revenue vs. Expenses Bar Chart`

**Description for Graders:**
Formal income statement scoped to the company. Revenue items break down by product category; expense items cover supplier payments, petty cash, and operating costs. Margin percentages are computed automatically. Exportable as PDF.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/reports/profit-loss?from={date}&to={date}` | Returns revenue line items, expense line items, and computed totals |
| Apache ECharts (`EChartsBar`) | Renders revenue vs. expense visualization |
| jsPDF + AutoTable | Exports formatted income statement PDF |

---

### 45. Balance Sheet

**Image Label:** `Fig. 45 — BalanceSheetModule.jsx: Assets, Liabilities & Equity Statement`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/BalanceSheetModule.jsx`

**What to Screenshot:**
- Navigate to Balance Sheet (Accounting menu)
- Set the "As of" date
- Capture the **full balance sheet** showing:
  - Assets section (indented line items, bold header)
  - Liabilities section
  - Equity section
  - Total Assets = Total Liabilities + Equity validation line
- If totals balance, capture the "balanced" indicator; if not, capture the mismatch indicator

**[SCREENSHOT 45A] Label:** `Balance Sheet — Full Accounting Statement (Assets = Liabilities + Equity)`

**Description for Graders:**
Formal balance sheet following the accounting equation. Data is aggregated from three API sources: petty cash + sales revenue (Assets), unpaid supplier payments (Liabilities), and P&L net profit (Equity). The balance equation is visually validated.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/manager/petty-cash/balance` | Petty cash component for Assets |
| `GET /api/manager/supplier-payments` | Unpaid liabilities data |
| `GET /api/reports/profit-loss` | Net profit for Equity section |

---

### 46. Petty Cash Management

**Image Label:** `Fig. 46 — PettyCashManagementModule.jsx: Petty Cash Fund Tracking`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/PettyCashManagementModule.jsx`

**What to Screenshot:**
- Navigate to Petty Cash (Accounting menu)
- Capture the **balance card** at the top showing current fund balance vs. ceiling limit (₱5,000)
- Capture the **transaction history table** below
- Click "Add Expense" to open the expense modal and capture it with fields for description, amount, requestedBy, and receipt upload area

**[SCREENSHOT 46A] Label:** `Petty Cash — Balance Card and Transaction History`
**[SCREENSHOT 46B] Label:** `Petty Cash — Add Expense Modal (with Receipt Upload Field)`

**Description for Graders:**
Full petty cash fund lifecycle: view balance (enforced ₱5,000 ceiling), log expenses with optional Cloudinary receipt upload, replenish funds, and approve/decline pending requests. All transactions are audited.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/manager/petty-cash` | Fetches all petty cash transactions |
| `GET /api/manager/petty-cash/balance` | Returns current fund balance |
| `POST /api/manager/petty-cash` | Records an expense or replenishment |
| `POST /api/cloudinary/upload` | Uploads optional receipt image; returns CDN URL |

---

### 47. Journal Entries

**Image Label:** `Fig. 47 — JournalEntriesModule.jsx: General Ledger Manual Entries`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/JournalEntriesModule.jsx`

**What to Screenshot:**
- Navigate to Journal Entries (Accounting menu)
- Capture the **journal entries table** showing date, reference, description, debits, credits
- Click "Add Entry" to open the modal and capture it showing:
  - Date, reference number, description fields
  - Multi-row debit/credit lines (add at least 2 lines to show dynamic rows)
  - The **balance indicator** showing Debits = Credits (or not balanced yet)
  - The Save button disabled if unbalanced

**[SCREENSHOT 47A] Label:** `Journal Entries — Entry List Table`
**[SCREENSHOT 47B] Label:** `Journal Entries — Add Entry Modal (Debit/Credit Lines + Balance Indicator)`
**[SCREENSHOT 47C] Label:** `Journal Entries — Balanced Entry (Debits = Credits, Save Enabled)`

**Description for Graders:**
Manual double-entry bookkeeping for depreciation, accruals, and corrections. Enforces the fundamental accounting rule: Debits must equal Credits. Entries are stored in localStorage keyed by company ID.

**Storage:**
| Storage | Key |
|---------|-----|
| localStorage | `posera_acct_journal_{companyId}` — stores all journal entries client-side |

---

### 48. Trial Balance

**Image Label:** `Fig. 48 — TrialBalanceModule.jsx: Real-Time Trial Balance`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/TrialBalanceModule.jsx`

**What to Screenshot:**
- Navigate to Trial Balance (Accounting menu)
- Capture the trial balance table showing account names, debit totals, credit totals, and the balancing row

**[SCREENSHOT 48A] Label:** `Trial Balance — Account Debit/Credit Summary`

**Description for Graders:**
Auto-generated trial balance derived from all journal entry data. Confirms that total Debits = total Credits across the chart of accounts — a standard pre-financial-statement verification step.

---

### 49. Chart of Accounts

**Image Label:** `Fig. 49 — ChartOfAccountsModule.jsx: Standard Account Structure`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/ChartOfAccountsModule.jsx`

**What to Screenshot:**
- Navigate to Chart of Accounts (Accounting menu)
- Capture the accounts hierarchy showing: Assets, Liabilities, Equity, Revenue, Expenses sections with their sub-accounts

**[SCREENSHOT 49A] Label:** `Chart of Accounts — Account Hierarchy (Assets, Liabilities, Equity, Revenue, Expenses)`

**Description for Graders:**
Standard bookkeeping account structure organizing all financial categories. Accounts are referenced when creating journal entries.

---

### 50. Income Breakdown

**Image Label:** `Fig. 50 — IncomeBreakdownModule.jsx: Revenue Categorization`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/IncomeBreakdownModule.jsx`

**What to Screenshot:**
- Navigate to Income Breakdown (Accounting menu)
- Capture the detailed revenue breakdown by product category and by payment type
- Show any pie chart or bar chart visible

**[SCREENSHOT 50A] Label:** `Income Breakdown — Revenue by Category and Payment Type`

**Description for Graders:**
Detailed revenue analysis sliced by product category and payment method. Identifies which categories generate the most revenue and how customers are paying.

---

### 51. Tax Report

**Image Label:** `Fig. 51 — TaxReportModule.jsx: Tax Liability Calculation`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/TaxReportModule.jsx`

**What to Screenshot:**
- Navigate to Tax Report (Accounting menu)
- Capture the tax liability summary showing taxable revenue, tax rate, and computed tax amount

**[SCREENSHOT 51A] Label:** `Tax Report — Tax Liability Summary`

**Description for Graders:**
Computes estimated tax liability based on sales revenue and applicable tax rates for the selected reporting period.

---

### 52. Supplier Payments (Accounting)

**Image Label:** `Fig. 52 — SupplierPaymentsModule.jsx: Accounts Payable Tracking`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/SupplierPaymentsModule.jsx`

**What to Screenshot:**
- Navigate to Supplier Payments (Accounting menu)
- Capture the payments table showing supplier, invoice amount, paid amount, balance due, and due date
- Show an **overdue row** highlighted (if any exist) in red

**[SCREENSHOT 52A] Label:** `Supplier Payments — AP Tracking Table with Balance Due`

**Description for Graders:**
Tracks all amounts owed to suppliers. Shows payment history, outstanding balances, and highlights overdue invoices. Full accounts payable ledger.

**APIs Used:**
| API | Role |
|-----|------|
| `GET /api/manager/supplier-payments` | Returns all supplier payment records with balances |

---

### 53. AP Aging Report

**Image Label:** `Fig. 53 — ApAgingModule.jsx: Accounts Payable Aging Analysis`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/ApAgingModule.jsx`

**What to Screenshot:**
- Navigate to AP Aging (Accounting menu)
- Capture the aging table showing suppliers bucketed into: Current / 1–30 days / 31–60 days / 61–90 days / 90+ days columns

**[SCREENSHOT 53A] Label:** `AP Aging — Supplier Payment Aging Buckets (30/60/90 Days)`

**Description for Graders:**
Standard accounts payable aging report. Identifies overdue supplier obligations by aging bucket, critical for cash flow management and supplier relationship management.

---

### 54. Fixed Assets Tracking

**Image Label:** `Fig. 54 — FixedAssetsModule.jsx: Asset Register with Depreciation`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/FixedAssetsModule.jsx`

**What to Screenshot:**
- Navigate to Fixed Assets (Accounting menu)
- Capture the asset register table showing asset name, purchase date, original cost, accumulated depreciation, net book value

**[SCREENSHOT 54A] Label:** `Fixed Assets — Asset Register with Depreciation Tracking`

**Description for Graders:**
Maintains an asset register with depreciation tracking for store equipment and fixtures. Net book value (Original Cost − Accumulated Depreciation) is computed per asset.

---

### 55. Purchase Order Approval (Accounting)

**Image Label:** `Fig. 55 — PurchaseOrderApprovalModule.jsx: Accounting PO Approval`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/PurchaseOrderApprovalModule.jsx`

**What to Screenshot:**
- Navigate to PO Approval (Accounting menu)
- Capture pending POs awaiting accounting approval
- Open an approval detail modal and capture the Approve/Decline buttons

**[SCREENSHOT 55A] Label:** `PO Approval (Accounting) — Pending POs for Payment Authorization`

**Description for Graders:**
Accounting staff review purchase orders submitted by managers before authorizing payment. This gate ensures financial controls are respected before funds are committed to supplier payments.

---

### 56. Returns Approval (Accounting)

**Image Label:** `Fig. 56 — ReturnsApprovalModule.jsx: Approved Refund Issuance`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/ReturnsApprovalModule.jsx`

**What to Screenshot:**
- Navigate to Returns Approval (Accounting menu)
- Capture refunds that have been approved by a Manager and are awaiting accounting issuance
- Show the "Issue Refund" or "Mark as Issued" button

**[SCREENSHOT 56A] Label:** `Returns Approval — Manager-Approved Refunds Awaiting Issuance`

**Description for Graders:**
Final step of the refund workflow. Refunds approved by the Manager are queued here for accounting staff to issue disbursement and mark as "Refund Issued" — closing the three-step approval chain (Cashier → Manager → Accounting).

---

### 57. Bank Reconciliation

**Image Label:** `Fig. 57 — BankReconciliationModule.jsx: Bank Statement Reconciliation`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/BankReconciliationModule.jsx`

**What to Screenshot:**
- Navigate to Bank Reconciliation (Accounting menu)
- Capture the reconciliation interface showing system transactions vs. bank statement transactions

**[SCREENSHOT 57A] Label:** `Bank Reconciliation — System vs. Bank Statement Match`

**Description for Graders:**
Allows accounting to match system transaction records against bank statement entries to identify discrepancies and confirm all transactions are accounted for.

---

### 58. Daily Sales Verification (Accounting)

**Image Label:** `Fig. 58 — DailySalesVerificationModule.jsx: Daily Sales Reconciliation`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/DailySalesVerificationModule.jsx`

**What to Screenshot:**
- Navigate to Daily Sales Verification (Accounting menu)
- Capture the daily reconciliation view matching cashier session totals against recorded sales

**[SCREENSHOT 58A] Label:** `Daily Sales Verification — Cash Session vs. Sales Reconciliation`

**Description for Graders:**
Reconciles each cashier's cash session totals against the corresponding recorded sales for that session — identifying any discrepancies requiring investigation.

---

### 59. Expense Reports (Accounting)

**Image Label:** `Fig. 59 — ExpenseReportsModule.jsx: Expense Summary Reports`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/ExpenseReportsModule.jsx`

**What to Screenshot:**
- Navigate to Expense Reports (Accounting menu)
- Capture the expense breakdown by category over a selected date range

**[SCREENSHOT 59A] Label:** `Expense Reports — Expense Category Breakdown`

**Description for Graders:**
Summarizes all business expenses by category, supporting budget monitoring and financial reporting.

---

### 60. Cash In/Out Audit

**Image Label:** `Fig. 60 — CashInOutAuditModule.jsx: Cash Movement Audit Trail`

**Source Code File:** `IT15_POS/src/pages/accounting/modules/CashInOutAuditModule.jsx`

**What to Screenshot:**
- Navigate to Cash In/Out Audit (Accounting menu)
- Capture the cash movement log showing all deposits, withdrawals, and replenishments with timestamps

**[SCREENSHOT 60A] Label:** `Cash In/Out Audit — All Cash Movement Log`

**Description for Graders:**
Complete audit trail for all cash movements across all cashier sessions and petty cash activities. Provides full cash accountability across the store.

---

---

## PART B — BACKEND PROTOTYPE SCREENSHOTS (SOURCE CODE)

> For backend screenshots: open each source code file in VS Code, set zoom to a readable level (Ctrl+= to zoom in, Ctrl+- to zoom out), and screenshot the relevant code section. Always include the filename visible in the VS Code tab.

---

### 61. AuthController — Login & Register

**Image Label:** `Fig. 61 — AuthController.cs: Login and Registration Endpoint Logic`

**Source Code File:** `IT15_Backend/IT15_Backend/Controllers/AuthController.cs`

**What to Screenshot:**
- Open `AuthController.cs` in VS Code
- Navigate to the `Login` action method
- Capture the code section showing:
  - Email lookup (case-insensitive)
  - `IsActive` flag check
  - BCrypt password verification: `BCrypt.Net.BCrypt.Verify(password, user.PasswordHash)`
  - `MustChangePassword` check logic
- Navigate to the `Register` action method and capture:
  - Database transaction begin (`BeginTransactionAsync`)
  - Company record creation
  - BCrypt password hashing: `BCrypt.Net.BCrypt.HashPassword(...)`
  - Subscription plan assignment
  - Rollback on failure

**[SCREENSHOT 61A] Label:** `AuthController.cs — Login: BCrypt Verification + IsActive Check`
**[SCREENSHOT 61B] Label:** `AuthController.cs — Register: DB Transaction + BCrypt Hash + Rollback`

**APIs / Security Mechanisms:**
| Mechanism | Description |
|-----------|-------------|
| `BCrypt.Net.BCrypt.Verify()` | Secure password verification against stored hash — prevents plaintext password storage |
| `BCrypt.Net.BCrypt.HashPassword()` | Hashes new passwords with work factor (cost) for secure storage |
| `[AllowAnonymous]` attribute | Marks login/register endpoints as publicly accessible |
| DB Transaction (`BeginTransactionAsync`) | Atomically creates Company + User + Subscription — rolls back entirely on any failure |

---

### 62. AuthController — JWT Generation

**Image Label:** `Fig. 62 — AuthController.cs: JWT Token Creation`

**Source Code File:** `IT15_Backend/IT15_Backend/Controllers/AuthController.cs`

**What to Screenshot:**
- In `AuthController.cs`, find the JWT generation code (typically after successful login)
- Capture the code showing:
  - `SecurityTokenDescriptor` or `JwtSecurityToken` construction
  - Claims: UserId, Email, Role, CompanyId
  - Signing credentials using `HmacSha256` algorithm
  - Token expiry setting
  - `JwtSecurityTokenHandler.WriteToken(token)` call

**[SCREENSHOT 62A] Label:** `AuthController.cs — JWT Token Generation (HMAC-SHA256, Claims, Expiry)`

**APIs / Security Mechanisms:**
| Mechanism | Description |
|-----------|-------------|
| `JwtSecurityToken` / `JwtSecurityTokenHandler` | Constructs signed JWT containing user identity claims |
| HMAC-SHA256 (`HmacSha256`) | Token signing algorithm — prevents token forgery |
| `ClaimTypes.Role` | Encodes user role in token for authorization checks |
| Token Expiry | Time-bounded tokens reduce exposure if a token is compromised |

---

### 63. ProductsController

**Image Label:** `Fig. 63 — ProductsController.cs: Product CRUD Endpoints`

**Source Code File:** `IT15_Backend/IT15_Backend/Controllers/ProductsController.cs`

**What to Screenshot:**
- Open `ProductsController.cs`
- Capture the `[Authorize]` attribute and the `[HttpGet]` endpoint showing company-scoped query (`WHERE CompanyId = ...`)
- Capture the `[HttpPost]` or `[HttpPut]` endpoint showing model binding and DB save
- Capture any inventory deduction logic if visible (or note it's in `SalesController`)

**[SCREENSHOT 63A] Label:** `ProductsController.cs — GET Products (Company-Scoped Query)`
**[SCREENSHOT 63B] Label:** `ProductsController.cs — POST/PUT Product (Model Binding + DB Save)`

**APIs / Security Mechanisms:**
| Mechanism | Description |
|-----------|-------------|
| `[Authorize]` attribute | Requires valid JWT — unauthenticated requests return 401 |
| `X-Company-Id` header extraction | Ensures products are only returned for the authenticated user's company |
| `AppDbContext` (Entity Framework) | ORM for type-safe database queries — prevents raw SQL injection |

---

### 64. SalesController

**Image Label:** `Fig. 64 — SalesController.cs: Sale Creation + Stock Deduction`

**Source Code File:** `IT15_Backend/IT15_Backend/Controllers/SalesController.cs`

**What to Screenshot:**
- Open `SalesController.cs`
- Capture the `POST` endpoint showing:
  - Creating the `Sale` record
  - Looping through line items to create `SaleItems`
  - Stock deduction: `product.Stock -= item.Quantity`
  - DB transaction save/commit

**[SCREENSHOT 64A] Label:** `SalesController.cs — POST Sale: Stock Deduction + DB Transaction`

**APIs / Security Mechanisms:**
| Mechanism | Description |
|-----------|-------------|
| DB Transaction | Sale record + all line items + stock deductions committed atomically |
| `[Authorize(Roles = "cashier")]` | Restricts sale creation to cashier role only |
| Stock deduction per line item | Prevents inventory count drift from partial saves |

---

### 65. PurchaseOrdersController

**Image Label:** `Fig. 65 — PurchaseOrdersController.cs: PO Lifecycle Endpoints`

**Source Code File:** `IT15_Backend/IT15_Backend/Controllers/PurchaseOrdersController.cs`

**What to Screenshot:**
- Open `PurchaseOrdersController.cs`
- Capture the `Receive` endpoint (PUT `/{id}/receive`) showing:
  - Status change to `Received`
  - Loop incrementing `product.Stock += item.Quantity` for each PO line item
  - Audit log entry creation

**[SCREENSHOT 65A] Label:** `PurchaseOrdersController.cs — Receive PO: Stock Increment + Audit Log`

**APIs / Security Mechanisms:**
| Mechanism | Description |
|-----------|-------------|
| `[Authorize(Roles = "manager")]` | Only managers can receive/cancel POs |
| Stock increment per PO line | Atomic stock update on goods receipt |
| Audit log entry | Every PO lifecycle change is traceable |

---

### 66. ManagerController — Waste Risk & Sales Trend

**Image Label:** `Fig. 66 — ManagerController.cs: Waste Risk and Sales Trend Endpoints`

**Source Code File:** `IT15_Backend/IT15_Backend/Controllers/ManagerController.cs`

**What to Screenshot:**
- Open `ManagerController.cs`
- Capture the **Waste Risk** endpoint (`GET /api/manager/waste-risk`) showing:
  - Query filtering products where `ExpiryDate <= DateTime.Now.AddDays(90)`
  - Estimated loss calculation embedded in query or mapping
- Capture the **Sales Trend** endpoint (`GET /api/manager/sales-trend`) showing:
  - Period-based date range calculation
  - Grouping/aggregation of sales by time period

**[SCREENSHOT 66A] Label:** `ManagerController.cs — Waste Risk: 90-Day Expiry Filter + Loss Calculation`
**[SCREENSHOT 66B] Label:** `ManagerController.cs — Sales Trend: Period Aggregation Query`

**Algorithm — Waste Risk Loss Calculation:**
```
Estimated Loss = product.Stock × product.CostPrice
(Per product where ExpiryDate ≤ DateTime.Now.AddDays(90))
```

---

### 67. ReportsController — Profit & Loss

**Image Label:** `Fig. 67 — ReportsController.cs: Profit & Loss Report Endpoint`

**Source Code File:** `IT15_Backend/IT15_Backend/Controllers/ReportsController.cs`

**What to Screenshot:**
- Open `ReportsController.cs`
- Capture the P&L endpoint (`GET /api/reports/profit-loss`) showing:
  - Revenue aggregation by category (joining `Sales` → `SaleItems` → `Products` → `Categories`)
  - Expense aggregation (supplier payments, petty cash)
  - Net Profit = Total Revenue − Total Expenses computation
  - Gross Margin and Net Margin % computation

**[SCREENSHOT 67A] Label:** `ReportsController.cs — P&L: Revenue/Expense Aggregation + Margin Computation`

---

### 68. PayMongoController

**Image Label:** `Fig. 68 — PayMongoController.cs: Payment Intent + Webhook Handler`

**Source Code File:** `IT15_Backend/IT15_Backend/Controllers/PayMongoController.cs`

**What to Screenshot:**
- Open `PayMongoController.cs`
- Capture the **POS checkout** endpoint showing:
  - PayMongo API call to create a Payment Intent
  - Payment Method creation and attachment
  - Return of redirect URL
- Capture the **Webhook handler** endpoint showing:
  - `payment.paid` event type check
  - Subscription activation logic after confirmed payment

**[SCREENSHOT 68A] Label:** `PayMongoController.cs — POS Checkout: Payment Intent Creation`
**[SCREENSHOT 68B] Label:** `PayMongoController.cs — Webhook: payment.paid → Subscription Activation`

**APIs Used:**
| API | Role |
|-----|------|
| PayMongo REST API (external) | Creates Payment Intents and validates payments for GCash transactions |
| `POST /api/paymongo/webhook` | Receives PayMongo server-sent events — verifies `payment.paid` to activate subscription |

---

### 69. SubscriptionsController + Middleware

**Image Label:** `Fig. 69 — SubscriptionModuleAuthorizationMiddleware.cs: Feature Gating`

**Source Code File:** `IT15_Backend/IT15_Backend/Middleware/SubscriptionModuleAuthorizationMiddleware.cs` (or similar path)

**What to Screenshot:**
- Find and open the `SubscriptionModuleAuthorizationMiddleware`
- Capture the code showing:
  - API path-to-module mapping dictionary (e.g., `/api/products` → `inventory`)
  - Subscription plan module list lookup
  - 403 Forbidden response for unsubscribed modules

**[SCREENSHOT 69A] Label:** `SubscriptionModuleAuthorizationMiddleware.cs — Path-to-Module Gating Logic`

**Security/Architecture Mechanism:**
| Mechanism | Description |
|-----------|-------------|
| Middleware pipeline ordering | Runs after JWT authentication — only authenticated requests reach this check |
| Module key mapping | Maps API routes to plan-included modules (`user_mgmt`, `inventory`, `sales`, etc.) |
| HTTP 403 Forbidden | Returns structured error when a required module isn't in the active subscription plan |

---

### 70. AppDbContext — Database Models

**Image Label:** `Fig. 70 — AppDbContext.cs: Entity Framework DB Context (24 Tables)`

**Source Code File:** `IT15_Backend/IT15_Backend/Data/AppDbContext.cs`

**What to Screenshot:**
- Open `AppDbContext.cs`
- Capture the `DbSet<>` declarations showing all 24 entity tables (Users, Companies, Products, Sales, SaleItems, etc.)
- Capture one model class from `Models/` folder (e.g., `Product.cs`) showing entity properties and data annotations

**[SCREENSHOT 70A] Label:** `AppDbContext.cs — DbSet Declarations (24-Table Schema)`
**[SCREENSHOT 70B] Label:** `Models/Product.cs — Entity Model with Data Annotations`

---

### 71. analyticsEngine.js — Dynamic Pricing Algorithm

**Image Label:** `Fig. 71 — analyticsEngine.js: Dynamic Pricing and Risk Scoring Algorithm`

**Source Code File:** `IT15_POS/src/services/analyticsEngine.js`

**What to Screenshot:**
- Open `analyticsEngine.js` in VS Code
- Capture the **price recommendation function** showing:
  - Demand velocity calculation (sales rate per time unit)
  - Competitor price comparison from `marketPriceService`
  - Margin target comparison
  - Score computation combining all three factors
  - Direction flag (↑ increase / ↓ decrease) assignment
- Capture the **inventory risk score function** showing:
  - Stock level factor (stock vs. reorder level ratio)
  - Expiry proximity factor (days until expiry)
  - Sales velocity factor
  - Composite risk score formula

**[SCREENSHOT 71A] Label:** `analyticsEngine.js — Price Recommendation: Demand + Competitor + Margin Score`
**[SCREENSHOT 71B] Label:** `analyticsEngine.js — Inventory Risk Score: Stock + Expiry + Velocity`

**Algorithm Details:**
| Algorithm Component | Description |
|--------------------|-------------|
| Demand Velocity | Sales units per day over recent period — high demand triggers price increase suggestion |
| Competitor Gap | `(market price − current price) / current price` — large positive gap = room to increase |
| Margin Score | `(current price − cost) / current price` — low margin triggers cost coverage alert |
| Risk Score | Composite: `stockRatio × expiryFactor × velocityFactor` — higher = more risky |

---

### 72. validationService.js — Input Sanitization

**Image Label:** `Fig. 72 — validationService.js: Client-Side XSS Prevention Functions`

**Source Code File:** `IT15_POS/src/services/validationService.js`

**What to Screenshot:**
- Open `validationService.js` in VS Code
- Capture the **`sanitizeHTML` function** showing the dangerous tag and attribute stripping regex patterns
- Capture the **`sanitizeText` function** showing HTML tag removal and entity encoding
- Capture the **`detectSQLInjection` function** showing the SQL keyword blocklist pattern matching
- Capture the **`validatePassword` function** showing the 12-char minimum, character requirement regex, and common password blocklist

**[SCREENSHOT 72A] Label:** `validationService.js — sanitizeHTML: Tag Stripping + Event Handler Removal`
**[SCREENSHOT 72B] Label:** `validationService.js — sanitizeText: Plain Text Sanitization`
**[SCREENSHOT 72C] Label:** `validationService.js — detectSQLInjection: SQL Keyword Pattern Matching`
**[SCREENSHOT 72D] Label:** `validationService.js — validatePassword: 12-Char + Complexity Requirements`

**Security Functions:**
| Function | OWASP Protection |
|----------|-----------------|
| `sanitizeHTML()` | A03: Injection (XSS) — strips `<script>`, `on*` handlers, `javascript:` protocols |
| `sanitizeText()` | A03: Injection (XSS) — removes all HTML from plain text inputs |
| `sanitizeURL()` | A03: Injection — blocks `javascript:`, `vbscript:`, `data:` URL schemes |
| `detectSQLInjection()` | A03: Injection (SQLi) — client-side detection of SQL keywords in inputs |
| `validatePassword()` | A07: Authentication Failure — enforces strong password policy |

---

### 73. Program.cs — Middleware Pipeline

**Image Label:** `Fig. 73 — Program.cs: ASP.NET Core Middleware Pipeline Configuration`

**Source Code File:** `IT15_Backend/IT15_Backend/Program.cs`

**What to Screenshot:**
- Open `Program.cs` in VS Code
- Capture the **services registration** section showing:
  - JWT Bearer authentication configuration (`AddAuthentication().AddJwtBearer(...)`)
  - CORS policy configuration
  - Entity Framework / DB context registration
- Capture the **middleware pipeline** section showing the ordered `app.Use...` calls:
  - `GlobalExceptionMiddleware`
  - `SecurityHeadersMiddleware`
  - `LoginRateLimitMiddleware`
  - `app.UseCors()`
  - `app.UseAuthentication()`
  - `app.UseAuthorization()`
  - `SubscriptionModuleAuthorizationMiddleware`

**[SCREENSHOT 73A] Label:** `Program.cs — Services Registration (JWT Auth + CORS + EF Core)`
**[SCREENSHOT 73B] Label:** `Program.cs — Middleware Pipeline Order (Security Headers → Auth → Subscription Gating)`

**Security Architecture:**
| Middleware | OWASP Layer Protected |
|-----------|----------------------|
| `GlobalExceptionMiddleware` | A09: Security Logging — catches unhandled exceptions; prevents stack trace leakage |
| `SecurityHeadersMiddleware` | A05: Security Misconfiguration — injects `X-Content-Type-Options`, `X-Frame-Options`, CSP headers |
| `LoginRateLimitMiddleware` | A07: Auth Failures — limits login attempts per IP to prevent brute-force attacks |
| JWT Authentication | A01: Broken Access Control — validates token on every request |
| `SubscriptionModuleAuthorizationMiddleware` | A01: Broken Access Control — gates modules by subscription plan |

---

## QUICK REFERENCE — Screenshot Checklist

Use this checklist to track your progress:

### Frontend Screens
- [ ] 1A Login — Default | 1B Password Toggle
- [ ] 2A Registration Step 1 — Account Info
- [ ] 3A Registration Step 2 — PSGC Dropdowns
- [ ] 4A Registration Step 3 — Plan Cards | 4B Logo Upload
- [ ] 5A Registration Step 4 — Consent Checkboxes
- [ ] 6A Admin Dashboard — KPI + Charts | 6B Monthly View
- [ ] 7A Store Management — Two-Panel | 7B Subscription History Modal
- [ ] 8A User Management — Table | 8B Add User Modal
- [ ] 9A Subscription Plans — List | 9B Edit Plan Modal
- [ ] 10A Global Audit Logs
- [ ] 11A Admin Reports
- [ ] 12A Owner Dashboard — Charts | 12B Monthly View
- [ ] 13A Employee Management — Managers Tab | 13B Add Employee Modal
- [ ] 14A Permission Requests — Table | 14B Detail Modal
- [ ] 15A Categories Table | 15B Add Category Modal
- [ ] 16A Brands Table | 16B Add Brand Modal
- [ ] 17A Supplier Management | 17B Add Supplier Modal
- [ ] 18A Subscription Billing — Plan Cards | 18B Plan Selected
- [ ] 19A Owner Reports
- [ ] 20A Manager Dashboard
- [ ] 21A Product List Table | 21B Add Product Modal | 21C Image Upload Preview
- [ ] 22A Stock Overview | 22B Stock Adjustment
- [ ] 23A PO List + Filter | 23B Filtered to Pending
- [ ] 24A Create PO Modal | 24B Quick Restock
- [ ] 25A Supplier List (Manager) | 25B New Supplier Request
- [ ] 26A Sales Trend Daily | 26B Weekly | 26C Best-Sellers
- [ ] 27A Dynamic Pricing Suggestions | 27B Submit Request | 27C Requests Table
- [ ] 28A Waste Risk — Stat Cards | 28B At-Risk Table
- [ ] 29A Expiry Monitoring — Color-Coded Table
- [ ] 30A Transaction Oversight | 30B Detail Modal
- [ ] 31A Refund (Manager) — Table | 31B Approve/Reject Modal
- [ ] 32A Cashier Sessions Overview
- [ ] 33A POS Terminal — Grid + Cart | 33B Product Search
- [ ] 34A POS — Cash Payment Modal
- [ ] 35A POS — GCash Payment Modal
- [ ] 36A Cash Session — Open Modal
- [ ] 37A Cash Session — Close + Variance | 37B Session History
- [ ] 38A Transaction History | 38B Detail Modal
- [ ] 39A Refund Requests (Cashier) | 39B New Request Form | 39C Detail Modal
- [ ] 40A Product Lookup
- [ ] 41A Cashier Dashboard
- [ ] 42A Cashier Reports
- [ ] 43A Accounting Dashboard
- [ ] 44A P&L Statement | 44B P&L Chart
- [ ] 45A Balance Sheet
- [ ] 46A Petty Cash — Balance + Transactions | 46B Add Expense Modal
- [ ] 47A Journal Entries List | 47B Add Entry Modal | 47C Balanced Entry
- [ ] 48A Trial Balance
- [ ] 49A Chart of Accounts
- [ ] 50A Income Breakdown
- [ ] 51A Tax Report
- [ ] 52A Supplier Payments
- [ ] 53A AP Aging
- [ ] 54A Fixed Assets
- [ ] 55A PO Approval (Accounting)
- [ ] 56A Returns Approval
- [ ] 57A Bank Reconciliation
- [ ] 58A Daily Sales Verification
- [ ] 59A Expense Reports
- [ ] 60A Cash In/Out Audit

### Backend Source Code
- [ ] 61A Auth — BCrypt Verify | 61B Auth — DB Transaction + Hash
- [ ] 62A JWT Token Generation
- [ ] 63A Products GET | 63B Products POST/PUT
- [ ] 64A Sales — Stock Deduction
- [ ] 65A PO — Receive + Stock Increment
- [ ] 66A ManagerController — Waste Risk | 66B Sales Trend
- [ ] 67A ReportsController — P&L
- [ ] 68A PayMongo — Checkout | 68B PayMongo — Webhook
- [ ] 69A Subscription Middleware
- [ ] 70A AppDbContext DbSets | 70B Product Model
- [ ] 71A analyticsEngine — Pricing | 71B analyticsEngine — Risk Score
- [ ] 72A sanitizeHTML | 72B sanitizeText | 72C detectSQLInjection | 72D validatePassword
- [ ] 73A Program.cs — Services | 73B Program.cs — Pipeline

---

*Total Screenshots Required: ~100 images*
*Document generated for POSÉRA — IT15 Final Project*
