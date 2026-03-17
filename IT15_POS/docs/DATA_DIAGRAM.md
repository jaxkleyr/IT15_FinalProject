# POS System — Data Diagram (Revised)

This document aligns the database schema with the application’s features (all 5 user roles) and corrects or extends the original diagram. **Additions** and **deletions** are summarized at the end.

---

## 1. Companies Table

| Field Name     | Datatype  | Length | Description                                |
|----------------|-----------|--------|--------------------------------------------|
| company_id - PK | INT - AI | 9      | Unique company ID                          |
| company_name  | VARCHAR   | 50     | Official name of the company               |
| address       | VARCHAR   | 100    | Company address                            |
| contact_email | VARCHAR   | 80     | Email for company contact                  |
| contact_number| VARCHAR   | 11     | Company contact number                     |
| logo_url      | VARCHAR   | 255    | URL/path of company logo                    |
| status        | VARCHAR   | 20     | Company status: trial, active, suspended   |
| created_at    | DATETIME  | -      | Date company was added to system           |

---

## 2. Users Table

| Field Name     | Datatype  | Length | Description                                                                 |
|----------------|-----------|--------|-----------------------------------------------------------------------------|
| user_id - PK  | INT - AI  | 9      | Unique user ID                                                             |
| company_id - FK | INT     | 9      | Linked company (nullable for SUPER ADMIN)                                  |
| full_name     | VARCHAR   | 50     | User’s full name                                                            |
| email         | VARCHAR   | 80     | User’s email, unique                                                        |
| contact_number| VARCHAR   | 11     | User contact number                                                        |
| password_hash | VARCHAR   | 60     | Encrypted password                                                         |
| role          | VARCHAR   | 20     | Role: SUPER ADMIN, OWNER, MANAGER, CASHIER, ACCOUNTING                      |
| is_active     | BIT       | 1      | User active status                                                         |
| created_at    | DATETIME  | -      | Account creation timestamp                                                 |

---

## 3. Company_Settings Table

| Field Name     | Datatype  | Length  | Description                        |
|----------------|-----------|---------|------------------------------------|
| company_id - PK/FK | INT   | 9       | Linked company ID                  |
| tax_rate       | DECIMAL   | (5,2)   | Default tax rate for transactions |
| receipt_footer | VARCHAR   | 500     | Footer text for receipts           |
| currency       | VARCHAR   | 10      | Default currency code (PHP, USD)   |
| timezone       | VARCHAR   | 40      | Company timezone                   |
| updated_at     | DATETIME  | -       | Last update timestamp              |

---

## 4. Subscription_Plans Table

| Field Name       | Datatype  | Length | Description                              |
|------------------|-----------|--------|------------------------------------------|
| plan_id - PK     | INT - AI  | 9      | Unique subscription plan ID              |
| plan_name        | VARCHAR   | 30     | Plan name                                |
| price            | DECIMAL   | (7,2)  | Cost of plan                             |
| duration_days    | INT       | 11     | Duration of plan in days                 |
| enabled_modules  | VARCHAR   | 255    | Comma-separated list of modules enabled  |
| is_active        | BIT       | 1      | Plan is active (1) or not (0)            |

---

## 5. Subscriptions Table

| Field Name       | Datatype  | Length | Description                          |
|------------------|-----------|--------|--------------------------------------|
| subscription_id - PK | INT - AI | 9   | Unique subscription ID               |
| company_id - FK  | INT       | 9      | Linked company ID                    |
| plan_id - FK     | INT       | 9      | Linked plan ID                       |
| start_date       | DATE      | -      | Subscription start date              |
| end_date         | DATE      | -      | Subscription end date                 |
| payment_method   | VARCHAR   | 20     | Payment method used                  |
| status           | VARCHAR   | 20     | Status: trial, active, expired       |

---

## 6. Categories Table

| Field Name     | Datatype  | Length | Description                          |
|----------------|-----------|--------|--------------------------------------|
| category_id - PK | INT - AI | 9    | Unique category ID                   |
| company_id - FK | INT      | 9      | Company this category belongs to     |
| category_name  | VARCHAR   | 40     | Name of category                     |
| created_at     | DATETIME  | -      | Timestamp when category was created (UTC, nullable) |
| status         | VARCHAR   | 20     | Category status: active, inactive    |

---

## 7. Brands Table

