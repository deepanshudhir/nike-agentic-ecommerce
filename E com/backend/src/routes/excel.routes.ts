import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { authenticateAny, requirePermission } from '../auth/middleware';
import { computeProductStatus, execute, queryAll, queryOne } from '../db/database';
import { logAudit } from '../auth/rbac';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.post('/upload', authenticateAny, requirePermission('excel:upload'), upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded. Attach .xlsx or .csv under field name "file".' });
    return;
  }

  try {
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      res.status(400).json({ error: 'Uploaded spreadsheet has no sheets' });
      return;
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheetName]);
    if (rows.length === 0) {
      res.status(400).json({ error: 'Spreadsheet is empty' });
      return;
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const sku = String(r.sku ?? r.SKU ?? '').trim().toUpperCase();
      const name = String(r.name ?? r.Name ?? r.product_name ?? '').trim();
      const category = String(r.category ?? r.Category ?? 'Lifestyle').trim();
      const gender = String(r.gender ?? r.Gender ?? 'Unisex').trim();
      const colorway = String(r.colorway ?? r.Colorway ?? 'Black/White').trim();
      const price = Number(r.price ?? r.Price ?? 0);
      const costPrice = Number(r.cost_price ?? r.CostPrice ?? (price ? price * 0.45 : 0));
      const stockQty = Math.max(0, Math.floor(Number(r.stock_qty ?? r.Stock ?? r.stock ?? 0)));
      const reorderLevel = Math.max(0, Math.floor(Number(r.reorder_level ?? r.ReorderLevel ?? 15)));
      const warehouse = String(r.warehouse_location ?? r.Warehouse ?? 'WH-NA-01').trim();
      const description = String(r.description ?? r.Description ?? '').trim();

      if (!sku || !name || Number.isNaN(price)) {
        skipped++;
        errors.push(`Row ${i + 2}: missing required sku, name, or valid price`);
        continue;
      }

      const existing = queryOne<{ id: number; status: string }>('SELECT id, status FROM products WHERE UPPER(sku) = ?', [
        sku,
      ]);
      const status = computeProductStatus(stockQty, reorderLevel, existing?.status);

      if (existing) {
        execute(
          `UPDATE products SET
            name = ?, category = ?, gender = ?, colorway = ?, price = ?, cost_price = ?,
            stock_qty = ?, reorder_level = ?, warehouse_location = ?, status = ?, description = ?,
            updated_at = datetime('now')
           WHERE id = ?`,
          [name, category, gender, colorway, price, costPrice, stockQty, reorderLevel, warehouse, status, description, existing.id]
        );
        updated++;
      } else {
        execute(
          `INSERT INTO products (sku, name, brand, category, gender, colorway, price, cost_price, stock_qty, reorder_level, warehouse_location, status, description)
           VALUES (?, ?, 'Nike', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [sku, name, category, gender, colorway, price, costPrice, stockQty, reorderLevel, warehouse, status, description]
        );
        created++;
      }
    }

    logAudit({
      principal: req.principal,
      action: 'excel:upload',
      resource: '/api/excel/upload',
      details: `File ${req.file.originalname}: created=${created}, updated=${updated}, skipped=${skipped}`,
      status: 'ALLOWED',
    });

    res.json({
      filename: req.file.originalname,
      totalRows: rows.length,
      created,
      updated,
      skipped,
      errors,
    });
  } catch (err) {
    res.status(400).json({ error: `Failed to parse spreadsheet: ${(err as Error).message}` });
  }
});

router.get('/download', authenticateAny, requirePermission('excel:download'), (req, res) => {
  const type = String(req.query.type || 'inventory').toLowerCase();
  const format = String(req.query.format || 'xlsx').toLowerCase() === 'csv' ? 'csv' : 'xlsx';
  const category = typeof req.query.category === 'string' ? req.query.category : '';

  let rows: Record<string, unknown>[] = [];
  let sheetName = 'Nike_Inventory';
  let fileBase = 'nike_inventory';

  if (type === 'sales') {
    sheetName = 'Nike_Sales';
    fileBase = 'nike_sales';
    rows = queryAll(
      `SELECT s.order_ref, s.sku, p.name as product_name, p.category, s.quantity, s.unit_price, s.total_amount, s.channel, s.region, s.sold_at
       FROM sales s LEFT JOIN products p ON p.id = s.product_id ORDER BY s.sold_at DESC`
    );
  } else if (type === 'low_stock') {
    sheetName = 'Nike_Low_Stock';
    fileBase = 'nike_low_stock';
    rows = queryAll(
      `SELECT sku, name, category, colorway, price, stock_qty, reorder_level, warehouse_location, status
       FROM products WHERE stock_qty <= reorder_level ORDER BY stock_qty ASC`
    );
  } else {
    const where = category && category !== 'ALL' ? 'WHERE LOWER(category) = LOWER(?)' : '';
    const params = category && category !== 'ALL' ? [category] : [];
    rows = queryAll(
      `SELECT sku, name, brand, category, gender, colorway, price, cost_price, stock_qty, reorder_level, warehouse_location, status, description
       FROM products ${where} ORDER BY id ASC`,
      params
    );
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  logAudit({
    principal: req.principal,
    action: 'excel:download',
    resource: `/api/excel/download?type=${type}&format=${format}`,
    details: `Exported ${rows.length} rows`,
    status: 'ALLOWED',
  });

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.${format}"`);
    res.send(csv);
    return;
  }

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.xlsx"`);
  res.send(buffer);
});

export default router;
