
import React, { useEffect, useState } from 'react';
import {
  useLocation,
  useNavigate,
  Navigate,
} from 'react-router-dom';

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

type LoginRole = 'ADMIN' | 'INVENTORY_MANAGER' | 'ANALYST';

const ROLE_PATHS: Record<LoginRole, string> = {
  ADMIN: '/admin',
  INVENTORY_MANAGER: '/manager',
  ANALYST: '/analyst',
};

const PATH_ROLES: Partial<Record<string, LoginRole>> = {
  '/admin': 'ADMIN',
  '/manager': 'INVENTORY_MANAGER',
  '/analyst': 'ANALYST',
};

export function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const pathname = location.pathname.replace(/\/+$/, '') || '/';
  const selectedRole = PATH_ROLES[pathname];

  const [session, setSession] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem('nike_ops_session');
      return saved ? (JSON.parse(saved) as UserSession) : null;
    } catch {
      localStorage.removeItem('nike_ops_session');
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const [products, setProducts] = useState<Product[]>([]);

  const [analytics, setAnalytics] =
    useState<AnalyticsSummary | null>(null);

  // Refresh inventory and analytics data
  async function refreshData(tok: string) {
    try {
      const [prodRes, analRes] = await Promise.all([
        apiRequest<{ products: Product[] }>('/api/products', tok),

        apiRequest<AnalyticsSummary>(
          '/api/analytics/summary',
          tok
        ),
      ]);

      setProducts(prodRes.products);
      setAnalytics(analRes);
    } catch (error) {
      console.error('Failed to refresh dashboard data:', error);
    }
  }

  // Manage authenticated session
  useEffect(() => {
    if (session) {
      localStorage.setItem(
        'nike_ops_session',
        JSON.stringify(session)
      );

      refreshData(session.token);

      if (session.user.role === 'INVENTORY_MANAGER') {
        setActiveTab('inventory');
      } else {
        setActiveTab('overview');
      }
    } else {
      localStorage.removeItem('nike_ops_session');
      setProducts([]);
      setAnalytics(null);
      setActiveTab('overview');
    }
  }, [session?.token]);

  // Handle successful login
  function handleLogin(newSession: UserSession) {
    const role = newSession.user.role as LoginRole;

    if (selectedRole && role !== selectedRole) {
      return;
    }

    setProducts([]);
    setAnalytics(null);

    setActiveTab(
      role === 'INVENTORY_MANAGER'
        ? 'inventory'
        : 'overview'
    );

    setSession(newSession);

    navigate(ROLE_PATHS[role], {
      replace: true,
    });
  }

  // Handle logout
  function handleLogout() {
    const role = session?.user.role as LoginRole | undefined;

    localStorage.removeItem('nike_ops_session');

    setSession(null);
    setProducts([]);
    setAnalytics(null);
    setActiveTab('overview');

    navigate(
      role ? ROLE_PATHS[role] : '/',
      { replace: true }
    );
  }

  // Redirect unknown routes
  if (pathname !== '/' && !selectedRole) {
    return <Navigate to="/" replace />;
  }

  // Display common or role-specific login page
  if (
    !session ||
    pathname === '/' ||
    (selectedRole && session.user.role !== selectedRole)
  ) {
    return (
      <LoginView
        key={pathname}
        selectedRole={selectedRole}
        onLogin={handleLogin}
      />
    );
  }

  const role = session.user.role;

  // Role-specific portal heading
  const portalTitle =
    role === 'ADMIN'
      ? 'NIKE OPS ADMIN'
      : role === 'INVENTORY_MANAGER'
        ? 'NIKE INVENTORY MANAGER'
        : 'NIKE DATA ANALYST';

  // Navigation based on authenticated role
  const navItems: Array<{
    id: Tab;
    label: string;
    icon: React.ElementType;
    visible: boolean;
  }> = [
    {
      id: 'overview',
      label: role === 'ANALYST'
        ? 'BI Analytics'
        : 'Overview',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      id: 'inventory',
      label: role === 'ANALYST'
        ? 'Catalog (Read-Only)'
        : 'Nike Inventory',
      icon: Boxes,
      visible: true,
    },
    {
      id: 'prompt',
      label: 'Gemini Prompt Studio',
      icon: Sparkles,
      visible: true,
    },
    {
      id: 'agentic',
      label: 'Agentic JSON & MCP',
      icon: Bot,
      visible: true,
    },
    {
      id: 'audit',
      label: 'Users & Audit Log',
      icon: Shield,
      visible: role === 'ADMIN',
    },
  ];

  const roleBadgeClass =
    role === 'ADMIN'
      ? 'bg-slate-900 text-white'
      : role === 'INVENTORY_MANAGER'
        ? 'bg-orange-600 text-white'
        : 'bg-emerald-600 text-white';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* HEADER */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">

        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">

          {/* LOGO */}
          <div className="flex items-center gap-3">

            <div className="w-9 h-9 rounded-lg bg-slate-950 text-white font-black text-sm flex items-center justify-center">
              NK
            </div>

            <div>
              <div className="font-bold text-sm text-slate-900 tracking-tight">
                {portalTitle}
              </div>

              <div className="text-[11px] text-slate-500">
                Agentic Inventory &amp; RBAC Console
              </div>
            </div>

          </div>

          {/* DESKTOP NAVIGATION */}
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
                      active
                        ? 'bg-slate-950 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}

          </nav>

          {/* USER PROFILE */}
          <div className="flex items-center gap-3">

            <div className="text-right hidden sm:block">

              <div className="text-xs font-semibold text-slate-900">
                {session.user.name}
              </div>

              <span
                className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold ${roleBadgeClass}`}
              >
                {role}
              </span>

            </div>

            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>

          </div>

        </div>

        {/* MOBILE NAVIGATION */}
        <nav className="md:hidden flex items-center gap-2 overflow-x-auto px-4 pb-3">

          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                    activeTab === item.id
                      ? 'bg-slate-950 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}

        </nav>

      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl w-full mx-auto px-6 py-6 flex-1">

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && analytics && (
          <div className="space-y-6">

            {/* KPI CARDS */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">

              {/* TOTAL SKUS */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">

                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Total Nike SKUs</span>
                  <Package className="w-4 h-4 text-slate-400" />
                </div>

                <div className="text-2xl font-bold text-slate-900 mt-2">
                  {analytics.kpis.total_skus}
                </div>

                <div className="text-xs text-slate-500 mt-1">
                  {analytics.kpis.total_units.toLocaleString()} total units
                </div>

              </div>

              {/* INVENTORY VALUE */}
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

              {/* TOTAL REVENUE */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">

                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>D2C &amp; Channel Revenue</span>
                  <TrendingUp className="w-4 h-4 text-orange-500" />
                </div>

                <div className="text-2xl font-bold text-slate-900 mt-2">
                  ${analytics.kpis.total_revenue.toLocaleString()}
                </div>

                <div className="text-xs text-slate-500 mt-1">
                  {analytics.kpis.total_orders} orders ·{' '}
                  {analytics.kpis.total_units_sold} units
                </div>

              </div>

              {/* STOCK ALERTS */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">

                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Stock Alerts</span>
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                </div>

                <div className="text-2xl font-bold text-amber-600 mt-2">
                  {analytics.kpis.low_stock_count +
                    analytics.kpis.out_of_stock_count}
                </div>

                <div className="text-xs text-slate-500 mt-1">
                  {analytics.kpis.low_stock_count} low ·{' '}
                  {analytics.kpis.out_of_stock_count} out of stock
                </div>

              </div>

            </div>

            {/* ANALYTICS CHARTS */}
            <div className="grid md:grid-cols-2 gap-6">

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">

                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Inventory Valuation by Nike Category
                </h3>

                <DynamicChart
                  chartType="bar"
                  data={analytics.byCategory}
                  xKey="category"
                  yKey="stock_value"
                />

              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">

                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Revenue by Sales Channel
                </h3>

                <DynamicChart
                  chartType="pie"
                  data={analytics.revenueByChannel}
                  xKey="channel"
                  yKey="revenue"
                />

              </div>

            </div>

          </div>
        )}

        {/* ANALYTICS LOADING */}
        {activeTab === 'overview' && !analytics && (
          <div className="bg-white p-8 rounded-xl border border-slate-200 text-center">

            <p className="text-sm text-slate-500">
              Analytics data is not available yet.
            </p>

            <button
              onClick={() => refreshData(session.token)}
              className="mt-4 px-4 py-2 rounded-lg bg-slate-950 text-white text-sm"
            >
              Refresh Data
            </button>

          </div>
        )}

        {/* INVENTORY TAB */}
        {activeTab === 'inventory' && (
          <InventoryTab
            token={session.token}
            role={role}
            products={products}
            onRefresh={() => refreshData(session.token)}
          />
        )}

        {/* GEMINI PROMPT STUDIO */}
        {activeTab === 'prompt' && (
          <PromptStudioTab
            token={session.token}
            role={role}
            onInventoryChanged={() => refreshData(session.token)}
          />
        )}

        {/* AGENTIC JSON AND MCP */}
        {activeTab === 'agentic' && (
          <AgenticTab />
        )}

        {/* ADMIN AUDIT TAB */}
        {activeTab === 'audit' && role === 'ADMIN' && (
          <AdminAuditTab token={session.token} />
        )}

      </main>

    </div>
  );
}

export default App;
