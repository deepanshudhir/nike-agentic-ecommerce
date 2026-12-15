import { Router } from 'express';
import { z } from 'zod';
import { computeProductStatus, execute, queryAll, queryOne } from '../db/database';
import { authenticateAny, requirePermission } from '../auth/middleware';
import { logAudit } from '../auth/rbac';
import { Product } from '../types';

const router = Router();

router.get('/products', authenticateAny, requirePermission('products:read'), (req, res) => {
  const { category, status, search, warehouse } = req.query;
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (typeof category === 'string' && category && category !== 'ALL') {
    conditions.push('LOWER(category) = LOWER(?)');
    params.push(category);
  }
  if (typeof status === 'string' && status && status !== 'ALL') {
    conditions.push('UPPER(status) = UPPER(?)');
    params.push(status);
  }
  if (typeof warehouse === 'string' && warehouse && warehouse !== 'ALL') {
    conditions.push('UPPER(warehouse_location) = UPPER(?)');
    params.push(warehouse);
  }
  if (typeof search === 'string' && search.trim()) {
    conditions.push('(LOWER(name) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(colorway) LIKE ?)');
    const q = `%${search.trim().toLowerCase()}%`;
    params.push(q, q, q);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const products = queryAll<Product>(`SELECT * FROM products ${where} ORDER BY id DESC`, params);

  res.json({ count: products.length, products });
});

router.get('/products/:sku', authenticateAny, requirePermission('products:read'), (req, res) => {
  const product = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = UPPER(?)', [req.params.sku]);
  if (!product) {
    res.status(404).json({ error: `Product with SKU ${req.params.sku} not found` });
    return;
  }
  res.json({ product });
});

const createProductSchema = z.object({
  sku: z.string().min(2),
  name: z.string().min(2),
  brand: z.string().default('Nike'),
  category: z.string().min(2),
  gender: z.string().default('Unisex'),
  colorway: z.string().default('Black/White'),
  price: z.number().nonnegative(),
  cost_price: z.number().nonnegative().default(0),
  stock_qty: z.number().int().nonnegative().default(0),
  reorder_level: z.number().int().nonnegative().default(15),
  warehouse_location: z.string().default('WH-NA-01'),
  description: z.string().default(''),
});

router.post('/products', authenticateAny, requirePermission('products:write'), (req, res) => {
  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation failed', issues: parsed.error.issues });
    return;
  }

  const data = parsed.data;
  const existing = queryOne('SELECT id FROM products WHERE UPPER(sku) = UPPER(?)', [data.sku]);
  if (existing) {
    res.status(409).json({ error: `SKU ${data.sku} already exists` });
    return;
  }

  const status = computeProductStatus(data.stock_qty, data.reorder_level);
  execute(
    `INSERT INTO products (sku, name, brand, category, gender, colorway, price, cost_price, stock_qty, reorder_level, warehouse_location, status, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.sku.toUpperCase(),
      data.name,
      data.brand,
      data.category,
      data.gender,
      data.colorway,
      data.price,
      data.cost_price || Number((data.price * 0.45).toFixed(2)),
      data.stock_qty,
      data.reorder_level,
      data.warehouse_location,
      status,
      data.description,
    ]
  );

  const created = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = UPPER(?)', [data.sku]);
  logAudit({
    principal: req.principal,
    action: 'products:create',
    resource: `/api/products/${data.sku.toUpperCase()}`,
    details: `Created ${data.name} (stock: ${data.stock_qty})`,
    status: 'ALLOWED',
  });

  res.status(201).json({ product: created });
});

const updateProductSchema = z.object({
  name: z.string().min(2).optional(),
  category: z.string().min(2).optional(),
  gender: z.string().optional(),
  colorway: z.string().optional(),
  price: z.number().nonnegative().optional(),
  cost_price: z.number().nonnegative().optional(),
  stock_qty: z.number().int().nonnegative().optional(),
  reorder_level: z.number().int().nonnegative().optional(),
  warehouse_location: z.string().optional(),
  status: z.enum(['ACTIVE', 'LOW_STOCK', 'OUT_OF_STOCK', 'DISCONTINUED']).optional(),
  description: z.string().optional(),
});

router.patch('/products/:sku', authenticateAny, requirePermission('products:write'), (req, res) => {
  const existing = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = UPPER(?)', [req.params.sku]);
  if (!existing) {
    res.status(404).json({ error: `Product ${req.params.sku} not found` });
    return;
  }

  const parsed = updateProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation failed', issues: parsed.error.issues });
    return;
  }

  const u = parsed.data;
  const nextStock = u.stock_qty ?? existing.stock_qty;
  const nextReorder = u.reorder_level ?? existing.reorder_level;
  const nextStatus = u.status ?? computeProductStatus(nextStock, nextReorder, existing.status);

  execute(
    `UPDATE products SET
      name = ?, category = ?, gender = ?, colorway = ?, price = ?, cost_price = ?,
      stock_qty = ?, reorder_level = ?, warehouse_location = ?, status = ?, description = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
    [
      u.name ?? existing.name,
      u.category ?? existing.category,
      u.gender ?? existing.gender,
      u.colorway ?? existing.colorway,
      u.price ?? existing.price,
      u.cost_price ?? existing.cost_price,
      nextStock,
      nextReorder,
      u.warehouse_location ?? existing.warehouse_location,
      nextStatus,
      u.description ?? existing.description,
      existing.id,
    ]
  );

  const updated = queryOne<Product>('SELECT * FROM products WHERE id = ?', [existing.id]);
  logAudit({
    principal: req.principal,
    action: 'products:update',
    resource: `/api/products/${existing.sku}`,
    details: JSON.stringify(u),
    status: 'ALLOWED',
  });

  res.json({ product: updated });
});

