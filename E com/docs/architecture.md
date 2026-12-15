# System Architecture

The **Nike Agentic E-Commerce Admin & Inventory Management System** separates human operations, AI-assisted prompt workflows, machine-readable agentic JSON serving, and MCP tool execution behind a unified RBAC security layer.

```mermaid
flowchart TB
    subgraph Clients["Clients (No Public Storefront)"]
        UI["Admin Panel UI (React + Vite)<br/>Admin · Inventory Manager · Analyst"]
        EXT["External AI Agents / IDEs"]
        MCP_CLIENT["MCP Host (Claude / Cursor / Antigravity)"]
    end

    subgraph MCP["MCP Server (mcp-server/)"]
        MCP_SRV["McpServer (Stdio Transport)<br/>nike_list_catalog · nike_adjust_stock<br/>nike_upsert_product · nike_prompt_crud"]
    end

    subgraph Backend["Backend API Server (backend/)"]
        AUTH["Auth & RBAC Middleware<br/>Human JWT · Agent JWT · Audit Logger"]
        REST["Admin REST & Excel APIs<br/>/api/products · /api/excel/* · /api/analytics/*"]
        PROMPT["Google Gemini Prompt Layer<br/>/api/prompt/crud · /dashboard · /transfer"]
        AGENTIC["Agentic JSON Layer<br/>/api/agent/manifest · /catalog · /inventory · /sales"]
    end

    subgraph AI_DB["LLM & Persistence"]
        GEMINI["Google Gemini LLM (@google/genai)"]
        DB[("SQLite Database<br/>products · sales · users · agents · audit_logs")]
    end

    UI --> AUTH
    EXT --> AUTH
    MCP_CLIENT --> MCP_SRV
    MCP_SRV -->|"Agent Login + Bearer JWT"| AUTH

    AUTH --> REST
    AUTH --> PROMPT
    AUTH --> AGENTIC

    PROMPT --> GEMINI
    REST --> DB
    PROMPT --> DB
    AGENTIC --> DB
```
