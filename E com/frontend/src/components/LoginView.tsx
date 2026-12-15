
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  ShieldCheck,
  Lock,
  UserCheck,
  BarChart3,
  Boxes,
  ArrowLeft,
} from 'lucide-react';

import { apiRequest } from '../api/client';
import { UserSession } from '../types';

type LoginRole = 'ADMIN' | 'INVENTORY_MANAGER' | 'ANALYST';

interface Props {
  onLogin: (session: UserSession) => void;
  selectedRole?: LoginRole;
}

const ROLE_PATHS: Record<string, string> = {
  ADMIN: '/admin',
  INVENTORY_MANAGER: '/manager',
  ANALYST: '/analyst',
};

const DEMO_ROLES = [
  {
    label: 'Admin',
    role: 'ADMIN',
    email: 'admin@nike-ops.local',
    desc: 'Full RBAC: Catalog CRUD, Delete, Excel, Gemini Prompts, Agents & Audit Logs',
    icon: ShieldCheck,
    accent: 'border-slate-900 bg-slate-900 text-white',
    button: 'bg-slate-950 hover:bg-slate-800',
  },
  {
    label: 'Inventory Manager',
    role: 'INVENTORY_MANAGER',
    email: 'manager@nike-ops.local',
    desc: 'Operations: Stock adjustments, SKU creation/updates, Excel Upload & Prompt CRUD',
    icon: Boxes,
    accent: 'border-orange-600 bg-orange-50 text-orange-950',
    button: 'bg-orange-600 hover:bg-orange-700',
  },
  {
    label: 'Data Analyst',
    role: 'ANALYST',
    email: 'analyst@nike-ops.local',
    desc: 'Read-Only BI: Sales & Inventory Analytics, Gemini Prompt Dashboards & Exports',
    icon: BarChart3,
    accent: 'border-emerald-600 bg-emerald-50 text-emerald-950',
    button: 'bg-emerald-600 hover:bg-emerald-700',
  },
];

