export type HumanRole = 'ADMIN' | 'INVENTORY_MANAGER' | 'ANALYST';

export interface UserSession {
  token: string;
  user: {
    id: number;
    email: string;
    name: string;
    role: HumanRole;
    permissions: string[];
  };
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  brand: string;
  category: string;
  gender: string;
  colorway: string;
  price: number;
  cost_price: number;
  stock_qty: number;
  reorder_level: number;
  warehouse_location: string;
  status: 'ACTIVE' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'DISCONTINUED';
  description: string;
  updated_at: string;
}

export interface AnalyticsSummary {
  kpis: {
    total_skus: number;
    total_units: number;
    inventory_retail_value: number;
    inventory_cost_value: number;
    low_stock_count: number;
    out_of_stock_count: number;
    total_orders: number;
    total_units_sold: number;
    total_revenue: number;
  };
  byCategory: Array<{ category: string; sku_count: number; total_stock: number; stock_value: number }>;
  revenueByChannel: Array<{ channel: string; orders: number; units: number; revenue: number }>;
  revenueByRegion: Array<{ region: string; orders: number; units: number; revenue: number }>;
}

export interface DashboardResponse {
  intent: {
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
  };
  primaryData: Record<string, unknown>[];
  secondaryData: Record<string, unknown>[];
}
