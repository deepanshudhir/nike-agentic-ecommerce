import { Router } from 'express';
import { authenticateAny, requirePermission } from '../auth/middleware';
import { hasPermission, logAudit } from '../auth/rbac';
import { computeProductStatus, execute, queryAll, queryOne } from '../db/database';
import { env } from '../config/env';
import {
  isGeminiConfigured,
  parseCrudPrompt,
  parseDashboardPrompt,
  parseTransferPrompt,
  validateReadOnlySql,
} from '../services/gemini.service';
import { Product } from '../types';

const router = Router();

router.get('/status', authenticateAny, (_req, res) => {
  res.json({
    geminiConfigured: isGeminiConfigured(),
    model: env.geminiModel,
    mode: isGeminiConfigured() ? 'LIVE_GEMINI_LLM' : 'SMART_FALLBACK_PARSER',
  });
});

router.post('/crud', authenticateAny, async (req, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) {
    res.status(400).json({ error: 'Prompt text is required' });
    return;
  }

  const intent = await parseCrudPrompt(prompt);
  const principal = req.principal!;

  // Strict RBAC check based on parsed operation
  if (intent.operation === 'CREATE' || intent.operation === 'UPDATE') {
    if (!hasPermission(principal.role, 'products:write')) {
      logAudit({
        principal,
        action: `prompt:${intent.operation.toLowerCase()}`,
        resource: '/api/prompt/crud',
        details: `Denied prompt "${prompt}" for role ${principal.role}`,
        status: 'DENIED',
      });
      res.status(403).json({
        error: `Forbidden: Role ${principal.role} cannot perform ${intent.operation} operations via prompt.`,
        intent,
      });
      return;
    }
  }

  if (intent.operation === 'DELETE') {
    if (!hasPermission(principal.role, 'products:delete')) {
      logAudit({
        principal,
        action: 'prompt:delete',
        resource: '/api/prompt/crud',
        details: `Denied delete prompt "${prompt}" for role ${principal.role}`,
        status: 'DENIED',
      });
      res.status(403).json({
        error: `Forbidden: Role ${principal.role} cannot delete products. Only ADMIN can delete.`,
        intent,
      });
      return;
    }
  }

  // Execute operation
  if (intent.operation === 'READ') {
    const conds: string[] = [];
    const params: (string | number)[] = [];
    if (intent.sku) {
      conds.push('UPPER(sku) = UPPER(?)');
      params.push(intent.sku);
    }
    if (intent.filters?.category) {
      conds.push('LOWER(category) = LOWER(?)');
      params.push(intent.filters.category);
    }
    if (intent.filters?.status) {
      conds.push('UPPER(status) = UPPER(?)');
      params.push(intent.filters.status);
    }
    if (intent.filters?.maxPrice !== undefined) {
      conds.push('price <= ?');
      params.push(intent.filters.maxPrice);
    }
    if (intent.filters?.search) {
      conds.push('(LOWER(name) LIKE ? OR LOWER(sku) LIKE ?)');
      const s = `%${intent.filters.search.toLowerCase()}%`;
      params.push(s, s);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const rows = queryAll<Product>(`SELECT * FROM products ${where} ORDER BY id DESC`, params);

    logAudit({
      principal,
      action: 'prompt:read',
      resource: '/api/prompt/crud',
      details: `${prompt} -> ${rows.length} rows`,
      status: 'ALLOWED',
    });

    res.json({ intent, affectedCount: rows.length, products: rows });
    return;
  }

  if (intent.operation === 'CREATE') {
    const d = intent.data || {};
    const sku = (d.sku || intent.sku || `NK-${Date.now().toString().slice(-5)}`).toUpperCase();
    const existing = queryOne('SELECT id FROM products WHERE UPPER(sku) = ?', [sku]);
    if (existing) {
      res.status(409).json({ error: `SKU ${sku} already exists`, intent });
      return;
    }
    const price = Number(d.price ?? 135);
    const stock = Math.max(0, Math.floor(Number(d.stock_qty ?? 25)));
    const reorder = Math.max(0, Math.floor(Number(d.reorder_level ?? 15)));
    const status = computeProductStatus(stock, reorder);

    execute(
      `INSERT INTO products (sku, name, brand, category, gender, colorway, price, cost_price, stock_qty, reorder_level, warehouse_location, status, description)
       VALUES (?, ?, 'Nike', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sku,
        d.name || 'Nike New Release',
        d.category || 'Lifestyle',
        d.gender || 'Unisex',
        d.colorway || 'Black/White',
        price,
        d.cost_price || Number((price * 0.45).toFixed(2)),
        stock,
        reorder,
        d.warehouse_location || 'WH-NA-01',
        status,
        d.description || 'Added via Gemini Prompt CRUD',
      ]
    );
    const created = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = ?', [sku]);
    logAudit({
      principal,
      action: 'prompt:create',
      resource: `/api/products/${sku}`,
      details: prompt,
      status: 'ALLOWED',
    });
    res.status(201).json({ intent, product: created });
    return;
  }

  if (intent.operation === 'UPDATE') {
    const targetSku = (intent.sku || intent.data?.sku || '').toUpperCase();
    if (!targetSku) {
      res.status(400).json({ error: 'Please specify a Nike SKU (e.g. NK-AJ1-CHI) to update.', intent });
      return;
    }
    const existing = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = ?', [targetSku]);
    if (!existing) {
      res.status(404).json({ error: `Product SKU ${targetSku} not found`, intent });
      return;
    }
    const d = intent.data || {};
    const nextStock = d.stock_qty !== undefined ? Math.max(0, Math.floor(d.stock_qty)) : existing.stock_qty;
    const nextReorder = d.reorder_level ?? existing.reorder_level;
    const nextStatus = computeProductStatus(nextStock, nextReorder, existing.status);

    execute(
      `UPDATE products SET
        name = ?, category = ?, price = ?, stock_qty = ?, reorder_level = ?, warehouse_location = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        d.name ?? existing.name,
        d.category ?? existing.category,
        d.price ?? existing.price,
        nextStock,
        nextReorder,
        d.warehouse_location ?? existing.warehouse_location,
        nextStatus,
        existing.id,
      ]
    );
    const updated = queryOne<Product>('SELECT * FROM products WHERE id = ?', [existing.id]);
    logAudit({
      principal,
      action: 'prompt:update',
      resource: `/api/products/${targetSku}`,
      details: prompt,
      status: 'ALLOWED',
    });
    res.json({ intent, product: updated });
    return;
  }

  if (intent.operation === 'DELETE') {
    const targetSku = (intent.sku || '').toUpperCase();
    if (!targetSku) {
      res.status(400).json({ error: 'Please specify a Nike SKU (e.g. NK-FREE-MET5) to delete.', intent });
      return;
    }
    const existing = queryOne<Product>('SELECT * FROM products WHERE UPPER(sku) = ?', [targetSku]);
    if (!existing) {
      res.status(404).json({ error: `Product SKU ${targetSku} not found`, intent });
      return;
    }
    execute('DELETE FROM products WHERE id = ?', [existing.id]);
    logAudit({
      principal,
      action: 'prompt:delete',
      resource: `/api/products/${targetSku}`,
      details: prompt,
      status: 'ALLOWED',
    });
    res.json({ intent, deleted: true, sku: targetSku });
  }
});

