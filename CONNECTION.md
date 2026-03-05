# Connecting frontend and backend

The React app (**IT15_POS**) and the ASP.NET Core API (**IT15_Backend**) are wired to talk to each other as follows.

## 1. Backend (run first)

From the solution root or `IT15_Backend`:

```bash
dotnet run --project IT15_Backend
```

Or run the **IT15_Backend** project from Visual Studio (F5).

The API listens at **http://localhost:5019** (see `IT15_Backend/Properties/launchSettings.json`).

## 2. Frontend

From `IT15_POS`:

```bash
npm install
npm run dev
```

The app runs at **http://localhost:5173** (or the next free port Vite shows).

## 3. How they connect

- **`IT15_POS/.env.development`** sets `VITE_POSERA_API_URL=http://localhost:5019`, so all API calls from the React app go to the backend.
- **`IT15_POS/src/services/poseraApiService.js`** uses that URL for every request (auth, users, reports, etc.).
- **`IT15_Backend/Program.cs`** configures CORS so requests from `http://localhost:5173` (and other dev origins) are allowed.

To use a different backend URL (e.g. production), set `VITE_POSERA_API_URL` in `.env.development` or copy `.env.example` and adjust.