| Field Name   | Datatype  | Length | Description                          |
|--------------|-----------|--------|--------------------------------------|
| brand_id - PK | INT - AI | 9     | Unique brand ID                      |
| company_id - FK | INT    | 9      | Company this brand belongs to       |
| brand_name   | VARCHAR   | 40     | Name of brand                        |
| created_at   | DATETIME  | -      | Timestamp when brand was created (UTC, nullable) |
| status       | VARCHAR   | 20     | Brand status: active, inactive      |

---

## 8. Products Table

| Field Name     | Datatype  | Length | Description                                    |
|----------------|-----------|--------|------------------------------------------------|
| product_id - PK | INT - AI | 9     | Unique product ID                              |
| company_id - FK | INT      | 9      | Company owning the product                     |
| category_id - FK | INT     | 9      | Linked category ID                             |
| brand_id - FK  | INT       | 9      | Linked brand ID                                |
| product_name   | VARCHAR   | 50     | Name of product                                |
| cost_price     | DECIMAL   | (7,2)  | Product cost price                             |
| selling_price  | DECIMAL   | (7,2)  | Product selling price                          |
| expiry_date    | DATE      | -      | Product expiration date (nullable)             |
| current_stock  | INT       | 11     | Current quantity on hand                       |
| min_level      | INT       | 11     | Minimum stock level (for Low/Critical alerts)  |
| status         | VARCHAR   | 20     | Product status: active, inactive               |

---

## 9. Inventory_Movements Table

| Field Name           | Datatype  | Length | Description                              |
|----------------------|-----------|--------|------------------------------------------|
| inventory_movement_id - PK | INT - AI | 9 | Unique movement record ID                |
| product_id - FK       | INT       | 9      | Product linked to movement               |
| quantity_change      | INT       | 11     | Number of items added (positive) or removed (negative) |
| movement_type        | VARCHAR   | 20     | STOCK_IN, STOCK_OUT, ADJUSTMENT           |
| reference_type       | VARCHAR   | 30     | SALE, PURCHASE_ORDER, ADJUSTMENT, etc.   |
| reference_id        | VARCHAR   | 50     | ID of reference (e.g. sale_id, PO id)    |
| created_by - FK      | INT       | 9      | User who created record                  |
| created_at           | DATETIME  | -      | Timestamp of movement                    |

---

## 10. Suppliers Table

| Field Name     | Datatype  | Length | Description                          |
|----------------|-----------|--------|--------------------------------------|
| supplier_id - PK | INT - AI | 9     | Unique supplier ID                   |
| company_id - FK | INT      | 9      | Company linked to supplier           |
| supplier_name  | VARCHAR   | 60     | Supplier name                         |
| contact_info   | VARCHAR   | 80     | Supplier contact (email/phone)       |
| address        | VARCHAR   | 100    | Supplier address                      |
| status         | VARCHAR   | 20     | active, inactive                      |

---

## 11. Purchase_Orders Table

| Field Name         | Datatype  | Length | Description                          |
|--------------------|-----------|--------|--------------------------------------|
| purchase_order_id - PK | INT - AI | 9  | Unique purchase order ID             |
| supplier_id - FK   | INT       | 9      | Supplier linked to order             |
| company_id - FK    | INT       | 9      | Company placing order                |
| created_by - FK    | INT       | 9      | User who created the PO              |
| total_amount       | DECIMAL   | (10,2) | Total order amount                   |
| status             | VARCHAR   | 20     | pending, approved, received, cancelled |
| received_at        | DATETIME  | -      | Date/time when order was fully received (nullable) |
| created_at         | DATETIME  | -      | Date order was created               |

---

## 12. Purchase_Order_Items Table **(NEW)**

| Field Name         | Datatype  | Length | Description                |
|--------------------|-----------|--------|----------------------------|
| po_item_id - PK    | INT - AI  | 9      | Unique line item ID        |
| purchase_order_id - FK | INT   | 9      | Linked purchase order      |
| product_id - FK    | INT       | 9      | Linked product             |
| quantity           | INT       | 11     | Quantity ordered           |
| unit_cost          | DECIMAL   | (10,2) | Cost per unit              |
| line_total         | DECIMAL   | (10,2) | quantity × unit_cost        |

---

## 13. Sales Table

