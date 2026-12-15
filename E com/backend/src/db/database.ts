import initSqlJs, { Database as SqlJsDatabase, SqlValue } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env';

let dbInstance: SqlJsDatabase | null = null;
let persistDisabled = false;

export async function initDatabase(customPath?: string): Promise<SqlJsDatabase> {
  if (dbInstance && !customPath) return dbInstance;

  const SQL = await initSqlJs();
  const targetPath = customPath || env.databasePath;
  persistDisabled = targetPath === ':memory:';

  if (!persistDisabled) {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(targetPath)) {
      const fileBuffer = fs.readFileSync(targetPath);
      dbInstance = new SQL.Database(fileBuffer);
    } else {
      dbInstance = new SQL.Database();
    }
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run('PRAGMA foreign_keys = ON;');
  const schemaSql = fs.readFileSync(path.resolve(__dirname, 'schema.sql'), 'utf-8');
  dbInstance.exec(schemaSql);
  saveDatabase(targetPath);

  return dbInstance;
}

export function getDb(): SqlJsDatabase {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

export function saveDatabase(customPath?: string): void {
  if (!dbInstance || persistDisabled) return;
  const targetPath = customPath || env.databasePath;
  const data = dbInstance.export();
  fs.writeFileSync(targetPath, Buffer.from(data));
}

export function queryAll<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export function queryOne<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function execute(sql: string, params: SqlValue[] = []): { changes: number; lastInsertRowid: number } {
  const db = getDb();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
  const changes = db.getRowsModified();
  const lastIdRow = queryOne<{ id: number }>('SELECT last_insert_rowid() as id');
  saveDatabase();
  return { changes, lastInsertRowid: lastIdRow?.id ?? 0 };
}

export function computeProductStatus(
  stockQty: number,
  reorderLevel: number,
  currentStatus?: string
): 'ACTIVE' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'DISCONTINUED' {
  if (currentStatus === 'DISCONTINUED') return 'DISCONTINUED';
  if (stockQty <= 0) return 'OUT_OF_STOCK';
  if (stockQty <= reorderLevel) return 'LOW_STOCK';
  return 'ACTIVE';
}
