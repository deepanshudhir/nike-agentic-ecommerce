import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { computeProductStatus, execute, queryAll, queryOne } from '../db/database';
import { authenticateAgentOnly, authenticateAny, requirePermission, signAgentToken } from '../auth/middleware';
import { logAudit, ROLE_PERMISSIONS } from '../auth/rbac';
import { AgentRole, Product } from '../types';

const router = Router();

const agentLoginSchema = z.object({
  agentId: z.string().min(2),
  apiKey: z.string().min(4),
});

/**
 * Agent Login Endpoint: exchanges agentId + apiKey for a short-lived scoped Agent JWT.
 */
router.post('/auth/login', (req, res) => {
  const parsed = agentLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide agentId and apiKey' });
    return;
  }

  const { agentId, apiKey } = parsed.data;
  const agent = queryOne<{
    id: number;
    agent_id: string;
    name: string;
    api_key_hash: string;
    role: AgentRole;
    description: string;
    active: number;
  }>('SELECT * FROM agents WHERE agent_id = ?', [agentId]);

  if (!agent || agent.active !== 1 || !bcrypt.compareSync(apiKey, agent.api_key_hash)) {
    logAudit({
      actorType: 'AGENT',
      actorId: agentId,
      actorRole: 'UNKNOWN',
      action: 'agent:login',
      resource: '/api/agent/auth/login',
      details: 'Invalid agent credentials or inactive agent',
      status: 'DENIED',
    });
    res.status(401).json({ error: 'Invalid agent credentials' });
    return;
  }

  const token = signAgentToken(agent);
  logAudit({
    actorType: 'AGENT',
    actorId: agent.agent_id,
    actorRole: agent.role,
    action: 'agent:login',
    resource: '/api/agent/auth/login',
    details: 'Agent token issued',
    status: 'ALLOWED',
  });

  res.json({
    token,
    expiresIn: '6h',
    agent: {
      agentId: agent.agent_id,
      name: agent.name,
      role: agent.role,
      permissions: ROLE_PERMISSIONS[agent.role],
    },
  });
});

/**
 * Public Agentic Discovery Manifest (tells AI agents how to authenticate & query JSON endpoints)
 */
router.get('/manifest', (_req, res) => {
  res.json({
    platform: 'Nike Agentic E-Commerce Inventory API',
    version: '1.0.0',
    brand: 'Nike',
    authentication: {
      loginEndpoint: '/api/agent/auth/login',
      method: 'POST',
      bodySchema: { agentId: 'string', apiKey: 'string' },
      header: 'Authorization: Bearer <agent_jwt>',
    },
    endpoints: [
      { path: '/api/agent/catalog', method: 'GET', scope: 'products:read', description: 'Clean JSON Nike product catalog' },
      { path: '/api/agent/inventory', method: 'GET', scope: 'products:read', description: 'Warehouse stock & low-stock alerts' },
      { path: '/api/agent/sales', method: 'GET', scope: 'sales:read', description: 'Sales transactions & revenue summary' },
      { path: '/api/agent/inventory/adjust', method: 'POST', scope: 'inventory:adjust', description: 'Adjust SKU stock quantity' },
      { path: '/api/agent/catalog', method: 'POST', scope: 'products:write', description: 'Create or update Nike SKU' },
      { path: '/api/agent/catalog/:sku', method: 'DELETE', scope: 'products:delete', description: 'Delete Nike SKU (AGENT_ADMIN only)' },
    ],
  });
});

/**
 * Agentic JSON Catalog
 */
