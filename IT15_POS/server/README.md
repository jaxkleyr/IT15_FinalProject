# Manager API (Node server)

Runs at **http://localhost:3001**. Set `VITE_POSERA_API_URL=http://localhost:3001` in `.env.development` so the frontend (manager, accounting, cashier, admin) talks to this backend.

## Frontend connection

- **Login**: `POST /api/auth/login` with `{ email, password }` — validates against `users` table and returns `{ userId, email, fullName, role, companyId }`. Use seeded users (e.g. `accounting@posera.com`, `manager@posera.com`, `cashier@posera.com`) with any non-empty password after `npm run server:seed`.
- **API paths**: The same server serves `/api/products`, `/api/purchaseorders`, `/api/auditlogs`, `/api/dashboard/stats`, `/api/dashboard/charts`, and all `/api/manager/*` routes (refund-void-requests, expenses, daily-sales-verification, supplier-payments, reports, cash-flow-audit, petty-cash, etc.). Accounting and manager UIs use these.

## Fixing 500 / 503 errors

If you see **500** or **503** on `/api/v1/manager/*` or "Database not initialized":

1. **Install dependencies** from the project root (`IT15_POS`):
   ```bash
   cd IT15_POS
   npm install
   ```
   If you get **EPERM** or **better-sqlite3** build errors: remove `node_modules` and `package-lock.json`, then run `npm install` again (close other apps using the folder first). This project uses **sql.js** only; no Python or Visual Studio Build Tools are needed.

2. **Initialize the database** (from project root):
   ```bash
   npm run server:init
   ```

3. **Seed sample data** (optional; for brands, categories, products, POs, refunds, etc.):
   ```bash
   npm run server:seed
   ```

4. **Start the server**:
   ```bash
   npm run server
   ```

- **Health** (`GET /api/v1/health`) always returns 200 when the server is running so the manager UI can detect the backend.
- If the DB was not initialized, manager routes return **503** with a message telling you to run `server:init` and `server:seed`.

## Scripts (run from IT15_POS)

- `npm run server` – start the API (port 3001)
- `npm run server:init` – create `server/db/pos.db` and apply schema
- `npm run server:seed` – seed sample data (admin, manager, products, brands, categories, suppliers, POs, etc.)
