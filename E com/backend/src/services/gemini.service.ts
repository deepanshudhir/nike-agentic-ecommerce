import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env';

let genAI: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(env.geminiApiKey && env.geminiApiKey !== 'your-google-gemini-api-key');
}

function getClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  if (!genAI) {
    genAI = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return genAI;
}

export interface CrudIntent {
  operation: 'CREATE' | 'READ' | 'UPDATE' | 'DELETE';
  sku?: string;
  filters?: {
    category?: string;
    status?: string;
    maxPrice?: number;
    search?: string;
  };
  data?: {
    sku?: string;
    name?: string;
    category?: string;
    gender?: string;
    colorway?: string;
    price?: number;
    cost_price?: number;
    stock_qty?: number;
    reorder_level?: number;
    warehouse_location?: string;
    description?: string;
  };
  explanation: string;
  engine: 'gemini' | 'fallback';
}

export interface TransferIntent {
  action: 'DOWNLOAD' | 'UPLOAD_GUIDE';
  type: 'inventory' | 'sales' | 'low_stock';
  format: 'xlsx' | 'csv';
  category?: string;
  explanation: string;
  engine: 'gemini' | 'fallback';
}

export interface DashboardIntent {
  title: string;
  summary: string;
  chartType: 'bar' | 'line' | 'pie' | 'area';
  sqlQuery: string;
  xKey: string;
  yKey: string;
  secondaryTitle?: string;
  secondaryChartType?: 'bar' | 'line' | 'pie' | 'area';
  secondarySqlQuery?: string;
  secondaryXKey?: string;
  secondaryYKey?: string;
  insights: string[];
  engine: 'gemini' | 'fallback';
}

const DB_SCHEMA_CONTEXT = `
SQLite Tables:
1. products(id, sku, name, brand, category, gender, colorway, price, cost_price, stock_qty, reorder_level, warehouse_location, status, description, created_at, updated_at)
   - categories: 'Running', 'Basketball', 'Lifestyle', 'Training', 'Football', 'Apparel'
   - status: 'ACTIVE', 'LOW_STOCK', 'OUT_OF_STOCK', 'DISCONTINUED'
2. sales(id, order_ref, product_id, sku, quantity, unit_price, total_amount, channel, region, sold_at)
   - channel: 'D2C_WEB', 'NIKE_APP', 'FLAGSHIP', 'WHOLESALE'
   - region: 'North America', 'EMEA', 'APAC', 'LATAM'
`;

async function callGeminiJson<T>(systemInstruction: string, userPrompt: string): Promise<T | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const response = await client.models.generateContent({
      model: env.geminiModel,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    });
    const text = response.text;
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch (err) {
    console.warn('[Gemini] Falling back due to API error:', (err as Error).message);
    return null;
  }
}