router.get('/catalog', authenticateAny, requirePermission('products:read'), (req, res) => {
  const { category, status, limit = '50', offset = '0' } = req.query;
  const conds: string[] = [];
  const params: (string | number)[] = [];

  if (typeof category === 'string' && category && category !== 'ALL') {
    conds.push('LOWER(category) = LOWER(?)');
    params.push(category);
  }
  if (typeof status === 'string' && status && status !== 'ALL') {
    conds.push('UPPER(status) = UPPER(?)');
    params.push(status);
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const lim = Math.min(Number(limit) || 50, 200);
  const off = Math.max(Number(offset) || 0, 0);

  const items = queryAll<Product>(`SELECT * FROM products ${where} ORDER BY id ASC LIMIT ? OFFSET ?`, [
    ...params,
    lim,
    off,
  ]);

  res.json({
    schema: 'nike.agentic.catalog.v1',
    actor: req.principal,
    count: items.length,
    items: items.map((p) => ({
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      category: p.category,
      gender: p.gender,
      colorway: p.colorway,
      pricing: { retail: p.price, cost: p.cost_price, currency: 'USD' },
      inventory: {
        stockQty: p.stock_qty,
        reorderLevel: p.reorder_level,
        warehouse: p.warehouse_location,
        status: p.status,
      },
      description: p.description,
      updatedAt: p.updated_at,
    })),
  });
});

/**
 * Agentic JSON Inventory Health
 */
router.get('/inventory', authenticateAny, requirePermission('products:read'), (req, res) => {
  const lowStock = queryAll<Product>('SELECT * FROM products WHERE stock_qty <= reorder_level ORDER BY stock_qty ASC');
  const byWarehouse = queryAll(
    `SELECT warehouse_location as warehouse, COUNT(*) as sku_count, SUM(stock_qty) as total_units, ROUND(SUM(price * stock_qty), 2) as retail_value
     FROM products GROUP BY warehouse_location`
  );

  res.json({
    schema: 'nike.agentic.inventory.v1',
    actor: req.principal,
    alerts: {
      lowAndOutOfStockCount: lowStock.length,
      items: lowStock.map((p) => ({
        sku: p.sku,
        name: p.name,
        stockQty: p.stock_qty,
        reorderLevel: p.reorder_level,
        status: p.status,
        warehouse: p.warehouse_location,
      })),
    },
    warehouses: byWarehouse,
  });
});

/**
 * Agentic JSON Sales
 */
router.get('/sales', authenticateAny, requirePermission('sales:read'), (req, res) => {
  const sales = queryAll(
    `SELECT s.order_ref, s.sku, p.name as product_name, p.category, s.quantity, s.unit_price, s.total_amount, s.channel, s.region, s.sold_at
     FROM sales s LEFT JOIN products p ON p.id = s.product_id ORDER BY s.sold_at DESC`
  );
  const totals = queryOne<{ orders: number; units: number; revenue: number }>(
    'SELECT COUNT(*) as orders, COALESCE(SUM(quantity), 0) as units, ROUND(COALESCE(SUM(total_amount), 0), 2) as revenue FROM sales'
  );

  res.json({
    schema: 'nike.agentic.sales.v1',
    actor: req.principal,
    summary: totals,
    transactions: sales,
  });
});

/**
 * Agentic Stock Adjustment (requires AGENT_OPERATOR / AGENT_ADMIN / INVENTORY_MANAGER / ADMIN)
 */
router.post('/inventory/adjust', authenticateAgentOnly, requirePermission('inventory:adjust'), (req, res) => {
  const sku = String(req.body?.sku || '').trim().toUpperCase();
  const delta = req.body?.delta !== undefined ? Number(req.body.delta) : undefined;
  const stockQty = req.body?.stockQty !== undefined ? Number(req.body.stockQty) : undefined;

  if (!sku || (delta === undefined && stockQty === undefined)) {
    res.status(400).json({ error: 'Provide sku and either delta or stockQty' });
    return;
  }

  const existing = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = ?', [sku]);
  if (!existing) {
    res.status(404).json({ error: `SKU ${sku} not found` });
    return;
  }

  const nextStock = Math.max(0, stockQty !== undefined ? Math.floor(stockQty) : existing.stock_qty + Math.floor(delta!));
  const nextStatus = computeProductStatus(nextStock, existing.reorder_level, existing.status);

  execute(`UPDATE products SET stock_qty = ?, status = ?, updated_at = datetime('now') WHERE id = ?`, [
    nextStock,
    nextStatus,
    existing.id,
  ]);

  const updated = queryOne<Product>('SELECT * FROM products WHERE id = ?', [existing.id]);
  logAudit({
    principal: req.principal,
    action: 'agent:inventory:adjust',
    resource: `/api/agent/inventory/adjust`,
    details: `${sku}: ${existing.stock_qty} -> ${nextStock}`,
    status: 'ALLOWED',
  });

  res.json({ schema: 'nike.agentic.mutation.v1', product: updated });
});

/**
 * Agentic Catalog Upsert (requires AGENT_OPERATOR / AGENT_ADMIN)
 */
router.post('/catalog', authenticateAgentOnly, requirePermission('products:write'), (req, res) => {
  const b = req.body || {};
  const sku = String(b.sku || '').trim().toUpperCase();
  if (!sku || !b.name || b.price === undefined) {
    res.status(400).json({ error: 'Provide sku, name, and price' });
    return;
  }

  const existing = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = ?', [sku]);
  const stock = Math.max(0, Math.floor(Number(b.stockQty ?? b.stock_qty ?? existing?.stock_qty ?? 0)));
  const reorder = Math.max(0, Math.floor(Number(b.reorderLevel ?? b.reorder_level ?? existing?.reorder_level ?? 15)));
  const status = computeProductStatus(stock, reorder, existing?.status);

  if (existing) {
    execute(
      `UPDATE products SET name = ?, category = ?, price = ?, stock_qty = ?, reorder_level = ?, warehouse_location = ?, status = ?, updated_at = datetime('now') WHERE id = ?`,
      [
        b.name,
        b.category ?? existing.category,
        Number(b.price),
        stock,
        reorder,
        b.warehouse ?? existing.warehouse_location,
        status,
        existing.id,
      ]
    );
  } else {
    execute(
      `INSERT INTO products (sku, name, brand, category, gender, colorway, price, cost_price, stock_qty, reorder_level, warehouse_location, status, description)
       VALUES (?, ?, 'Nike', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sku,
        b.name,
        b.category || 'Lifestyle',
        b.gender || 'Unisex',
        b.colorway || 'Black/White',
        Number(b.price),
        Number(b.costPrice || Number(b.price) * 0.45),
        stock,
        reorder,
        b.warehouse || 'WH-NA-01',
        status,
        b.description || 'Upserted by AI Agent',
      ]
    );
  }

  const product = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = ?', [sku]);
  logAudit({
    principal: req.principal,
    action: 'agent:catalog:upsert',
    resource: `/api/agent/catalog/${sku}`,
    details: `${existing ? 'Updated' : 'Created'} ${sku}`,
    status: 'ALLOWED',
  });

  res.status(existing ? 200 : 201).json({ schema: 'nike.agentic.mutation.v1', product });
});

router.delete('/catalog/:sku', authenticateAgentOnly, requirePermission('products:delete'), (req, res) => {
  const sku = req.params.sku.toUpperCase();
  const existing = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = ?', [sku]);
  if (!existing) {
    res.status(404).json({ error: `SKU ${sku} not found` });
    return;
  }

  execute('DELETE FROM products WHERE id = ?', [existing.id]);
  logAudit({
    principal: req.principal,
    action: 'agent:catalog:delete',
    resource: `/api/agent/catalog/${sku}`,
    details: `Deleted ${sku}`,
    status: 'ALLOWED',
  });

  res.json({ deleted: true, sku });
});

/**
 * Admin management of registered AI agents
 */
router.get('/agents', authenticateAny, requirePermission('agents:manage'), (_req, res) => {
  const agents = queryAll('SELECT id, agent_id, name, role, description, active, created_at FROM agents ORDER BY id ASC');
  res.json({ agents });
});

export default router;
