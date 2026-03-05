# Connecting Frontend to Backend

The POSÉRA frontend (IT15_POS) talks to the **ASP.NET Core backend** (IT15_Backend). Use the steps below so both are connected.

## 1. Start the backend

From the solution or project folder:

```bash
cd IT15_Backend/IT15_Backend
dotnet run
```

Or run the **IT15_Backend** project from Visual Studio (F5). The API listens at **http://localhost:5019** (see `Properties/launchSettings.json`).

Check: open http://localhost:5019 in a browser — you should see a status message.

## 2. Point the frontend to the backend

In **IT15_POS** the frontend uses `VITE_POSERA_API_URL`:

- **`.env.development`** is set to `http://localhost:5019` so the app calls the ASP.NET API.
- To use a different URL (e.g. deployed API), set:

  ```env
  VITE_POSERA_API_URL=https://your-backend-url
  ```

- To use the Vite dev server proxy (same-origin `/api`), set:

  ```env
  VITE_POSERA_API_URL=
  ```

  Then `vite.config.js` proxies `/api` to `http://localhost:5019` (or the value in the config).

## 3. Start the frontend

```bash
cd IT15_POS
npm install
npm run dev
```

Open the URL shown (e.g. http://localhost:5173). Log in with a user that exists in the **backend** database (e.g. seeded cashier/manager/owner). The frontend will send:

- **Authorization** (Bearer token from authService)
- **X-Company-Id** (from login response)
- **X-User-Id** (from login response)

so the backend can scope data by company and user.

## 4. CORS

The backend allows origins such as `http://localhost:5173`, `http://localhost:5174`, and `http://localhost:5019`. If you use another port or host, add it in **IT15_Backend/Program.cs** under `WithOrigins(...)`.

## Summary

| Step | Action |
|------|--------|
| 1 | Run **IT15_Backend** (API at http://localhost:5019) |
| 2 | Ensure **IT15_POS** `.env.development` has `VITE_POSERA_API_URL=http://localhost:5019` (or leave empty to use proxy) |
| 3 | Run **IT15_POS** (`npm run dev`) and open the app (e.g. http://localhost:5173) |
| 4 | Log in with backend credentials; all API calls go to the ASP.NET backend |
