# System Architecture

The **Nike D2C Agentic E-Commerce Admin & Inventory Management System** is designed with four integrated layers:

1. **Admin Frontend (`frontend/`)**: Next.js + Tailwind CSS + Recharts admin-only UI (no public storefront).
2. **Backend API & Prompt Layer (`backend/`)**: Express + Prisma + SQLite/PostgreSQL handling REST CRUD, Excel/CSV upload/download, natural language Prompt CRUD/Dashboards, and Agentic JSON serving.
3. **Database (`prisma/schema.prisma`)**: Stores `User`, `Agent`, `Product`, `Sale`, and `AuditLog`.
4. **MCP Server (`mcp-server/`)**: Model Context Protocol server exposing authenticated tools (`get_catalog`, `get_inventory`, `get_sales`, `create_product`, `update_inventory`, `delete_product`) over stdio.

```mermaid
flowchart LR
    Human["Human Admin / Manager / Analyst"] -->|JWT Auth| UI["Next.js Admin UI (frontend/)"]
    UI -->|REST + Excel| API["Express Backend (backend/)"]
    UI -->|Natural Language| Prompt["Prompt Layer (/api/prompt/execute)"]
    Prompt --> API

    Claude["External AI Agent (e.g. Claude)"] -->|x-api-key / Agent JWT| AgentAPI["Agentic JSON Layer (/api/agent/*)"]
    Claude -->|MCP Protocol| MCP["MCP Server (mcp-server/)"]
    MCP -->|x-api-key| AgentAPI

    API --> DB[("SQLite / PostgreSQL via Prisma")]
    AgentAPI --> DB
```