router.post('/products/:sku/adjust-stock', authenticateAny, requirePermission('inventory:adjust'), (req, res) => {
  const existing = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = UPPER(?)', [req.params.sku]);
  if (!existing) {
    res.status(404).json({ error: `Product ${req.params.sku} not found` });
    return;
  }

  const delta = Number(req.body?.delta);
  const absolute = req.body?.stock_qty !== undefined ? Number(req.body.stock_qty) : undefined;
  if (Number.isNaN(delta) && (absolute === undefined || Number.isNaN(absolute))) {
    res.status(400).json({ error: 'Provide numeric delta or stock_qty' });
    return;
  }

  const nextStock = Math.max(0, absolute !== undefined ? Math.floor(absolute) : existing.stock_qty + Math.floor(delta));
  const nextStatus = computeProductStatus(nextStock, existing.reorder_level, existing.status);

  execute(`UPDATE products SET stock_qty = ?, status = ?, updated_at = datetime('now') WHERE id = ?`, [
    nextStock,
    nextStatus,
    existing.id,
  ]);

  const updated = queryOne<Product>('SELECT * FROM products WHERE id = ?', [existing.id]);
  logAudit({
    principal: req.principal,
    action: 'inventory:adjust',
    resource: `/api/products/${existing.sku}`,
    details: `Stock ${existing.stock_qty} -> ${nextStock}`,
    status: 'ALLOWED',
  });

  res.json({ product: updated });
});

router.delete('/products/:sku', authenticateAny, requirePermission('products:delete'), (req, res) => {
  const existing = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = UPPER(?)', [req.params.sku]);
  if (!existing) {
    res.status(404).json({ error: `Product ${req.params.sku} not found` });
    return;
  }

  execute('DELETE FROM products WHERE id = ?', [existing.id]);
  logAudit({
    principal: req.principal,
    action: 'products:delete',
    resource: `/api/products/${existing.sku}`,
    details: `Deleted ${existing.name}`,
    status: 'ALLOWED',
  });

  res.json({ deleted: true, sku: existing.sku });
});

router.get('/sales', authenticateAny, requirePermission('sales:read'), (_req, res) => {
  const sales = queryAll(
    `SELECT s.*, p.name as product_name, p.category
     FROM sales s
     LEFT JOIN products p ON p.id = s.product_id
     ORDER BY s.sold_at DESC`
  );
  res.json({ count: sales.length, sales });
});

router.get('/analytics/summary', authenticateAny, requirePermission('products:read'), (_req, res) => {
  const kpis = queryOne<{
    total_skus: number;
    total_units: number;
    inventory_retail_value: number;
    inventory_cost_value: number;
    low_stock_count: number;
    out_of_stock_count: number;
  }>(`
    SELECT
      COUNT(*) as total_skus,
      COALESCE(SUM(stock_qty), 0) as total_units,
      ROUND(COALESCE(SUM(price * stock_qty), 0), 2) as inventory_retail_value,
      ROUND(COALESCE(SUM(cost_price * stock_qty), 0), 2) as inventory_cost_value,
      SUM(CASE WHEN status = 'LOW_STOCK' THEN 1 ELSE 0 END) as low_stock_count,
      SUM(CASE WHEN status = 'OUT_OF_STOCK' THEN 1 ELSE 0 END) as out_of_stock_count
    FROM products
  `);

  const salesTotals = queryOne<{ total_orders: number; total_units_sold: number; total_revenue: number }>(`
    SELECT
      COUNT(*) as total_orders,
      COALESCE(SUM(quantity), 0) as total_units_sold,
      ROUND(COALESCE(SUM(total_amount), 0), 2) as total_revenue
    FROM sales
  `);

  const byCategory = queryAll(`
    SELECT
      category,
      COUNT(*) as sku_count,
      SUM(stock_qty) as total_stock,
      ROUND(SUM(price * stock_qty), 2) as stock_value
    FROM products
    GROUP BY category
    ORDER BY stock_value DESC
  `);

  const revenueByChannel = queryAll(`
    SELECT channel, COUNT(*) as orders, SUM(quantity) as units, ROUND(SUM(total_amount), 2) as revenue
    FROM sales
    GROUP BY channel
    ORDER BY revenue DESC
  `);

  const revenueByRegion = queryAll(`
    SELECT region, COUNT(*) as orders, SUM(quantity) as units, ROUND(SUM(total_amount), 2) as revenue
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC
  `);

  res.json({
    kpis: { ...kpis, ...salesTotals },
    byCategory,
    revenueByChannel,
    revenueByRegion,
  });
});

export default router;
