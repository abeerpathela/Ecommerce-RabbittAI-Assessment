# Reusable Setup Prompt & Workflow

Use the following reusable prompt with an AI coding agent (e.g., Claude, Antigravity, Cursor) to bootstrap both the **base e-commerce admin site** and its **JSON agentic version** for any D2C brand:

---

## Reusable Prompt

```text
You are setting up an Agentic E-Commerce Admin & Inventory Management System for a D2C brand.

Inputs:
1. Brand URL: {{BRAND_URL}} (e.g., https://www.nike.com)
2. Database Upload / Seed File: {{CSV_OR_XLSX_PATH}} (e.g., sample-data/nike_inventory_upload.csv)

Tasks:
1. Base Admin & Inventory System:
   - Parse the brand catalog from {{BRAND_URL}} and/or {{CSV_OR_XLSX_PATH}}.
   - Initialize the Prisma database schema (User, Agent, Product, Sale, AuditLog) and seed the catalog.
   - Expose REST APIs for CRUD, Excel/CSV upload & download, and Human Auth + RBAC (ADMIN, INVENTORY_MANAGER, ANALYST).
   - Serve the Next.js admin-only frontend (no public storefront) with Prompt CRUD and Prompt Dashboards.

2. Agentic JSON Version & MCP Server:
   - Expose `/api/agent/manifest`, `/api/agent/catalog`, `/api/agent/inventory`, `/api/agent/sales`, and write endpoints (`/api/agent/products`, `/api/agent/inventory/:sku`) protected by Agent API Key / JWT + RBAC.
   - Configure and start `mcp-server/` with `MCP_AGENT_API_KEY` pointing to the backend so external AI agents (e.g., Claude) can discover and operate on the store via MCP tools.
```
