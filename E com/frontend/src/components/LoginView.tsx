import React, { useState } from 'react';
import { ShieldCheck, Lock, UserCheck, BarChart3, Boxes } from 'lucide-react';
import { apiRequest } from '../api/client';
import { UserSession } from '../types';

interface Props {
  onLogin: (session: UserSession) => void;
}

const DEMO_ROLES = [
  {
    label: 'Admin',
    role: 'ADMIN',
    email: 'admin@nike-ops.local',
    pass: 'Admin@123',
    desc: 'Full RBAC: Catalog CRUD, Delete, Excel, Gemini Prompts, Agents & Audit Logs',
    icon: ShieldCheck,
    accent: 'border-slate-900 bg-slate-900 text-white',
  },
  {
    label: 'Inventory Manager',
    role: 'INVENTORY_MANAGER',
    email: 'manager@nike-ops.local',
    pass: 'Manager@123',
    desc: 'Operations: Stock adjustments, SKU creation/updates, Excel Upload & Prompt CRUD',
    icon: Boxes,
    accent: 'border-orange-600 bg-orange-50 text-orange-950',
  },
  {
    label: 'Data Analyst',
    role: 'ANALYST',
    email: 'analyst@nike-ops.local',
    pass: 'Analyst@123',
    desc: 'Read-Only BI: Sales & Inventory Analytics, Gemini Prompt Dashboards & Exports',
    icon: BarChart3,
    accent: 'border-emerald-600 bg-emerald-50 text-emerald-950',
  },
];

export const LoginView: React.FC<Props> = ({ onLogin }) => {
  const [email, setEmail] = useState('manager@nike-ops.local');
  const [password, setPassword] = useState('Manager@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const session = await apiRequest<UserSession>('/api/auth/login', null, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      onLogin(session);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
      <div className="max-w-4xl w-full grid md:grid-cols-5 bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
        <div className="md:col-span-2 bg-slate-950 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/20 text-orange-400 text-xs font-semibold tracking-wide uppercase mb-6">
              Internal Ops Console · No Storefront
            </div>
            <h1 className="text-3xl font-bold tracking-tight">NIKE OPS</h1>
            <p className="text-slate-400 text-sm mt-2 leading-relaxed">
              Agentic E-Commerce Admin &amp; Inventory Management System powered by Google Gemini LLM, RBAC, and MCP.
            </p>
          </div>
          <div className="mt-8 space-y-3 text-xs text-slate-400 border-t border-slate-800 pt-5">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-orange-400" />
              <span>Role-tailored UI for Admin, Manager &amp; Analyst</span>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-orange-400" />
              <span>Strict JWT + RBAC for Humans &amp; AI Agents</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-3 p-8">
          <h2 className="text-xl font-bold text-slate-900">Sign in by Operational Role</h2>
          <p className="text-sm text-slate-500 mt-1">Select a role preset below or enter credentials.</p>

          <div className="grid gap-2.5 mt-5">
            {DEMO_ROLES.map((d) => {
              const Icon = d.icon;
              const selected = email === d.email;
              return (
                <button
                  key={d.role}
                  type="button"
                  onClick={() => {
                    setEmail(d.email);
                    setPassword(d.pass);
                    setError('');
                  }}
                  className={`text-left p-3 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                    selected
                      ? 'border-slate-900 ring-2 ring-slate-900/15 bg-slate-50'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className={`p-2 rounded-lg border ${d.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-slate-900">{d.label}</span>
                      <span className="text-[11px] font-mono text-slate-500">{d.role}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{d.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-950 hover:bg-slate-800 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Sign In to Admin Console'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
