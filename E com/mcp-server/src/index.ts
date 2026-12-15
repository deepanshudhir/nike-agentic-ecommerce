
import dotenv from 'dotenv';
import path from 'path';
import express from 'express';
import { timingSafeEqual } from 'crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

// Environment configuration
const BACKEND_URL = (
  process.env.BACKEND_URL || 'http://localhost:4000'
).replace(/\/+$/, '');

const MCP_AGENT_ID =
  process.env.MCP_AGENT_ID || 'nike-ops-agent';

const MCP_AGENT_API_KEY = process.env.MCP_AGENT_API_KEY;
const MCP_ACCESS_TOKEN = process.env.MCP_ACCESS_TOKEN;

const PORT = Number(
  process.env.PORT || process.env.MCP_HTTP_PORT || 4100
);

if (!MCP_AGENT_API_KEY || !MCP_ACCESS_TOKEN) {
  throw new Error('Missing MCP credentials');
}

let cachedToken: string | null = null;

// Agent authentication
async function getAgentToken(
  forceRefresh = false
): Promise<string> {
  if (cachedToken && !forceRefresh) return cachedToken;

  const res = await fetch(
    `${BACKEND_URL}/api/agent/auth/login`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentId: MCP_AGENT_ID,
        apiKey: MCP_AGENT_API_KEY,
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`MCP Agent auth failed (${res.status})`);
  }

  const data = (await res.json()) as { token: string };

  if (!data.token) {
    throw new Error('Backend did not return an agent token');
  }

  cachedToken = data.token;
  return cachedToken;
}

// Backend API communication
async function callBackend(
  endpoint: string,
  options: RequestInit = {}
): Promise<unknown> {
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

  const json = await res.json().catch(() => ({
    error: 'Invalid JSON response',
  }));

  if (!res.ok) {
    throw new Error(`Backend request failed (${res.status})`);
  }

  return json;
}

// Create MCP server
function createMcpServer() {
  const server = new McpServer({
    name: 'nike-agentic-inventory-mcp',
    version: '1.0.0',
  });

  const registerTool = server.tool.bind(server) as (
    name: string,
    description: string,
    schema: Record<string, z.ZodTypeAny>,
    handler: (
      args: Record<string, any>
    ) => Promise<{
      content: Array<{ type: 'text'; text: string }>;
    }>
  ) => void;

  // Tool 1: List catalog
  registerTool(
    'nike_list_catalog',
    'List Nike products with optional category or status filter',
    {
      category: z.string().optional().describe(
        'Running, Basketball, Lifestyle, Training, Football, Apparel'
      ),
      status: z.string().optional().describe(
        'ACTIVE, LOW_STOCK, OUT_OF_STOCK, DISCONTINUED'
      ),
    },
    async ({ category, status }) => {
      const params = new URLSearchParams();

      if (category) params.set('category', category);
      if (status) params.set('status', status);

      const qs = params.toString()
        ? `?${params.toString()}`
        : '';

      const data = await callBackend(
        `/api/agent/catalog${qs}`
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
      };
    }
  );

  // Tool 2: Inventory alerts
  registerTool(
    'nike_get_inventory_alerts',
    'Get low-stock and out-of-stock products and inventory valuation',
    {},
    async () => {
      const data = await callBackend('/api/agent/inventory');

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
      };
    }
  );

  // Tool 3: Sales analytics
  registerTool(
    'nike_get_sales_analytics',
    'Get sales transactions and revenue summary',
    {},
    async () => {
      const data = await callBackend('/api/agent/sales');

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
      };
    }
  );

  // Tool 4: Adjust stock
  registerTool(
    'nike_adjust_stock',
    'Adjust stock quantity (requires OPERATOR or ADMIN)',
    {
      sku: z.string().describe('Nike SKU'),
      delta: z.number().int().optional().describe(
        'Relative stock change'
      ),
      stockQty: z.number().int().nonnegative().optional(),
    },
    async ({ sku, delta, stockQty }) => {
      const data = await callBackend(
        '/api/agent/inventory/adjust',
        {
          method: 'POST',
          body: JSON.stringify({ sku, delta, stockQty }),
        }
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
      };
    }
  );

  // Tool 5: Create or update product
  registerTool(
    'nike_upsert_product',
    'Create or update a product (requires OPERATOR or ADMIN)',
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

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
      };
    }
  );

  // Tool 6: Delete product
  registerTool(
    'nike_delete_product',
    'Delete a product (strictly requires ADMIN)',
    {
      sku: z.string().describe('SKU to delete'),
    },
    async ({ sku }) => {
      const data = await callBackend(
        `/api/agent/catalog/${encodeURIComponent(sku)}`,
        {
          method: 'DELETE',
        }
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
      };
    }
  );

  // Tool 7: Gemini prompt CRUD
  registerTool(
    'nike_prompt_crud',
    'Execute natural-language CRUD via Gemini with backend RBAC',
    {
      prompt: z.string().describe('Natural language command'),
    },
    async ({ prompt }) => {
      const data = await callBackend('/api/prompt/crud', {
        method: 'POST',
        body: JSON.stringify({ prompt }),
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
      };
    }
  );

  return server;
}

// Express HTTP server
const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'Nike Agentic Inventory MCP',
    status: 'running',
    transport: 'Streamable HTTP',
    endpoint: '/mcp',
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'nike-mcp-server',
  });
});

// Protect MCP endpoint
app.use('/mcp', (req, res, next) => {
  const received = Buffer.from(
    req.headers.authorization || ''
  );

  const expected = Buffer.from(
    `Bearer ${MCP_ACCESS_TOKEN}`
  );

  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    res.status(401).json({
      error: 'Unauthorized',
    });
    return;
  }

  next();
});

// Streamable HTTP transport
app.post('/mcp', async (req, res) => {
  const server = createMcpServer();

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  res.on('close', () => {
    void server.close().catch(console.error);
  });

  try {
    await server.connect(transport);

    await transport.handleRequest(
      req,
      res,
      req.body
    );
  } catch (error) {
    console.error('[MCP Error]', error);

    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error',
        },
        id: null,
      });
    }
  }
});

// Stateless mode does not support standalone SSE streams
app.get('/mcp', (req, res) => {
  res.set('Allow', 'POST');
  res.status(405).json({
    error: 'Method not allowed',
  });
});

app.delete('/mcp', (req, res) => {
  res.set('Allow', 'POST');
  res.status(405).json({
    error: 'Method not allowed',
  });
});

// Start HTTP server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[MCP] HTTP server running on port ${PORT}`);
  console.log(`[MCP] Backend: ${BACKEND_URL}`);
  console.log(`[MCP] Endpoint: /mcp`);
});