export async function parseCrudPrompt(prompt: string): Promise<CrudIntent> {
  const system = `You are a strict JSON parser for a Nike E-Commerce Inventory Admin System.
${DB_SCHEMA_CONTEXT}
Convert the user's natural-language request into a single JSON object matching:
{
  "operation": "CREATE" | "READ" | "UPDATE" | "DELETE",
  "sku": "optional SKU like NK-AM90-BLK",
  "filters": { "category": "optional", "status": "optional", "maxPrice": number, "search": "optional" },
  "data": { "sku": "", "name": "", "category": "", "gender": "", "colorway": "", "price": number, "stock_qty": number, "reorder_level": number, "warehouse_location": "", "description": "" },
  "explanation": "1-sentence summary of what will happen"
}`;

  const aiResult = await callGeminiJson<Omit<CrudIntent, 'engine'>>(system, prompt);
  if (aiResult && aiResult.operation) {
    return { ...aiResult, engine: 'gemini' };
  }

  // Deterministic fallback parser
  const lower = prompt.toLowerCase();
  const skuMatch = prompt.match(/\b(NK-[A-Z0-9-]+)\b/i);
  const sku = skuMatch ? skuMatch[1].toUpperCase() : undefined;

  if (lower.includes('delete') || lower.includes('remove')) {
    return {
      operation: 'DELETE',
      sku,
      explanation: sku ? `Delete product ${sku}` : 'Delete matching product',
      engine: 'fallback',
    };
  }

  if (lower.includes('add ') || lower.includes('create ') || lower.includes('new product')) {
    const priceMatch = prompt.match(/\$(\d+(?:\.\d+)?)/);
    const stockMatch = prompt.match(/(\d+)\s*(?:units?|stock|qty|pairs?)/i);
    const nameMatch = prompt.match(/(?:add|create)\s+(?:product\s+)?([^,$]+)/i);
    const generatedSku = sku || `NK-NEW-${Math.floor(100 + Math.random() * 900)}`;
    const category = lower.includes('running')
      ? 'Running'
      : lower.includes('basketball')
        ? 'Basketball'
        : lower.includes('apparel')
          ? 'Apparel'
          : 'Lifestyle';
    return {
      operation: 'CREATE',
      sku: generatedSku,
      data: {
        sku: generatedSku,
        name: nameMatch ? nameMatch[1].trim() : 'Nike Custom Edition',
        category,
        price: priceMatch ? Number(priceMatch[1]) : 140,
        stock_qty: stockMatch ? Number(stockMatch[1]) : 25,
        warehouse_location: 'WH-NA-01',
      },
      explanation: `Create new Nike product (${generatedSku})`,
      engine: 'fallback',
    };
  }

  if (lower.includes('update') || lower.includes('set ') || lower.includes('restock') || lower.includes('price')) {
    const stockMatch = prompt.match(/(?:stock|qty|units?|to)\s*(?:to|=)?\s*(\d+)/i);
    const priceMatch = prompt.match(/\$(\d+(?:\.\d+)?)/);
    const data: CrudIntent['data'] = {};
    if (stockMatch && !priceMatch) data.stock_qty = Number(stockMatch[1]);
    if (priceMatch) data.price = Number(priceMatch[1]);
    if (stockMatch && priceMatch) data.stock_qty = Number(stockMatch[1]);
    return {
      operation: 'UPDATE',
      sku,
      data,
      explanation: `Update ${sku || 'product'} with ${JSON.stringify(data)}`,
      engine: 'fallback',
    };
  }

  const filters: CrudIntent['filters'] = {};
  if (lower.includes('running')) filters.category = 'Running';
  else if (lower.includes('basketball')) filters.category = 'Basketball';
  else if (lower.includes('lifestyle')) filters.category = 'Lifestyle';
  else if (lower.includes('apparel')) filters.category = 'Apparel';
  if (lower.includes('low stock')) filters.status = 'LOW_STOCK';
  if (lower.includes('out of stock')) filters.status = 'OUT_OF_STOCK';

  return {
    operation: 'READ',
    sku,
    filters,
    explanation: 'Query Nike catalog matching prompt filters',
    engine: 'fallback',
  };
}

export async function parseTransferPrompt(prompt: string): Promise<TransferIntent> {
  const system = `You are a JSON parser for Nike Inventory Excel/CSV upload and download commands.
Return JSON:
{
  "action": "DOWNLOAD" | "UPLOAD_GUIDE",
  "type": "inventory" | "sales" | "low_stock",
  "format": "xlsx" | "csv",
  "category": "optional category filter",
  "explanation": "short explanation"
}`;

  const aiResult = await callGeminiJson<Omit<TransferIntent, 'engine'>>(system, prompt);
  if (aiResult && aiResult.action) {
    return { ...aiResult, engine: 'gemini' };
  }

  const lower = prompt.toLowerCase();
  const format: 'xlsx' | 'csv' = lower.includes('csv') ? 'csv' : 'xlsx';
  const type: TransferIntent['type'] = lower.includes('sales')
    ? 'sales'
    : lower.includes('low')
      ? 'low_stock'
      : 'inventory';
  const action: TransferIntent['action'] = lower.includes('upload') || lower.includes('import') ? 'UPLOAD_GUIDE' : 'DOWNLOAD';

  return {
    action,
    type,
    format,
    explanation:
      action === 'DOWNLOAD'
        ? `Prepared ${type} export in ${format.toUpperCase()} format.`
        : 'Ready for Excel/CSV upload. Select your file in the Excel Upload panel.',
    engine: 'fallback',
  };
}

