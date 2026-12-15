# Authentication & Role-Based Access Control (RBAC)

All human and AI agent requests pass through `backend/src/auth/middleware.ts` and `backend/src/auth/rbac.ts`. Every allowed and denied action is recorded in the `audit_logs` table.

## 1. Human Roles (Admin Console Only — No Customer Storefront)

| Role | Email | Capabilities | Blocked Actions |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@nike-ops.local` | Full catalog CRUD, stock adjustments, product deletion, Excel upload/download, Gemini Prompt CRUD/Dashboards/Exports, user & agent management, audit logs | None |
| `INVENTORY_MANAGER` | `manager@nike-ops.local` | View catalog & sales, create/update SKUs, adjust stock, Excel upload/download, Prompt CRUD (create/read/update) | Delete SKUs, manage users/agents, view audit logs |
| `ANALYST` | `analyst@nike-ops.local` | Read-only catalog & sales, BI analytics, Gemini Prompt Dashboards, read-only Prompt queries, Excel/CSV report downloads | Create/update/delete SKUs, adjust stock, Excel uploads |

## 2. AI Agent Authentication & Roles

AI agents authenticate via `POST /api/agent/auth/login` using `{ agentId, apiKey }` and receive a 6-hour **Agent JWT** (`AGENT_JWT_SECRET`).

| Agent ID | Role | Permissions |
| :--- | :--- | :--- |
| `nike-analyst-agent` | `AGENT_READONLY` | `products:read`, `sales:read`, `excel:download`, `prompt:dashboard` |
| `nike-ops-agent` | `AGENT_OPERATOR` | Read + `products:write`, `inventory:adjust`, `excel:upload`, `prompt:crud`, `prompt:transfer` |
| `nike-admin-agent` | `AGENT_ADMIN` | Operator + `products:delete`, `sales:write`, `audit:read` |

## 3. MCP Server Authentication

The MCP server (`mcp-server/src/index.ts`) authenticates on startup/first tool call using `MCP_AGENT_ID` and `MCP_AGENT_API_KEY` against `/api/agent/auth/login`, caches the scoped Agent JWT, refreshes automatically on `401`, and forwards `Authorization: Bearer <token>` on every tool invocation so backend RBAC rules strictly apply to MCP tools.
