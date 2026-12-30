# RenewalRadar — MCP-Powered Contract & Subscription Management SaaS

> **Never miss a renewal. Never waste money.**

RenewalRadar is a full-stack B2B SaaS platform for startups, freelancers, agencies, and small businesses to track vendor contracts, recurring subscriptions, renewal dates, and cancellation deadlines.

**Unique Architecture (Zero AI Inside):**
- **Claude** performs all natural-language understanding and reasoning using the customer's own Claude subscription.
- **RenewalRadar** exposes a real remote **Model Context Protocol (MCP)** server over **Streamable HTTP** (`POST /mcp`).
- **RenewalRadar** validates every request, persists data in **MongoDB Atlas (Mongoose)**, runs background reminder checks even when Claude is closed, and renders everything in an editable React dashboard.
- **No LLM APIs, no OpenAI/Anthropic/Gemini SDKs, and no AI inference costs inside RenewalRadar.**

---

## Architecture

```
Claude (Web / Desktop / Mobile / Code)
   │  Streamable HTTP MCP (/mcp)
   │  Auth: OAuth 2.1 (DCR + PKCE S256) OR Bearer API Token
   ▼
RenewalRadar Backend (Node.js + Express + @modelcontextprotocol/sdk)
   │  REST API (/api/*) + MCP Server (/mcp) + Cron Reminder Scheduler
   ▼
MongoDB Atlas (Mongoose ODM)
   ▲
   │  JWT Auth + Axios REST API
RenewalRadar Frontend (React + Vite + Tailwind CSS + Recharts)
```

---

## Project Structure

```text
e:\Volopay\
├── backend\
│   ├── scripts\
│   │   ├── seed.js                # Demo user + 8 realistic sample contracts + reminders
│   │   ├── test-mcp.js            # Automated test covering all 9 MCP tools
│   │   └── test-e2e.js            # Full E2E test (REST + OAuth 2.1 + PKCE + MCP + Persistence)
│   ├── src\
│   │   ├── config\                # env.js, db.js (Mongoose)
│   │   ├── models\                # 9 Mongoose models (User, Contract, Reminder, Activity, Notification, McpApiToken, OAuth*)
│   │   ├── mcp\
│   │   │   ├── server.js          # StreamableHTTPServerTransport handler
│   │   │   └── tools.js           # All 9 official MCP tools
│   │   ├── middleware\            # auth.js (JWT + MCP Bearer/OAuth), errorHandler.js, rateLimit.js
│   │   ├── routes\                # auth, contracts, reminders, dashboard, analytics, notifications, mcpTokens, oauth
│   │   ├── services\              # calculations, activity, reminderScheduler, tokenService, sampleData
│   │   ├── utils\                 # validation.js (Zod schemas & normalizers)
│   │   └── index.js               # Express entry point
│   ├── .env.example
│   └── package.json
├── frontend\
│   ├── src\
│   │   ├── api\client.js
│   │   ├── components\            # Layout, ContractModal, ContractDetailModal, NotificationBell, StatCard, StatusBadge
│   │   ├── context\               # AuthContext, ToastContext
│   │   ├── pages\                 # Landing, Login, Register, Dashboard, Contracts, Calendar, Vendors, Analytics, MCP Integration, Settings
│   │   ├── utils\format.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── vercel.json
│   ├── .env.example
│   └── package.json
├── render.yaml                    # Render deployment blueprint for backend + MCP
└── README.md
```

---

## MCP Tools Implemented (All 9)

| Tool | Purpose |
| --- | --- |
| `add_contract` | Creates a new contract in MongoDB Atlas for the authenticated user |
| `list_contracts` | Lists user contracts with optional `status`, `category`, and `vendor` filters |
| `get_contract` | Returns full contract details and associated reminders by ID |
| `update_contract` | Updates name, vendor, amount, renewal date, cancellation deadline, status, category, description, or notes |
| `delete_contract` | Deletes a contract after verifying ownership (cascades reminders & notifications) |
| `get_upcoming_renewals` | Returns contracts renewing within `days` (default 30) |
| `get_spending_summary` | Returns monthly recurring cost, annualized cost, active count, category breakdown, and upcoming commitments |
| `add_reminder` | Creates a database-backed reminder linked to a contract |
| `list_reminders` | Returns all reminders for the authenticated user |

Every MCP tool validates input with Zod, validates MongoDB ObjectIds, enforces per-user isolation, and logs activity with `source: "MCP"`.