| Field Name     | Datatype  | Length | Description                    |
|----------------|-----------|--------|--------------------------------|
| sale_id - PK   | INT - AI  | 9      | Unique sale ID                 |
| company_id - FK | INT      | 9      | Company linked to sale         |
| cashier_id - FK | INT      | 9      | User who processed sale        |
| total_amount   | DECIMAL   | (10,2) | Total sale amount              |
| payment_method | VARCHAR   | 20     | CASH, CARD, etc.               |
| sale_date      | DATETIME  | -      | Date/time of sale              |
| status         | VARCHAR   | 20     | completed, refunded, voided    |

---

## 14. Sale_Items Table

| Field Name     | Datatype  | Length | Description              |
|----------------|-----------|--------|--------------------------|
| sale_item_id - PK | INT - AI | 9   | Unique sale item ID      |
| sale_id - FK   | INT       | 9      | Linked sale ID           |
| product_id - FK | INT      | 9      | Linked product ID        |
| quantity       | INT       | 9      | Quantity sold            |
| price          | DECIMAL   | (10,2) | Selling price per unit   |

---

## 15. Refunds Table

| Field Name     | Datatype  | Length | Description                          |
|----------------|-----------|--------|--------------------------------------|
| refund_id - PK | INT - AI  | 9      | Unique refund ID                     |
| sale_id - FK   | INT       | 9      | Sale linked to refund                 |
| amount         | DECIMAL   | (10,2) | Refund amount                        |
| reason         | VARCHAR   | 150    | Reason for refund                    |
| status         | VARCHAR   | 20     | pending, approved, rejected          |
| approved_by - FK | INT     | 9      | User who approved (nullable)         |
| created_at     | DATETIME  | -      | Timestamp of refund request          |

---

## 16. Cash_Sessions Table

| Field Name        | Datatype  | Length | Description                                    |
|-------------------|-----------|--------|------------------------------------------------|
| cash_session_id - PK | INT - AI | 9   | Unique session ID                              |
| user_id - FK      | INT       | 9      | Cashier user ID                                |
| opening_cash      | DECIMAL   | (10,2) | Cash at session start                          |
| closing_cash      | DECIMAL   | (10,2) | Cash at session end (nullable when open)       |
| expected_closing  | DECIMAL   | (10,2) | Expected cash (opening + sales - refunds)      |
| variance          | DECIMAL   | (10,2) | Difference between expected and actual         |
| opened_at         | DATETIME  | -      | Session start timestamp                        |
| closed_at         | DATETIME  | -      | Session end timestamp (nullable when open)    |
| status            | VARCHAR   | 20     | open, closed                                   |

---

## 17. Expenses Table **(NEW)**

| Field Name       | Datatype  | Length | Description                              |
|------------------|-----------|--------|------------------------------------------|
| expense_id - PK  | INT - AI  | 9      | Unique expense ID                        |
| company_id - FK  | INT       | 9      | Company linked to expense                |
| expense_date     | DATE      | -      | Date of expense                          |
| category         | VARCHAR   | 40     | Category (Utilities, Supplies, Rent, etc.) |
| description      | VARCHAR   | 255    | Brief description                        |
| amount           | DECIMAL   | (10,2) | Expense amount                           |
| payment_method   | VARCHAR   | 20     | Cash, Bank Transfer, Petty Cash, Check   |
| receipt_attached | BIT       | 1      | 1 = Yes, 0 = No                          |
| status           | VARCHAR   | 20     | Paid, Unpaid                             |
| created_by - FK | INT       | 9      | User who recorded expense                |
| created_at       | DATETIME  | -      | Timestamp of record                      |

---

## 18. Petty_Cash_Transactions Table **(NEW)**

| Field Name     | Datatype  | Length | Description                              |
|----------------|-----------|--------|------------------------------------------|
| petty_cash_id - PK | INT - AI | 9   | Unique transaction ID                    |
| company_id - FK | INT      | 9      | Company linked                           |
| transaction_date | DATE    | -      | Date of transaction                      |
| description    | VARCHAR   | 255    | Description of expense or replenishment  |
| amount         | DECIMAL   | (10,2) | Amount (positive = replenish, expense stored as positive) |
| type           | VARCHAR   | 20     | Expense, Replenished                     |
| requested_by - FK | INT    | 9      | User who requested (for expense)         |
| status         | VARCHAR   | 20     | Pending, Approved                        |
| approved_by - FK | INT     | 9      | User who approved (nullable)             |
| created_at     | DATETIME  | -      | Timestamp                                |