export async function parseDashboardPrompt(prompt: string): Promise<DashboardIntent> {
  const system = `You are a Nike Retail Analytics BI Architect.
${DB_SCHEMA_CONTEXT}
Given a prompt, generate a read-only SQLite SELECT query (NO semicolons, NO PRAGMA, NO mutations) for a primary chart and optional secondary chart.
Return JSON:
{
  "title": "Dashboard title",
  "summary": "1-sentence executive summary",
  "chartType": "bar" | "line" | "pie" | "area",
  "sqlQuery": "SELECT label_col, value_col FROM ...",
  "xKey": "exact column name for x/label",
  "yKey": "exact column name for y/value",
  "secondaryTitle": "optional second chart title",
  "secondaryChartType": "bar" | "pie" | "line",
  "secondarySqlQuery": "optional SELECT ...",
  "secondaryXKey": "optional",
  "secondaryYKey": "optional",
  "insights": ["insight 1", "insight 2", "insight 3"]
}`;

  const aiResult = await callGeminiJson<Omit<DashboardIntent, 'engine'>>(system, prompt);
  if (aiResult && aiResult.sqlQuery) {
    return { ...aiResult, engine: 'gemini' };
  }

  const lower = prompt.toLowerCase();
  if (lower.includes('region')) {
    return {
      title: 'Nike Sales Revenue by Region',
      summary: 'Regional breakdown of Nike D2C and wholesale revenue alongside category stock value.',
      chartType: 'bar',
      sqlQuery: 'SELECT region, ROUND(SUM(total_amount), 2) as revenue FROM sales GROUP BY region ORDER BY revenue DESC',
      xKey: 'region',
      yKey: 'revenue',
      secondaryTitle: 'Inventory Value by Category',
      secondaryChartType: 'pie',
      secondarySqlQuery: 'SELECT category, ROUND(SUM(price * stock_qty), 2) as stock_value FROM products GROUP BY category',
      secondaryXKey: 'category',
      secondaryYKey: 'stock_value',
      insights: [
        'North America and EMEA drive the highest D2C order volume.',
        'Lifestyle and Running categories hold the largest retail inventory valuation.',
        'Monitor low-stock running racers (Vaporfly 3 & Alphafly 3) for replenishment.',
      ],
      engine: 'fallback',
    };
  }

  return {
    title: 'Nike Revenue by Channel & Stock by Category',
    summary: 'Live analytics across Nike sales channels and warehouse inventory distribution.',
    chartType: 'bar',
    sqlQuery: 'SELECT channel, ROUND(SUM(total_amount), 2) as revenue FROM sales GROUP BY channel ORDER BY revenue DESC',
    xKey: 'channel',
    yKey: 'revenue',
    secondaryTitle: 'Stock Units by Category',
    secondaryChartType: 'pie',
    secondarySqlQuery: 'SELECT category, SUM(stock_qty) as total_units FROM products GROUP BY category ORDER BY total_units DESC',
    secondaryXKey: 'category',
    secondaryYKey: 'total_units',
    insights: [
      'D2C Web and Nike App represent the primary revenue engines.',
      'Apparel & Lifestyle carry the highest unit counts across warehouses.',
      '3 high-demand SKUs are currently below reorder threshold.',
    ],
    engine: 'fallback',
  };
}

export function validateReadOnlySql(sql: string): boolean {
  const trimmed = sql.trim();
  if (!trimmed.toUpperCase().startsWith('SELECT')) return false;
  if (trimmed.includes(';')) return false;
  const forbidden = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|ATTACH|PRAGMA|REPLACE|VACUUM)\b/i;
  return !forbidden.test(trimmed);
}
