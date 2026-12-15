import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Boxes,
  Sparkles,
  Bot,
  Shield,
  LogOut,
  AlertCircle,
  TrendingUp,
  Package,
  DollarSign,
} from 'lucide-react';
import { apiRequest } from './api/client';
import { AnalyticsSummary, Product, UserSession } from './types';
import { LoginView } from './components/LoginView';
import { InventoryTab } from './components/InventoryTab';
import { PromptStudioTab } from './components/PromptStudioTab';
import { AgenticTab } from './components/AgenticTab';
import { AdminAuditTab } from './components/AdminAuditTab';
import { DynamicChart } from './components/DynamicChart';

type Tab = 'overview' | 'inventory' | 'prompt' | 'agentic' | 'audit';

export function App() {
  const [session, setSession] = useState<UserSession | null>(() => {
    const saved = localStorage.getItem('nike_ops_session');
    return saved ? (JSON.parse(saved) as UserSession) : null;
  });
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);

  async function refreshData(tok: string) {
    try {
      const [prodRes, analRes] = await Promise.all([
        apiRequest<{ products: Product[] }>('/api/products', tok),
        apiRequest<AnalyticsSummary>('/api/analytics/summary', tok),
      ]);
      setProducts(prodRes.products);
      setAnalytics(analRes);
    } catch {
      // Session expired or backend offline
    }
  }

  useEffect(() => {
    if (session) {
      localStorage.setItem('nike_ops_session', JSON.stringify(session));
      refreshData(session.token);
      if (session.user.role === 'INVENTORY_MANAGER') setActiveTab('inventory');
      else setActiveTab('overview');
    } else {
      localStorage.removeItem('nike_ops_session');
    }
  }, [session?.token]);

  if (!session) {
    return <LoginView onLogin={setSession} />;
  }

  const role = session.user.role;
  const navItems: Array<{ id: Tab; label: string; icon: React.ElementType; visible: boolean }> = [
    { id: 'overview', label: role === 'ANALYST' ? 'BI Analytics' : 'Overview', icon: LayoutDashboard, visible: true },
    { id: 'inventory', label: role === 'ANALYST' ? 'Catalog (Read-Only)' : 'Nike Inventory', icon: Boxes, visible: true },
    { id: 'prompt', label: 'Gemini Prompt Studio', icon: Sparkles, visible: true },
    { id: 'agentic', label: 'Agentic JSON & MCP', icon: Bot, visible: true },
    { id: 'audit', label: 'Users & Audit Log', icon: Shield, visible: role === 'ADMIN' },
  ];

  const roleBadgeClass =
    role === 'ADMIN'
      ? 'bg-slate-900 text-white'
      : role === 'INVENTORY_MANAGER'
        ? 'bg-orange-600 text-white'
        : 'bg-emerald-600 text-white';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-950 text-white font-black text-sm flex items-center justify-center">
              NK
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900 tracking-tight">NIKE OPS ADMIN</div>
              <div className="text-[11px] text-slate-500">Agentic Inventory &amp; RBAC Console</div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navItems
              .filter((n) => n.visible)
              .map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                      active ? 'bg-slate-950 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
          </nav>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-slate-900">{session.user.name}</div>
              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold ${roleBadgeClass}`}>
                {role}
              </span>
            </div>
            <button
              onClick={() => setSession(null)}
              title="Sign out"
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-6 py-6 flex-1">
        {activeTab === 'overview' && analytics && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Total Nike SKUs</span>
                  <Package className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">{analytics.kpis.total_skus}</div>
                <div className="text-xs text-slate-500 mt-1">{analytics.kpis.total_units.toLocaleString()} total units</div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Inventory Retail Value</span>
                  <DollarSign className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">
                  ${analytics.kpis.inventory_retail_value.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Cost basis: ${analytics.kpis.inventory_cost_value.toLocaleString()}
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>D2C &amp; Channel Revenue</span>
                  <TrendingUp className="w-4 h-4 text-orange-500" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">
                  ${analytics.kpis.total_revenue.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {analytics.kpis.total_orders} orders · {analytics.kpis.total_units_sold} units
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Stock Alerts</span>
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-bold text-amber-600 mt-2">
                  {analytics.kpis.low_stock_count + analytics.kpis.out_of_stock_count}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {analytics.kpis.low_stock_count} low · {analytics.kpis.out_of_stock_count} out of stock
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Inventory Valuation by Nike Category</h3>
                <DynamicChart chartType="bar" data={analytics.byCategory} xKey="category" yKey="stock_value" />
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Revenue by Sales Channel</h3>
                <DynamicChart chartType="pie" data={analytics.revenueByChannel} xKey="channel" yKey="revenue" />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <InventoryTab
            token={session.token}
            role={role}
            products={products}
            onRefresh={() => refreshData(session.token)}
          />
        )}

        {activeTab === 'prompt' && (
          <PromptStudioTab
            token={session.token}
            role={role}
            onInventoryChanged={() => refreshData(session.token)}
          />
        )}

        {activeTab === 'agentic' && <AgenticTab />}

        {activeTab === 'audit' && role === 'ADMIN' && <AdminAuditTab token={session.token} />}
      </main>
    </div>
  );
}

export default App;