export const LoginView: React.FC<Props> = ({
  onLogin,
  selectedRole,
}) => {
  const navigate = useNavigate();

  const selectedPreset = DEMO_ROLES.find(
    (d) => d.role === selectedRole
  );

  const [email, setEmail] = useState(
    selectedPreset?.email || ''
  );

  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Handle login
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setError('');
    setLoading(true);

    try {
      const session = await apiRequest<UserSession>(
        '/api/auth/login',
        null,
        {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
          }),
        }
      );

      // Verify authenticated user's role
      if (
        selectedRole &&
        session.user.role !== selectedRole
      ) {
        setError(
          'Your account is not authorized for this login portal.'
        );

        return;
      }

      // Pass authenticated session to App.tsx
      onLogin(session);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Login failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">

      <div className="max-w-4xl w-full grid md:grid-cols-5 bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">

        {/* LEFT BRANDING PANEL */}
        <div className="md:col-span-2 bg-slate-950 text-white p-8 flex flex-col justify-between">

          <div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/20 text-orange-400 text-xs font-semibold tracking-wide uppercase mb-6">
              Internal Ops Console
            </div>

            <h1 className="text-3xl font-bold tracking-tight">
              NIKE OPS
            </h1>

            <p className="text-slate-400 text-sm mt-2 leading-relaxed">
              Agentic E-Commerce Admin &amp; Inventory
              Management System powered by Google
              Gemini LLM, RBAC, and MCP.
            </p>

            {/* SELECTED ROLE */}
            {selectedPreset && (
              <div className="mt-8 p-4 rounded-xl bg-slate-900 border border-slate-800">

                <div className="flex items-center gap-3">

                  <selectedPreset.icon className="w-6 h-6 text-orange-400" />

                  <div>

                    <div className="font-bold text-sm">
                      {selectedPreset.label} Portal
                    </div>

                    <div className="text-xs text-slate-400 mt-1">
                      {selectedPreset.role}
                    </div>

                  </div>

                </div>

                <p className="text-xs text-slate-400 mt-3 leading-relaxed">
                  {selectedPreset.desc}
                </p>

              </div>
            )}

          </div>

          {/* SECURITY INFORMATION */}
          <div className="mt-8 space-y-3 text-xs text-slate-400 border-t border-slate-800 pt-5">

            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-orange-400" />

              <span>
                Role-tailored UI for Admin, Manager &amp; Analyst
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-orange-400" />

              <span>
                Strict JWT + RBAC for Humans &amp; AI Agents
              </span>
            </div>

          </div>

        </div>

        {/* RIGHT PANEL */}
        <div className="md:col-span-3 p-8">

          {/* COMMON ROLE SELECTION PAGE */}
          {!selectedRole && (
            <>

              <h2 className="text-xl font-bold text-slate-900">
                Select Your Operational Role
              </h2>

              <p className="text-sm text-slate-500 mt-1">
                Choose your portal to continue.
              </p>

              <div className="grid gap-4 mt-6">

                {DEMO_ROLES.map((d) => {
                  const Icon = d.icon;

                  return (
                    <button
                      key={d.role}
                      type="button"
                      onClick={() => navigate(ROLE_PATHS[d.role])}
                      className="text-left p-4 rounded-xl border border-slate-200 hover:border-slate-900 hover:shadow-md transition-all flex items-start gap-3 cursor-pointer bg-white"
                    >

                      <div className={`p-3 rounded-lg border ${d.accent}`}>
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0">

                        <div className="flex items-center justify-between gap-2">

                          <span className="font-bold text-sm text-slate-900">
                            {d.label}
                          </span>

                          <span className="text-[10px] font-mono text-slate-500">
                            {d.role}
                          </span>

                        </div>

                        <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                          {d.desc}
                        </p>

                        <div className="text-xs font-semibold text-slate-900 mt-3">
                          Open Portal →
                        </div>

                      </div>

                    </button>
                  );
                })}

              </div>

            </>
          )}

          {/* ROLE-SPECIFIC LOGIN PAGE */}
          {selectedRole && selectedPreset && (
            <>

              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-2 text-xs text-slate-500 hover:text-slate-900 mb-6 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Choose another role
              </button>

              {/* ROLE ICON */}
              <div className={`inline-flex p-3 rounded-xl border mb-4 ${selectedPreset.accent}`}>
                <selectedPreset.icon className="w-6 h-6" />
              </div>

              {/* LOGIN HEADING */}
              <h2 className="text-2xl font-bold text-slate-900">
                {selectedPreset.label} Login
              </h2>

              <p className="text-sm text-slate-500 mt-2">
                Enter your credentials to access the{' '}
                {selectedPreset.label} portal.
              </p>

              {/* LOGIN FORM */}
              <form
                onSubmit={handleSubmit}
                className="mt-6 space-y-5"
              >

                {/* EMAIL */}
                <div>

                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2"
                  >
                    Email Address
                  </label>

                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                    placeholder="Enter your email"
                    autoComplete="username"
                    required
                    disabled={loading}
                    className="w-full px-3.5 py-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />

                </div>

                {/* PASSWORD */}
                <div>

                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2"
                  >
                    Password
                  </label>

                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    disabled={loading}
                    className="w-full px-3.5 py-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />

                </div>

                {/* ERROR MESSAGE */}
                {error && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs"
                  >
                    {error}
                  </div>
                )}

                {/* SIGN IN BUTTON */}
                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full py-3 px-4 rounded-lg text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50 ${selectedPreset.button}`}
                >

                  {loading
                    ? 'Authenticating...'
                    : `Sign In as ${selectedPreset.label}`}

                </button>

              </form>

              {/* SECURITY FOOTER */}
              <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">

                <Lock className="w-3.5 h-3.5" />

                Secure authentication with JWT &amp; RBAC

              </div>

            </>
          )}

        </div>

      </div>

    </div>
  );
};
