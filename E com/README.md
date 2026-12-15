# Nike Agentic E-Commerce Admin & Inventory Management System

An internal, **role-based** E-Commerce Admin & Inventory Management System for **Nike** (no customer-facing storefront), powered by **Google Gemini LLM**, **RBAC** for both humans and AI agents, **Excel/CSV** workflows, **Agentic JSON** endpoints, and an **MCP (Model Context Protocol) Server**.

## Tech Stack

- **Backend (`backend/`)**: Node.js, Express, TypeScript, SQLite (`sql.js`), `@google/genai` (Google Gemini), `xlsx`, `jsonwebtoken`, `bcryptjs`, `zod`
- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons
- **MCP Server (`mcp-server/`)**: `@modelcontextprotocol/sdk` (Stdio transport) with Agent JWT authentication

---

## Quick Start (Local Setup)

### 1. Configure Environment
Copy `.env.example` to `.env` at the repository root and add your `GEMINI_API_KEY` (if omitted, the smart fallback parser still lets you test all prompt flows locally):

```bash
cp .env.example .env
```

### 2. Start the Backend (`http://localhost:4000`)
```bash
cd backend
npm install
npm run seed
npm run dev
```

### 3. Start the Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```

### 4. Build & Run the MCP Server
```bash
cd mcp-server
npm install
npm run build
npm start
```
Sample MCP client configuration is provided in `mcp-server/mcp.json`.

---

## Test Credentials

### Human RBAC Accounts (Admin Console)
| Role | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@nike-ops.local` | `Admin@123` | Full CRUD, Delete, Excel, Gemini Prompts, Users/Agents, Audit Logs |
| **Inventory Manager** | `manager@nike-ops.local` | `Manager@123` | Catalog & Stock Adjustments, Excel Upload/Download, Prompt CRUD |
| **Analyst** | `analyst@nike-ops.local` | `Analyst@123` | Read-Only Catalog & Sales, BI Analytics, Prompt Dashboards, CSV/XLSX Export |

### AI Agent Credentials
| Agent ID | API Key | Role |
| :--- | :--- | :--- |
| `nike-analyst-agent` | `nike-agent-ro-2026-secret` | `AGENT_READONLY` |
| `nike-ops-agent` | `nike-agent-op-2026-secret` | `AGENT_OPERATOR` |
| `nike-admin-agent` | `nike-agent-adm-2026-secret` | `AGENT_ADMIN` |

---

## Example Prompts (Gemini Prompt Studio)

- **Prompt CRUD**:
  - `Show all Running shoes with low stock`
  - `Add Nike Air Max Pulse SKU NK-AMP-101 Running $150 40 units`
  - `Update stock of NK-AJ1-CHI to 60`
  - `Delete SKU NK-AMP-101` *(Admin only — blocked for Manager & Analyst)*
- **Prompt Dashboards**:
  - `Show revenue by channel and stock units by category`
  - `Show sales revenue by region and inventory value by category`
- **Prompt Exports**:
  - `Download low stock Nike inventory as CSV`
  - `Export Nike sales report to Excel`

---

## Sample `curl` Requests (Agentic JSON Endpoints)

1. **Authenticate AI Agent**:
```bash
curl -X POST http://localhost:4000/api/agent/auth/login \
  -H "Content-Type: application/json" \
  -d '{"agentId":"nike-ops-agent","apiKey":"nike-agent-op-2026-secret"}'
```

2. **Fetch Clean JSON Nike Catalog**:
```bash
curl http://localhost:4000/api/agent/catalog \
  -H "Authorization: Bearer <AGENT_JWT>"
```

3. **Adjust Stock as Operator Agent**:
```bash
curl -X POST http://localhost:4000/api/agent/inventory/adjust \
  -H "Authorization: Bearer <AGENT_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"sku":"NK-AM90-BLK","delta":10}'
```

---

## Documentation
- [Architecture Diagram](docs/architecture.md)
- [Auth & RBAC Guide](docs/auth-rbac.md)
- [Reusable Setup Prompt](docs/setup-prompt.md)
- Sample Upload File: `sample-data/nike_inventory_upload.csv`
