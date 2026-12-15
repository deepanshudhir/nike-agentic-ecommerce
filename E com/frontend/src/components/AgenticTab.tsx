import React, { useState } from 'react';
import { Bot, KeyRound, Play, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../api/client';

const AGENT_PRESETS = [
  { label: 'Read-Only Agent', agentId: 'nike-analyst-agent', apiKey: 'nike-agent-ro-2026-secret', role: 'AGENT_READONLY' },
  { label: 'Operator Agent', agentId: 'nike-ops-agent', apiKey: 'nike-agent-op-2026-secret', role: 'AGENT_OPERATOR' },
  { label: 'Admin Agent', agentId: 'nike-admin-agent', apiKey: 'nike-agent-adm-2026-secret', role: 'AGENT_ADMIN' },
];

export const AgenticTab: React.FC = () => {
  const [agentId, setAgentId] = useState('nike-analyst-agent');
  const [apiKey, setApiKey] = useState('nike-agent-ro-2026-secret');
  const [agentToken, setAgentToken] = useState('');
  const [agentInfo, setAgentInfo] = useState<Record<string, unknown> | null>(null);
  const [jsonOutput, setJsonOutput] = useState<string>('');
  const [error, setError] = useState('');

  async function loginAgent() {
    setError('');
    try {
      const res = await apiRequest<{ token: string; agent: Record<string, unknown> }>('/api/agent/auth/login', null, {
        method: 'POST',
        body: JSON.stringify({ agentId, apiKey }),
      });
      setAgentToken(res.token);
      setAgentInfo(res.agent);
      setJsonOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function callAgentEndpoint(path: string, method = 'GET', body?: unknown) {
    setError('');
    try {
      const res = await apiRequest(path, agentToken || null, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      setJsonOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setError((err as Error).message);
      setJsonOutput(JSON.stringify({ error: (err as Error).message }, null, 2));
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-slate-900 text-white">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Agentic JSON Serving &amp; Agent Auth Tester</h2>
            <p className="text-xs text-slate-500">
              Authenticate as an AI agent, inspect clean JSON endpoints, and verify RBAC blocks unauthorized mutations.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {AGENT_PRESETS.map((p) => (
            <button
              key={p.agentId}
              onClick={() => {
                setAgentId(p.agentId);
                setApiKey(p.apiKey);
                setAgentToken('');
                setAgentInfo(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                agentId === p.agentId
                  ? 'bg-slate-950 text-white border-slate-950'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {p.label} ({p.role})
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Agent ID</label>
            <input
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Agent API Key</label>
            <input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <button
            onClick={loginAgent}
            className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" /> Authenticate Agent
          </button>
        </div>

        {agentInfo && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            Authenticated as <span className="font-mono font-bold">{String(agentInfo.agentId)}</span> · Role:{' '}
            <span className="font-mono font-bold">{String(agentInfo.role)}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          <button
            onClick={() => callAgentEndpoint('/api/agent/manifest')}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3 h-3" /> GET /api/agent/manifest
          </button>
          <button
            onClick={() => callAgentEndpoint('/api/agent/catalog')}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3 h-3" /> GET /api/agent/catalog
          </button>
          <button
            onClick={() => callAgentEndpoint('/api/agent/inventory')}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3 h-3" /> GET /api/agent/inventory
          </button>
          <button
            onClick={() => callAgentEndpoint('/api/agent/sales')}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3 h-3" /> GET /api/agent/sales
          </button>
          <button
            onClick={() =>
              callAgentEndpoint('/api/agent/inventory/adjust', 'POST', { sku: 'NK-AM90-BLK', delta: 5 })
            }
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-900 inline-flex items-center gap-1 cursor-pointer"
          >
            <ShieldAlert className="w-3 h-3" /> Test Write: Adjust NK-AM90-BLK (+5)
          </button>
        </div>

        {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">{error}</div>}
      </div>

      {jsonOutput && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Agentic JSON Response</h3>
          <pre className="text-xs bg-slate-950 text-emerald-300 p-4 rounded-lg overflow-auto max-h-96">{jsonOutput}</pre>
        </div>
      )}
    </div>
  );
};
