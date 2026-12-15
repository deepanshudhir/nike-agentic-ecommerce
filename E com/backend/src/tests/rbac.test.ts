import assert from 'node:assert/strict';
import http from 'node:http';
import { initDatabase } from '../db/database';
import { seedDatabase } from '../db/seed';
import { createApp } from '../index';

async function runTests() {
  await initDatabase(':memory:');
  await seedDatabase(true);

  const app = createApp();
  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 4000;
  const baseUrl = `http://localhost:${port}`;

  async function api(path: string, options: RequestInit = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
  }

  try {
    // 1. Human Logins
    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@nike-ops.local', password: 'Admin@123' }),
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.body.token as string;

    const managerLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'manager@nike-ops.local', password: 'Manager@123' }),
    });
    assert.equal(managerLogin.status, 200);
    const managerToken = managerLogin.body.token as string;

    const analystLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'analyst@nike-ops.local', password: 'Analyst@123' }),
    });
    assert.equal(analystLogin.status, 200);
    const analystToken = analystLogin.body.token as string;

    // 2. Analyst cannot mutate or delete products, but CAN read & run prompt dashboards
    const analystWrite = await api('/api/products', {
      method: 'POST',
      headers: { Authorization: `Bearer ${analystToken}` },
      body: JSON.stringify({ sku: 'NK-TEST-99', name: 'Blocked Shoe', category: 'Running', price: 100 }),
    });
    assert.equal(analystWrite.status, 403);

    const analystPromptDash = await api('/api/prompt/dashboard', {
      method: 'POST',
      headers: { Authorization: `Bearer ${analystToken}` },
      body: JSON.stringify({ prompt: 'Show revenue by channel' }),
    });
    assert.equal(analystPromptDash.status, 200);
    assert.ok(Array.isArray(analystPromptDash.body.primaryData));

    // 3. Manager CAN adjust stock & use Prompt CRUD create/update, but CANNOT delete
    const managerStock = await api('/api/products/NK-AJ1-CHI/adjust-stock', {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({ stock_qty: 55 }),
    });
    assert.equal(managerStock.status, 200);
    assert.equal(managerStock.body.product.stock_qty, 55);

    const managerDelete = await api('/api/products/NK-AJ1-CHI', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${managerToken}` },
    });
    assert.equal(managerDelete.status, 403);

    // 4. Admin CAN create & delete via Prompt CRUD
    const adminCreate = await api('/api/prompt/crud', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ prompt: 'Add Nike Test Runner SKU NK-RUN-777 Running $165 30 units' }),
    });
    assert.equal(adminCreate.status, 201);

    const adminDelete = await api('/api/prompt/crud', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ prompt: 'Delete SKU NK-RUN-777' }),
    });
    assert.equal(adminDelete.status, 200);

    // 5. Agent Login & RBAC
    const roAgentLogin = await api('/api/agent/auth/login', {
      method: 'POST',
      body: JSON.stringify({ agentId: 'nike-analyst-agent', apiKey: 'nike-agent-ro-2026-secret' }),
    });
    assert.equal(roAgentLogin.status, 200);
    const roToken = roAgentLogin.body.token as string;

    const roCatalog = await api('/api/agent/catalog', {
      headers: { Authorization: `Bearer ${roToken}` },
    });
    assert.equal(roCatalog.status, 200);
    assert.ok(roCatalog.body.items.length >= 18);

    const roAdjustBlocked = await api('/api/agent/inventory/adjust', {
      method: 'POST',
      headers: { Authorization: `Bearer ${roToken}` },
      body: JSON.stringify({ sku: 'NK-AM90-BLK', delta: 5 }),
    });
    assert.equal(roAdjustBlocked.status, 403);

    const opAgentLogin = await api('/api/agent/auth/login', {
      method: 'POST',
      body: JSON.stringify({ agentId: 'nike-ops-agent', apiKey: 'nike-agent-op-2026-secret' }),
    });
    assert.equal(opAgentLogin.status, 200);
    const opToken = opAgentLogin.body.token as string;

    const opAdjust = await api('/api/agent/inventory/adjust', {
      method: 'POST',
      headers: { Authorization: `Bearer ${opToken}` },
      body: JSON.stringify({ sku: 'NK-AM90-BLK', delta: 10 }),
    });
    assert.equal(opAdjust.status, 200);

    console.log('ALL BACKEND RBAC, PROMPT & AGENT TESTS PASSED!');
  } finally {
    server.close();
  }
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
