export type HumanRole = 'ADMIN' | 'INVENTORY_MANAGER' | 'ANALYST';
export type AgentRole = 'AGENT_READONLY' | 'AGENT_OPERATOR' | 'AGENT_ADMIN';
export type AnyRole = HumanRole | AgentRole;

export type Permission =
  | 'products:read'
  | 'products:write'
  | 'products:delete'
  | 'inventory:adjust'
  | 'sales:read'
  | 'sales:write'
  | 'excel:upload'
  | 'excel:download'
  | 'prompt:crud'
  | 'prompt:transfer'
  | 'prompt:dashboard'
  | 'users:manage'
  | 'agents:manage'
  | 'audit:read';

export interface AuthPrincipal {
  actorType: 'HUMAN' | 'AGENT';
  id: string;
  name: string;
  role: AnyRole;
  permissions: Permission[];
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
  image_url: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface SaleRecord {
  id: number;
  order_ref: string;
  product_id: number;
  sku: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  channel: string;
  region: string;
  sold_at: string;
}
