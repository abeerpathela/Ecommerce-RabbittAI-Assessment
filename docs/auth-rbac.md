# Authentication & RBAC

## 1. Human Authentication & Roles
Human users authenticate via `POST /api/auth/login` with email & password and receive a signed **JWT** (`Authorization: Bearer <token>`).

| Role | Permissions |
| --- | --- |
| `ADMIN` | Full access: CRUD products/sales, Excel upload/download, Prompt CRUD & dashboards, delete records |
| `INVENTORY_MANAGER` | Create/update products, Excel upload/download, Prompt CRUD (except delete) & dashboards |
| `ANALYST` | Read-only: view products/sales, download Excel/CSV reports, generate Prompt dashboards |

## 2. AI Agent Authentication & Roles
AI Agents authenticate in two ways:
1. **Direct API Key**: Pass `x-api-key: <agent_api_key>` header on `/api/agent/*` requests.
2. **Agent JWT Login**: Call `POST /api/agent/auth/login` with `{ "apiKey": "..." }` to receive a short-lived Agent JWT (`Authorization: Bearer <token>`).

| Agent Role | Permissions |
| --- | --- |
| `AGENT_ADMIN` | Full agentic JSON read/write (`GET`, `POST`, `PATCH`, `DELETE`) |
| `AGENT_MANAGER` | Read catalog/inventory/sales + create/update inventory (`GET`, `POST`, `PATCH`; `DELETE` blocked with `403`) |
| `AGENT_READONLY` | Read-only JSON access (`GET /api/agent/catalog`, `inventory`, `sales`; all writes blocked with `403`) |

## 3. MCP Server Authentication
The `mcp-server/` requires `MCP_AGENT_API_KEY` in its environment (configured in `mcp-server/mcp.json`). Every MCP tool call forwards `x-api-key` to the backend's `/api/agent/*` endpoints, ensuring strict RBAC enforcement and audit logging.
