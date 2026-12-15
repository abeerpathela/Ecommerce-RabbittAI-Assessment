# Nike D2C — Agentic E-Commerce Admin & Inventory Management System

An admin-only E-Commerce Inventory Management System built for a D2C brand (**Nike**), featuring:
- **Base Admin & Inventory**: Product/Sales CRUD, `.xlsx`/`.csv` upload & download, and Human Auth + RBAC (`ADMIN`, `INVENTORY_MANAGER`, `ANALYST`).
- **Prompt-Ready Interface**: Natural language Prompt CRUD, prompt-triggered uploads/downloads, and prompt-generated interactive dashboards.
- **Agent-Ready JSON Serving & Auth**: `/api/agent/*` endpoints + `/api/agent/manifest` + Agent API Key / JWT login with strict RBAC.
- **MCP Server (`mcp-server/`)**: Model Context Protocol server exposing authenticated tools for external AI agents (e.g., Claude).

---

## Tech Stack
- **Frontend (`frontend/`)**: Next.js 15, React 19, Tailwind CSS, Recharts, Lucide Icons
- **Backend (`backend/`)**: Node.js, Express, Prisma ORM, SQLite (switchable to PostgreSQL), `xlsx`, JWT
- **MCP Server (`mcp-server/`)**: TypeScript, `@modelcontextprotocol/sdk`, Zod

---

## Live Deployed Links
- **Admin Web App (Frontend)**: https://ecommerce-rabbitt-ai-assessment.vercel.app
- **Agentic JSON Base URL (Backend)**: https://ecommerce-rabbittai-assessment.onrender.com
- **Agent Discovery Manifest**: https://ecommerce-rabbittai-assessment.onrender.com/api/agent/manifest
- **MCP Server**: `mcp-server/` (stdio transport via [mcp-server/mcp.json](mcp-server/mcp.json))

---

## Test Credentials

### Human RBAC Accounts
| Role | Email | Password |
| --- | --- | --- |
| `ADMIN` | `admin@nike-ops.demo` | `Admin@123` |
| `INVENTORY_MANAGER` | `manager@nike-ops.demo` | `Manager@123` |
| `ANALYST` | `analyst@nike-ops.demo` | `Analyst@123` |

### AI Agent API Keys
| Agent Name | Role | API Key |
| --- | --- | --- |
| Claude Ops Agent | `AGENT_ADMIN` | `agt_admin_demo_key_2026` |
| Claude Analyst Agent | `AGENT_READONLY` | `agt_readonly_demo_key_2026` |

---

## Local Setup & Run Instructions

### 1. Backend
```bash
cd backend
npm install
cp ../.env.example .env
npx prisma generate
npx prisma db push
npm run seed
npm run dev
```
Backend runs on `http://localhost:5000`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:3000`.

### 3. MCP Server
```bash
cd mcp-server
npm install
npm run build
```
Use `mcp-server/mcp.json` in your MCP client (e.g., Claude Desktop, Cursor, or Antigravity).

---

## Example Prompts to Try
- `Generate a sales and inventory dashboard`
- `Show all low stock products`
- `Add Nike Air Zoom Pegasus SKU NK-AZP-099 category Running price 150 cost 55 stock 40`
- `Update NK-DUNK-003 stock to 65`
- `Download inventory as xlsx`

## Sample Agentic JSON `curl` Requests
```bash
# 1. Discover Agentic API Manifest
curl https://ecommerce-rabbittai-assessment.onrender.com/api/agent/manifest

# 2. Agent Login (exchange API key for JWT)
curl -X POST https://ecommerce-rabbittai-assessment.onrender.com/api/agent/auth/login \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"agt_admin_demo_key_2026"}'

# 3. Read Inventory as Agent
curl https://ecommerce-rabbittai-assessment.onrender.com/api/agent/inventory \
  -H "x-api-key: agt_admin_demo_key_2026"
```

---

## Documentation
- [Architecture Diagram](docs/architecture.md)
- [Auth & RBAC](docs/auth-rbac.md)
- [Reusable Setup Prompt](docs/setup-prompt.md)