router.post('/transfer', authenticateAny, requirePermission('prompt:transfer'), async (req, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) {
    res.status(400).json({ error: 'Prompt text is required' });
    return;
  }

  const intent = await parseTransferPrompt(prompt);
  if (intent.action === 'UPLOAD_GUIDE' && !hasPermission(req.principal!.role, 'excel:upload')) {
    res.status(403).json({
      error: `Role ${req.principal!.role} is read-only and cannot upload inventory.`,
      intent,
    });
    return;
  }

  const downloadUrl =
    intent.action === 'DOWNLOAD'
      ? `/api/excel/download?type=${intent.type}&format=${intent.format}${intent.category ? `&category=${encodeURIComponent(intent.category)}` : ''}`
      : null;

  logAudit({
    principal: req.principal,
    action: `prompt:transfer:${intent.action.toLowerCase()}`,
    resource: '/api/prompt/transfer',
    details: prompt,
    status: 'ALLOWED',
  });

  res.json({ intent, downloadUrl });
});

router.post('/dashboard', authenticateAny, requirePermission('prompt:dashboard'), async (req, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) {
    res.status(400).json({ error: 'Dashboard prompt is required' });
    return;
  }

  const intent = await parseDashboardPrompt(prompt);
  if (!validateReadOnlySql(intent.sqlQuery)) {
    res.status(400).json({ error: 'Generated query failed read-only safety validation', intent });
    return;
  }

  let primaryData: Record<string, unknown>[] = [];
  let secondaryData: Record<string, unknown>[] = [];

  try {
    primaryData = queryAll(intent.sqlQuery);
    if (intent.secondarySqlQuery && validateReadOnlySql(intent.secondarySqlQuery)) {
      secondaryData = queryAll(intent.secondarySqlQuery);
    }
  } catch (err) {
    res.status(400).json({ error: `Failed to execute generated analytics query: ${(err as Error).message}`, intent });
    return;
  }

  logAudit({
    principal: req.principal,
    action: 'prompt:dashboard',
    resource: '/api/prompt/dashboard',
    details: prompt,
    status: 'ALLOWED',
  });

  res.json({
    intent,
    primaryData,
    secondaryData,
  });
});

export default router;