---

## Demo Account

Seeded automatically by `npm run db:seed`:

- **Email:** `demo@renewalradar.app`
- **Password:** `DemoPassword123!`
- **Plan:** `PRO` (with 8 realistic contracts: AWS Cloud Hosting, Vercel Pro, MongoDB Atlas, Figma Professional, Slack Business, Google Workspace, Domain Registration, Office Equipment Maintenance)

---

## MongoDB Atlas Setup & Local Development

### 1. MongoDB Atlas Setup
1. Sign in at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create a free **M0** cluster.
2. Under **Database Access**, create a database user with **Read and write to any database** permissions.
3. Under **Network Access**, click **Add IP Address** → allow your current IP (and `0.0.0.0/0` when deploying to Render).
4. Click **Connect → Drivers** and copy your `mongodb+srv://...` connection string.
5. Append your database name: `mongodb+srv://USER:PASS@CLUSTER.mongodb.net/renewalradar?retryWrites=true&w=majority`.

### 2. Backend
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MONGODB_URI and a strong JWT_SECRET
npm run db:seed
npm run dev
```
Backend runs at `http://localhost:4000`
MCP endpoint runs at `http://localhost:4000/mcp`

### 3. Frontend
```bash
cd frontend
npm install
cp .env.example .env
# Edit VITE_API_URL=http://localhost:4000
npm run dev
```
Frontend runs at `http://localhost:5173`

---

## Connecting Claude to RenewalRadar MCP

### Option A: Claude.ai Custom Connector (Web / Desktop / Mobile — OAuth 2.1)
RenewalRadar implements full **OAuth 2.1 with Dynamic Client Registration (RFC 7591), Protected Resource Metadata (RFC 9728), and PKCE `S256`**.

1. Open **Claude** → **Settings** → **Connectors** → **Add custom connector**.
2. Paste your deployed MCP URL: `https://YOUR-BACKEND-DOMAIN/mcp`
3. Click **Connect**. Claude automatically discovers `/.well-known/oauth-protected-resource` and registers via `/oauth/register`.
4. Sign in with your RenewalRadar email and password on the authorization screen.
5. Claude now has access to all 9 RenewalRadar MCP tools scoped strictly to your account.

### Option B: Claude Code / MCP Inspector / API Clients (Bearer Token)
1. Log in to RenewalRadar → **MCP Integration**.
2. Create an API access token (stored SHA-256 hashed in MongoDB Atlas).
3. Configure your MCP client:
```json
{
  "mcpServers": {
    "renewalradar": {
      "type": "http",
      "url": "https://YOUR-BACKEND-DOMAIN/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_RENEWALRADAR_MCP_TOKEN"
      }
    }
  }
}
```

### Verification Commands
```bash
cd backend
npm run test:e2e   # Full REST + OAuth 2.1 + PKCE + 9 MCP tools + manual edit persistence test
```

---

## Deployment

### Backend + MCP — Render
1. Push this repository to GitHub (never commit `.env`).
2. In Render, create a **Blueprint** from `render.yaml` (or a new **Web Service** with root directory `backend`).
3. Set environment variables:
   - `MONGODB_URI` (your MongoDB Atlas connection string with `/renewalradar`)
   - `FRONTEND_URL` (your Vercel URL)
   - `BACKEND_URL` (your Render URL)
   - `CORS_ORIGINS` (your Vercel URL)
4. Run `npm run db:seed` once in Render Shell to seed the demo account.

### Frontend — Vercel
1. Import the GitHub repo in Vercel with root directory `frontend`.
2. Framework preset: **Vite** (`vercel.json` handles SPA rewrites).
3. Set environment variables:
   - `VITE_API_URL=https://YOUR-RENDER-URL`
   - `VITE_MCP_URL=https://YOUR-RENDER-URL/mcp`
4. Deploy.

---

## Security Highlights
- Password hashing via `bcryptjs` (salt rounds: 10).
- API tokens, OAuth codes, and OAuth access tokens stored as SHA-256 hashes (never plaintext).
- TTL indexes automatically purge expired OAuth codes and access tokens.
- Per-user data isolation on every REST endpoint and MCP tool.
- Helmet security headers, CORS allowlist, and rate limiting on API, Auth, and MCP endpoints.
- Zod validation + Mongoose schema validation + ObjectId validation.
- Zero AI APIs or SDKs anywhere in the project.