---

## 19. Petty_Cash_Fund Table **(NEW, optional)**

| Field Name     | Datatype  | Length | Description                    |
|----------------|-----------|--------|--------------------------------|
| company_id - PK/FK | INT   | 9      | One row per company            |
| current_balance   | DECIMAL   | (10,2) | Current petty cash on hand     |
| fund_ceiling      | DECIMAL   | (10,2) | Maximum fund level             |
| updated_at        | DATETIME  | -      | Last balance update            |

---

## 20. Supplier_Payments Table **(NEW)**

| Field Name         | Datatype  | Length | Description                          |
|--------------------|-----------|--------|--------------------------------------|
| supplier_payment_id - PK | INT - AI | 9 | Unique payment record ID             |
| company_id - FK    | INT       | 9      | Company                              |
| supplier_id - FK   | INT       | 9      | Supplier                             |
| purchase_order_id - FK | INT   | 9      | PO this payment is for              |
| amount             | DECIMAL   | (10,2) | Payment amount                       |
| payment_method     | VARCHAR   | 20     | Bank Transfer, Check, etc.          |
| due_date           | DATE      | -      | Payment due date                     |
| payment_date       | DATE      | -      | Date paid (nullable if unpaid)       |
| status             | VARCHAR   | 20     | Paid, Unpaid, Overdue                |
| created_at         | DATETIME  | -      | Record creation                      |

---

## 21. Supplier_Requests Table **(NEW)**

| Field Name     | Datatype  | Length | Description                              |
|----------------|-----------|--------|------------------------------------------|
| request_id - PK | INT - AI | 9     | Unique request ID                        |
| company_id - FK | INT      | 9      | Company                                  |
| requested_by - FK | INT    | 9      | User (e.g. Manager) who requested        |
| supplier_name  | VARCHAR   | 60     | Proposed supplier name                   |
| contact_info   | VARCHAR   | 80     | Contact details                          |
| address        | VARCHAR   | 100    | Address                                  |
| reason         | VARCHAR   | 255    | Justification for adding supplier        |
| status         | VARCHAR   | 20     | Pending, Approved, Rejected              |
| reviewed_by - FK | INT    | 9      | User who reviewed (nullable)             |
| reviewed_at    | DATETIME  | -      | When reviewed (nullable)                 |
| notes          | VARCHAR   | 255    | Reviewer notes                           |
| created_at     | DATETIME  | -      | When request was submitted               |

---

## 22. Accounting_Transactions Table

| Field Name     | Datatype  | Length | Description                          |
|----------------|-----------|--------|--------------------------------------|
| transaction_id - PK | INT - AI | 9 | Unique transaction ID                |
| company_id - FK | INT      | 9      | Linked company ID                    |
| reference_type | VARCHAR   | 20     | SALE, REFUND, EXPENSE, PETTY_CASH    |
| reference_id   | INT       | 9      | ID of referenced transaction        |
| amount         | DECIMAL   | (10,2) | Transaction amount (signed or type)  |
| transaction_type | VARCHAR | 20   | INCOME, EXPENSE                       |
| created_at     | DATETIME  | -      | Timestamp of transaction             |

---

## 23. Permission_Requests Table

| Field Name     | Datatype  | Length | Description                              |
|----------------|-----------|--------|------------------------------------------|
| request_id - PK | INT - AI | 9     | Unique permission request ID            |
| company_id - FK | INT      | 9      | Linked company ID                        |
| requested_by - FK | INT    | 9      | User who requested                       |
| request_type   | VARCHAR   | 30     | PRICE_CHANGE, STOCK_ADJUSTMENT, REFUND   |
| status         | VARCHAR   | 20     | pending, approved, rejected              |
| notes          | TEXT      | -      | Optional details or reviewer notes       |
| created_at     | DATETIME  | -      | Timestamp of request                     |

---

## 24. Audit_Logs Table

| Field Name     | Datatype  | Length | Description                          |
|----------------|-----------|--------|--------------------------------------|
| audit_log_id - PK | INT - AI | 9   | Unique audit log ID                  |
| user_id - FK   | INT       | 9      | User performing action               |
| company_id - FK | INT      | 9      | Linked company ID                    |
| module_name    | VARCHAR   | 40     | Module where action occurred         |
| submodule_name | VARCHAR   | 40     | Submodule name (nullable)            |
| action_type    | VARCHAR   | 20     | CREATE, UPDATE, DELETE, LOGIN        |
| reference_id   | INT       | 9      | ID of affected record (nullable)     |
| details        | TEXT      | -      | Human-readable action details        |
| created_at     | DATETIME  | -      | Timestamp of action                  |

