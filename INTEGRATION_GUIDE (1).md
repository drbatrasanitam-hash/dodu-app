# DoDUVenture – SQL Backend Integration Guide

## What You Get
- `DoDuLogin.html`  — Updated frontend (same UI, full auth wired in)
- `backend/server.js` — Node.js/Express API server
- `backend/package.json` — Dependencies

---

## Step 1 – Install Node.js

Download and install Node.js (v18 or newer):
https://nodejs.org/en/download

Verify:
```
node -v    # e.g. v20.11.0
npm  -v    # e.g. 10.2.4
```

---

## Step 2 – Install backend dependencies

```bash
cd backend
npm install
```

This installs: **express**, **cors**, **bcryptjs**, **better-sqlite3**

---

## Step 3 – Choose your database

### Option A — SQLite (default, zero config)
No action needed. A file `dodu_users.db` is created automatically in the
`backend/` folder the first time the server starts.

### Option B — MySQL
1. Install MySQL Server (https://dev.mysql.com/downloads/)
2. Create a database:
   ```sql
   CREATE DATABASE dodu_db CHARACTER SET utf8mb4;
   ```
3. In `server.js`, comment out the SQLite block and uncomment the MySQL block.
4. Fill in your credentials:
   ```js
   user:     'root',
   password: 'YOUR_MYSQL_PASSWORD',
   database: 'dodu_db',
   ```
5. Install the MySQL driver:
   ```bash
   npm install mysql2
   ```

### Option C — PostgreSQL
1. Install PostgreSQL (https://www.postgresql.org/download/)
2. Create a database:
   ```sql
   CREATE DATABASE dodu_db;
   ```
3. In `server.js`, comment out the SQLite block and uncomment the PostgreSQL block.
4. Fill in your credentials:
   ```js
   user:     'postgres',
   password: 'YOUR_PG_PASSWORD',
   database: 'dodu_db',
   ```
5. Install the PG driver:
   ```bash
   npm install pg
   ```

---

## Step 4 – Start the backend server

```bash
node server.js
```

You should see:
```
🦁 DoDUVenture backend running at http://localhost:3000
   Endpoints ready:
   POST /api/register
   POST /api/login
   POST /api/forgot-password
   POST /api/update-profile
```

---

## Step 5 – Serve the frontend

Open `DoDuLogin.html` in a browser. If using VS Code, install the **Live Server**
extension and click **Go Live** — it serves on `http://localhost:5500`.

The `API_BASE` constant at the top of the script section already points to
`http://localhost:3000/api`. If your backend is on a different host or port,
change that line:

```js
const API_BASE = 'https://your-production-server.com/api';
```

---

## Database Table Created Automatically

```sql
CREATE TABLE users (
  user_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  explorer_name TEXT    NOT NULL,
  mobile        TEXT    NOT NULL UNIQUE,   -- enforces one account per number
  password_hash TEXT    NOT NULL,          -- bcrypt hash, never plain text
  avatar        TEXT    NOT NULL DEFAULT '🦁',
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## API Reference

### POST /api/register
```json
Request:  { "explorerName": "BraveLion", "mobile": "9876543210", "password": "abc123", "avatar": "🦁" }
Success:  { "success": true, "userId": 1 }
Duplicate:{ "success": false, "message": "📱 Mobile number already registered. Please login instead." }
```

### POST /api/login
```json
Request:  { "mobile": "9876543210", "password": "abc123" }
Success:  { "success": true, "userId": 1, "explorerName": "BraveLion", "avatar": "🦁" }
Not found:{ "success": false, "message": "📱 Mobile number not found. Please register first." }
Bad pass: { "success": false, "message": "🔒 Invalid password. Please try again." }
```

### POST /api/forgot-password
```json
Request:  { "mobile": "9876543210", "newPassword": "newpass123" }
Success:  { "success": true, "message": "✅ Password reset successfully!" }
```

### POST /api/update-profile
```json
Request:  { "userId": 1, "explorerName": "SuperLion", "newPassword": "optional" }
Success:  { "success": true, "message": "✅ Profile updated!" }
```

---

## Security Notes

| Feature | Implementation |
|---|---|
| Password storage | bcrypt hash (cost factor 12) — never stored as plain text |
| Mobile uniqueness | `UNIQUE` constraint in the database |
| Input validation | Both frontend (JS) and backend (Node.js) |
| CORS | Restricted to your frontend origin |
| SQL injection | Prepared statements / parameterised queries throughout |

---

## Deploying to Production

1. Set environment variables instead of hardcoding:
   ```bash
   PORT=443
   FRONTEND_ORIGIN=https://yourapp.com
   ```

2. Use **HTTPS** (required for password fields in production).

3. For MySQL/PostgreSQL, use a managed cloud database:
   - AWS RDS, Google Cloud SQL, PlanetScale (MySQL), Supabase (PostgreSQL)

4. Host Node.js on: Railway, Render, Heroku, or a VPS (DigitalOcean, AWS EC2).

---

## Folder Structure

```
DoDuLogin.html          ← Open this in browser
backend/
  server.js             ← Run with: node server.js
  package.json
  dodu_users.db         ← Created automatically (SQLite only)
```
