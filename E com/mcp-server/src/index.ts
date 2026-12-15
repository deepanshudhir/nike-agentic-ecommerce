import dotenv from 'dotenv';
import path from 'path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:4000';
const MCP_AGENT_ID = process.env.MCP_AGENT_ID || 'nike-ops-agent';
const MCP_AGENT_API_KEY = process.env.MCP_AGENT_API_KEY || 'nike-agent-op-2026-secret';

let cachedToken: string | null = null;

async function getAgentToken(forceRefresh = false): Promise<string> {
  if (cachedToken && !forceRefresh) return cachedToken;

  const res = await fetch(`${BACKEND_URL}/api/agent/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agentId: MCP_AGENT_ID, apiKey: MCP_AGENT_API_KEY }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`MCP Agent auth failed (${res.status}): ${err}`);
  }

  const data = (await res.json()) as { token: string };
  cachedToken = data.token;
  return cachedToken;
}

async function callBackend(endpoint: string, options: RequestInit = {}): Promise<unknown> {
  let token = await getAgentToken();
  let res = await fetch(`${BACKEND_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    token = await getAgentToken(true);
    res = await fetch(`${BACKEND_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
  }

  const json = await res.json().catch(() => ({ error: 'Invalid JSON response' }));
  if (!res.ok) {
    throw new Error(`Backend ${res.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

const server = new McpServer({
  name: 'nike-agentic-inventory-mcp',
  version: '1.0.0',
});

// Helper avoids deep Zod generic instantiation overhead in tsc
const registerTool = server.tool.bind(server) as (
  name: string,
  description: string,
  schema: Record<string, z.ZodTypeAny>,
  handler: (args: Record<string, any>) => Promise<{ content: Array<{ type: 'text'; text: string }> }>
) => void;

registerTool(
  'nike_list_catalog',
  'List Nike products from the agentic catalog with optional category or status filter',
  {
    category: z.string().optional().describe('Running, Basketball, Lifestyle, Training, Football, Apparel'),
    status: z.string().optional().describe('ACTIVE, LOW_STOCK, OUT_OF_STOCK, DISCONTINUED'),
  },
  async ({ category, status }) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const data = await callBackend(`/api/agent/catalog${qs}`);
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

registerTool(
  'nike_get_inventory_alerts',
  'Get low-stock and out-of-stock Nike SKUs plus warehouse inventory valuation',
  {},
  async () => {
    const data = await callBackend('/api/agent/inventory');
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

registerTool(
  'nike_get_sales_analytics',
  'Get Nike sales transactions and revenue summary in clean JSON',
  {},
  async () => {
    const data = await callBackend('/api/agent/sales');
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

registerTool(
  'nike_adjust_stock',
  'Adjust stock quantity for a Nike SKU (requires AGENT_OPERATOR or AGENT_ADMIN role)',
  {
    sku: z.string().describe('Nike SKU, e.g. NK-AJ1-CHI'),
    delta: z.number().int().optional().describe('Relative stock change, e.g. +20 or -5'),
    stockQty: z.number().int().nonnegative().optional().describe('Absolute new stock quantity'),
  },
  async ({ sku, delta, stockQty }) => {
    const data = await callBackend('/api/agent/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify({ sku, delta, stockQty }),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

registerTool(
  'nike_upsert_product',
  'Create or update a Nike product in the catalog (requires AGENT_OPERATOR or AGENT_ADMIN role)',
  {
    sku: z.string().describe('Unique SKU'),
    name: z.string().describe('Product name'),
    category: z.string().default('Lifestyle'),
    price: z.number().nonnegative(),
    stockQty: z.number().int().nonnegative().default(25),
    warehouse: z.string().default('WH-NA-01'),
  },
  async (args) => {
    const data = await callBackend('/api/agent/catalog', {
      method: 'POST',
      body: JSON.stringify(args),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

registerTool(
  'nike_delete_product',
  'Delete a Nike SKU from the catalog (strictly requires AGENT_ADMIN role)',
  {
    sku: z.string().describe('SKU to delete'),
  },
  async ({ sku }) => {
    const data = await callBackend(`/api/agent/catalog/${encodeURIComponent(sku)}`, {
      method: 'DELETE',
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

registerTool(
  'nike_prompt_crud',
  'Execute natural-language CRUD on Nike inventory via Gemini prompt engine (RBAC enforced)',
  {
    prompt: z.string().describe('Natural language command, e.g. "Show low stock Running shoes"'),
  },
  async ({ prompt }) => {
    const data = await callBackend('/api/prompt/crud', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[MCP] Nike Agentic Inventory MCP server running (agent=${MCP_AGENT_ID}, backend=${BACKEND_URL})`);
}

main().catch((err) => {
  console.error('[MCP Fatal]', err);
  process.exit(1);
});