---

## Role-based access (CRUD by user)

| Table / Area           | SUPER ADMIN | OWNER | MANAGER | CASHIER | ACCOUNTING |
|-------------------------|-------------|-------|---------|---------|------------|
| Companies               | CRUD        | R     | -       | -       | -          |
| Users                   | CRUD (all)  | CRUD (company) | R | R (self) | R (company) |
| Company_Settings        | R           | CRUD  | R       | R       | R          |
| Subscription_Plans      | CRUD        | R     | -       | -       | -          |
| Subscriptions           | CRUD        | R/U   | R       | -       | R          |
| Categories              | -           | CRUD  | R       | R       | R          |
| Brands                  | -           | CRUD  | R       | R       | R          |
| Products                | -           | CRUD  | R/U     | R       | R          |
| Inventory_Movements     | -           | R     | CRUD    | R       | R          |
| Suppliers               | -           | CRUD  | R       | -       | R          |
| Supplier_Requests      | -           | R/U (approve) | C (request) | - | R |
| Purchase_Orders        | -           | R     | CRUD    | -       | R/U (approve) |
| Purchase_Order_Items   | -           | R     | CRUD    | -       | R          |
| Sales                  | R           | R     | R       | C,R     | R          |
| Sale_Items             | R           | R     | R       | C,R     | R          |
| Refunds                | R           | R     | R, U (approve) | C,R  | R, U (approve) |
| Cash_Sessions          | R           | R     | R       | CRUD (own) | R       |
| Expenses               | -           | R     | -       | -       | CRUD       |
| Petty_Cash_*           | -           | R     | -       | -       | CRUD       |
| Supplier_Payments      | -           | R     | -       | -       | CRUD       |
| Accounting_Transactions | R         | R     | R       | R       | R          |
| Permission_Requests    | R           | R,U (approve) | C,R  | -       | R          |
| Audit_Logs             | R (all)     | R (company) | R (company) | R (own) | R (company) |

*C = Create, R = Read, U = Update, D = Delete. “-” = no direct access.*

---

## Summary of changes

### Added

- **Purchase_Order_Items** — Line items for purchase orders (product, quantity, unit_cost, line_total).
- **Expenses** — Operational expenses (date, category, description, amount, payment_method, receipt_attached, status).
- **Petty_Cash_Transactions** — Petty cash expenses and replenishments (type, requested_by, status, approved_by).
- **Petty_Cash_Fund** (optional) — One row per company for current balance and fund ceiling.
- **Supplier_Payments** — Payments to suppliers (linked to PO, due_date, payment_date, status).
- **Supplier_Requests** — Manager-requested new suppliers (supplier_name, contact_info, address, reason, status, reviewed_by, notes).
- **Refunds.status** — Values: pending, approved, rejected.
- **Refunds.approved_by** — Kept as nullable when status = pending.
- **Cash_Sessions** — opened_at, closed_at, expected_closing, status (open/closed). closing_cash nullable when open.
- **Products** — current_stock, min_level for stock and low-stock alerts.
- **Purchase_Orders** — created_by (FK to Users).
- **Purchase_Orders.received_at** — Nullable timestamp when a purchase order is marked as received.
- **Inventory_Movements** — reference_id (VARCHAR 50) for SALE, PO, ADJUSTMENT references.
- **Company_Settings** — receipt_footer length set to 500; tax_rate (5,2).
- **Subscription_Plans** — enabled_modules length 255.
- **Permission_Requests** — notes (TEXT).
- **Audit_Logs** — details (TEXT).
 - **Categories / Brands.created_at** — Nullable UTC timestamps when category/brand records are created.

### Deleted / Replaced

- **Cash_Sessions.session_date** — Replaced by opened_at / closed_at for accurate session timing.
- **Suppliers.contact_info** length 20 — Increased to 80; **address** added (100).

### Unchanged in structure (only clarifications)

- Companies, Users, Subscriptions, Sales, Sale_Items, Accounting_Transactions — No structural changes; diagram matches usage.

This is the **final data diagram** to use for CRUD and for what each user role should see or edit in the tables above.
