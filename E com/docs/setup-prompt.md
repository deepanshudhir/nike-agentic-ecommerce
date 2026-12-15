# Reusable Setup Prompt & Workflow

Use this reusable prompt/workflow to spin up both the **base admin e-commerce inventory system** and its **agentic JSON + MCP layer** for any D2C brand URL and catalog upload.

## Reusable Master Prompt

```text
You are building an internal Agentic E-Commerce Admin & Inventory Management System (no public storefront) for the D2C brand at {{BRAND_URL}}.

Inputs:
1. Brand URL: {{BRAND_URL}} (e.g., https://www.nike.com)
2. Catalog Seed / Spreadsheet: {{CATALOG_FILE}} (.xlsx or .csv with sku, name, category, colorway, price, cost_price, stock_qty, reorder_level, warehouse_location)
3. Backend Stack: Node.js + Express + TypeScript + SQLite + Google Gemini (@google/genai)

Tasks:
1. Base Admin & Inventory System:
   - Create SQLite schema for products, sales, users, agents, and audit_logs.
   - Seed the database with the brand's catalog and sample sales data.
   - Build role-tailored admin UI (Admin, Inventory Manager, Analyst) with Excel/CSV upload & download and strict RBAC.
2. Prompt-Ready Interface:
   - Wire Google Gemini to parse natural-language Prompt CRUD, Prompt Exports, and Prompt BI Dashboards (read-only SQL + Recharts).
   - Enforce RBAC before executing any prompt-derived mutation.
3. Agentic JSON Version & MCP Server:
   - Expose /api/agent/manifest, /api/agent/catalog, /api/agent/inventory, /api/agent/sales, and RBAC-protected mutation endpoints.
   - Implement POST /api/agent/auth/login returning scoped Agent JWTs.
   - Build an MCP server (@modelcontextprotocol/sdk) wrapping these endpoints with automatic Agent JWT authentication.
```
